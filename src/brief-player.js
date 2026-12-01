(() => {
  'use strict';

  const root = document.documentElement;
  const stage = document.getElementById('slides');
  const slides = Array.from(stage.querySelectorAll(':scope > section.slide'));
  if (!slides.length) return;

  const byId = id => document.getElementById(id);
  const commands = name => document.querySelectorAll('[data-cmd="' + name + '"]');
  const pageNumber = value => String(value).padStart(2, '0');
  const durationMs = 24000;
  const slideName = byId('slide-name');
  const progress = document.querySelector('.play-progress');
  const audio = byId('voice-track');
  const voicePrompt = commands('start-voice')[0];
  const voicePromptLabel = byId('voice-prompt-label') || voicePrompt;
  let voiceEnabled = true;
  let voiceState = 'ready';
  let loadedPage = -1;
  let pendingNarrationTime = null;
  const trackUrls = new Map();
  let playRequest = 0;
  const dialogs = [byId('index-dialog'), byId('source-dialog')];
  const openDialog = () => dialogs.find(dialog => dialog?.open);
  let dialogOpener = null;
  const readingHistory = [];
  const readingBack = document.createElement('button');
  readingBack.type = 'button';
  readingBack.className = 'reading-back';
  readingBack.dataset.cmd = 'reading-back';
  readingBack.setAttribute('aria-controls','source-body');
  readingBack.hidden = true;
  byId('source-dialog').querySelector('[data-cmd="close"]').before(readingBack);
  // Stable chapter IDs also identify recordings and existing shared links.
  // The editorial sequence controls traversal and the displayed page number.
  const chapterOrder = stage.dataset.chapterOrder
    ? stage.dataset.chapterOrder.split(',').map(id => Number(id) - 1)
    : slides.map((_, i) => i);
  let current = -1;
  const position = () => chapterOrder.indexOf(current);
  const adjacent = delta => chapterOrder[position() + delta];
  let playing = false;
  let timer = 0;
  let silentClock = null;
  const reveal = createBriefReveal();
  let immersiveFallback = false;
  let touchStart = null;

  // Align the projection with the spoken phase or hospital. A cue changes
  // emphasis only; it never changes a user's selected filter or focus.
  const overview = stage.querySelector('.slide-overview');
  const gallery = stage.querySelector('.slide-gallery');
  const overviewCases = Array.from(overview?.querySelectorAll('.overview-case') || []);
  const speechCues = new Map([
    [overview, {
      times:[6.48,8.58,10.96],
      targets:Array.from(overview?.querySelectorAll('.overview-stage') || [], (policy, i) => [policy,overviewCases[i]])
    }],
    [gallery, {
      times:[3.48,6.22,9.98,11.64,13.48],
      targets:Array.from(gallery?.querySelectorAll('.evidence-row') || [], row => [row])
    }]
  ]);
  let highlighted = null;

  function syncSpokenCue() {
    const group = speechCues.get(slides[current]);
    const index = group && voiceEnabled && !audio.paused && !audio.ended && loadedPage === current
      ? group.times.filter(time => audio.currentTime >= time).length - 1 : -1;
    const next = group?.targets[index] || null;
    if (next === highlighted) return;
    highlighted?.forEach(element => element.removeAttribute('data-voice-cue'));
    next?.forEach(element => element.setAttribute('data-voice-cue', ''));
    highlighted = next;
  }

  root.style.setProperty('--duration', durationMs + 'ms');
  progress?.style.setProperty('--duration', durationMs + 'ms');
  if (slideName) {
    slideName.setAttribute('aria-live', 'polite');
    slideName.setAttribute('aria-atomic', 'true');
  }
  byId('page-total').textContent = pageNumber(slides.length);

  function readLocation() {
    const match = /^#([1-9]\d*)(?:\/([1-9]\d*))?$/.exec(location.hash);
    if (!match || Number(match[1]) > slides.length) return {index:0, step:null};
    return {index:Number(match[1]) - 1, step:match[2] ? Number(match[2]) - 1 : null};
  }

  function focusSlide() {
    const heading = slides[current].querySelector('h1,h2') || slides[current];
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }

  function setDiagramZoom(enabled, focusButton = false) {
    const slide = slides[current];
    const button = slide?.querySelector('.diagram-zoom');
    if (!button) return;
    if (enabled) {
      // A direct request to inspect an illustration should expose its controls,
      // including when the narrator is still introducing the page.
      const targets = [...slide.querySelectorAll('.path-stop, .rate-group, [data-ward-step], .bridge-panel:not([hidden]) .bridge-practice')];
      if (targets.some(el => el.closest('[data-build-state="pending"]'))) {
        document.dispatchEvent(new CustomEvent('brief:inspect-diagram', {detail:{targets}}));
      }
    }
    slide.classList.toggle('diagram-focused', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? '返回全页' : '放大图解';
    button.title = enabled ? '返回全页（Z 或 Esc）' : '放大图解（Z）';
    stage.scrollTop = 0;
    if (focusButton) button.focus({preventScroll:true});
  }

  function renderVoice() {
    root.classList.toggle('voice-enabled', voiceEnabled);
    byId('voice-label').textContent = voiceEnabled ? '讲解开' : '讲解关';
    for (const button of commands('voice')) {
      button.setAttribute('aria-pressed', String(voiceEnabled));
      button.title = voiceEnabled ? '关闭男声讲解' : '开启男声讲解';
    }
    const prompts = {
      blocked: '点击开始有声讲解',
      failed: '讲解未能播放，点击重试',
      paused: '继续本页讲解',
      ended: '重听本页讲解'
    };
    voicePrompt.hidden = !voiceEnabled || !prompts[voiceState] || Boolean(openDialog());
    if (!voicePrompt.hidden) voicePromptLabel.textContent = prompts[voiceState];
  }

  function updateProgress() {
    const fraction = audio.duration > 0 ? audio.currentTime / audio.duration : 0;
    root.style.setProperty('--voice-progress', String(Math.min(1, fraction)));
  }

  function stopVoice() {
    // An older play() rejection must never affect a newly selected slide.
    playRequest++;
    audio.pause();
    syncSpokenCue();
  }

  function seekNarration(seconds) {
    pendingNarrationTime = Math.max(0, seconds);
    if (loadedPage === current && audio.readyState >= 1) {
      audio.currentTime = Math.min(pendingNarrationTime, Number.isFinite(audio.duration) ? audio.duration : Infinity);
      pendingNarrationTime = null;
    }
  }

  function playbackFailed(blocked) {
    voiceState = blocked ? 'blocked' : 'failed';
    if (!blocked) {
      playing = false;
      updateTimer();
    }
    renderVoice();
  }

  function playVoice({restartEnded = false} = {}) {
    if (!voiceEnabled || current < 0 || document.hidden || openDialog() || voiceState === 'paused') return;
    if (loadedPage !== current || voiceState === 'failed') {
      // Reuse the page's object URL. A decoder can still read an earlier URL after
      // navigation; the document owns these recordings until the browser unloads it.
      try {
        if (!trackUrls.has(current)) {
          const source = slides[current].querySelector('template.narration')?.content.textContent.trim();
          if (!source) return playbackFailed(false);
          const binary = atob(source.slice(source.indexOf(',') + 1));
          const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
          trackUrls.set(current, URL.createObjectURL(new Blob([bytes], {type:'audio/mpeg'})));
        }
        audio.src = trackUrls.get(current);
      } catch {
        return playbackFailed(false);
      }
      loadedPage = current;
    } else if (audio.ended) {
      if (!restartEnded) return;
      audio.currentTime = 0;
      reveal.follow(0, 'entry', true);
    } else if (!audio.paused) {
      return;
    }
    const request = ++playRequest;
    voiceState = 'ready';
    renderVoice();
    audio.play().catch(error => {
      if (request === playRequest) playbackFailed(error.name === 'NotAllowedError');
    });
  }

  function silentTime() {
    return Math.min(silentClock.duration, silentClock.offset +
      (performance.now() - silentClock.started) * silentClock.duration / durationMs);
  }
  function stopSilentClock() {
    clearTimeout(timer);
    if (!silentClock) return;
    const time = silentTime();
    silentClock = null;
    reveal.follow(time, 'silent');
  }
  function tickSilent() {
    if (!silentClock) return;
    const time = silentTime(), duration = silentClock.duration;
    reveal.follow(time, 'silent');
    if (time >= duration - .012) {
      silentClock = null;
      if (position() < chapterOrder.length - 1) showPage(adjacent(1));
      else {playing = false;updateTimer();}
      return;
    }
    const next = Math.min(reveal.nextCue, duration);
    timer = setTimeout(tickSilent, Math.max(16, (next - time) * durationMs / duration));
  }
  function updateTimer() {
    stopSilentClock();
    root.classList.remove('is-playing');
    if (playing) {
      // Silent playback has a reading timer; narrated playback advances on ended.
      if (!voiceEnabled) {
        if (progress) void progress.offsetWidth;
        const duration = Number(slides[current].querySelector('.narration').dataset.duration);
        silentClock = {started:performance.now(), offset:reveal.time, duration};
        tickSilent();
      }
      root.classList.add('is-playing');
    }
    byId('auto-label').textContent = playing ? '暂停播放' : '自动播放';
    for (const button of commands('auto')) {
      button.setAttribute('aria-pressed', String(playing));
      button.title = playing ? '暂停自动播放' : position() === chapterOrder.length - 1 ? '从头自动播放' : '从当前页自动播放';
    }
  }

  function interruptPlayback() {
    playing = false;
    stopVoice();
    updateTimer();
  }

  document.addEventListener('brief:inspect-diagram', event => {
    if (voiceEnabled) voiceState = 'paused';
    interruptPlayback();
    const {targets = [], time} = event.detail || {};
    reveal.inspect(targets, time);
    seekNarration(reveal.time);
    renderVoice();
  });

  function stepBuild(delta) {
    if (voiceEnabled) voiceState = 'paused';
    interruptPlayback();
    reveal.move(delta);
    seekNarration(reveal.time);
    renderVoice();
  }

  function toggleBuildAll() {
    if (reveal.isAll) {
      reveal.follow(reveal.time, 'entry', true);
      seekNarration(reveal.time);
      if (voiceEnabled) {voiceState = 'ready';playVoice({restartEnded:true});}
    } else {
      if (voiceEnabled) voiceState = 'paused';
      interruptPlayback();
      reveal.showAll();
    }
    renderVoice();
  }

  function toggleVoice() {
    stopSilentClock();
    voiceEnabled = !voiceEnabled;
    if (voiceEnabled) {
      reveal.follow(reveal.time, 'entry', true);
      seekNarration(reveal.time);
      if (voiceState === 'paused') voiceState = 'ready';
      playVoice({restartEnded:true});
    } else {
      stopVoice();
    }
    renderVoice();
    updateTimer();
  }

  function retryBlockedVoice() {
    if (voiceState === 'blocked') playVoice();
  }

  audio.addEventListener('loadedmetadata', () => {
    if (loadedPage !== current || pendingNarrationTime === null) return;
    seekNarration(pendingNarrationTime);
  });
  function syncRevealToAudio() {
    if (voiceEnabled && loadedPage === current && pendingNarrationTime === null && audio.readyState >= 1) {
      reveal.follow(audio.currentTime, 'voice');
    }
  }
  for (const type of ['playing', 'timeupdate', 'seeked', 'ended']) audio.addEventListener(type, syncRevealToAudio);
  audio.addEventListener('timeupdate', updateProgress);
  for (const type of ['playing','timeupdate','seeked','pause']) audio.addEventListener(type, syncSpokenCue);
  audio.addEventListener('error', () => {
    if (loadedPage === current && voiceEnabled && audio.error) playbackFailed(false);
  });
  audio.addEventListener('ended', () => {
    if (!audio.ended || loadedPage !== current || !voiceEnabled || document.hidden || openDialog()) return;
    syncSpokenCue();
    if (playing && position() < chapterOrder.length - 1) showPage(adjacent(1));
    else {
      voiceState = 'ended';
      playing = false;
      updateTimer();
      renderVoice();
    }
  });

  function showPage(index, focusHeading = false, requestedStep = null, requestedPolicy = '') {
    if (!Number.isInteger(index) || index < 0 || index >= slides.length) return;
    if (openDialog()) {
      dialogOpener = null;
      openDialog().close();
    }
    const focusWasOnSlide = slides[current]?.contains(document.activeElement);
    if (slides[current]?.classList.contains('diagram-focused')) setDiagramZoom(false);
    const previousReturn = slides[current]?.querySelector('.case-return');
    if (previousReturn) previousReturn.hidden = true;
    stopSilentClock();
    stopVoice();
    loadedPage = -1;
    voiceState = 'ready';
    root.style.setProperty('--voice-progress', '0');
    current = index;
    slides.forEach((slide, offset) => {
      slide.hidden = offset !== current;
      slide.classList.toggle('is-current', offset === current);
    });
    const active = slides[current];
    const step = Number.isInteger(requestedStep) && active.querySelector('[data-path-step="' + requestedStep + '"]');
    if (step) active.dataset.entryStep = String(requestedStep);
    else delete active.dataset.entryStep;
    reveal.enter(active);
    const policy = requestedPolicy && active.querySelector('#bridge-tab-' + CSS.escape(requestedPolicy));
    if (policy) active.dataset.entryPolicy = requestedPolicy;
    else delete active.dataset.entryPolicy;
    const entryTime = step ? Math.max(Number(step.dataset.cue), reveal.cueFor(step))
      : policy ? reveal.cueFor(policy) : 0;
    pendingNarrationTime = entryTime;
    if (step || policy) reveal.follow(entryTime, 'entry', true);
    active.scrollTop = 0;
    stage.scrollTop = 0;
    window.scrollTo(0, 0);
    slideName.textContent = active.dataset.name || '';
    byId('current-page').textContent = pageNumber(position() + 1);
    for (const button of commands('prev')) button.disabled = position() === 0;
    for (const button of commands('next')) button.disabled = position() === chapterOrder.length - 1;
    for (const button of document.querySelectorAll('[data-slide]')) {
      if (Number(button.dataset.slide) === current + 1) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    const hash = '#' + (current + 1) + (step ? '/' + (requestedStep + 1) : '');
    if (location.hash !== hash) {
      try { history.replaceState(null, '', hash); }
      catch { location.hash = hash; }
    }
    document.dispatchEvent(new CustomEvent('brief:case-entry'));
    if (step || policy) reveal.keepBeatVisible();
    updateTimer();
    renderVoice();
    playVoice();
    if (focusHeading || focusWasOnSlide || document.activeElement?.disabled) focusSlide();
  }

  function toggleAuto() {
    if (playing) {
      if (voiceEnabled) voiceState = 'paused';
      interruptPlayback();
      renderVoice();
      return;
    }
    if (openDialog() || document.hidden) return;
    if (position() === chapterOrder.length - 1) showPage(chapterOrder[0]);
    playing = true;
    reveal.follow(reveal.time, 'resume', true);
    if (voiceEnabled && audio.paused && !audio.ended) seekNarration(reveal.time);
    if (voiceState === 'paused') voiceState = 'ready';
    updateTimer();
    playVoice({restartEnded:true});
  }

  function showDialog(name, control) {
    interruptPlayback();
    if (!openDialog()) dialogOpener = control;
    const sourceId = control.dataset.sourceId;
    const dialog = name === 'sources' ? byId('source-dialog') : byId('index-dialog');
    if (name === 'sources') {
      const content = byId('source-body');
      const reading = control.hasAttribute('data-reading') && slides[current].querySelector('template.reading');
      const sources = reading || slides[current].querySelector('template.sources');
      const focused = sources?.hasAttribute('data-focused-records') && sourceId
        ? sources.content.querySelector('[data-record-id="' + CSS.escape(sourceId) + '"]')
        : null;
      if (!reading && dialog.open && (focused || content.hasAttribute('data-reading-view')) && content.contains(control)) {
        const nodes = document.createDocumentFragment();
        readingHistory.push({nodes, trigger:control, top:dialog.scrollTop, title:byId('source-title').textContent,
          reading:content.hasAttribute('data-reading-view')});
        nodes.append(...content.childNodes);
      } else {
        readingHistory.length = 0;
      }
      readingBack.hidden = !readingHistory.length;
      readingBack.textContent = focused ? '返回上层' : slides[current] === gallery ? '返回对照' : '返回解读';
      content.toggleAttribute('data-reading-view', Boolean(reading));
      byId('source-title').textContent = reading ? reading.dataset.title : focused ? '材料详览' : '本页出处';
      content.replaceChildren();
      if (sources) content.appendChild((focused || sources.content).cloneNode(true));
      for (const link of content.querySelectorAll('a[href]')) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    }
    if (!dialog.open) dialog.showModal();
    renderVoice();
    const item = sourceId && dialog.querySelector('[data-record-id="'+CSS.escape(sourceId)+'"]');
    if (item) {
      item.tabIndex = -1;
      item.focus({preventScroll:true});
      if (slides[current].querySelector('template.sources[data-focused-records]')) dialog.scrollTop = 0;
      else item.scrollIntoView({block:'start'});
    } else {
      dialog.scrollTop = 0;
      dialog.querySelector('[data-cmd="close"]')?.focus({preventScroll:true});
    }
  }

  function restoreReading() {
    if (!readingHistory.length) return;
    const {nodes,trigger,top,title,reading} = readingHistory.pop();
    readingBack.hidden = !readingHistory.length;
    byId('source-title').textContent = title;
    const content = byId('source-body');
    content.toggleAttribute('data-reading-view', reading);
    content.replaceChildren(nodes);
    trigger.focus({preventScroll:true});
    byId('source-dialog').scrollTop = top;
  }

  function updateFullscreen() {
    const immersive = Boolean(document.fullscreenElement) || immersiveFallback;
    root.classList.toggle('is-immersive', immersive);
    byId('full-label').textContent = immersive ? '退出全屏' : '全屏';
    for (const button of commands('full')) button.setAttribute('aria-pressed', String(immersive));
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else if (immersiveFallback) {
      immersiveFallback = false;
    } else {
      try { await root.requestFullscreen(); }
      catch { immersiveFallback = true; }
    }
    updateFullscreen();
  }

  document.addEventListener('click', event => {
    const control = event.target.closest('button,[data-slide],[data-cmd]');
    if (!control) {
      if (!event.target.closest('label,input')) retryBlockedVoice();
      return;
    }
    if (control.disabled) return;
    if (control.hasAttribute('data-slide')) {
      event.preventDefault();
      const mapPage = current + 1;
      const policy = control.closest('.policy-bridge')?.querySelector('[role="tabpanel"]:not([hidden]) [data-source-id]')?.dataset.sourceId;
      const entryStep = control.hasAttribute('data-entry-step') ? Number(control.dataset.entryStep) : null;
      showPage(Number(control.dataset.slide) - 1, true, entryStep, control.dataset.bridgeEntry);
      if (policy) {
        const back = slides[current].querySelector('.case-return');
        if (back) {
          back.dataset.slide = String(mapPage);
          back.dataset.bridgeEntry = policy;
          back.hidden = false;
        }
      }
      return;
    }
    if (control.hasAttribute('data-build-prev')) {stepBuild(-1);return;}
    if (control.hasAttribute('data-build-next')) {stepBuild(1);return;}
    if (control.hasAttribute('data-build-all')) {toggleBuildAll();return;}
    switch (control.dataset.cmd) {
      case 'prev': showPage(adjacent(-1)); break;
      case 'next': showPage(adjacent(1)); break;
      case 'auto': toggleAuto(); break;
      case 'voice': toggleVoice(); break;
      case 'zoom-diagram':
        setDiagramZoom(!slides[current].classList.contains('diagram-focused'));
        break;
      case 'start-voice':
        reveal.follow(audio.ended ? 0 : reveal.time, 'resume', true);
        if (!audio.ended) seekNarration(reveal.time);
        if (voiceState === 'paused') voiceState = 'ready';
        playVoice({restartEnded:true});
        break;
      case 'full': retryBlockedVoice(); toggleFullscreen(); break;
      case 'index': case 'sources': showDialog(control.dataset.cmd, control); break;
      case 'reading-back': restoreReading(); break;
      case 'close': openDialog()?.close(); break;
    }
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || openDialog()) return;
    if (event.key === 'Escape' && slides[current].classList.contains('diagram-focused')) {
      event.preventDefault();
      setDiagramZoom(false, true);
      return;
    }
    if (event.target.closest('input,select,textarea,[contenteditable="true"]')) return;
    switch (event.key) {
      case '[': case ']':
        event.preventDefault();
        if (!event.repeat) stepBuild(event.key === '[' ? -1 : 1);
        break;
      case 'z': case 'Z':
        if (!event.repeat && slides[current].querySelector('.diagram-zoom')) {
          event.preventDefault();
          setDiagramZoom(!slides[current].classList.contains('diagram-focused'), true);
        }
        break;
      case 'ArrowLeft': case 'PageUp': event.preventDefault(); showPage(adjacent(-1), true); break;
      case 'ArrowRight': case 'PageDown': event.preventDefault(); showPage(adjacent(1), true); break;
      case 'Home': event.preventDefault(); if (position() !== 0) showPage(chapterOrder[0], true); break;
      case 'End': event.preventDefault(); if (position() !== chapterOrder.length - 1) showPage(chapterOrder.at(-1), true); break;
      case ' ':
        if (event.target.closest('button,a,summary,[role="button"]')) return;
        event.preventDefault();
        if (!event.repeat) toggleAuto();
        break;
      case 'Escape':
        if (voiceEnabled && !audio.paused) voiceState = 'paused';
        interruptPlayback();
        renderVoice();
        if (immersiveFallback) { immersiveFallback = false; updateFullscreen(); }
        break;
      default:
        if (!event.target.closest('button,a')) retryBlockedVoice();
    }
  });

  // Let wide tables, interactive controls and vertical reading scroll naturally.
  stage.addEventListener('touchstart', event => {
    touchStart = null;
    if (event.touches.length !== 1 || event.target.closest('button,a,summary,input,select,textarea,table')) return;
    for (let node = event.target; node && node !== stage; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return;
    }
    const point = event.touches[0];
    touchStart = {x:point.clientX, y:point.clientY};
  }, {passive:true});
  stage.addEventListener('touchend', event => {
    if (!touchStart) return;
    const {x,y} = touchStart;
    touchStart = null;
    if (event.touches.length || event.changedTouches.length !== 1) return;
    const point = event.changedTouches[0];
    const dx = point.clientX - x;
    if (Math.abs(dx) >= 64 && Math.abs(dx) > Math.abs(point.clientY-y) * 1.8) {
      showPage(adjacent(dx < 0 ? 1 : -1));
    }
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touchStart = null; }, {passive:true});

  document.addEventListener('fullscreenchange', updateFullscreen);
  function resumeVisiblePage() {
    renderVoice();
    if (voiceState !== 'failed') playVoice();
  }
  for (const dialog of dialogs) dialog.addEventListener('close', () => {
    if (dialog.id === 'source-dialog' && !dialog.open) {
      readingHistory.length = 0;
      readingBack.hidden = true;
    }
    if (!openDialog()) {
      if (dialogOpener?.isConnected && dialogOpener.getClientRects().length) dialogOpener.focus({preventScroll:true});
      dialogOpener = null;
    }
    resumeVisiblePage();
  });
  stage.addEventListener('change', event => {
    if (event.target.matches('[name="opportunity"]')) document.dispatchEvent(new CustomEvent('brief:inspect-diagram'));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) interruptPlayback();
    else resumeVisiblePage();
  });
  window.addEventListener('pagehide', interruptPlayback);
  window.addEventListener('pageshow', event => {
    if (event.persisted) resumeVisiblePage();
  });
  function navigateFromLocation() {
    const {index, step} = readLocation();
    showPage(index, false, step);
  }
  window.addEventListener('hashchange', navigateFromLocation);
  updateFullscreen();
  navigateFromLocation();
})();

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
  let pendingNarrationTime = 0;
  const trackUrls = new Map();
  let playRequest = 0;
  const dialogs = [byId('index-dialog'), byId('source-dialog')];
  const openDialog = () => dialogs.find(dialog => dialog?.open);
  let current = -1;
  let playing = false;
  let timer = 0;
  let immersiveFallback = false;
  let touchStart = null;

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
      paused: '继续本页讲解'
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

  function updateTimer() {
    clearTimeout(timer);
    root.classList.remove('is-playing');
    if (playing) {
      // Silent playback has a reading timer; narrated playback advances on ended.
      if (!voiceEnabled) {
        if (progress) void progress.offsetWidth;
        timer = setTimeout(() => showPage(current + 1), durationMs);
      }
      root.classList.add('is-playing');
    }
    byId('auto-label').textContent = playing ? '暂停播放' : '自动播放';
    for (const button of commands('auto')) {
      button.setAttribute('aria-pressed', String(playing));
      button.title = playing ? '暂停自动播放' : current === slides.length - 1 ? '从头自动播放' : '从当前页自动播放';
    }
  }

  function interruptPlayback() {
    playing = false;
    stopVoice();
    updateTimer();
  }

  document.addEventListener('brief:inspect-diagram', () => {
    if (voiceEnabled) voiceState = 'paused';
    interruptPlayback();
    renderVoice();
  });

  function toggleVoice() {
    voiceEnabled = !voiceEnabled;
    if (voiceEnabled) {
      if (voiceState === 'paused') voiceState = 'ready';
      playVoice({restartEnded:true});
    } else {
      stopVoice();
      if (current === slides.length - 1) playing = false;
    }
    renderVoice();
    updateTimer();
  }

  function retryBlockedVoice() {
    if (voiceState === 'blocked') playVoice();
  }

  audio.addEventListener('loadedmetadata', () => {
    if (loadedPage !== current || !pendingNarrationTime) return;
    audio.currentTime = pendingNarrationTime;
    pendingNarrationTime = 0;
  });
  audio.addEventListener('timeupdate', updateProgress);
  audio.addEventListener('error', () => {
    if (loadedPage === current && voiceEnabled && audio.error) playbackFailed(false);
  });
  audio.addEventListener('ended', () => {
    if (!audio.ended || loadedPage !== current || !voiceEnabled || !playing || document.hidden || openDialog()) return;
    if (current < slides.length - 1) showPage(current + 1);
    else {
      playing = false;
      updateTimer();
    }
  });

  function showPage(index, focusHeading = false, requestedStep = null) {
    if (!Number.isInteger(index) || index < 0 || index >= slides.length) return;
    if (openDialog()) openDialog().close();
    const focusWasOnSlide = slides[current]?.contains(document.activeElement);
    if (slides[current]?.classList.contains('diagram-focused')) setDiagramZoom(false);
    const previousReturn = slides[current]?.querySelector('.case-return');
    if (previousReturn) previousReturn.hidden = true;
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
    pendingNarrationTime = step ? Number(step.dataset.cue) : 0;
    active.scrollTop = 0;
    stage.scrollTop = 0;
    window.scrollTo(0, 0);
    slideName.textContent = active.dataset.name || '';
    byId('current-page').textContent = pageNumber(current + 1);
    for (const button of commands('prev')) button.disabled = current === 0;
    for (const button of commands('next')) button.disabled = current === slides.length - 1;
    for (const button of document.querySelectorAll('[data-slide]')) {
      if (Number(button.dataset.slide) === current + 1) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    const hash = '#' + (current + 1) + (step ? '/' + (requestedStep + 1) : '');
    if (location.hash !== hash) {
      try { history.replaceState(null, '', hash); }
      catch { location.hash = hash; }
    }
    if (current === slides.length - 1 && !voiceEnabled) playing = false;
    document.dispatchEvent(new CustomEvent('brief:case-entry'));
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
    if (current === slides.length - 1) showPage(0);
    playing = true;
    if (voiceState === 'paused') voiceState = 'ready';
    updateTimer();
    playVoice({restartEnded:true});
  }

  function showDialog(name, sourceId) {
    interruptPlayback();
    if (name === 'sources') {
      const content = byId('source-body');
      const sources = slides[current].querySelector('template.sources');
      content.replaceChildren();
      if (sources) content.appendChild(sources.content.cloneNode(true));
      for (const link of content.querySelectorAll('a[href]')) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    }
    const dialog = name === 'sources' ? byId('source-dialog') : byId('index-dialog');
    if (!dialog.open) dialog.showModal();
    renderVoice();
    const item = sourceId && dialog.querySelector('[data-record-id="'+CSS.escape(sourceId)+'"]');
    if (item) {
      item.tabIndex = -1;
      item.focus({preventScroll:true});
      item.scrollIntoView({block:'start'});
    } else {
      dialog.scrollTop = 0;
    }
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
      retryBlockedVoice();
      return;
    }
    if (control.disabled) return;
    if (control.hasAttribute('data-slide')) {
      event.preventDefault();
      const mapPage = current + 1;
      const policy = control.closest('.policy-bridge')?.querySelector('[role="tabpanel"]:not([hidden]) [data-source-id]')?.dataset.sourceId;
      const entryStep = control.hasAttribute('data-entry-step') ? Number(control.dataset.entryStep) : null;
      showPage(Number(control.dataset.slide) - 1, true, entryStep);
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
    switch (control.dataset.cmd) {
      case 'prev': showPage(current - 1); break;
      case 'next': showPage(current + 1); break;
      case 'auto': toggleAuto(); break;
      case 'voice': toggleVoice(); break;
      case 'zoom-diagram':
        setDiagramZoom(!slides[current].classList.contains('diagram-focused'));
        break;
      case 'start-voice':
        if (voiceState === 'paused') voiceState = 'ready';
        playVoice({restartEnded:true});
        break;
      case 'full': retryBlockedVoice(); toggleFullscreen(); break;
      case 'index': case 'sources': showDialog(control.dataset.cmd, control.dataset.sourceId); break;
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
      case 'z': case 'Z':
        if (!event.repeat && slides[current].querySelector('.diagram-zoom')) {
          event.preventDefault();
          setDiagramZoom(!slides[current].classList.contains('diagram-focused'), true);
        }
        break;
      case 'ArrowLeft': case 'PageUp': event.preventDefault(); showPage(current - 1); break;
      case 'ArrowRight': case 'PageDown': event.preventDefault(); showPage(current + 1); break;
      case 'Home': event.preventDefault(); showPage(0); break;
      case 'End': event.preventDefault(); showPage(slides.length - 1); break;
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
      showPage(current + (dx < 0 ? 1 : -1));
    }
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touchStart = null; }, {passive:true});

  document.addEventListener('fullscreenchange', updateFullscreen);
  function resumeVisiblePage() {
    renderVoice();
    if (voiceState !== 'failed') playVoice();
  }
  for (const dialog of dialogs) dialog.addEventListener('close', resumeVisiblePage);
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

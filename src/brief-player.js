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

  function pageFromHash() {
    const match = /^#([1-9]\d*)$/.exec(location.hash);
    return match && Number(match[1]) <= slides.length ? Number(match[1]) - 1 : 0;
  }

  function focusSlide() {
    const heading = slides[current].querySelector('h1,h2') || slides[current];
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }

  function updateTimer() {
    clearTimeout(timer);
    root.classList.remove('is-playing');
    if (playing) {
      // Restart the visual progress at the same time as the reading interval.
      if (progress) void progress.offsetWidth;
      root.classList.add('is-playing');
      timer = setTimeout(() => showPage(current + 1), durationMs);
    }
    byId('auto-label').textContent = playing ? '暂停播放' : '自动播放';
    for (const button of commands('auto')) {
      button.setAttribute('aria-pressed', String(playing));
      button.title = playing ? '暂停自动播放' : current === slides.length - 1 ? '从头自动播放' : '从当前页自动播放';
    }
  }

  function pause() {
    if (!playing) return;
    playing = false;
    updateTimer();
  }

  function showPage(index, focusHeading = false) {
    if (!Number.isInteger(index) || index < 0 || index >= slides.length) return;
    if (openDialog()) openDialog().close();
    const focusWasOnSlide = slides[current]?.contains(document.activeElement);
    current = index;
    slides.forEach((slide, offset) => {
      slide.hidden = offset !== current;
      slide.classList.toggle('is-current', offset === current);
    });
    const active = slides[current];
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
    const hash = '#' + (current + 1);
    if (location.hash !== hash) {
      try { history.replaceState(null, '', hash); }
      catch { location.hash = hash; }
    }
    if (current === slides.length - 1) playing = false;
    updateTimer();
    if (focusHeading || focusWasOnSlide || document.activeElement?.disabled) focusSlide();
  }

  function toggleAuto() {
    if (playing) return pause();
    if (current === slides.length - 1) showPage(0);
    if (slides.length === 1 || openDialog() || document.hidden) return;
    playing = true;
    updateTimer();
  }

  function showDialog(name, sourceId) {
    pause();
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
    if (!control || control.disabled) return;
    if (control.hasAttribute('data-slide')) {
      event.preventDefault();
      showPage(Number(control.dataset.slide) - 1, true);
      return;
    }
    switch (control.dataset.cmd) {
      case 'prev': showPage(current - 1); break;
      case 'next': showPage(current + 1); break;
      case 'auto': toggleAuto(); break;
      case 'full': toggleFullscreen(); break;
      case 'index': case 'sources': showDialog(control.dataset.cmd, control.dataset.sourceId); break;
      case 'close': openDialog()?.close(); break;
    }
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
        openDialog() || event.target.closest('input,select,textarea,[contenteditable="true"]')) return;
    switch (event.key) {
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
        pause();
        if (immersiveFallback) { immersiveFallback = false; updateFullscreen(); }
        break;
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  window.addEventListener('hashchange', () => {
    const index = pageFromHash();
    if (index !== current || location.hash !== '#' + (current + 1)) showPage(index);
  });
  updateFullscreen();
  showPage(pageFromHash());
})();

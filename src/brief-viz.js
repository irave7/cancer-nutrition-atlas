(() => {
  'use strict';

  const stage = document.getElementById('slides');
  const audio = document.getElementById('voice-track');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cueTimes = {
    'slide-home': [0, 9.2, 12.5],
    'slide-followup': [0, 12.6, 14.4],
    'slide-handoff': [0, 5.9, 8.6]
  };
  let diagram = null;
  let steps = [];
  let cues = [];
  let timer = 0;
  let manual = false;
  let arrivedSlide = null;
  let week = null;
  let weekStops = [];
  let weekStep = -1;

  function select(index) {
    diagram.dataset.current = String(index);
    steps.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    diagram.querySelector('.path-detail').textContent = steps[index].dataset.detail;
  }

  function stopSequence() {
    clearTimeout(timer);
    timer = 0;
    if (diagram) {
      const button = diagram.querySelector('[data-path-play]');
      button.textContent = diagram.dataset.current === '0' ? '演示流程' : '重播流程';
    }
  }

  function runSequence() {
    stopSequence();
    select(0);
    function next() {
      const index = Number(diagram.dataset.current) + 1;
      select(index);
      if (index < steps.length - 1) timer = setTimeout(next, 2200);
      else stopSequence();
    }
    diagram.querySelector('[data-path-play]').textContent = '暂停演示';
    timer = setTimeout(next, 2200);
  }

  function syncAudio() {
    if (!audio || audio.paused || manual || document.hidden) return;
    if (week) {
      const index = [7.7, 9, 12].filter(cue => audio.currentTime >= cue).length - 1;
      if (index !== weekStep) {
        weekStep = index;
        weekStops.forEach((stop, i) => stop.classList.toggle('week-active', i === index));
      }
    }
    if (!diagram) return;
    let next = 0;
    for (let i = 1; i < cues.length; i++) {
      if (audio.currentTime >= cues[i]) next = i;
    }
    if (Number(diagram.dataset.current) !== next) select(next);
  }

  function inspect() {
    manual = true;
    document.dispatchEvent(new CustomEvent('brief:inspect-diagram'));
    diagram.querySelector('.path-detail').setAttribute('aria-live', 'polite');
  }

  function enterSlide() {
    const current = stage.querySelector('.slide.is-current:not([hidden])');
    if (current === arrivedSlide) return;
    stopSequence();
    arrivedSlide = current;
    manual = false;
    week = current?.querySelector('.week-rail') || null;
    weekStep = -1;
    weekStops = week ? Array.from(week.children) : [];
    weekStops.forEach(stop => stop.classList.remove('week-active'));
    diagram = current?.querySelector('.path-demo') || null;
    if (!diagram) return;
    steps = Array.from(diagram.querySelectorAll('[data-path-step]'));
    cues = Object.entries(cueTimes).find(([name]) => current.classList.contains(name))[1];
    diagram.querySelector('.path-detail').setAttribute('aria-live', 'off');
    select(0);
    stopSequence();
    if (!document.documentElement.classList.contains('voice-enabled') && !motion.matches && !document.hidden) runSequence();
  }

  function resumeAudio() {
    if (!diagram) return;
    manual = false;
    stopSequence();
    diagram.querySelector('.path-detail').setAttribute('aria-live', 'off');
    syncAudio();
  }

  stage.addEventListener('click', event => {
    const button = event.target.closest('[data-path-step],[data-path-play]');
    if (!diagram || !button || !diagram.contains(button)) return;
    inspect();
    if (button.hasAttribute('data-path-step')) {
      stopSequence();
      select(Number(button.dataset.pathStep));
      stopSequence();
    } else if (timer) {
      stopSequence();
    } else {
      runSequence();
    }
  });

  // The player owns navigation and the voice preference, including mobile swipe
  // and deep links. Observe its visible slide instead of maintaining a second index.
  const slides = new MutationObserver(enterSlide);
  for (const slide of stage.querySelectorAll(':scope > .slide')) {
    slides.observe(slide, {attributes: true, attributeFilter: ['hidden']});
  }
  const dialogs = new MutationObserver(() => {
    if (document.querySelector('dialog[open]')) stopSequence();
  });
  for (const dialog of document.querySelectorAll('dialog')) dialogs.observe(dialog, {attributes:true, attributeFilter:['open']});
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSequence(); });
  motion.addEventListener('change', event => { if (event.matches) stopSequence(); });
  audio?.addEventListener('playing', resumeAudio);
  audio?.addEventListener('timeupdate', syncAudio);
  audio?.addEventListener('seeked', syncAudio);
  enterSlide();
})();

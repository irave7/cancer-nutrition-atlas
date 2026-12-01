(() => {
  'use strict';

  const stage = document.getElementById('slides');
  const audio = document.getElementById('voice-track');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const matrix = stage.querySelector('.evidence-matrix');
  const chart = stage.querySelector('.rate-chart');
  let diagram = null;
  let steps = [];
  let cues = [];
  let timer = 0;
  let sequencePaused = false;
  let manual = false;
  let arrivedSlide = null;
  let week = null;
  let weekStops = [];
  let weekStep = -1;
  let viewedYear = 'both';

  function filterCases(value) {
    for (const button of matrix.querySelectorAll('[data-stage-filter]')) {
      button.setAttribute('aria-pressed', String(button.dataset.stageFilter === value));
    }
    matrix.toggleAttribute('data-filtered', value !== '-1');
    for (const row of matrix.querySelectorAll('.evidence-row')) {
      row.hidden = value !== '-1' && row.dataset.stage !== value;
      if (value === '-1') row.removeAttribute('aria-describedby');
      else row.setAttribute('aria-describedby', row.querySelector('.matrix-proof').id);
    }
  }

  function showFullComparison() {
    if (arrivedSlide?.contains(matrix)) filterCases('-1');
    if (arrivedSlide?.contains(chart)) {
      chart.querySelector('[value="both"]').checked = true;
      viewedYear = 'both';
    }
  }

  matrix.addEventListener('click', event => {
    const filter = event.target.closest('[data-stage-filter]');
    if (!filter || filter.getAttribute('aria-pressed') === 'true') return;
    document.dispatchEvent(new CustomEvent('brief:inspect-diagram'));
    filterCases(filter.dataset.stageFilter);
  });

  chart.addEventListener('change', event => {
    const input = event.target.closest('[name="chart-period"]');
    if (!input) return;
    const nextYear = input.value;
    document.dispatchEvent(new CustomEvent('brief:inspect-diagram'));
    if (!motion.matches && nextYear !== 'both') {
      for (const group of chart.querySelectorAll('.rate-group')) {
        const bar = group.querySelector('[data-year="' + nextYear + '"] .rate-track i');
        const previous = group.querySelector('[data-year="' + viewedYear + '"] .rate-track i');
        const start = previous?.style.getPropertyValue('--value') || '0%';
        const end = bar.style.getPropertyValue('--value');
        bar.getAnimations().forEach(animation => animation.cancel());
        bar.animate([{width:start}, {width:end}], {duration:580, easing:'cubic-bezier(.22,.68,.28,1)'});
      }
    }
    viewedYear = nextYear;
  });

  function select(index) {
    diagram.dataset.current = String(index);
    steps.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    diagram.querySelector('.path-detail').textContent = steps[index].dataset.detail;
  }

  function stopSequence() {
    clearTimeout(timer);
    timer = 0;
    sequencePaused = false;
    if (diagram) {
      const button = diagram.querySelector('[data-path-play]');
      button.textContent = diagram.dataset.current === '0' ? '演示流程' : '重播流程';
    }
  }

  function runSequence(resume = false) {
    const start = resume ? Number(diagram.dataset.current) : 0;
    stopSequence();
    select(start);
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
    showFullComparison();
    manual = false;
    week = current?.querySelector('.week-rail') || null;
    weekStep = -1;
    weekStops = week ? Array.from(week.children) : [];
    weekStops.forEach(stop => stop.classList.remove('week-active'));
    diagram = current?.querySelector('.path-demo') || null;
    if (!diagram) return;
    steps = Array.from(diagram.querySelectorAll('[data-path-step]'));
    cues = steps.map(button => Number(button.dataset.cue));
    diagram.querySelector('.path-detail').setAttribute('aria-live', 'off');
    const entry = Number(current.dataset.entryStep || 0);
    select(entry);
    stopSequence();
    if (!current.hasAttribute('data-entry-step') && !document.documentElement.classList.contains('voice-enabled') && !motion.matches && !document.hidden) runSequence();
  }

  function resumeAudio() {
    showFullComparison();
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
      const step = Number(button.dataset.pathStep);
      select(step);
      try {
        history.replaceState(null, '', '#' + Number(document.getElementById('current-page').textContent) + '/' + (step + 1));
      } catch { /* Some local file viewers disallow history updates. */ }
      stopSequence();
    } else if (timer) {
      stopSequence();
      sequencePaused = true;
      diagram.querySelector('[data-path-play]').textContent = '继续演示';
    } else {
      runSequence(sequencePaused);
    }
  });

  // The player owns navigation and the voice preference, including mobile swipe
  // and deep links. Observe its visible slide instead of maintaining a second index.
  document.addEventListener('brief:case-entry', () => {
    if (!arrivedSlide || arrivedSlide.hidden || !diagram) return;
    stopSequence();
    manual = false;
    select(Number(arrivedSlide.dataset.entryStep || 0));
  });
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

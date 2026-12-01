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
  const wardCues = [7.68, 9.02, 10.32];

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
    if (!filter) return;
    const rows = [...matrix.querySelectorAll('.evidence-row')].filter(row =>
      filter.dataset.stageFilter === '-1' || row.dataset.stage === filter.dataset.stageFilter);
    if (filter.getAttribute('aria-pressed') === 'true' && rows.every(row => !row.closest('[inert]'))) return;
    document.dispatchEvent(new CustomEvent('brief:inspect-diagram', {detail:{targets:rows}}));
    filterCases(filter.dataset.stageFilter);
  });

  chart.addEventListener('change', event => {
    const input = event.target.closest('[name="chart-period"]');
    if (!input) return;
    const nextYear = input.value;
    document.dispatchEvent(new CustomEvent('brief:inspect-diagram', {detail:{targets:[...chart.querySelectorAll('.rate-group')]}}));
    animateYears(viewedYear, nextYear);
    viewedYear = nextYear;
  });

  function animateYears(from, to) {
    if (motion.matches) return;
    // Compare measured endpoints instead of sweeping each recorded value up from zero.
    for (const group of chart.querySelectorAll('.rate-group')) {
      const targetYear = to === 'both' ? '2024' : to;
      const startYear = from === 'both' ? (targetYear === '2024' ? '2021' : '2024') : from;
      const startBar = group.querySelector('[data-year="' + startYear + '"] .rate-track i');
      const endBar = group.querySelector('[data-year="' + targetYear + '"] .rate-track i');
      const live = getComputedStyle(startBar).transform;
      const start = live === 'none' ? parseFloat(startBar.style.getPropertyValue('--value')) / 100 : new DOMMatrix(live).a;
      const end = parseFloat(endBar.style.getPropertyValue('--value')) / 100;
      for (const bar of group.querySelectorAll('.rate-track i')) bar.getAnimations().forEach(animation => animation.cancel());
      if (Math.abs(start - end) > .0001)
        endBar.animate([{transform:'scaleX(' + start + ')'}, {transform:'scaleX(' + end + ')'}],
          {duration:480, easing:'cubic-bezier(.23,1,.32,1)'});
    }
  }

  function selectWard(index, conditionOnly = false) {
    if (!week) return;
    if (index !== weekStep) {
      weekStep = index;
      for (const [i, stop] of weekStops.entries()) {
        stop.classList.toggle('week-active', i === index);
        stop.querySelector('[data-ward-step]')?.setAttribute('aria-pressed', String(i === index));
      }
    }
    const detail = arrivedSlide.querySelector('.week-detail');
    const text = conditionOnly ? '风险持续，或原有营养干预效果仍需改善。' : weekStops[index].querySelector('[data-ward-step]')?.dataset.detail;
    if (detail && text && detail.textContent !== text) detail.textContent = text;
  }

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
      inspect([steps[index]], cues[index]);
      select(index);
      if (index < steps.length - 1) timer = setTimeout(next, 2200);
      else stopSequence();
    }
    diagram.querySelector('[data-path-play]').textContent = '暂停演示';
    timer = setTimeout(next, 2200);
  }

  function showTime(time) {
    if (week) {
      const index = Math.max(0, wardCues.filter(cue => time + .015 >= cue).length - 1);
      const actionTime = Number(weekStops[index].querySelector('[data-ward-step]').dataset.cue);
      selectWard(index, index === 2 && time + .015 < actionTime);
    }
    if (!diagram) return;
    let next = 0;
    for (let i = 1; i < cues.length; i++) {
      if (time + .015 >= cues[i]) next = i;
    }
    if (Number(diagram.dataset.current) !== next) select(next);
  }

  function syncAudio() {
    if (audio && !audio.paused && !manual && !document.hidden) showTime(audio.currentTime);
  }

  function inspect(targets, time) {
    manual = true;
    document.dispatchEvent(new CustomEvent('brief:inspect-diagram', {detail:{targets,time}}));
    diagram.querySelector('.path-detail').setAttribute('aria-live', 'polite');
  }

  function enterSlide(force = false) {
    const current = stage.querySelector('.slide.is-current:not([hidden])');
    if (!force && current === arrivedSlide) return;
    stopSequence();
    arrivedSlide = current;
    showFullComparison();
    if (current?.contains(chart)) animateYears('2021', 'both');
    manual = false;
    week = current?.querySelector('.week-rail') || null;
    weekStep = -1;
    weekStops = week ? Array.from(week.children) : [];
    const weekDetail = current?.querySelector('.week-detail');
    if (weekDetail) weekDetail.setAttribute('aria-live', 'off');
    if (week) selectWard(0);
    diagram = current?.querySelector('.path-demo') || null;
    if (!diagram) return;
    steps = Array.from(diagram.querySelectorAll('[data-path-step]'));
    cues = steps.map(button => Number(button.dataset.cue));
    diagram.querySelector('.path-detail').setAttribute('aria-live', 'off');
    showTime(Number(current.dataset.revealTime || 0));
    stopSequence();
  }

  function resumeAudio() {
    showFullComparison();
    manual = false;
    if (week) {
      arrivedSlide.querySelector('.week-detail')?.setAttribute('aria-live', 'off');
      syncAudio();
    }
    if (!diagram) return;
    stopSequence();
    diagram.querySelector('.path-detail').setAttribute('aria-live', 'off');
    syncAudio();
  }

  stage.addEventListener('click', event => {
    const wardStep = event.target.closest('[data-ward-step]');
    if (week && wardStep && week.contains(wardStep)) {
      const index = Number(wardStep.dataset.wardStep);
      manual = true;
      document.dispatchEvent(new CustomEvent('brief:inspect-diagram', {detail:{targets:[wardStep, ...wardStep.children],time:Number(wardStep.dataset.cue)}}));
      arrivedSlide.querySelector('.week-detail')?.setAttribute('aria-live', 'polite');
      selectWard(index);
      return;
    }
    const button = event.target.closest('[data-path-step],[data-path-play]');
    if (!diagram || !button || !diagram.contains(button)) return;
    if (button.hasAttribute('data-path-step')) {
      stopSequence();
      const step = Number(button.dataset.pathStep);
      inspect([button], cues[step]);
      select(step);
      try {
        history.replaceState(null, '', '#' + Number(document.getElementById('current-page').textContent) + '/' + (step + 1));
      } catch { /* Some local file viewers disallow history updates. */ }
      stopSequence();
    } else if (timer) {
      inspect([button], cues[Number(diagram.dataset.current)]);
      stopSequence();
      sequencePaused = true;
      diagram.querySelector('[data-path-play]').textContent = '继续演示';
    } else {
      const start = sequencePaused ? Number(diagram.dataset.current) : 0;
      inspect([steps[start]], cues[start]);
      runSequence(sequencePaused);
    }
  });

  // The player owns navigation and the voice preference, including mobile swipe
  // and deep links. Observe its visible slide instead of maintaining a second index.
  document.addEventListener('brief:case-entry', () => enterSlide(true));
  document.addEventListener('brief:reveal-sync', ({detail}) => {
    if (detail.slide !== arrivedSlide || !['manual','silent','entry','resume'].includes(detail.reason)) return;
    stopSequence();
    manual = detail.reason === 'manual';
    showTime(detail.time);
  });
  const slides = new MutationObserver(() => enterSlide());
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

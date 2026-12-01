// The spoken timeline, the silent timer and the presenter's controls share one set of cues.
function createBriefReveal() {
  let slide, cues = [0], layers = [], beat = -1, time = 0, mode = 'follow';
  const stage = document.getElementById('slides');
  const compact = matchMedia('(max-width:760px), (max-height:530px) and (max-width:1024px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  function indexAt(seconds) {
    return Math.max(0, cues.findLastIndex(cue => cue <= seconds + .015));
  }
  function setMode(value) {
    mode = value;
    slide.dataset.revealMode = value;
  }
  function keepBeatVisible() {
    if (!compact.matches || stage.scrollHeight <= stage.clientHeight + 2) return;
    const view = stage.getBoundingClientRect();
    const toolbar = slide.querySelector('.reveal-controls');
    const bar = toolbar?.getBoundingClientRect();
    const stickyHeight = toolbar && getComputedStyle(toolbar).position === 'sticky' ? bar.height : 0;
    const top = view.top + ((bar && bar.top <= view.top + 2) ? stickyHeight : 0) + 7;
    // A radio input can measure a single pixel. Its visible label is the real target.
    const newRects = layers.filter(([node, first]) =>
      first === beat && !node.closest('[inert],[hidden]') && !node.matches('input,i'))
      .map(([node]) => node.getBoundingClientRect()).filter(rect => rect.width > 3 && rect.height > 3);
    if (beat === 0 && !newRects.length) newRects.push(slide.querySelector('.slide-head').getBoundingClientRect());
    if (!newRects.length || newRects.some(rect => rect.bottom > top && rect.top < view.bottom - 7)) return;
    const target = newRects[0];
    stage.scrollTo({top:stage.scrollTop + target.top - view.top - stickyHeight - 12,
      behavior:reduced.matches ? 'instant' : 'smooth'});
  }
  function draw(index, reason, animate = true) {
    if (!slide) return;
    const previous = beat;
    beat = Math.min(cues.length - 1, Math.max(0, index));
    slide.dataset.reveal = String(beat);
    slide.dataset.revealTime = String(time);
    const focused = document.activeElement;
    let relocate = false;
    for (const [element, first, end] of layers) {
      const shown = first <= beat && beat < end;
      const entering = shown && element.dataset.buildState === 'pending';
      if (previous !== beat || reason === 'entry' || reason === 'all') {
        element.toggleAttribute('data-build-incoming', entering && animate && beat > previous);
      }
      element.dataset.buildState = shown ? 'shown' : 'pending';
      if (!shown && element.contains(focused)) relocate = true;
      element.inert = !shown;
    }
    if (relocate) slide.querySelector('[data-build-all]')?.focus({preventScroll:true});
    if (reason !== 'all' && reason !== 'inspect') {
      const choices = [...slide.querySelectorAll('[data-present-choice]')];
      const choice = choices.filter(input => Number(input.dataset.presentChoice) <= beat).pop() || choices[0];
      if (choice) choice.checked = true;
    }
    const control = attribute => slide.querySelector('[' + attribute + ']');
    const counter = control('data-build-status');
    if (counter) counter.textContent = (beat + 1) + ' / ' + cues.length;
    const prev = control('data-build-prev'), next = control('data-build-next'), all = control('data-build-all');
    if (prev) prev.disabled = beat === 0;
    if (next) next.disabled = beat === cues.length - 1;
    if (all) {
      all.setAttribute('aria-pressed', String(mode === 'all'));
      (all.querySelector('[data-build-all-label]') || all).textContent = mode === 'all' ? '返回逐步' : '看全页';
    }
    document.dispatchEvent(new CustomEvent('brief:reveal-sync', {detail:{slide, index:beat, time, reason}}));
    if (previous !== beat && ['voice','silent','manual'].includes(reason)) keepBeatVisible();
  }
  function enter(active) {
    slide = active;
    cues = (active.dataset.revealCues || '0').split(',').map(Number);
    layers = Array.from(active.querySelectorAll('[data-build]'), el =>
      [el, Number(el.dataset.build), el.hasAttribute('data-build-before') ? Number(el.dataset.buildBefore) : Infinity]);
    beat = -1;
    time = 0;
    setMode('follow');
    draw(0, 'entry', false);
  }
  function follow(seconds, reason, force = false) {
    if (!slide || !Number.isFinite(seconds)) return;
    if (!force && mode !== 'follow') return;
    time = Math.max(0, seconds);
    const index = indexAt(time);
    if (force || index !== beat) {
      setMode('follow');
      draw(index, reason, reason !== 'entry');
    }
  }
  function stepFor(target) {
    let first = 0;
    for (let el=target; el && el!==slide; el=el.parentElement) {
      if (el.hasAttribute('data-build')) first = Math.max(first, Number(el.dataset.build));
    }
    return Math.min(first, cues.length - 1);
  }
  function inspect(targets, seconds) {
    const necessary = Math.max(0, ...targets.filter(Boolean).map(stepFor));
    time = Number.isFinite(seconds) ? seconds : Math.max(time, cues[necessary]);
    if (mode !== 'all') {
      setMode('manual');
      draw(Math.max(beat, necessary), 'inspect');
    }
  }
  return {
    enter, follow, inspect, keepBeatVisible,
    cueFor:target => cues[stepFor(target)],
    move(delta) {
      const index = Math.max(0, Math.min(cues.length - 1, beat + delta));
      time = cues[index];
      setMode('manual');
      draw(index, 'manual');
    },
    showAll() {setMode('all');draw(cues.length - 1, 'all', false);},
    get isAll() {return mode === 'all';},
    get time() {return time;},
    get nextCue() {return cues.find(cue => cue > time + .016) ?? Infinity;}
  };
}

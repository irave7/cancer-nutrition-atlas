(() => {
  'use strict';
  const svgNS = 'http://www.w3.org/2000/svg';
  const audio = document.getElementById('voice-track');
  const compact = matchMedia('(max-width:760px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  // Measured against the spoken transitions in these two local recordings.
  const cues = {ward:[0,3.74,12.52],home:[0,11.68]};

  for (const bridge of document.querySelectorAll('.policy-bridge')) {
    const slide = bridge.closest('.slide');
    const graph = bridge.querySelector('.bridge-graph');
    const svg = graph.querySelector('svg');
    const tablist = bridge.querySelector('[role=tablist]');
    const tabs = Array.from(tablist.querySelectorAll('[role=tab]'));
    const panels = Array.from(bridge.querySelectorAll('[role=tabpanel]'));
    for (const [i, dot] of bridge.querySelectorAll('.bridge-sites i').entries()) {
      dot.style.setProperty('--site-index', i);
    }
    let current = 0;
    let manual = false;
    let frame = 0;
    let lastLayout = '';

    function element(name, attrs) {
      const node = document.createElementNS(svgNS, name);
      for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
      return node;
    }

    function draw(replay = false) {
      frame = 0;
      if (slide.hidden) return;
      const bounds = graph.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      svg.setAttribute('viewBox', '0 0 ' + bounds.width + ' ' + bounds.height);
      const tab = tabs[current].getBoundingClientRect();
      const mobile = compact.matches;
      const x1 = (mobile ? tab.left + tab.width / 2 : tab.right) - bounds.left;
      const y1 = (mobile ? tab.bottom : tab.top + tab.height / 2) - bounds.top;
      const visibleCards = [...panels[current].querySelectorAll('.bridge-practice')].filter(card =>
        !tabs[current].closest('[data-build-state="pending"]') && !card.closest('[data-build-state="pending"]'));
      const destinations = visibleCards.map(card => {
        const rect = card.getBoundingClientRect();
        return {x:rect.left - bounds.left, y:rect.top + rect.height / 2 - bounds.top};
      });
      const layout = JSON.stringify([mobile, current, bounds.width, bounds.height, x1, y1, destinations]);
      if (!replay && layout === lastLayout) return;
      lastLayout = layout;
      const strokes = [];
      for (const {x:x2, y:y2} of destinations) {
        // On desktop two examples share one stem before branching. The mobile
        // trunk stays in the gutter and meets the centre of each evidence card.
        const gap = x2 - x1;
        const fork = x1 + gap * .28;
        const mid = (fork + x2) / 2;
        const d = mobile
          ? 'M '+x1+' '+y1+' v 6 q 0 5 -5 5 H 14 q -5 0 -5 5 V '+(y2-5)+' q 0 5 5 5 H '+x2
          : 'M '+x1+' '+y1+' H '+fork+' C '+mid+' '+y1+' '+mid+' '+y2+' '+x2+' '+y2;
        const signal = element('circle', {class:'bridge-trace', cx:0, cy:0, r:4.6});
        signal.style.offsetPath = 'path("' + d + '")';
        strokes.push(element('path', {class:'bridge-wire-base', d}),
          element('path', {class:'bridge-wire', d, pathLength:1}),
          element('circle', {class:'bridge-port', cx:x2, cy:y2, r:3.6}), signal);
      }
      svg.replaceChildren(...strokes);
    }
    function queueDraw() {
      if (!frame && !slide.hidden) frame = requestAnimationFrame(() => draw());
    }
    function animateConnection() {
      graph.classList.remove('bridge-playing');
      draw(true);
      if (reduced.matches || slide.hidden) return;
      // A repeated click on the same policy can replay the visual comparison.
      void graph.offsetWidth;
      graph.classList.add('bridge-playing');
    }
    function select(index, replay = false) {
      if (index !== current || replay) {
        current = index;
        for (let i=0; i<tabs.length; i++) {
          const active = i === index;
          tabs[i].setAttribute('aria-selected', String(active));
          tabs[i].tabIndex = active ? 0 : -1;
          panels[i].hidden = !active;
          for (const item of panels[i].querySelectorAll('[data-speaking]')) item.removeAttribute('data-speaking');
        }
        animateConnection();
      }
    }
    function seekSelectedPolicy() {
      // The player may be muted or decoding the new track on a deep jump.
      // The playing handler repeats this seek after the correct page is loaded.
      if (!audio.readyState || !Number.isFinite(audio.duration)) return;
      const times = cues[bridge.dataset.bridge];
      const start = times[current];
      const end = times[current + 1] ?? audio.duration;
      if (audio.currentTime < start || audio.currentTime >= end) audio.currentTime = start;
    }
    function inspect(index) {
      manual = true;
      const targets = [tabs[index], ...panels[index].querySelectorAll('.bridge-practice, [data-build]')];
      document.dispatchEvent(new CustomEvent('brief:inspect-diagram', {detail:{targets,time:cues[bridge.dataset.bridge][index]}}));
      select(index, true);
    }
    tablist.addEventListener('keydown', event => {
      const index = tabs.indexOf(event.target);
      if (index === -1) return;
      let next;
      switch (event.key) {
        case 'ArrowLeft': case 'ArrowUp': next=(index+tabs.length-1)%tabs.length;break;
        case 'ArrowRight': case 'ArrowDown': next=(index+1)%tabs.length;break;
        case 'Home': next=0;break;
        case 'End': next=tabs.length-1;break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
      inspect(next);
      tabs[next].focus({preventScroll:true});
    });
    for (const [index,tab] of tabs.entries()) tab.addEventListener('click', () => inspect(index));
    bridge.querySelector('[data-bridge-replay]').addEventListener('click', () => inspect(current));

    function showTime(time) {
      const times = cues[bridge.dataset.bridge];
      let index = 0;
      for (let i=1; i<times.length; i++) if (time + .015 >= times[i]) index=i;
      select(index);
      if (bridge.dataset.bridge === 'home' && index === 0) {
        const examples = panels[0].querySelectorAll('.bridge-practice');
        examples[0].toggleAttribute('data-speaking', time>=4.66 && time<7.68);
        examples[1].toggleAttribute('data-speaking', time>=7.68);
      }
    }
    function followVoice() {
      if (!slide.hidden && audio && !audio.paused && !manual && !document.hidden) showTime(audio.currentTime);
    }
    function enterPolicy() {
      if (slide.hidden) return;
      manual = false;
      showTime(Number(slide.dataset.revealTime || 0));
      const selected = tabs.findIndex(tab => tab.id === 'bridge-tab-' + slide.dataset.entryPolicy);
      if (selected >= 0) {
        // The user followed a policy link and expects its associated examples straight away.
        inspect(selected);
      } else {
        animateConnection();
      }
    }
    document.addEventListener('brief:case-entry', enterPolicy);
    document.addEventListener('brief:reveal-sync', ({detail}) => {
      if (detail.slide !== slide) return;
      if (['manual','silent','entry','resume','voice'].includes(detail.reason)) {
        manual = detail.reason === 'manual';
        showTime(detail.time);
      }
      queueDraw();
    });
    audio.addEventListener('playing', () => {
      if (!slide.hidden) {
        if (manual) seekSelectedPolicy();
        manual=false;
        followVoice();
      }
    });
    audio.addEventListener('timeupdate', followVoice);
    audio.addEventListener('seeked', followVoice);
    const resize = new ResizeObserver(queueDraw);
    resize.observe(graph);
    resize.observe(tablist);
    for (const panel of panels) resize.observe(panel);
    document.fonts.ready.then(queueDraw);
    if (!slide.hidden) enterPolicy();
  }
})();

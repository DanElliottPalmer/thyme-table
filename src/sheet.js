// The preview and printout: a chart to cross off, then a running order.
(function () {
  const STORE = 'food-prep-schedule.done';
  // A4 landscape at 96dpi, less 10mm margins, with room for the heading.
  const PAGE_WIDTH = 1045;
  const CONTENT_HEIGHT = 670;
  // Smaller than this is hard to read at arm's length, so run onto another page.
  const SMALLEST = 0.7;
  const $ = (id) => document.getElementById(id);
  const { el } = Timeline;

  let done = new Set();
  let current = null;
  try { done = new Set(JSON.parse(localStorage.getItem(STORE)) || []); } catch { /* start with nothing ticked */ }

  function saveTicks() {
    try { localStorage.setItem(STORE, JSON.stringify([...done])); } catch { /* ticks last until the page closes */ }
  }

  function minutesNow() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  // Hidden elements have no height, so lay the sheet out invisibly if it isn't
  // on screen.
  function measured(layOut) {
    document.body.classList.add('measuring');
    const height = layOut();
    document.body.classList.remove('measuring');
    return height;
  }

  function drawChart() {
    const holder = $('sheet-chart');
    const draw = (zoom) => {
      holder.style.zoom = zoom;
      Timeline.draw(holder, current, {
        width: PAGE_WIDTH / zoom, nameWidth: 130, span: Plan.timeWindow(current, 0), sheet: true, done, now: minutesNow(),
      });
      return holder.firstElementChild.offsetHeight;
    };
    // Shrink a long menu so the chart stays on one page.
    const height = measured(() => draw(1));
    if (height > CONTENT_HEIGHT) draw(CONTENT_HEIGHT / height);
  }

  function describe(event) {
    if (event.type === 'serve' || event.type === 'moment') return event.name;
    return I18n.t(event.type === 'end' ? 'sheet.item.end' : 'sheet.item', { dish: event.dish, step: I18n.lower(event.step) });
  }

  function drawOrder() {
    const list = $('sheet-order');
    list.style.zoom = 1;
    list.replaceChildren(...Plan.runningOrder(current).map((e) => {
      const item = el('li', e.type);
      const label = el('label');
      const box = el('input', 'tick');
      box.type = 'checkbox';
      box.checked = done.has(e.key);
      box.dataset.tick = e.key;
      label.append(box, el('time', '', I18n.clock(e.time)), el('span', '', describe(e)));
      if (e.type === 'start') label.append(el('small', '', I18n.t('sheet.until', { duration: I18n.duration(e.duration), end: I18n.clock(e.end) })));
      item.append(label);
      return item;
    }));
    const height = measured(() => list.offsetHeight);
    if (height > CONTENT_HEIGHT) list.style.zoom = Math.max(SMALLEST, CONTENT_HEIGHT / height);
  }

  function render(plan) {
    current = plan;
    $('sheet-title').textContent = I18n.t('sheet.title', { title: plan.title || I18n.t('app.untitled'), time: I18n.clock(plan.serveAt) });
    drawChart();
    drawOrder();
  }

  $('sheet-view').addEventListener('change', (event) => {
    const { tick } = event.target.dataset;
    if (!tick) return;
    if (event.target.checked) done.add(tick); else done.delete(tick);
    for (const box of $('sheet-view').querySelectorAll('.tick')) {
      if (box.dataset.tick === tick) box.checked = event.target.checked;
    }
    saveTicks();
  });
  $('clear-ticks').addEventListener('click', () => { done.clear(); saveTicks(); render(current); });
  setInterval(() => {
    if (current && document.body.classList.contains('previewing') && !$('sheet-view').contains(document.activeElement)) drawChart();
  }, 30000);

  window.Sheet = { render };
})();

(function () {
  const STORE = 'food-prep-schedule.plan-2';
  // Plans saved in the first syntax. Read once, then kept as a backup.
  const OLD_STORE = 'food-prep-schedule.plan';
  const OWN_LINK = 'food-prep-schedule.own-link';
  const TEXT_STORE = 'food-prep-schedule.text-open';
  const NAME_WIDTH = 148;
  const MIN_HOUR = 104;
  const FINE = 1;
  const COARSE = 5;
  const DRAG_PX = 4;
  const TYPING_PAUSE = 800;
  const LINK_PAUSE = 250;
  const DOUBLE_CLICK = 400;
  const $ = (id) => document.getElementById(id);
  const editor = $('plan-text');
  const stage = $('stage');

  let plan;
  let shown = '';
  let selected = new Set();
  // Dishes picked by name, by index. Kept apart from steps so that a dish with
  // no steps can be picked, and deleted, too.
  let picked = new Set();
  let drag = null;
  let undoStack = [];
  let redoStack = [];
  let lastTyped = 0;
  // True while showing a plan from someone's link. Edits then go to the link
  // only, so opening one never replaces the plan saved in this browser.
  let borrowed = false;
  let linkTimer = 0;
  let lastClick = { id: null, time: 0 };

  function load() {
    try {
      const old = localStorage.getItem(OLD_STORE);
      return localStorage.getItem(STORE) ?? (old === null ? null : Legacy.upgrade(old));
    } catch { return null; }
  }

  function updateLink() {
    clearTimeout(linkTimer);
    linkTimer = setTimeout(async () => {
      const text = shown;
      try {
        const hash = await Share.encode(text);
        if (text !== shown) return;
        history.replaceState(null, '', hash);
        if (!borrowed) sessionStorage.setItem(OWN_LINK, hash);
      } catch {
        $('save-state').textContent = I18n.t('status.noLinks');
      }
    }, LINK_PAUSE);
  }

  function save() {
    updateLink();
    $('keep').hidden = !borrowed;
    if (borrowed) {
      $('save-state').textContent = I18n.t('status.borrowed');
      return;
    }
    try {
      localStorage.setItem(STORE, editor.value);
      $('save-state').textContent = '';
    } catch {
      $('save-state').textContent = I18n.t('status.notSaved');
    }
  }

  function explain({ line, code, values }) {
    const step = values.step && I18n.lower(values.step);
    return I18n.t('error.line', { line, message: I18n.t(`error.${code}`, { ...values, step }) });
  }

  function render() {
    const { id: focusedId, dish: focusedDish } = document.activeElement?.dataset ?? {};
    plan = Plan.parsePlan(editor.value, { step: I18n.t('plan.step'), serve: I18n.t('plan.serve') });
    const ids = new Set(Plan.allActions(plan).map((a) => a.id));
    selected = new Set([...selected].filter((id) => ids.has(id)));
    picked = new Set([...picked].filter((i) => plan.dishes[i]?.actions.every((a) => selected.has(a.id))));

    const title = plan.title || I18n.t('app.untitled');
    document.title = title;
    $('title').textContent = title;
    $('errors').replaceChildren(...plan.errors.map((e) => Timeline.el('li', '', explain(e))));

    $('swatches').replaceChildren(...plan.palette.map((fill, i) => {
      const swatch = Timeline.el('span', '', String(i));
      swatch.style.cssText = `background:${fill};color:${Colours.textOn(fill)}`;
      return swatch;
    }));

    // Hold the scale still mid-drag so blocks stay under the pointer.
    const span = drag ? drag.span : Plan.timeWindow(plan, 30);
    const width = Math.max(stage.clientWidth, NAME_WIDTH + ((span.to - span.from) / 60) * MIN_HOUR);
    Timeline.draw($('chart'), plan, {
      width, nameWidth: NAME_WIDTH, span, selected, picked, linked: Plan.movingSet(plan, selected), guide: drag ? drag.guide : null, dragTime: drag ? drag.time : null,
    });
    if (focusedId) focusBar(focusedId);
    if (focusedDish) $('chart').querySelector(`[data-dish="${focusedDish}"]`)?.focus({ preventScroll: true });

    $('undo').disabled = !undoStack.length;
    $('redo').disabled = !redoStack.length;
    $('lock').disabled = selected.size < 2;
    $('unlock').disabled = !Plan.allActions(plan).some((a) => selected.has(a.id) && a.tag);
  }

  function select(ids, dishes = []) {
    selected = new Set(ids);
    picked = new Set(dishes);
  }

  function focusBar(id) {
    $('chart').querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true });
  }

  function show(text) {
    if (text !== editor.value) editor.value = text;
    shown = text;
    render();
  }

  function commit(text, before = shown) {
    if (text !== before) {
      undoStack.push(before);
      redoStack = [];
      lastTyped = 0;
    }
    show(text);
    save();
  }

  function timeTravel(from, to) {
    if (!from.length) return;
    to.push(shown);
    lastTyped = 0;
    // Steps are known by position, which undoing can change.
    select([]);
    show(from.pop());
    save();
  }

  async function openLink() {
    const own = load();
    let linked = null;
    let damaged = false;
    // After a quick refresh the link can lag behind the saved plan. It is still
    // this tab's own plan, so the saved copy wins.
    let ownLink = null;
    try { ownLink = sessionStorage.getItem(OWN_LINK); } catch { /* treat it as someone else's */ }
    if (own === null || location.hash !== ownLink) {
      try { linked = await Share.decode(location.hash); } catch { damaged = true; }
    }
    borrowed = linked !== null && own !== null && linked !== own;
    undoStack = [];
    redoStack = [];
    lastTyped = 0;
    select([]);
    show(linked ?? own ?? window.SAMPLE_PLAN);
    if (document.body.classList.contains('previewing')) Sheet.render(plan);
    if (damaged) {
      $('keep').hidden = true;
      $('save-state').textContent = I18n.t('status.damagedLink');
    } else save();
  }

  const undo = () => timeTravel(undoStack, redoStack);
  const redo = () => timeTravel(redoStack, undoStack);

  function lock() {
    commit(Plan.setTag(shown, plan, Plan.movingSet(plan, selected), Plan.nextTag(plan)));
  }

  function unlock() {
    commit(Plan.setTag(shown, plan, Plan.movingSet(plan, selected), null));
  }

  function nudge(direction, step) {
    const ids = Plan.movingSet(plan, selected);
    const { delta: allowed } = Plan.snapMove(plan, ids, [...selected][0], direction * step, step);
    commit(Plan.moveActions(shown, plan, ids, allowed));
  }

  function showText(open) {
    $('writing').hidden = !open;
    const button = $('toggle-text');
    button.setAttribute('aria-expanded', String(open));
    const label = I18n.t(open ? 'toolbar.text.hide' : 'toolbar.text.show');
    const keys = /Mac/.test(navigator.platform) ? '⌘\\' : 'Ctrl+\\';
    button.title = I18n.t('toolbar.shortcut', { label, keys });
    button.setAttribute('aria-label', label);
    try { localStorage.setItem(TEXT_STORE, open ? 'yes' : 'no'); } catch { /* opens again next time */ }
  }

  function revealText(id) {
    showText(true);
    const action = Plan.allActions(plan).find((a) => a.id === id);
    editor.focus();
    editor.setSelectionRange(action.from, action.to);
  }

  // Dragging

  function pickDish(name, add) {
    const index = Number(name.dataset.dish);
    const ids = plan.dishes[index].actions.map((a) => a.id);
    if (!add) select(ids, [index]);
    else if (picked.has(index)) select([...selected].filter((id) => !ids.includes(id)), [...picked].filter((i) => i !== index));
    else select([...selected, ...ids], [...picked, index]);
    render();
  }

  function removeSelected() {
    const text = Plan.removeItems(shown, plan, picked, selected);
    select([]);
    // Otherwise focus would land on whatever now sits in the deleted place.
    document.activeElement?.blur();
    commit(text);
  }

  function startDrag(event) {
    if (event.button !== 0) return;
    const name = event.target.closest('.name');
    if (name) {
      event.preventDefault();
      // Take focus from the text box, or Delete would edit the text instead.
      name.focus({ preventScroll: true });
      pickDish(name, event.shiftKey);
      return;
    }
    const bar = event.target.closest('.bar');
    if (!bar) {
      if (!event.shiftKey && (selected.size || picked.size)) { select([]); render(); }
      return;
    }
    event.preventDefault();
    const { id } = bar.dataset;
    drag = {
      id,
      x: event.clientX,
      scroll: stage.scrollLeft,
      pointer: event.pointerId,
      shift: event.shiftKey,
      resize: event.target.classList.contains('grip'),
      scale: Number(bar.closest('.timeline').dataset.scale),
      span: Plan.timeWindow(plan, 30),
      plan,
      text: shown,
      moved: false,
      guide: null,
      time: null,
    };
    focusBar(id);
  }

  function beginMove() {
    drag.moved = true;
    document.body.classList.add(drag.resize ? 'resizing' : 'moving');
    if (drag.resize || !selected.has(drag.id)) select([drag.id]);
    drag.ids = Plan.movingSet(plan, selected);
  }

  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const distance = event.clientX - drag.x + stage.scrollLeft - drag.scroll;
    if (!drag.moved) {
      if (Math.abs(distance) < DRAG_PX) return;
      beginMove();
    }
    const raw = distance / drag.scale;
    const step = event.shiftKey ? COARSE : FINE;
    const action = Plan.allActions(drag.plan).find((a) => a.id === drag.id);
    if (drag.resize) {
      drag.time = Math.max(action.start + step, Plan.snapTime(action.end + raw, step));
      show(Plan.setDuration(drag.text, drag.plan, drag.id, drag.time - action.start));
    } else {
      const { delta, guide } = Plan.snapMove(drag.plan, drag.ids, drag.id, raw, step);
      drag.guide = guide;
      drag.time = action.start + delta;
      show(Plan.moveActions(drag.text, drag.plan, drag.ids, delta));
    }
  }

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const finished = drag;
    drag = null;
    document.body.classList.remove('moving', 'resizing');
    if (event.type === 'pointercancel') { show(finished.text); return; }
    if (finished.moved) { commit(shown, finished.text); return; }
    // Redrawing replaces the block between clicks, so the browser's own
    // double-click event never reaches it.
    const again = lastClick.id === finished.id && event.timeStamp - lastClick.time < DOUBLE_CLICK;
    lastClick = { id: finished.id, time: event.timeStamp };
    if (!finished.shift) select([finished.id]);
    else if (selected.has(finished.id)) selected.delete(finished.id);
    else selected.add(finished.id);
    render();
    if (again && !finished.shift) revealText(finished.id);
  }

  function cancelDrag() {
    const { text } = drag;
    drag = null;
    document.body.classList.remove('moving', 'resizing');
    show(text);
  }

  function setView(view, byKeyboard) {
    const previewing = view === 'sheet';
    $('edit-view').hidden = previewing;
    document.body.classList.toggle('previewing', previewing);
    for (const divider of document.querySelectorAll('.divider')) divider.hidden = previewing;
    $('toggle-text').hidden = previewing;
    for (const id of ['undo', 'redo', 'lock', 'unlock', 'preview']) $(id).hidden = previewing;
    for (const id of ['edit', 'clear-ticks', 'print']) $(id).hidden = !previewing;
    if (previewing) Sheet.render(plan); else render();
    // The button just used is now hidden, so keyboard users need a new focus.
    if (byKeyboard) $(previewing ? 'edit' : 'preview').focus();
    window.scrollTo(0, 0);
  }

  function onKey(event) {
    if (document.body.classList.contains('previewing')) return;
    const command = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    if (command && key === '\\') {
      event.preventDefault();
      showText($('writing').hidden);
      return;
    }
    if (command && key === 'z') {
      event.preventDefault();
      if (drag) return;
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (drag && key === 'escape') { cancelDrag(); return; }
    if (drag || event.target === editor) return;
    if (command && key === 'a') {
      event.preventDefault();
      select(Plan.allActions(plan).map((a) => a.id), plan.dishes.keys());
      render();
    } else if ((key === 'delete' || key === 'backspace') && !command && (selected.size || picked.size)) {
      event.preventDefault();
      removeSelected();
    } else if (key === 'escape') {
      select([]);
      render();
    } else if ((key === 'enter' || key === ' ') && event.target.dataset?.id) {
      event.preventDefault();
      const { id } = event.target.dataset;
      if (!event.shiftKey) select([id]);
      else if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      render();
    } else if ((key === 'enter' || key === ' ') && event.target.dataset?.dish) {
      event.preventDefault();
      pickDish(event.target, event.shiftKey);
    } else if ((key === 'arrowleft' || key === 'arrowright') && selected.size && !command) {
      event.preventDefault();
      nudge(key === 'arrowleft' ? -1 : 1, event.shiftKey ? COARSE : FINE);
    }
  }

  editor.addEventListener('input', () => {
    const now = Date.now();
    if (now - lastTyped > TYPING_PAUSE) undoStack.push(shown);
    lastTyped = now;
    redoStack = [];
    select([]);
    show(editor.value);
    save();
  });
  stage.addEventListener('pointerdown', startDrag);
  $('preview').addEventListener('click', (event) => setView('sheet', event.detail === 0));
  $('edit').addEventListener('click', (event) => setView('edit', event.detail === 0));
  $('print').addEventListener('click', () => window.print());
  window.addEventListener('beforeprint', () => Sheet.render(plan));
  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('keydown', onKey);
  $('toggle-text').addEventListener('click', () => showText($('writing').hidden));
  $('undo').addEventListener('click', undo);
  $('redo').addEventListener('click', redo);
  $('lock').addEventListener('click', lock);
  $('unlock').addEventListener('click', unlock);

  I18n.apply(document);
  let textOpen = true;
  try { textOpen = localStorage.getItem(TEXT_STORE) !== 'no'; } catch { /* keep it open */ }
  showText(textOpen);
  $('keep').addEventListener('click', () => { borrowed = false; save(); });
  window.addEventListener('hashchange', openLink);
  show('');
  openLink();
  new ResizeObserver(() => { if (!drag) render(); }).observe(stage);
})();

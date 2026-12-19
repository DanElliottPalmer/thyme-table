// Draws a plan as one row per dish. Used by both the editor and the printout.
(function () {
  const BAR = 34;
  const LANE = BAR + 4;
  const NOTE = 18;
  const FONT = '500 13px ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
  const pen = document.createElement('canvas').getContext('2d');

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function measure(text) {
    pen.font = FONT;
    return pen.measureText(text).width;
  }

  // Step names read slightly heavier than their times and durations.
  function fillLabel(node, { lead, name, detail, locked }) {
    if (locked) node.append(el('span', 'lock'));
    if (lead) node.append(el('span', 'quiet', `${lead}\u00a0`));
    node.append(name);
    if (detail) node.append(el('span', 'quiet', `\u00a0${detail}`));
  }

  // Overlapping actions in one dish stack instead of hiding each other.
  function stackBars(actions) {
    const ends = [];
    const lanes = new Map();
    for (const a of [...actions].sort((x, y) => x.start - y.start)) {
      let lane = ends.findIndex((end) => end <= a.start);
      if (lane < 0) lane = ends.length;
      ends[lane] = a.end;
      lanes.set(a.id, lane);
    }
    return { lanes, count: Math.max(1, ends.length) };
  }

  // Labels that don't fit hang below the bar. Working right to left means a
  // label is only ever pushed below ones that start further right, so its
  // leader line never crosses their text.
  function stackNotes(notes, width) {
    const lanes = [];
    for (const note of notes.sort((a, b) => b.x - a.x)) {
      note.left = Math.max(0, Math.min(note.x, width - note.width));
      let lane = lanes.findIndex((edge) => note.left + note.width + 8 <= edge);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = note.left;
      note.lane = lane;
    }
    return lanes.length;
  }

  function draw(container, plan, options) {
    const { width, nameWidth, span, sheet = false, selected = new Set(), picked = new Set(), linked = new Set(), guide = null, dragTime = null, done = new Set(), now = null } = options;
    const chart = width - nameWidth;
    const scale = chart / (span.to - span.from);
    const x = (mins) => (mins - span.from) * scale;

    const root = el('div', `timeline${sheet ? ' timeline-sheet' : ''}`);
    root.style.width = `${width}px`;
    root.style.setProperty('--name-width', `${nameWidth}px`);
    root.dataset.scale = scale;

    const axis = el('div', 'axis');
    const hours = el('div', 'hours');
    axis.append(el('div', 'corner'), hours);
    const grid = el('div', 'grid');
    for (let t = span.from; t <= span.to; t += 30) {
      const line = el('i', t % 60 ? 'half' : 'hour');
      line.style.left = `${x(t)}px`;
      grid.append(line);
      if (t % 60 === 0 && t < span.to) {
        const label = el('span', '', I18n.clock(t));
        label.style.left = `${x(t)}px`;
        hours.append(label);
      }
    }
    const marker = (className, mins, text) => {
      const line = el('b', className);
      line.style.left = `${x(mins)}px`;
      grid.append(line);
      if (!text) return;
      const label = el('span', `flag ${className}`, text);
      label.style.left = `${x(mins)}px`;
      hours.append(label);
    };
    // Labels for nearby times go on separate levels above the hours.
    const flags = [...plan.moments.map((m) => ({ ...m, className: 'moment-line' })), { name: plan.serveName, time: plan.serveAt, className: 'serve-line' }]
      .map((m) => ({ ...m, text: I18n.t('timeline.mark', { name: m.name, time: I18n.clock(m.time) }) }))
      .sort((a, b) => a.time - b.time);
    const levels = [];
    for (const flag of flags) {
      const half = measure(flag.text) / 2 + 8;
      const centre = Math.max(half, Math.min(chart - half, x(flag.time)));
      let level = levels.findIndex((edge) => edge <= centre - half);
      if (level < 0) level = levels.length;
      levels[level] = centre + half;
      marker(flag.className, flag.time);
      const label = el('span', `flag ${flag.className}`, flag.text);
      label.style.cssText = `left:${centre}px;bottom:${26 + level * 20}px`;
      hours.append(label);
    }
    root.style.setProperty('--axis-height', `${28 + levels.length * 20}px`);
    if (guide !== null) marker('guide-line', guide);
    if (dragTime !== null) marker('drag-line', dragTime, I18n.clock(dragTime));
    if (now !== null && now >= span.from && now <= span.to) marker('now-line', now, I18n.t('timeline.now'));
    root.append(axis, grid);

    const tickBox = (key, name) => {
      const box = el('input', 'tick');
      box.type = 'checkbox';
      box.checked = done.has(key);
      box.dataset.tick = key;
      box.setAttribute('aria-label', I18n.t('timeline.tick', { name }));
      return box;
    };

    for (const dish of plan.dishes) {
      const row = el('div', 'row');
      const track = el('div', 'track');
      const { lanes, count } = stackBars(dish.actions);
      const notes = [];

      for (const a of dish.actions) {
        const barWidth = Math.max(4, a.duration * scale - 2);
        const top = lanes.get(a.id) * LANE;
        const { key } = a;
        const label = sheet ? `${I18n.clock(a.start)} ${a.name}` : `${a.name} ${I18n.duration(a.duration)}`;
        const parts = sheet
          ? { lead: I18n.clock(a.start), name: a.name }
          : { name: a.name, detail: I18n.duration(a.duration), locked: Boolean(a.tag) };
        const tickWidth = sheet ? 20 : 0;
        const iconWidth = parts.locked ? 14 : 0;
        const bar = el('div', 'bar');
        bar.dataset.id = a.id;
        bar.style.cssText = `left:${x(a.start)}px;top:${top}px;width:${barWidth}px;height:${BAR}px`;
        const fill = sheet ? Colours.tint(plan.palette[a.colour]) : plan.palette[a.colour];
        bar.style.background = fill;
        bar.style.color = Colours.textOn(fill);
        bar.classList.toggle('faint', Colours.isFaint(fill));
        const summary = I18n.t(a.tag ? 'timeline.step.locked' : 'timeline.step', {
          dish: dish.name, step: a.name, start: I18n.clock(a.start), end: I18n.clock(a.end), duration: I18n.duration(a.duration), lock: a.tag,
        });
        if (!sheet) {
          bar.title = summary;
          bar.tabIndex = 0;
          bar.setAttribute('role', 'button');
          bar.setAttribute('aria-label', summary);
          bar.setAttribute('aria-pressed', String(selected.has(a.id)));
          bar.classList.toggle('selected', selected.has(a.id));
          bar.classList.toggle('linked', linked.has(a.id) && !selected.has(a.id));
          bar.append(el('span', 'grip'));
        }
        if (measure(label) + 18 + tickWidth + iconWidth <= barWidth) {
          const text = el('span', 'bar-label');
          if (sheet) text.append(tickBox(key, summary));
          fillLabel(text, parts);
          bar.append(text);
        } else {
          notes.push({ x: x(a.start), top: top + BAR, text: label, parts, key, width: measure(label) + 8 + tickWidth + iconWidth });
        }
        a.reminders.forEach((r, i) => {
          const at = a.start + r.offset;
          const notch = el('span', 'notch');
          notch.style.left = `${r.offset * scale}px`;
          bar.append(notch);
          const text = sheet ? `${I18n.clock(at)} ${r.name}` : `${r.name} ${I18n.clock(at)}`;
          const noteParts = sheet ? { lead: I18n.clock(at), name: r.name } : { name: r.name, detail: I18n.clock(at) };
          notes.push({ x: x(at), top: top + BAR, text, parts: noteParts, key: `${key}/${i}`, width: measure(text) + 8 + tickWidth, reminder: true });
        });
        track.append(bar);
      }

      const barsHeight = count * LANE;
      const noteLanes = stackNotes(notes, chart);
      for (const n of notes) {
        const y = barsHeight + n.lane * NOTE;
        const leader = el('i', 'leader');
        leader.style.cssText = `left:${n.x}px;top:${n.top}px;height:${y + NOTE - 4 - n.top}px`;
        const note = el('span', n.reminder ? 'note reminder' : 'note');
        note.style.cssText = `left:${n.left}px;top:${y}px`;
        if (sheet) note.append(tickBox(n.key, I18n.t('timeline.reminder', { dish: dish.name, time: n.parts.lead, reminder: n.parts.name })));
        fillLabel(note, n.parts);
        track.append(leader, note);
      }
      if (!dish.actions.length) track.append(el('span', 'empty', I18n.t('timeline.empty')));
      track.style.height = `${barsHeight + noteLanes * NOTE + 4}px`;
      const name = el('div', 'name', dish.name);
      name.dir = 'auto';
      if (!sheet) {
        name.dataset.dish = plan.dishes.indexOf(dish);
        name.tabIndex = 0;
        name.setAttribute('role', 'button');
        name.setAttribute('aria-pressed', String(picked.has(plan.dishes.indexOf(dish))));
        name.title = I18n.t('timeline.selectDish', { dish: dish.name });
      }
      row.append(name, track);
      root.append(row);
    }
    container.replaceChildren(root);
    return { scale };
  }

  window.Timeline = { draw, el };
})();

// One dish: its name, a bar for each step, and labels for what doesn't fit.
import { clock, duration, t } from '../../i18n/index.js';
import { isFaint, tint } from '../../plan/colours.js';
import { el, setFill } from '../dom.js';
import { fillLabel, measure, stackBars, stackNotes } from './labels.js';

const BAR = 34;
const LANE = BAR + 4;
const NOTE = 18;
const TICK = 20;
const LOCK = 14;

function tickBox(key, name, done) {
  const box = el('input', 'tick');
  box.type = 'checkbox';
  box.checked = done.has(key);
  box.dataset.tick = key;
  box.setAttribute('aria-label', t('timeline.tick', { name }));
  return box;
}

// The printout leads with the time, as that's what you look for while cooking.
function labelParts(name, time, detail, sheet) {
  return sheet ? { lead: clock(time), name } : { name, detail };
}

function widthOf({ lead, name, detail, locked }, sheet) {
  return measure([lead, name, detail].filter(Boolean).join(' ')) + (sheet ? TICK : 0) + (locked ? LOCK : 0);
}

function summarise(a) {
  return t(a.tag ? 'timeline.step.locked' : 'timeline.step', {
    dish: a.dish, step: a.name, start: clock(a.start), end: clock(a.end), duration: duration(a.duration), lock: a.tag,
  });
}

function makeInteractive(bar, a, summary, { selected, linked }) {
  bar.title = summary;
  bar.type = 'button';
  bar.setAttribute('aria-label', summary);
  bar.setAttribute('aria-pressed', String(selected.has(a.id)));
  bar.classList.toggle('bar--linked', linked.has(a.id) && !selected.has(a.id));
  const grip = el('span', 'bar__grip');
  grip.dataset.grip = '';
  bar.append(grip);
}

// Returns the bar, plus the labels that have to hang below it.
function drawBar(a, top, view) {
  const { x, scale, palette, sheet, done } = view;
  const width = Math.max(4, a.duration * scale - 2);
  const fill = sheet ? tint(palette[a.colour]) : palette[a.colour];
  const summary = summarise(a);
  const bar = el(sheet ? 'div' : 'button', isFaint(fill) ? 'bar bar--faint' : 'bar');
  bar.dataset.id = a.id;
  bar.style.cssText = `left:${x(a.start)}px;top:${top}px;width:${width}px;height:${BAR}px`;
  setFill(bar, fill);
  if (!sheet) makeInteractive(bar, a, summary, view);

  const notes = [];
  const parts = { ...labelParts(a.name, a.start, duration(a.duration), sheet), locked: !sheet && Boolean(a.tag) };
  const labelWidth = widthOf(parts, sheet);
  if (labelWidth + 18 <= width) {
    const label = el(sheet ? 'label' : 'span', 'bar__label');
    if (sheet) label.append(tickBox(a.key, summary, done));
    fillLabel(label, parts);
    bar.append(label);
  } else {
    notes.push({ className: 'note', repeats: true, x: x(a.start), top: top + BAR, parts, key: a.key, summary, width: labelWidth + 8 });
  }

  a.reminders.forEach(({ name, offset }, i) => {
    const time = a.start + offset;
    const notch = el('span', 'bar__notch');
    notch.style.left = `${offset * scale}px`;
    bar.append(notch);
    const reminder = labelParts(name, time, clock(time), sheet);
    notes.push({
      className: 'note note--reminder',
      x: x(time),
      top: top + BAR,
      parts: reminder,
      key: `${a.key}/${i}`,
      summary: t('timeline.reminder', { dish: a.dish, time: clock(time), reminder: name }),
      width: widthOf(reminder, sheet) + 8,
    });
  });
  return { bar, notes };
}

function drawNote(note, barsHeight, { sheet, done }) {
  const top = barsHeight + note.lane * NOTE;
  const leader = el('i', 'timeline__leader');
  leader.style.cssText = `left:${note.x}px;top:${note.top}px;height:${top + NOTE - 4 - note.top}px`;
  const label = el(sheet ? 'label' : 'span', note.className);
  // In the editor the bar itself already says this.
  if (note.repeats && !sheet) label.setAttribute('aria-hidden', 'true');
  label.style.cssText = `left:${note.left}px;top:${top}px`;
  if (sheet) label.append(tickBox(note.key, note.summary, done));
  fillLabel(label, note.parts);
  return [leader, label];
}

function drawName(dish, index, { sheet, picked }) {
  const name = el(sheet ? 'div' : 'button', 'timeline__name', dish.name);
  name.dir = 'auto';
  if (sheet) return name;
  name.dataset.dish = index;
  name.type = 'button';
  name.title = t('timeline.selectDish', { dish: dish.name });
  name.setAttribute('aria-pressed', String(picked.has(index)));
  return name;
}

export function drawRow(dish, index, view) {
  const row = el('div', 'timeline__row');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', dish.name);
  const track = el('div', 'timeline__track');
  const { lanes, count } = stackBars(dish.actions);
  const barsHeight = count * LANE;
  const drawn = dish.actions.map((a) => drawBar(a, lanes.get(a.id) * LANE, view));
  const notes = drawn.flatMap((d) => d.notes);
  const noteLanes = stackNotes(notes, view.chart);

  track.append(...drawn.map((d) => d.bar), ...notes.flatMap((note) => drawNote(note, barsHeight, view)));
  if (!dish.actions.length) track.append(el('span', 'timeline__empty', t('timeline.empty')));
  track.style.height = `${barsHeight + noteLanes * NOTE + 4}px`;
  row.append(drawName(dish, index, view), track);
  return row;
}

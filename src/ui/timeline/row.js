import { displayDuration, displayTime, translate } from '../../i18n/index.js';
import { isFaint, tint } from '../../plan/colours.js';
import { createElement, setFill } from '../dom.js';
import { fillLabel, measureText, stackNotes, stackSteps } from './labels.js';

const BAR_HEIGHT = 34;
const BAR_GAP = 2;
const BAR_PADDING = 18;
const MIN_BAR_WIDTH = 4;
const LANE_HEIGHT = BAR_HEIGHT + 4;
const NOTE_HEIGHT = 18;
const NOTE_PADDING = 8;
const LEADER_GAP = 4;
const TICK_WIDTH = 20;
const LOCK_WIDTH = 14;

function createTick(key, name, ticks) {
  const box = createElement('input', 'tick');
  box.type = 'checkbox';
  box.checked = ticks.has(key);
  box.dataset.tick = key;
  box.setAttribute('aria-label', translate('timeline.tick', { name }));
  return box;
}

function createLabel(className, { parts, key, summary }, { isSheet, ticks }) {
  const label = createElement(isSheet ? 'label' : 'span', className);
  if (isSheet) label.append(createTick(key, summary, ticks));
  fillLabel(label, parts);
  return label;
}

// The printout leads with the time, as that's what you look for while cooking.
function stepParts(step, isSheet) {
  if (isSheet) return { lead: displayTime(step.start), name: step.name };
  return { name: step.name, detail: displayDuration(step.duration), isLocked: Boolean(step.lock) };
}

function reminderParts(reminder, time, isSheet) {
  if (isSheet) return { lead: displayTime(time), name: reminder.name };
  return { name: reminder.name, detail: displayTime(time) };
}

function labelWidth({ lead, name, detail, isLocked }, isSheet) {
  const text = [lead, name, detail].filter(Boolean).join(' ');
  const tickWidth = isSheet ? TICK_WIDTH : 0;
  const lockWidth = isLocked ? LOCK_WIDTH : 0;
  return measureText(text) + tickWidth + lockWidth;
}

function summarise(step) {
  return translate(step.lock ? 'timeline.step.locked' : 'timeline.step', {
    dish: step.dish,
    step: step.name,
    start: displayTime(step.start),
    end: displayTime(step.end),
    duration: displayDuration(step.duration),
    lock: step.lock,
  });
}

function makeInteractive(bar, step, summary, { selectedSteps, lockedSteps }) {
  const isSelected = selectedSteps.has(step.id);
  const grip = createElement('span', 'bar__grip');
  grip.dataset.grip = '';
  bar.type = 'button';
  bar.title = summary;
  bar.setAttribute('aria-label', summary);
  bar.setAttribute('aria-pressed', String(isSelected));
  bar.classList.toggle('bar--linked', lockedSteps.has(step.id) && !isSelected);
  bar.append(grip);
}

function createBar(step, top, width, summary, view) {
  const { toPixels, palette, isSheet } = view;
  const fill = isSheet ? tint(palette[step.colour]) : palette[step.colour];
  const bar = createElement(isSheet ? 'div' : 'button', 'bar');
  bar.classList.toggle('bar--faint', isFaint(fill));
  bar.dataset.id = step.id;
  bar.style.left = `${toPixels(step.start)}px`;
  bar.style.top = `${top}px`;
  bar.style.width = `${width}px`;
  bar.style.height = `${BAR_HEIGHT}px`;
  setFill(bar, fill);
  if (!isSheet) makeInteractive(bar, step, summary, view);
  return bar;
}

function createNotch(offset, { pixelsPerMinute }) {
  const notch = createElement('span', 'bar__notch');
  notch.style.left = `${offset * pixelsPerMinute}px`;
  return notch;
}

function reminderNote(step, reminder, index, barBottom, { toPixels, isSheet }) {
  const time = step.start + reminder.offset;
  const parts = reminderParts(reminder, time, isSheet);
  return {
    className: 'note note--reminder',
    parts,
    key: `${step.key}/${index}`,
    summary: translate('timeline.reminder', { dish: step.dish, time: displayTime(time), reminder: reminder.name }),
    anchor: toPixels(time),
    barBottom,
    width: labelWidth(parts, isSheet) + NOTE_PADDING,
    repeatsBar: false,
  };
}

function drawStep(step, top, view) {
  const { toPixels, pixelsPerMinute, isSheet } = view;
  const width = Math.max(MIN_BAR_WIDTH, step.duration * pixelsPerMinute - BAR_GAP);
  const barBottom = top + BAR_HEIGHT;
  const summary = summarise(step);
  const bar = createBar(step, top, width, summary, view);

  const parts = stepParts(step, isSheet);
  const textWidth = labelWidth(parts, isSheet);
  const label = { parts, key: step.key, summary };
  const fitsInside = textWidth + BAR_PADDING <= width;
  if (fitsInside) bar.append(createLabel('bar__label', label, view));
  bar.append(...step.reminders.map(({ offset }) => createNotch(offset, view)));

  const reminders = step.reminders.map((reminder, index) => reminderNote(step, reminder, index, barBottom, view));
  if (fitsInside) return { bar, notes: reminders };
  const hangingLabel = {
    ...label, className: 'note', anchor: toPixels(step.start), barBottom, width: textWidth + NOTE_PADDING, repeatsBar: true,
  };
  return { bar, notes: [hangingLabel, ...reminders] };
}

function drawNote(note, barsHeight, view) {
  const top = barsHeight + note.lane * NOTE_HEIGHT;
  const leader = createElement('i', 'timeline__leader');
  leader.style.left = `${note.anchor}px`;
  leader.style.top = `${note.barBottom}px`;
  leader.style.height = `${top + NOTE_HEIGHT - LEADER_GAP - note.barBottom}px`;

  const label = createLabel(note.className, note, view);
  // Screen readers have already heard this from the bar itself.
  if (note.repeatsBar && !view.isSheet) label.setAttribute('aria-hidden', 'true');
  label.style.left = `${note.left}px`;
  label.style.top = `${top}px`;
  return [leader, label];
}

function drawName(dish, index, { isSheet, selectedDishes }) {
  const name = createElement(isSheet ? 'div' : 'button', 'timeline__name', dish.name);
  name.dir = 'auto';
  if (isSheet) return name;
  name.type = 'button';
  name.dataset.dish = index;
  name.title = translate('timeline.selectDish', { dish: dish.name });
  name.setAttribute('aria-pressed', String(selectedDishes.has(index)));
  return name;
}

function drawTrack(dish, view) {
  const track = createElement('div', 'timeline__track');
  const { laneOf, laneCount } = stackSteps(dish.steps);
  const barsHeight = laneCount * LANE_HEIGHT;
  const drawn = dish.steps.map((step) => drawStep(step, laneOf.get(step.id) * LANE_HEIGHT, view));
  const notes = stackNotes(drawn.flatMap((step) => step.notes), view.chartWidth);

  track.append(...drawn.map((step) => step.bar), ...notes.placed.flatMap((note) => drawNote(note, barsHeight, view)));
  if (!dish.steps.length) track.append(createElement('span', 'timeline__empty', translate('timeline.empty')));
  track.style.height = `${barsHeight + notes.laneCount * NOTE_HEIGHT + LEADER_GAP}px`;
  return track;
}

export function drawRow(dish, index, view) {
  const row = createElement('div', 'timeline__row');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', dish.name);
  row.append(drawName(dish, index, view), drawTrack(dish, view));
  return row;
}

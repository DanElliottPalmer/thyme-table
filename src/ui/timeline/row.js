import { displayDuration, displayTime, translate } from '../../i18n/index.js';
import { isFaint, tint } from '../../plan/colours.js';
import { dayOf } from '../../plan/days.js';
import { createElement, setFill } from '../dom.js';
import { toRem } from '../text-size.js';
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

function createLabel(className, { key, parts, summary }, { isSheet, ticks }) {
  const label = createElement(isSheet ? 'label' : 'span', className);
  if (isSheet) label.append(createTick(key, summary, ticks));
  fillLabel(label, parts);
  return label;
}

// The printout leads with the time, as that's what you look for while cooking.
function stepParts(step, { day, isSheet }) {
  // By the next day, what matters is when it finishes.
  if (dayOf(step.start) < day) return { detail: translate('timeline.until', { time: displayTime(step.end) }), name: step.name };
  if (isSheet) return { lead: displayTime(step.start), name: step.name };
  return { detail: displayDuration(step.duration), isLocked: Boolean(step.lock), name: step.name };
}

function reminderParts(reminder, time, isSheet) {
  if (isSheet) return { lead: displayTime(time), name: reminder.name };
  return { detail: displayTime(time), name: reminder.name };
}

function labelWidth({ detail, isLocked, lead, name }, isSheet) {
  const text = [lead, name, detail].filter(Boolean).join(' ');
  const tickWidth = isSheet ? TICK_WIDTH : 0;
  const lockWidth = isLocked ? LOCK_WIDTH : 0;
  return measureText(text) + tickWidth + lockWidth;
}

function summarise(step) {
  return translate(step.lock ? 'timeline.step.locked' : 'timeline.step', {
    dish: step.dish,
    duration: displayDuration(step.duration),
    end: displayTime(step.end),
    lock: step.lock,
    start: displayTime(step.start),
    step: step.name,
  });
}

function makeInteractive(bar, step, summary, { lockedSteps, selectedSteps }) {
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

function createBar(step, top, { end, start, width }, summary, view) {
  const { isSheet, palette, toPixels } = view;
  const fill = isSheet ? tint(palette[step.colour]) : palette[step.colour];
  const bar = createElement(isSheet ? 'div' : 'button', 'bar');
  bar.classList.toggle('bar--faint', isFaint(fill));
  bar.classList.toggle('bar--carried-on', start > step.start);
  bar.classList.toggle('bar--carries-on', end < step.end);
  bar.dataset.id = step.id;
  bar.dataset.day = view.day;
  bar.style.left = toRem(toPixels(start));
  bar.style.top = toRem(top);
  bar.style.width = toRem(width);
  bar.style.height = toRem(BAR_HEIGHT);
  setFill(bar, fill);
  if (!isSheet) makeInteractive(bar, step, summary, view);
  if (end < step.end) bar.querySelector('.bar__grip')?.remove();
  return bar;
}

function createNotch(offset, { pixelsPerMinute }) {
  const notch = createElement('span', 'bar__notch');
  notch.style.left = toRem(offset * pixelsPerMinute);
  return notch;
}

function reminderNote(step, reminder, barBottom, { isSheet, toPixels }) {
  const { index, time } = reminder;
  const parts = reminderParts(reminder, time, isSheet);
  return {
    anchor: toPixels(time),
    barBottom,
    className: 'note note--reminder',
    key: `${step.key}/${index}`,
    parts,
    repeatsBar: false,
    summary: translate('timeline.reminder', { dish: step.dish, reminder: reminder.name, time: displayTime(time) }),
    width: labelWidth(parts, isSheet) + NOTE_PADDING,
  };
}

// An overnight step carries on past the edge of the timeline.
function visiblePart(step, { pixelsPerMinute, span }) {
  const start = Math.max(step.start, span.from);
  const end = Math.min(step.end, span.to);
  return { end, start, width: Math.max(MIN_BAR_WIDTH, (end - start) * pixelsPerMinute - BAR_GAP) };
}

function drawStep(step, top, view) {
  const { isSheet, span, toPixels } = view;
  const part = visiblePart(step, view);
  const { start, width } = part;
  const barBottom = top + BAR_HEIGHT;
  const summary = summarise(step);
  const bar = createBar(step, top, part, summary, view);

  const parts = stepParts(step, view);
  const textWidth = labelWidth(parts, isSheet);
  const label = { key: step.key, parts, summary };
  const fitsInside = textWidth + BAR_PADDING <= width;
  if (fitsInside) bar.append(createLabel('bar__label', label, view));

  const reminders = step.reminders
    .map((reminder, index) => ({ ...reminder, index, time: step.start + reminder.offset }))
    .filter(({ time }) => time >= span.from && time <= span.to);
  bar.append(...reminders.map(({ time }) => createNotch(time - start, view)));
  const reminderNotes = reminders.map((reminder) => reminderNote(step, reminder, barBottom, view));
  if (fitsInside) return { bar, notes: reminderNotes };
  const hangingLabel = {
    ...label, anchor: toPixels(start), barBottom, className: 'note', repeatsBar: true, width: textWidth + NOTE_PADDING,
  };
  return { bar, notes: [hangingLabel, ...reminderNotes] };
}

function drawNote(note, barsHeight, view) {
  const top = barsHeight + note.lane * NOTE_HEIGHT;
  const leader = createElement('i', 'timeline__leader');
  leader.style.left = toRem(note.anchor);
  leader.style.top = toRem(note.barBottom);
  leader.style.height = toRem(top + NOTE_HEIGHT - LEADER_GAP - note.barBottom);

  const label = createLabel(note.className, note, view);
  // Screen readers have already heard this from the bar itself.
  if (note.repeatsBar && !view.isSheet) label.setAttribute('aria-hidden', 'true');
  label.style.left = toRem(note.left);
  label.style.top = toRem(top);
  return [leader, label];
}

function drawName(dish, { isSheet, selectedDishes }) {
  const name = createElement(isSheet ? 'div' : 'button', 'timeline__name', dish.name);
  name.dir = 'auto';
  if (isSheet) return name;
  name.type = 'button';
  name.dataset.dish = dish.index;
  name.title = translate('timeline.selectDish', { dish: dish.name });
  name.setAttribute('aria-pressed', String(selectedDishes.has(dish.index)));
  return name;
}

function drawTrack(dish, view) {
  const track = createElement('div', 'timeline__track');
  const { laneCount, laneOf } = stackSteps(dish.steps);
  const barsHeight = laneCount * LANE_HEIGHT;
  const drawn = dish.steps.map((step) => drawStep(step, laneOf.get(step.id) * LANE_HEIGHT, view));
  const notes = stackNotes(drawn.flatMap((step) => step.notes), view.chartWidth);

  track.append(...drawn.map((step) => step.bar), ...notes.placed.flatMap((note) => drawNote(note, barsHeight, view)));
  if (!dish.steps.length) track.append(createElement('span', 'timeline__empty', translate('timeline.empty')));
  track.style.height = toRem(barsHeight + notes.laneCount * NOTE_HEIGHT + LEADER_GAP);
  return track;
}

export function drawRow(dish, view) {
  const row = createElement('div', 'timeline__row');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', dish.name);
  row.append(drawName(dish, view), drawTrack(dish, view));
  return row;
}

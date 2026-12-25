import { displayDuration, displayTime, translate } from '../../i18n/index.js';
import { isFaint } from '../../plan/colours.js';
import { dayOf } from '../../plan/days.js';
import { createElement, setFill } from '../dom.js';
import { toRem } from '../text-size.js';
import { measureText, stackNotes, stackSteps } from './labels.js';

const BAR_HEIGHT = 34;
const BAR_GAP = 2;
const BAR_PADDING = 18;
const MIN_BAR_WIDTH = 4;
const LANE_HEIGHT = BAR_HEIGHT + 4;
const NOTE_HEIGHT = 18;
const NOTE_PADDING = 8;
const LEADER_GAP = 4;

function describeStep(step, { day, parts }) {
  // By the next day, what matters is when it finishes.
  if (dayOf(step.start) < day) return { detail: translate('timeline.until', { time: displayTime(step.end) }), name: step.name };
  return parts.describeStep(step);
}

function labelWidth(wording, { parts }) {
  const { detail, lead, name } = wording;
  return measureText([lead, name, detail].filter(Boolean).join(' ')) + parts.widthBesideText(wording);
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

function createBar(step, top, { end, start, width }, summary, view) {
  const { parts, plan, toPixels } = view;
  const fill = parts.fillOf(plan.palette[step.colour]);
  const carriesOn = end < step.end;
  const bar = parts.createBar(step, { canResize: !carriesOn, summary });
  bar.classList.toggle('bar--faint', isFaint(fill));
  bar.classList.toggle('bar--carried-on', start > step.start);
  bar.classList.toggle('bar--carries-on', carriesOn);
  bar.dataset.id = step.id;
  bar.dataset.day = view.day;
  bar.style.left = toRem(toPixels(start));
  bar.style.top = toRem(top);
  bar.style.width = toRem(width);
  bar.style.height = toRem(BAR_HEIGHT);
  setFill(bar, fill);
  return bar;
}

function createNotch(offset, { pixelsPerMinute }) {
  const notch = createElement('span', 'bar__notch');
  notch.style.left = toRem(offset * pixelsPerMinute);
  return notch;
}

function reminderNote(step, reminder, barBottom, view) {
  const { index, time } = reminder;
  const wording = view.parts.describeReminder(reminder);
  return {
    anchor: view.toPixels(time),
    barBottom,
    className: 'note note--reminder',
    key: `${step.key}/${index}`,
    repeatsBar: false,
    summary: translate('timeline.reminder', { dish: step.dish, reminder: reminder.name, time: displayTime(time) }),
    width: labelWidth(wording, view) + NOTE_PADDING,
    wording,
  };
}

// An overnight step carries on past the edge of the timeline.
function visiblePart(step, { pixelsPerMinute, span }) {
  const start = Math.max(step.start, span.from);
  const end = Math.min(step.end, span.to);
  return { end, start, width: Math.max(MIN_BAR_WIDTH, (end - start) * pixelsPerMinute - BAR_GAP) };
}

function drawStep(step, top, view) {
  const { isShown, toPixels } = view;
  const part = visiblePart(step, view);
  const { start, width } = part;
  const barBottom = top + BAR_HEIGHT;
  const summary = summarise(step);
  const bar = createBar(step, top, part, summary, view);

  const wording = describeStep(step, view);
  const textWidth = labelWidth(wording, view);
  const label = { key: step.key, summary, wording };
  const fitsInside = textWidth + BAR_PADDING <= width;
  if (fitsInside) bar.append(view.parts.createLabel('bar__label', label));

  const reminders = step.reminders
    .map((reminder, index) => ({ ...reminder, index, time: step.start + reminder.offset }))
    .filter(({ time }) => isShown(time));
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

  const label = view.parts.createLabel(note.className, note);
  label.style.left = toRem(note.left);
  label.style.top = toRem(top);
  return [leader, label];
}

function drawName(dish, { parts }) {
  const name = parts.createName(dish);
  name.dir = 'auto';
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

const INTERVALS = [5, 10, 15, 30, 60, 120, 180, 240, 360];
// Room for a time, with enough space around it to read it at a glance.
const MIN_GAP = 60;

function chooseInterval(pixelsPerMinute) {
  return INTERVALS.find((minutes) => minutes * pixelsPerMinute >= MIN_GAP) ?? INTERVALS.at(-1);
}

export function timeMarks({ from, to }, pixelsPerMinute) {
  const interval = chooseInterval(pixelsPerMinute);
  const marks = [];
  for (let time = Math.ceil(from / interval) * interval; time <= to; time += interval) marks.push(time);
  return marks;
}

import { longestWindow, timeWindow } from '../../plan/queries.js';

// The editor leaves half an hour free at each end to drag steps into, and
// scrolls sideways rather than squash an hour smaller than this.
const SIZES = {
  editor: { margin: 30, nameWidth: 148, smallestHour: 104 },
  preview: { margin: 0, nameWidth: 130, smallestHour: 0 },
};

// How a day is laid out in the width there is, for the usual text size.
export function fitDay(plan, day, mode, room) {
  const { margin, nameWidth, smallestHour } = SIZES[mode];
  const spans = plan.days.map((_, index) => timeWindow(plan, index, margin));
  const minutesAcross = longestWindow(spans);
  const width = Math.max(room, nameWidth + (minutesAcross / 60) * smallestHour);
  const chartWidth = width - nameWidth;
  const pixelsPerMinute = chartWidth / minutesAcross;
  const span = spans[day];
  return {
    chartWidth,
    isShown: (time) => time >= span.from && time <= span.to,
    nameWidth,
    pixelsPerMinute,
    span,
    toPixels: (time) => (time - span.from) * pixelsPerMinute,
    width,
  };
}

import { displayTime } from '../../i18n/index.js';
import { tint } from '../../plan/colours.js';
import { createElement } from '../dom.js';
import { followNow } from '../now.js';
import { createTick } from '../ticks.js';
import { fillLabel } from './labels.js';
import { placeNowLine } from './now-line.js';

const TICK_WIDTH = 20;

// What only the preview's timeline has: paler colours, a tick box on every
// label, and the current time. Labels lead with the time, as that's what you
// look for while cooking.
export function createPreviewParts() {
  return {
    className: 'timeline timeline--sheet',

    createBar: () => createElement('div', 'bar'),

    createLabel(className, { key, summary, wording }) {
      const label = createElement('label', className);
      label.append(createTick(key, summary));
      fillLabel(label, wording);
      return label;
    },

    createName: ({ name }) => createElement('div', 'timeline__name', name),

    describeReminder: ({ name, time }) => ({ lead: displayTime(time), name }),

    describeStep: ({ name, start }) => ({ lead: displayTime(start), name }),

    fillOf: tint,

    finish(timeline, view) {
      followNow(timeline, view.plan, (now) => placeNowLine(timeline, view, now));
    },

    widthBesideText: () => TICK_WIDTH,
  };
}

import { displayDuration, displayTime, translate } from '../../i18n/index.js';
import { createElement } from '../dom.js';
import { toRem } from '../text-size.js';
import { fillLabel } from './labels.js';
import { drawLine } from './lines.js';

const LOCK_WIDTH = 14;

function createDragFlag(time, { toPixels }) {
  const flag = createElement('span', 'timeline__flag timeline__flag--drag', displayTime(time));
  flag.setAttribute('aria-hidden', 'true');
  flag.style.left = toRem(toPixels(time));
  return flag;
}

// What only the editor's timeline has: dishes and steps are buttons that can be
// picked and dragged, and lines show where a step is being dragged to.
export function createEditorParts({ dragTime, guide, lockedSteps, selectedDishes, selectedSteps }) {
  return {
    className: 'timeline',

    createBar(step, { canResize, summary }) {
      const isSelected = selectedSteps.has(step.id);
      const bar = createElement('button', 'bar');
      bar.type = 'button';
      bar.title = summary;
      bar.setAttribute('aria-label', summary);
      bar.setAttribute('aria-pressed', String(isSelected));
      bar.classList.toggle('bar--linked', lockedSteps.has(step.id) && !isSelected);
      if (canResize) {
        const grip = createElement('span', 'bar__grip');
        grip.dataset.grip = '';
        bar.append(grip);
      }
      return bar;
    },

    createLabel(className, { repeatsBar, wording }) {
      const label = createElement('span', className);
      // Screen readers have already heard this from the bar itself.
      if (repeatsBar) label.setAttribute('aria-hidden', 'true');
      fillLabel(label, wording);
      return label;
    },

    createName({ index, name }) {
      const button = createElement('button', 'timeline__name', name);
      button.type = 'button';
      button.dataset.dish = index;
      button.title = translate('timeline.selectDish', { dish: name });
      button.setAttribute('aria-pressed', String(selectedDishes.has(index)));
      return button;
    },

    describeReminder: ({ name, time }) => ({ detail: displayTime(time), name }),

    describeStep: ({ duration, lock, name }) => ({ detail: displayDuration(duration), isLocked: Boolean(lock), name }),

    fillOf: (colour) => colour,

    finish(timeline, view) {
      if (guide !== null && view.isShown(guide)) drawLine(timeline, view, 'guide', guide);
      if (dragTime === null || !view.isShown(dragTime)) return;
      drawLine(timeline, view, 'drag', dragTime);
      timeline.querySelector('.timeline__hours').append(createDragFlag(dragTime, view));
    },

    widthBesideText: ({ isLocked }) => (isLocked ? LOCK_WIDTH : 0),
  };
}

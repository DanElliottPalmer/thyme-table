import { displayDay, translate } from '../i18n/index.js';

// A plan for one day only has a name for it if someone wrote one.
export function dayNames({ days }) {
  return days.map(({ name, date }, index) => {
    if (!name && date !== null) return displayDay(date);
    if (name || days.length === 1) return name;
    return translate('day.number', { number: index + 1 });
  });
}

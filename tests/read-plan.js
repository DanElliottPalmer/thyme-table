import { locales, unitWords } from '../src/i18n/index.js';
import { parsePlan } from '../src/plan/schedule.js';

const english = locales['en-GB'];

export const language = {
  unitWords,
  names: { step: english['plan.step'], serve: english['plan.serve'] },
  examples: {
    dish: english['example.dish'], step: english['example.step'], reminder: english['example.reminder'], serve: english['example.serve'],
  },
};

export function readPlan(source) {
  return parsePlan(source, language);
}

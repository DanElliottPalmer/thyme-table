import { locales } from '../src/i18n/index.js';
import { parsePlan } from '../src/plan/schedule.js';

const english = locales['en-GB'];

export const language = {
  examples: {
    dish: english['example.dish'], reminder: english['example.reminder'], serve: english['example.serve'], step: english['example.step'],
  },
  names: { serve: english['plan.serve'], step: english['plan.step'] },
};

export function readPlan(source) {
  return parsePlan(source, language);
}

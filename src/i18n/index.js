// Picks the interface language and fills in its wording.
import enGB from './en-GB.js';

export const locales = { 'en-GB': enGB };
const FALLBACK = 'en-GB';

// Exact match first ("en-GB"), then any region of the same language.
export function chooseLocale(wanted, available) {
  for (const tag of wanted) {
    const language = tag.split('-')[0].toLowerCase();
    const match = available.find((a) => a.toLowerCase() === tag.toLowerCase()) ??
      available.find((a) => a.split('-')[0].toLowerCase() === language);
    if (match) return match;
  }
  return FALLBACK;
}

export const locale = chooseLocale(globalThis.navigator?.languages ?? [], Object.keys(locales));
const clockFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export function t(key, values = {}) {
  const message = locales[locale][key] ?? locales[FALLBACK][key] ?? key;
  return message.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all));
}

export const clock = (mins) => clockFormat.format(new Date(mins * 60000));
export const lower = (text) => text.toLocaleLowerCase(locale);

export function duration(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return t('duration.minutes', { minutes });
  return t(minutes ? 'duration.both' : 'duration.hours', { hours, minutes });
}

// Fills elements marked data-i18n, data-i18n-title or data-i18n-aria-label.
export function applyWording(doc) {
  doc.documentElement.lang = locale;
  for (const node of doc.querySelectorAll('[data-i18n]')) {
    node.replaceChildren(...t(node.dataset.i18n).split('**').map((text, i) => {
      if (i % 2 === 0) return text;
      const bold = doc.createElement('b');
      bold.textContent = text;
      return bold;
    }));
  }
  for (const name of ['title', 'aria-label']) {
    for (const node of doc.querySelectorAll(`[data-i18n-${name}]`)) {
      node.setAttribute(name, t(node.getAttribute(`data-i18n-${name}`)));
    }
  }
}

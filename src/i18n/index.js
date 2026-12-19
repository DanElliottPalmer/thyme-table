import enGB from './en-GB.js';
import frFR from './fr-FR.js';
import { dateOf } from '../syntax/units.js';

const FALLBACK = 'en-GB';
const MILLISECONDS_IN_MINUTE = 60 * 1000;

export const locales = { 'en-GB': enGB, 'fr-FR': frFR };

function languageOf(tag) {
  return tag.split('-')[0].toLowerCase();
}

export function chooseLocale(wanted, available) {
  for (const tag of wanted) {
    const exact = available.find((candidate) => candidate.toLowerCase() === tag.toLowerCase());
    const sameLanguage = available.find((candidate) => languageOf(candidate) === languageOf(tag));
    if (exact || sameLanguage) return exact ?? sameLanguage;
  }
  return FALLBACK;
}

export let locale = FALLBACK;
let clockFormat = null;
let dateFormat = null;
let dayFormat = null;

export function setLocale(preferred = null) {
  const wanted = [preferred, ...(globalThis.navigator?.languages ?? [])].filter(Boolean);
  locale = chooseLocale(wanted, Object.keys(locales));
  // Times are minutes since midnight, so UTC keeps the local time zone out of it.
  clockFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
  dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

setLocale();

export function translate(key, values = {}) {
  const message = locales[locale][key] ?? locales[FALLBACK][key] ?? key;
  return message.replace(/\{(\w+)\}/g, (placeholder, name) => (name in values ? String(values[name]) : placeholder));
}

export function displayTime(time) {
  return clockFormat.format(new Date(time * MILLISECONDS_IN_MINUTE));
}

export function displayDay(day) {
  return dayFormat.format(dateOf(day));
}

export function displayDate(timestamp) {
  return dateFormat.format(timestamp);
}

export function displayDuration(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return translate('duration.minutes', { minutes });
  if (!minutes) return translate('duration.hours', { hours });
  return translate('duration.both', { hours, minutes });
}

export function lowerCase(text) {
  return text.toLocaleLowerCase(locale);
}

function boldStarred(text, page) {
  return text.split('**').map((part, index) => {
    const isStarred = index % 2 === 1;
    if (!isStarred) return part;
    const bold = page.createElement('b');
    bold.textContent = part;
    return bold;
  });
}

export function applyWording(page) {
  page.documentElement.lang = locale;
  for (const element of page.querySelectorAll('[data-i18n]')) {
    element.replaceChildren(...boldStarred(translate(element.dataset.i18n), page));
  }
  for (const attribute of ['title', 'aria-label']) {
    const keyAttribute = `data-i18n-${attribute}`;
    for (const element of page.querySelectorAll(`[${keyAttribute}]`)) {
      element.setAttribute(attribute, translate(element.getAttribute(keyAttribute)));
    }
  }
}

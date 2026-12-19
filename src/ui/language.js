import { applyWording, locale, locales, setLocale } from '../i18n/index.js';
import { readLanguage, writeLanguage } from '../storage/saved.js';
import { byId, createElement } from './dom.js';
import { drawStatus } from './saving.js';
import { show, state } from './state.js';
import { drawTextToggle } from './views.js';

// Each language is named in itself, so people can find theirs whatever the
// page is in.
function nameOf(tag) {
  const name = new Intl.DisplayNames(tag, { type: 'language', languageDisplay: 'standard', style: 'short' }).of(tag);
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
}

function createOption(tag) {
  const option = createElement('option', '', nameOf(tag));
  option.value = tag;
  option.lang = tag;
  return option;
}

function onChange(event) {
  setLocale(event.target.value);
  writeLanguage(locale);
  applyWording(document);
  drawStatus();
  drawTextToggle();
  show(state.text);
}

export function enableLanguages() {
  setLocale(readLanguage());
  applyWording(document);
  byId('language').replaceChildren(...Object.keys(locales).map(createOption));
  byId('language').value = locale;
  byId('language').addEventListener('change', onChange);
}

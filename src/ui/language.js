import { applyWording, locale, locales, setLocale } from '../i18n/index.js';
import { readLanguage, writeLanguage } from '../storage/saved.js';
import { createElement } from './dom.js';
import { drawTextToggle } from './layout.js';
import { drawStatus } from './saving.js';
import { show, state } from './state.js';

// Each language is named in itself, so people can find theirs whatever the
// page is in.
function nameOf(tag) {
  const name = new Intl.DisplayNames(tag, { languageDisplay: 'standard', style: 'short', type: 'language' }).of(tag);
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
}

function createOption(tag) {
  const option = createElement('option', '', nameOf(tag));
  option.value = tag;
  option.lang = tag;
  return option;
}

// Each layout has its own list of languages.
function languageLists() {
  return document.querySelectorAll('.language');
}

function onChange(event) {
  setLocale(event.target.value);
  writeLanguage(locale);
  for (const list of languageLists()) list.value = locale;
  applyWording(document);
  drawStatus();
  drawTextToggle();
  show(state.text);
}

export function enableLanguages() {
  setLocale(readLanguage());
  applyWording(document);
  for (const list of languageLists()) {
    list.replaceChildren(...Object.keys(locales).map(createOption));
    list.value = locale;
    list.addEventListener('change', onChange);
  }
}

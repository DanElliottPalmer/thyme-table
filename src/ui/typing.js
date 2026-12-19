import { byId, createElement } from './dom.js';
import { commitTyping } from './history.js';
import { isPhone } from './screen.js';

// Browser bars come and go by less than this, and keyboards are always taller.
const SMALLEST_KEYBOARD = 150;

function heightUpToCaret(editor) {
  const copy = createElement('div', 'writing__text writing__text--copy', `${editor.value.slice(0, editor.selectionEnd)}\u200b`);
  copy.style.width = `${editor.clientWidth}px`;
  editor.after(copy);
  const height = copy.offsetHeight;
  copy.remove();
  return height;
}

// Browsers only do this for real key presses, and can't say where the caret is.
function scrollToCaret(editor) {
  const bottom = heightUpToCaret(editor);
  const top = bottom - 2 * parseFloat(getComputedStyle(editor).lineHeight);
  const lowest = Math.max(0, top);
  const highest = bottom - editor.clientHeight;
  editor.scrollTop = Math.min(lowest, Math.max(highest, editor.scrollTop));
}

function isMidLine({ value, selectionStart }) {
  const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
  return value.slice(lineStart, selectionStart).trim() !== '';
}

function insertSymbol(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const editor = byId('plan-text');
  editor.focus();
  const needsNewLine = 'ownLine' in button.dataset && isMidLine(editor);
  const symbol = needsNewLine ? `\n${button.textContent}` : button.textContent;
  editor.setRangeText(symbol, editor.selectionStart, editor.selectionEnd, 'end');
  commitTyping(editor.value);
  scrollToCaret(editor);
}

// Phones lay a keyboard over the page without telling it to shrink.
function fitAboveKeyboard() {
  const { height, offsetTop, scale } = window.visualViewport;
  // Zooming in also shrinks what is visible, and shouldn't change the layout.
  const isZoomed = scale > 1.01;
  const visibleHeight = height * scale;
  const { style, classList } = document.body;
  style.setProperty('--visible-top', isZoomed ? '0px' : `${offsetTop}px`);
  style.setProperty('--visible-height', `${visibleHeight}px`);
  const hasKeyboard = document.documentElement.clientHeight - visibleHeight > SMALLEST_KEYBOARD;
  classList.toggle('app--typing', isPhone() && hasKeyboard);
  if (hasKeyboard && document.activeElement === byId('plan-text')) scrollToCaret(byId('plan-text'));
}

export function enableTyping() {
  byId('symbols').addEventListener('click', insertSymbol);
  // Stops the press taking focus from the text, which would close the keyboard.
  byId('symbols').addEventListener('mousedown', (event) => event.preventDefault());
  window.visualViewport.addEventListener('resize', fitAboveKeyboard);
  window.visualViewport.addEventListener('scroll', fitAboveKeyboard);
  fitAboveKeyboard();
}

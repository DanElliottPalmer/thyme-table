import test from 'node:test';
import assert from 'node:assert/strict';
import { createView } from '../src/view.js';

// A screen, a page and its address, kept in memory.
function createBrowser({ isPhone = false, previewScroll = 0, query = {} } = {}) {
  const browser = { drawn: [], isPhone, isTextOpen: true, previewScroll, query, scroll: 0 };
  let onScreenChange = null;
  const view = createView({
    address: {
      readQuery: (name) => browser.query[name] ?? null,
      writeQuery: (name, value) => { browser.query[name] = value; },
    },
    page: {
      getScroll: () => browser.scroll,
      setScroll: (position) => { browser.scroll = position; },
    },
    saved: {
      readPreviewScroll: () => browser.previewScroll,
      readTextOpen: () => browser.isTextOpen,
      writePreviewScroll: (position) => { browser.previewScroll = position; },
      writeTextOpen: (isOpen) => { browser.isTextOpen = isOpen; },
    },
    screen: {
      isPhone: () => browser.isPhone,
      onScreenChange: (callback) => { onScreenChange = callback; },
    },
  });
  view.onChange(() => browser.drawn.push(['editor', 'preview', 'phoneText', 'phoneOrder'].find(view.is)));
  function turnInto(phone) {
    browser.isPhone = phone;
    onScreenChange();
  }
  return { browser, turnInto, view };
}

test('laptops open on the editor and phones on the running order', () => {
  for (const [isPhone, expected] of [[false, 'editor'], [true, 'phoneOrder']]) {
    const { browser, view } = createBrowser({ isPhone });
    view.start({ opensInPreview: false });
    assert.deepEqual(browser.drawn, [expected]);
  }
});

test('a refresh stays on the preview, at the same place', () => {
  const { browser, view } = createBrowser({ previewScroll: 700, query: { preview: '' } });
  view.start({ opensInPreview: false });
  assert.deepEqual(browser.drawn, ['preview']);
  assert.equal(browser.scroll, 700);
  browser.scroll = 900;
  view.rememberScroll();
  assert.equal(browser.previewScroll, 900);
});

test('a plan opened from a link starts at the top of the preview', () => {
  const { browser, view } = createBrowser({ previewScroll: 700 });
  view.start({ opensInPreview: true });
  assert.deepEqual(browser.drawn, ['preview']);
  assert.equal(browser.scroll, 0);
  assert.equal(browser.query.preview, '');
});

test('phones have no preview', () => {
  const { browser, turnInto, view } = createBrowser({ isPhone: true, query: { preview: '' } });
  view.start({ opensInPreview: true });
  assert.ok(view.is('phoneOrder'));
  assert.equal(browser.query.preview, null);
  turnInto(false);
  view.openPreview();
  turnInto(true);
  turnInto(false);
  assert.ok(view.is('editor'));
});

test('opening the text shows it in any view', () => {
  const laptop = createBrowser();
  laptop.view.toggleText();
  assert.equal(laptop.browser.isTextOpen, false);
  laptop.view.openPreview();
  laptop.view.openText();
  assert.ok(laptop.view.is('editor'));
  assert.ok(laptop.view.isTextOpen());

  const phone = createBrowser({ isPhone: true });
  phone.view.toggleText();
  assert.ok(phone.view.isTextOpen());
  phone.view.openText();
  assert.ok(phone.view.is('phoneText'));
  phone.view.openOrder();
  assert.ok(phone.view.is('phoneOrder'));
});

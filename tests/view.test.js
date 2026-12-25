import test from 'node:test';
import assert from 'node:assert/strict';
import { createView } from '../src/view.js';

// A screen, a page and its address, kept in memory.
function createBrowser({ address = '/', isPhone = false, place = null, query = {} } = {}) {
  const browser = { drawn: [], isPhone, isTextOpen: true, place, query, scroll: {} };
  let onScreenChange = null;
  const view = createView({
    address: {
      readAddress: () => address,
      readQuery: (name) => browser.query[name] ?? null,
      writeQuery: (name, value) => { browser.query[name] = value; },
    },
    page: {
      getScroll: (name) => browser.scroll[name] ?? 0,
      setScroll: (name, position) => { browser.scroll[name] = position; },
    },
    saved: {
      readPlace: () => browser.place,
      readTextOpen: () => browser.isTextOpen,
      writePlace: (newPlace) => { browser.place = newPlace; },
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
  const place = { address: '/', scroll: 700, view: 'preview' };
  const { browser, view } = createBrowser({ place, query: { preview: '' } });
  view.start({ opensInPreview: false });
  assert.deepEqual(browser.drawn, ['preview']);
  assert.equal(browser.scroll.preview, 700);
  browser.scroll.preview = 900;
  view.rememberPlace();
  assert.deepEqual(browser.place, { address: '/', scroll: 900, view: 'preview' });
});

test('a refresh on a phone comes back to the same tab, at the same place', () => {
  for (const name of ['phoneText', 'phoneOrder']) {
    const { browser, view } = createBrowser({ isPhone: true, place: { address: '/', scroll: 300, view: name } });
    view.start({ opensInPreview: false });
    assert.deepEqual(browser.drawn, [name]);
    assert.deepEqual(browser.scroll, { [name]: 300 });
  }
});

test('a link opened in the same tab on a phone starts on the running order', () => {
  const place = { address: '/', scroll: 300, view: 'phoneText' };
  const { browser, view } = createBrowser({ address: '/?share=pie', isPhone: true, place });
  view.start({ opensInPreview: true });
  assert.deepEqual(browser.drawn, ['phoneOrder']);
  assert.deepEqual(browser.scroll, {});
});

test('a plan opened from a link starts at the top of the preview', () => {
  const { browser, view } = createBrowser({ address: '/?share=pie', place: { address: '/?preview', scroll: 700, view: 'preview' } });
  view.start({ opensInPreview: true });
  assert.deepEqual(browser.drawn, ['preview']);
  assert.deepEqual(browser.scroll, {});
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

const PREVIEW = 'preview';

// What is on screen. Laptops have the editor, with the plan text open or
// closed, and the preview. Phones show one thing at a time: the plan text or
// the running order, which they open on as it's the one for cooking from.
//
// The view is 'editor', 'preview', 'phoneText' or 'phoneOrder'.
export function createView({ address, page, saved, screen }) {
  let draw = () => {};
  let isPreviewing = false;
  let isTextOpen = saved.readTextOpen();
  let isWritingOnPhone = false;

  function current() {
    if (screen.isPhone()) return isWritingOnPhone ? 'phoneText' : 'phoneOrder';
    return isPreviewing ? 'preview' : 'editor';
  }

  function is(view) {
    return current() === view;
  }

  // Kept in the address, so that a refresh stays on the preview.
  function change() {
    address.writeQuery(PREVIEW, is('preview') ? '' : null);
    draw();
  }

  function setPreviewing(previewing) {
    isPreviewing = previewing;
    change();
    page.setScroll('preview', 0);
  }

  function setTextOpen(isOpen) {
    isTextOpen = isOpen;
    saved.writeTextOpen(isOpen);
    change();
  }

  function openText() {
    isPreviewing = false;
    isWritingOnPhone = screen.isPhone();
    if (isWritingOnPhone) change();
    else setTextOpen(true);
  }

  function toggleText() {
    if (!screen.isPhone()) setTextOpen(!isTextOpen);
  }

  function openOrder() {
    isWritingOnPhone = false;
    change();
  }

  // Called once there is a plan to show. A refresh comes back to the same place,
  // but a link opened in the same tab starts afresh.
  function start({ opensInPreview }) {
    const place = saved.readPlace();
    const isRefresh = place?.address === address.readAddress();
    const wasPreviewing = address.readQuery(PREVIEW) !== null;
    // Phones have no preview, as a whole page would be too small to read.
    isPreviewing = (opensInPreview || wasPreviewing) && !screen.isPhone();
    isWritingOnPhone = isRefresh && place.view === 'phoneText';
    change();
    if (isRefresh && is(place.view)) page.setScroll(place.view, place.scroll);
  }

  function rememberPlace() {
    const view = current();
    saved.writePlace({ address: address.readAddress(), scroll: page.getScroll(view), view });
  }

  screen.onScreenChange(() => {
    if (screen.isPhone()) isPreviewing = false;
    change();
  });

  return {
    closePreview: () => setPreviewing(false),
    is,
    isTextOpen: () => isTextOpen,
    onChange(callback) {
      draw = callback;
    },
    openOrder,
    openPreview: () => setPreviewing(true),
    openText,
    rememberPlace,
    start,
    toggleText,
  };
}

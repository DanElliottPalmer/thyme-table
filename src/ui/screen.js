// The second half is for phones on their side, which are wide but very short.
const phone = window.matchMedia('(max-width: 47.5em), (max-height: 31.25em) and (pointer: coarse)');

export function isPhone() {
  return phone.matches;
}

export function onScreenChange(callback) {
  phone.addEventListener('change', callback);
}

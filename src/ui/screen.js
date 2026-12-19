// The second half is for phones on their side, which are wide but very short.
const phone = window.matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)');

export function isPhone() {
  return phone.matches;
}

export function onScreenChange(callback) {
  phone.addEventListener('change', callback);
}

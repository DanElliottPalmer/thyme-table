const USUAL_TEXT_SIZE = 16;

// Sizes in the code are for the usual text size. These two turn them into ones
// that follow the size chosen in the browser, and turn measurements back.
export function toRem(size) {
  return `${size / USUAL_TEXT_SIZE}rem`;
}

export function textScale() {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) / USUAL_TEXT_SIZE;
}

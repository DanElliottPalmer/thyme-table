// The ten numbered colours a plan can use, and how to read and print them.
import { COLOUR_NAMES } from './colour-names.js';

// Grey, red, orange, yellow, green, teal, blue, indigo, purple, pink.
export const PALETTE = ['#d6d3cd', '#f09a8c', '#f4b57a', '#f6d36b', '#a9d39a', '#8fd0c2', '#b5d5e6', '#a9b6ec', '#cdb0e6', '#f2b3d0'];
const INK = '#37352f';
const PAPER = '#ffffff';

// Hex or a CSS colour name, as six-digit hex. Null if it is neither.
export function parseColour(text) {
  const value = text.trim().toLowerCase();
  if (/^#[\da-f]{6}$/.test(value)) return value;
  if (/^#[\da-f]{3}$/.test(value)) return value.replace(/[\da-f]/g, '$&$&');
  return COLOUR_NAMES.has(value) ? `#${COLOUR_NAMES.get(value)}` : null;
}

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Halfway to white, to save ink on the printout.
export const tint = (hex) => `#${channels(hex).map((c) => Math.round((c + 255) / 2).toString(16).padStart(2, '0')).join('')}`;

function luminance(hex) {
  const [r, g, b] = channels(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

// Dark or light text, whichever is easier to read on this colour.
export const textOn = (hex) => (contrast(hex, INK) >= contrast(hex, PAPER) ? INK : PAPER);
// Too close to the page to see without an outline.
export const isFaint = (hex) => contrast(hex, PAPER) < 1.2;

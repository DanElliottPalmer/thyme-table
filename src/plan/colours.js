import { COLOUR_NAMES } from './colour-names.js';

const GREY = '#d6d3cd';
const RED = '#f09a8c';
const ORANGE = '#f4b57a';
const YELLOW = '#f6d36b';
const GREEN = '#a9d39a';
const TEAL = '#8fd0c2';
const BLUE = '#b5d5e6';
const INDIGO = '#a9b6ec';
const PURPLE = '#cdb0e6';
const PINK = '#f2b3d0';
const INK = '#37352f';
const PAPER = '#ffffff';
const FAINT_CONTRAST = 1.2;

export const PALETTE = [GREY, RED, ORANGE, YELLOW, GREEN, TEAL, BLUE, INDIGO, PURPLE, PINK];

export function parseColour(text) {
  const written = text.trim().toLowerCase();
  if (/^#[\da-f]{6}$/.test(written)) return written;
  if (/^#[\da-f]{3}$/.test(written)) return written.replace(/[\da-f]/g, '$&$&');
  return COLOUR_NAMES.has(written) ? `#${COLOUR_NAMES.get(written)}` : null;
}

function channelsOf(hex) {
  return [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((channel) => parseInt(channel, 16));
}

function halfwayToWhite(channel) {
  return Math.round((channel + 255) / 2);
}

export function tint(hex) {
  const channels = channelsOf(hex).map((channel) => halfwayToWhite(channel).toString(16).padStart(2, '0'));
  return `#${channels.join('')}`;
}

// These odd numbers are the WCAG formula for how bright a colour looks.
function linearLight(channel) {
  const level = channel / 255;
  return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const [red, green, blue] = channelsOf(hex).map(linearLight);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(hex, otherHex) {
  const luminances = [luminance(hex), luminance(otherHex)];
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

export function textOn(hex) {
  return contrast(hex, INK) >= contrast(hex, PAPER) ? INK : PAPER;
}

export function isFaint(hex) {
  return contrast(hex, PAPER) < FAINT_CONTRAST;
}

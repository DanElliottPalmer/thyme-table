import * as saved from '../storage/saved.js';
import { createView } from '../view.js';
import * as address from './address.js';
import * as screen from './screen.js';

const page = {
  getScroll: () => Math.round(window.scrollY),
  setScroll: (position) => window.scrollTo(0, position),
};

export const view = createView({ address, page, saved, screen });

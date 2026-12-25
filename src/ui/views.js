import * as saved from '../storage/saved.js';
import { createView } from '../view.js';
import * as address from './address.js';
import { byId } from './dom.js';
import * as screen from './screen.js';

// On phones the page itself stays still, and what is inside it scrolls.
function scrollerOf(view) {
  switch (view) {
    case 'phoneOrder':
      return byId('schedule');
    case 'phoneText':
      return byId('plan-text');
    default:
      return document.scrollingElement;
  }
}

const page = {
  getScroll: (view) => Math.round(scrollerOf(view).scrollTop),
  setScroll(view, position) {
    scrollerOf(view).scrollTop = position;
  },
};

export const view = createView({ address, page, saved, screen });

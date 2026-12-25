# Thyme table

Plan every meal, step-by-step, and never get in a stew.

Write a plan as text, see it as a timeline, and print it to cross off.

**[Open Thyme table](https://danelliottpalmer.github.io/thyme-table/)**

![A dinner of huevos rotos, written as text on the left and drawn on the right as a timeline that ends with dinner at 19:00](docs/screenshot.png)

The example is adapted from
[Huevos Rotos (Broken Eggs)](https://cooking.nytimes.com/recipes/1020055-huevos-rotos-broken-eggs)
by [Ali Slagle](https://cooking.nytimes.com/author/ali-slagle), NYT Cooking.

- Write each dish on a line, and the timeline updates as you type.
- Drag steps to move them, or lock some together so they move as one.
- Plan over several days, for a sourdough or a turkey that needs brining.
- Print a timeline and a running order for each day, with boxes to tick.
- On a phone, follow the steps as a list, with a line at the current time.

## Keeping several plans

Click the title to open another plan, start a new one or delete the one you're
in. Changes save by themselves, in this browser only. Each plan keeps its own
ticks, and takes its name from its first line.

**Copy share link** puts the whole plan in a `?share=` link. It opens on the
preview, and is only added to the other person's plans if they change or save
it. Anyone with the link can read the plan, and opening it sends the plan to
GitHub, which hosts the page.

## Writing a plan

```
Christmas dinner
#default1
#3 = gold
> serve 14:00
guests arrive 12:30
// defrost the turkey

Turkey: 09:00 prep 30m #3, roast 3h (baste @1h, foil off @-30m), rest 1h #6
Potatoes: 12:15 parboil 15m !kfm, roast 1h (toss @30m) !kfm
```

This is a turkey and its potatoes, with the meal at 14:00. Steps run one after
another, and `(baste @1h)` is a reminder an hour into roasting.

[SYNTAX.md](SYNTAX.md) explains every part, including plans over several days.

## Running it yourself

```sh
npm start   # then open http://localhost:8437
npm test
```

There is nothing to install or build. It needs Node for the tests and Python 3
for the local server, because browsers won't load modules straight from disk.

Plans belong to the address they were made at, so ones made on `localhost` don't
appear on the published page. To move one, copy its share link and swap
`http://localhost:8437/` for the published address.

## Where things are

- `src/syntax/` reads plan text. `lexer.js` splits it into tokens, and `parser.js`
  turns those into a tree. Every part of the tree knows where it is in the text,
  and every mistake knows its line, its place and, where there is one, a fix.
- `src/plan/` works with that tree. `schedule.js` works out when each step
  starts, and `edits.js` changes the text. It knows nothing about the page.
- `src/ui/` is the page: `state.js` holds what is shown and picked, `history.js`
  makes every change, `actions.js` is what you can do to picked steps, and
  `timeline/` draws the chart. Phones get `schedule.js`, a list in time order,
  and `panel.js` to change a step, instead.
- `src/session.js` knows which plan is open and whether it is saved or shared, and
  `src/view.js` what is on screen: the editor, the preview or one of the phone's two.
- `src/storage/` keeps plans in the browser: `plans.js` has the plans and their
  ticks, and `saved.js` small choices such as the language.
- `src/i18n/` has the interface wording, one file per language. The page follows
  the browser until someone picks a language, which a cookie remembers. To add one, copy
  `en-GB.js`, translate the values and list it in `index.js`. `{name}` is filled
  in by the app, and `**stars**` make text bold.
- `styles/` is the CSS, in BEM, with states taken from attributes and pseudo-classes.

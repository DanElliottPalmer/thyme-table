# Food prep schedule

Plan a big meal as text, see it as a timeline, and print it to cross off.

```sh
npm start   # then open http://localhost:8437
npm test
```

There is nothing to install or build. It needs Node for the tests and Python 3
for the local server, because browsers won't load modules straight from disk.

## Keeping several plans

Click the title to open another plan, start a new one or delete the one you're
in. Changes save by themselves, in this browser only. Each plan keeps its own
ticks, and takes its name from its first line.

**Copy share link** puts the whole plan in a `?share=` link. It opens on the
preview, and is only added to the other person's plans if they change or save
it. Anyone with the link can read the plan, and so can whoever hosts the page.
A link made on `localhost` only opens on the same computer.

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

| Write | Meaning |
| --- | --- |
| First line | The title, if it has no time or colon |
| `> serve 14:00` | When you eat. Steps without a time count back from here |
| `guests arrive 12:30` | A line across the plan |
| `--- Saturday` | Starts a new day. Everything below it belongs to that day |
| `Dish: step, step` | A dish. Steps can also go on indented lines below it |
| `09:00 roast 3h` | A step, with an optional start time |
| `(baste @1h)` | A reminder, counted from the start of the step |
| `(foil off @-30m)` | A reminder, counted back from its end |
| `!kfm` | Steps with the same name are locked and move together |
| `#3` | A colour from 0 to 9 |
| `#default1` | The colour for steps without a number |
| `#3 = gold` | Changes a colour, by CSS name or hex code |
| `// text` | A note the plan ignores |

Durations use `h` and `m`, and times use the 24-hour clock, whatever language
the rest of the plan is in.

### Plans over several days

```
Sourdough
> eat 11:00

--- Friday
Dough: 17:00 mix 30m, prove 4h (fold @1h), shape 15m, chill 10h

--- Saturday 2026-12-26
Bread: heat oven 45m, bake 45m, cool 1h
```

You eat on the last day, so that is the only one whose steps can count back from
serving. On the others, each dish needs a start time. A step can run on past
midnight, and then shows on both days. Each day has its own timeline and running
order, and prints on its own pages.

The name and the date are both optional. A date on any one day, written as year,
month and day, is enough for the preview to show the current time on the right
day. A plan over several days with no date doesn't show it.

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
- `src/storage/` keeps plans in the browser: `plans.js` has the plans and their
  ticks, and `saved.js` small choices such as the language.
- `src/i18n/` has the interface wording, one file per language. The page follows
  the browser until someone picks a language, which a cookie remembers. To add one, copy
  `en-GB.js`, translate the values and list it in `index.js`. `{name}` is filled
  in by the app, and `**stars**` make text bold.
- `styles/` is the CSS, in BEM, with states taken from attributes and pseudo-classes.

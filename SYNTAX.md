# Plan syntax

A plan is plain text, with one thing on each line. Symbols mark what each part
is, so the words can be in any language.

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

## Lines

| Write | Meaning |
| --- | --- |
| `Christmas dinner` | The title. Only the first line can be one, and only if it isn't one of the lines below |
| `> serve 14:00` | When you eat. Any words work, or none. Without this line it is 14:00 |
| `guests arrive 12:30` | Some words and a time draw a line across the timeline |
| `Turkey: prep 30m, cook 2h` | A dish and its steps |
| `--- Saturday` | Starts a new day. See [Several days](#several-days) |
| `#default1` | The colour for steps that don't have their own. Without this line it is 1 |
| `#3 = gold` | Changes a colour. See [Colours](#colours) |
| `// defrost the turkey` | A note to yourself, which the plan ignores. It needs a line of its own |

Blank lines are ignored.

## Dishes

The name comes before the colon, and the steps after it, separated by commas.
When that gets long, steps can go on indented lines below:

```
Turkey:
  09:00 prep 30m, roast 3h
  rest 1h
```

## Steps

A step needs a duration. Everything else is optional:

```
Turkey: 09:00 roast 3h (baste @1h) !kfm #3
```

| Write | Meaning |
| --- | --- |
| `09:00` | When it starts. This goes first |
| `roast` | Its name, which can be several words |
| `3h` | How long it takes |
| `(baste @1h)` | A reminder. See [Reminders](#reminders) |
| `!kfm` | A lock. Steps with the same one move together when you drag them. The name can be any letters or numbers |
| `#3` | A colour, from 0 to 9 |

### When steps start

- A step with a time starts then.
- A step without one starts when the step before it ends.
- If the first steps of a dish have no time, they are counted back, so that they
  end when the next step with a time starts. If no step has a time, the last one
  ends when you eat.

### Times and durations

Times use the 24-hour clock with a colon, like `09:30` or `14:15`.

Durations use `h` and `m`: `45m`, `2h`, `1h 30m`, `1h30` or `1.5h`.

Both are the same whatever language the rest of the plan is in.

## Reminders

Reminders go in brackets within a step, with commas between them.

| Write | Meaning |
| --- | --- |
| `(baste @1h)` | 1 hour after the step starts |
| `(foil off @-30m)` | 30 minutes before it ends |
| `(baste @1h, foil off @-30m)` | Both |

## Colours

Each number from 0 to 9 is a colour. To change one, give it a
[CSS colour name](https://developer.mozilla.org/en-US/docs/Web/CSS/named-color)
or a hex code:

```
Christmas dinner
#3 = gold
#4 = #ff6347
Turkey: roast 3h #3, rest 1h #4
```

## Several days

A line starting with three or more dashes begins a new day. Everything below it
belongs to that day, until the next one. A plan without any is for one day.

```
Sourdough
> eat 11:00

--- Thursday
Starter: 09:00 feed 10m, 21:00 feed 10m

--- Friday
Starter: 09:00 feed 10m
Dough: 17:00 mix 30m, prove 4h (fold @1h), 22:00 shape 15m, chill 10h

--- Saturday 2026-12-26
Bread: heat oven 45m, bake 45m, cool 1h
```

- Days go in order, and **you eat on the last one**. The `>` line can be anywhere.
- Only the last day can count back from eating, so on the others each dish needs
  a step with a start time.
- A step can run past midnight, and then shows on both days. A step that follows
  it belongs to the dish's own day in the text, and moves with it.
- The name is optional. Days without one are called by their date, or numbered.
- The date is optional too, and is always year, month and day. One is enough to
  work out the other days, and puts the current time on the right day.
- Without a date, a day named after a weekday, like `Friday`, shows the current
  time on that day of the week.
- Phones turn typed hyphens into a long dash. `—` works as well.

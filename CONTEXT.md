# Thyme table

Plans for cooking a meal, written as text and shown as a timeline, a running
order and a printable preview. These are the words the code and its docs use.

## The plan

**Plan**:
The text someone writes, and everything read from it: its dishes, days, moments
and serving time. The text is the only thing stored; everything else is worked
out again from it.
_Avoid_: recipe, schedule (for the whole thing)

**Dish**:
One line of the plan, naming something being cooked and its steps in order.
_Avoid_: item, row (a row is how a dish is drawn)

**Step**:
One thing done to a dish for a length of time, like "roast 3h". It has a start,
an end and a colour.
_Avoid_: task, bar (a bar is how a step is drawn)

**Lock**:
A shared name, like `!kfm`, that makes steps move together, such as everything
in one oven.
_Avoid_: group, link

**Serving time**:
When the meal is eaten, from the `>` line. Steps with no time of their own count
back from it.

**Day**:
A part of a plan that starts with a `---` line, optionally named, like
`--- Friday`, or dated. You eat on the last day.

**Moment**:
A timed note that isn't a step, like "guests arrive 12:30".

## Showing a plan

**Timeline**:
The plan drawn as one row per dish and one bar per step, against the time of
day. The editor has one to drag on; the preview has one per day.

**Running order**:
Everything in a day in time order: each step once at its start, reminders,
moments and serving. Shown beside the editor on phones and in the preview.
_Avoid_: schedule (in prose), checklist

**Preview**:
The printable view of the whole plan: a timeline and a running order for each
day. Phones have none.
_Avoid_: sheet (the code's name for it), print view

**Now**:
Where the current time falls in a plan, shown as a line. Earlier or later in the
day than a timeline goes, it is a marker at that end instead. Needs a date on a day,
a day named after today's weekday, or a plan of one day.

**Tick**:
A box marking a step as done. Ticks are kept with a saved plan. On a shared plan
they last until the tab is closed.

## Plans you have

**Saved plan**:
A plan kept in this browser, listed under "Your plans".

**Shared plan**:
A plan opened from someone's link. It isn't saved until it is edited or saved
on purpose.

**Session**:
Which plan is open in this tab, whether it is saved or shared, and its status.

## Changing a plan

**Selection**:
The steps picked on the timeline, which moves and colour changes apply to.

**Move**:
Shifting the selection, and every step locked to it, earlier or later by a
number of minutes.

**Resize**:
Changing when one step ends, which changes its length. A step is always at
least 1 minute long.

**Snapping**:
Rounding a move or resize to whole minutes, or to 5-minute marks with Shift held.

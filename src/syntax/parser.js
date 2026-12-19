import { COLOUR_NAMES } from '../plan/colour-names.js';
import { parseColour } from '../plan/colours.js';
import { tokenise } from './lexer.js';
import { closestWord, withColon, withUnit } from './suggestions.js';
import { parseClock, parseDate, parseDuration } from './units.js';

function rangeOf(tokens) {
  return { from: tokens[0].from, to: tokens.at(-1).to };
}

function textOf(source, tokens) {
  return tokens.length ? source.slice(tokens[0].from, tokens.at(-1).to) : '';
}

// Joins the words left once times, colours and locks are taken out, which can
// leave gaps in the middle of a name.
function nameOf(source, tokens) {
  return tokens.map((token, index) => {
    const touching = index > 0 && tokens[index - 1].to === token.from;
    const space = index === 0 || touching ? '' : ' ';
    return space + source.slice(token.from, token.to);
  }).join('');
}

function splitOn(tokens, type) {
  const groups = [[]];
  for (const token of tokens) {
    if (token.type === type) groups.push([]);
    else groups.at(-1).push(token);
  }
  return groups.filter((group) => group.length);
}

function has(tokens, type) {
  return tokens.some((token) => token.type === type);
}

function without(tokens, ...removed) {
  return tokens.filter((token) => !removed.includes(token));
}

// "1h30 roast" starts with how long it takes, but in "14h00 roast 2h" the
// duration comes later, so the first part must be meant as a time.
function startsWithMistypedTime([first, ...rest]) {
  if (!first || withColon(first.text) === null) return false;
  return first.type !== 'duration' || has(rest, 'duration');
}

// "Turkey roast 1h30" ends with a duration, but nobody roasts for "14h00".
function isMistypedTime(token) {
  return withColon(token.text) !== null && (token.type !== 'duration' || /^\d{2}/.test(token.text));
}

// Includes dates written another way round, which can't be read safely as
// nobody agrees on the order.
function isDateLike({ text, type }) {
  return type === 'word' && /^\d{1,4}([-/.])\d{1,2}\1\d{1,4}$/.test(text);
}

function splitSteps(tokens) {
  const groups = [[]];
  let depth = 0;
  for (const token of tokens) {
    if (token.type === 'open') depth += 1;
    if (token.type === 'close') depth = Math.max(0, depth - 1);
    if (token.type === 'comma' && depth === 0) groups.push([]);
    else groups.at(-1).push(token);
  }
  return groups.filter((group) => group.length);
}

function splitBrackets(tokens) {
  const outside = [];
  const brackets = [];
  let bracket = null;
  for (const token of tokens) {
    if (bracket) {
      if (token.type === 'close') {
        bracket.closed = true;
        bracket = null;
      } else {
        bracket.tokens.push(token);
      }
    } else if (token.type === 'open') {
      bracket = { closed: false, open: token, tokens: [] };
      brackets.push(bracket);
    } else {
      outside.push(token);
    }
  }
  return { brackets, outside };
}

export function parse(source, examples) {
  const errors = [];
  const nodes = [];
  let dish = null;

  function report(line, tokens, code, values = {}) {
    errors.push({ code, line: line.number, range: rangeOf(tokens), values: { text: textOf(source, tokens), ...values } });
  }

  function parseReminder(line, tokens, duration, stepName) {
    const text = textOf(source, tokens);
    const marker = tokens.at(-2);
    const offset = tokens.at(-1);
    const isMarked = marker?.type === 'afterStart' || marker?.type === 'beforeEnd';

    if (offset.type !== 'duration') {
      const fix = withUnit(text) ?? `${text.replace(/\s*@.*$/, '')} @30m`;
      report(line, tokens, 'reminderNeedsMoment', { fix });
      return null;
    }
    if (!isMarked) {
      const name = textOf(source, tokens.slice(0, -1));
      report(line, tokens, 'reminderNeedsMarker', { fix: `${name} @${textOf(source, [offset])}`.trim() });
      return null;
    }
    const name = nameOf(source, tokens.slice(0, -2));
    if (!name) {
      report(line, tokens, 'reminderNeedsName', { fix: `${examples.reminder} ${text}` });
      return null;
    }
    const minutes = parseDuration(offset.text);
    if (minutes > duration) {
      report(line, tokens, 'reminderOutsideStep', { duration, step: stepName });
      return null;
    }
    return { fromEnd: marker.type === 'beforeEnd', minutes, name, range: rangeOf(tokens), type: 'reminder' };
  }

  function parseReminders(line, brackets, duration, stepName) {
    return brackets.flatMap(({ closed, open, tokens }) => {
      if (!closed) {
        const bracket = [open, ...tokens];
        report(line, bracket, 'unclosedBracket', { fix: `${textOf(source, bracket)})` });
      }
      const groups = splitOn(tokens, 'comma');
      // With no closing bracket, the steps after it end up inside, and calling
      // those bad reminders would hide the real mistake.
      const readable = closed ? groups : groups.filter((group) => has(group, 'afterStart') || has(group, 'beforeEnd'));
      return readable.map((group) => parseReminder(line, group, duration, stepName)).filter(Boolean);
    });
  }

  function parseStepColour(line, token) {
    if (!token) return null;
    const written = token.text.slice(1);
    if (/^\d$/.test(written)) return { range: rangeOf([token]), value: Number(written) };
    const name = written.toLowerCase();
    if (COLOUR_NAMES.has(name)) report(line, [token], 'colourNeedsNumber', { name });
    else report(line, [token], 'badColour');
    return { range: rangeOf([token]), value: null };
  }

  function parseStep(line, tokens) {
    const { brackets, outside } = splitBrackets(tokens);
    const unreadable = { range: rangeOf(tokens), type: 'unreadable' };

    const lock = outside.find((token) => token.type === 'lock');
    const colourToken = outside.find((token) => token.type === 'colour');
    const colour = parseStepColour(line, colourToken);
    const timed = without(outside, lock, colourToken);

    const clock = timed[0]?.type === 'clock' ? timed[0] : null;
    const time = clock ? parseClock(clock.text) : null;
    if (clock && time === null) {
      report(line, [clock], 'badTime');
      return unreadable;
    }

    if (startsWithMistypedTime(timed)) {
      report(line, [timed[0]], 'timeNeedsColon', { fix: withColon(timed[0].text) });
      return unreadable;
    }

    const length = timed.findLast((token) => token.type === 'duration');
    if (!length) {
      const text = textOf(source, tokens);
      const fix = withUnit(text);
      const hasNumber = /\d/.test(outside.filter((token) => token.type === 'word').map((token) => token.text).join(' '));
      if (fix) report(line, tokens, 'durationNeedsUnit', { fix });
      else if (hasNumber) report(line, tokens, 'durationNeedsSymbol');
      else report(line, tokens, 'needsDuration', { fix: `${text} 30m` });
      return unreadable;
    }
    const minutes = parseDuration(length.text);
    if (minutes === 0) {
      report(line, tokens, 'zeroDuration');
      return unreadable;
    }

    const name = nameOf(source, without(timed, clock, length));
    return {
      colour,
      duration: { range: rangeOf([length]), value: minutes },
      line: line.number,
      lock: lock ? { range: rangeOf([lock]), value: lock.text.slice(1).toLowerCase() } : null,
      name,
      range: rangeOf(tokens),
      reminders: parseReminders(line, brackets, minutes, name),
      time: clock && { range: rangeOf([clock]), value: time },
      type: 'step',
    };
  }

  function addSteps(line, tokens) {
    const parts = splitSteps(tokens).map((group) => parseStep(line, group));
    dish.lines.push({ parts, range: { from: line.from, to: line.to } });
  }

  function parseServe(line) {
    const rest = line.tokens.slice(1);
    const mistyped = rest.find((token) => withColon(token.text) !== null);
    const clock = rest.find((token) => token.type === 'clock');
    const words = without(rest, clock);
    if (words.at(-1)?.type === 'colon') words.pop();
    const name = nameOf(source, words);
    if (!clock && mistyped) {
      report(line, [mistyped], 'timeNeedsColon', { fix: withColon(mistyped.text) });
      return;
    }
    if (!clock) {
      report(line, line.tokens, 'serveNeedsTime', { fix: `> ${name || examples.serve} 14:00` });
      return;
    }
    const time = parseClock(clock.text);
    if (time === null) {
      report(line, [clock], 'badTime');
      return;
    }
    const earlier = nodes.find((node) => node.type === 'serve');
    if (earlier) report(line, line.tokens, 'twoServes', { first: earlier.line });
    else nodes.push({ line: line.number, name, range: rangeOf(line.tokens), time, type: 'serve' });
  }

  function parsePaletteSetting(line, number, valueTokens) {
    const written = textOf(source, valueTokens);
    const colour = parseColour(valueTokens.map((token) => token.text).join(''));
    if (colour) {
      nodes.push({ colour, line: line.number, number, range: rangeOf(line.tokens), type: 'palette' });
      return;
    }
    const closest = closestWord(written.toLowerCase(), [...COLOUR_NAMES.keys()]);
    if (closest) report(line, valueTokens, 'misspeltColour', { fix: `#${number} = ${closest}` });
    else report(line, valueTokens.length ? valueTokens : line.tokens, 'unknownColour', { number });
  }

  function parseSetting(line) {
    const [mark, equals, ...value] = line.tokens;
    const preset = mark.text.match(/^#default(\d)$/i);
    const number = mark.text.match(/^#(\d)$/);
    if (preset && !equals) {
      nodes.push({ line: line.number, number: Number(preset[1]), range: rangeOf(line.tokens), type: 'default' });
    } else if (number && equals?.type === 'equals') {
      parsePaletteSetting(line, Number(number[1]), value);
    } else if (/^#default/i.test(mark.text)) {
      report(line, line.tokens, 'badDefault');
    } else if (equals?.type === 'equals') {
      report(line, [mark], 'badColour');
    } else {
      const words = textOf(source, line.tokens).replace(/^[#＃]+\s*/, '');
      report(line, line.tokens, 'strayHash', { fix: `// ${words}` });
    }
  }

  function parseDay(line) {
    const words = line.tokens.slice(1);
    const written = words.find(isDateLike);
    const date = written ? parseDate(written.text) : null;
    if (written && date === null) report(line, [written], 'badDate');
    nodes.push({
      date: date === null ? null : { range: rangeOf([written]), value: date },
      line: line.number,
      name: nameOf(source, without(words, written)),
      type: 'day',
    });
    // Indented lines can't carry on a dish from the day before.
    dish = null;
  }

  function parseMoment(line) {
    const { tokens } = line;
    const first = tokens[0];
    const last = tokens.at(-1);
    if (tokens.length < 2) return false;

    let words = null;
    let clock = null;
    if (last.type === 'clock') {
      clock = last;
      words = tokens.slice(0, -1);
      if (words.at(-1).type === 'colon') words.pop();
      if (has(words, 'colon')) return false;
    } else if (first.type === 'clock' && !has(tokens, 'duration')) {
      clock = first;
      words = tokens.slice(1);
    }
    if (!words?.length) return false;

    const time = parseClock(clock.text);
    if (time === null) report(line, [clock], 'badTime');
    else nodes.push({ line: line.number, name: textOf(source, words), range: rangeOf(tokens), time, type: 'moment' });
    return true;
  }

  function reportMissingDish(line) {
    const { tokens } = line;
    const text = textOf(source, tokens);
    const mistyped = [tokens[0], tokens.at(-1)].find(isMistypedTime);
    if (mistyped) {
      report(line, [mistyped], 'timeNeedsColon', { fix: withColon(mistyped.text) });
      return;
    }
    if (!has(tokens, 'duration')) {
      report(line, tokens, 'unknownLine', { dish: `${text}: ${examples.step} 30m`, moment: `${text} 12:30` });
      return;
    }
    const [first, ...rest] = tokens;
    const startsWithName = first.type === 'word' && rest[0].type === 'word';
    const fix = startsWithName ? `${textOf(source, [first])}: ${textOf(source, rest)}` : `${examples.dish}: ${text.replace(/^:\s*/, '')}`;
    report(line, tokens, 'needsDishName', { fix });
  }

  function parseDish(line) {
    const { tokens } = line;
    const colon = tokens.findIndex((token) => token.type === 'colon');
    if (colon < 1 || tokens[0].type === 'clock') {
      reportMissingDish(line);
      return;
    }
    dish = { line: line.number, lines: [], name: textOf(source, tokens.slice(0, colon)), type: 'dish' };
    nodes.push(dish);
    addSteps(line, tokens.slice(colon + 1));
  }

  function parseLine(line, isFirst) {
    const { tokens } = line;
    const [first, second] = tokens;
    const inDish = dish !== null && line.indented;
    // An indented step may start with its colour, like "#3 prep 30m".
    const isTitle = isFirst && first.type !== 'clock' && !has(tokens, 'colon');
    const isSetting = first.type === 'colour' && (!inDish || second?.type === 'equals' || /^#default/i.test(first.text));

    if (first.type === 'serve') parseServe(line);
    else if (first.type === 'day') parseDay(line);
    else if (isSetting) parseSetting(line);
    else if (inDish) addSteps(line, tokens);
    else if (parseMoment(line)) return;
    else if (isTitle) nodes.push({ line: line.number, range: rangeOf(tokens), text: textOf(source, tokens), type: 'title' });
    else parseDish(line);
  }

  const lines = tokenise(source).filter(({ tokens }) => tokens.length && tokens[0].type !== 'comment');
  lines.forEach((line, index) => parseLine(line, index === 0));
  return { errors, nodes, type: 'plan' };
}

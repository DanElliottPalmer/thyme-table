// Rewrites plans from the first syntax ("# Title", "serve 14:00",
// "(toss at 30m)", "#lock") into the current one, keeping the same timings
// and colours.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./plan.js') : root.Plan);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Legacy = api;
})(typeof self !== 'undefined' ? self : this, function (Plan) {
  const CLOCK = String.raw`\d{1,2}:\d{2}(?:\s*[ap]m)?`;

  // Colours used to be guessed from the name of the step.
  function oldColour(name) {
    if (/\b(rest|cool|chill|stand|dry|defrost|soak|marinate|prove)/i.test(name)) return ' #6';
    if (/\b(prep|peel|chop|mix|make|trim|wrap|season|cut|slice|shred|carve|stuff|grate|lay|set|score|whisk|plate|wash)/i.test(name)) return ' #3';
    return '';
  }

  function upgradeStep(step) {
    const outside = step.replace(/\([^)]*\)?/g, '').replace(/(?<!\S)#[\w-]+/, '');
    const colour = new RegExp(Plan.DURATION, 'i').test(outside) ? oldColour(outside) : '';
    return step
      .split(/(\([^)]*\)?)/)
      .map((piece, i) => (i % 2
        ? piece.replace(new RegExp(`\\s+(?:at|after)\\s+(?=${Plan.DURATION}\\s*[,)]|${Plan.DURATION}$)`, 'gi'), ' @')
        : piece.replace(/(?<!\S)#(?=[\w-])/, '!')))
      .join('') + colour;
  }

  function upgradeSteps(body) {
    return Plan.splitParts(body, 0).reduceRight(
      (out, { text, from }) => out.slice(0, from) + upgradeStep(text) + out.slice(from + text.length), body,
    );
  }

  function upgrade(text) {
    let title = null;
    let served = false;
    let inDish = false;
    const lines = text.split('\n').flatMap((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('#')) {
        const words = trimmed.replace(/^#+\s*/, '');
        if (title || !words) return words ? [`// ${words}`] : [];
        // A title can't hold a colon now, or it would read as a dish.
        title = words.replace(/(\d):(?=\d)/g, '$1.').replace(/\s*:\s*/g, ' – ');
        return [];
      }
      if (!trimmed) return [line];
      if (inDish && /^\s/.test(line)) return [upgradeSteps(line)];

      const serve = /^serve\b[^:]*$/i.test(trimmed) || new RegExp(`^(serve(\\s+at|\\s*:)?\\s+${CLOCK}|${CLOCK}\\s+serve)$`, 'i').test(trimmed);
      if (serve && !served) {
        served = new RegExp(CLOCK, 'i').test(trimmed);
        return [`> ${trimmed.replace(/^serve(\s+at|\s*:)(?=\s)/i, (word) => word.slice(0, 5))}`];
      }
      const moment = trimmed.match(new RegExp(`^([^:]+?)\\s+at\\s+(${CLOCK})$`, 'i'));
      if (moment) return [`${moment[1]} ${moment[2]}`];
      const colon = line.indexOf(':');
      if (colon < 1 || /^\d{1,2}:\d{2}/.test(trimmed) || new RegExp(`^[^:]+?(\\s*:)?\\s+${CLOCK}$`, 'i').test(trimmed)) return [line];
      inDish = true;
      return [line.slice(0, colon + 1) + upgradeSteps(line.slice(colon + 1))];
    });
    return (title ? [title, ...lines] : lines).join('\n');
  }

  return { upgrade };
});

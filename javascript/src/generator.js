import { options } from './options.js';
import { blocked, candidates, normalizeWith } from './phonetics.js';
import { makeSpace } from './space.js';

export function create(input = {}) {
  const o = options(input);
  const entries = candidates(o);
  const space = makeSpace(entries, o, (prev, i) => blocked(prev, i, o));
  return {
    generate() {
      return space.draw().map((letter, i) =>
        (i && i % o.groupSize === 0 ? o.separator : '') + letter).join('');
    },
    normalize: input => normalizeWith(input, o),
    info: () => ({ preset: o.preset, length: o.length, syllableCount: entries.length, ...space.info() }),
  };
}

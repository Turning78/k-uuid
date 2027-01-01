import { create } from './generator.js';
import { standard } from './options.js';
import { normalizeWith } from './phonetics.js';

export { create };

export function normalize(input) {
  return normalizeWith(input, standard);
}

// Cache only numeric calls. Mutable option objects belong to explicit instances.
const defaults = new Map();
const CACHE_LIMIT = 8;
export function generate(input = 12) {
  if (typeof input !== 'number') return create(input).generate();
  const instance = defaults.get(input) ?? create(input);
  defaults.delete(input);
  defaults.set(input, instance);
  if (defaults.size > CACHE_LIMIT) defaults.delete(defaults.keys().next().value);
  return instance.generate();
}

export default { generate, normalize, create };

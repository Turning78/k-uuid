import rules from '../../spec/phonetic-rules.json' with { type: 'json' };
import { alphabet, byLetter } from './hangul.js';

export function blocked(prev, initial, o) {
  if (!prev) return false;
  if (initial === rules.liaisonInitial) return o.avoidLiaison;
  return o.avoidAssimilation && rules.blockedAfter[prev].includes(initial);
}

export function candidates(o) {
  const excluded = new Set(o.excludeSyllables.map(c => byLetter.get(c)?.key));
  const groups = new Map();
  for (const { i, v, f, letter, key } of alphabet) {
    if (!o.initials.includes(i) || !o.vowels.includes(v) || excluded.has(key)) continue;
    if (!o.allowDoubleConsonants && rules.doubleConsonants.includes(i)) continue;
    if (!o.allowYVowels && rules.aliases[v]) continue;
    if (o.avoidComplexSyllables && rules.aliases[v] && !rules.yVowelInitials.includes(i)) continue;
    if (f) {
      if (!o.allowFinals || !o.finals.includes(f) || !o.maxFinalRatio) continue;
      if (o.restrictFinalCombinations) {
        if (!rules.easyFinalInitials.includes(i) || !rules.easyFinalVowels.includes(v)) continue;
      }
    }
    if (!groups.has(key)) groups.set(key, { i, f, forms: [] });
    groups.get(key).forms.push(letter);
  }
  return [...groups.values()];
}

export function normalizeWith(input, o) {
  if (typeof input !== 'string') throw new TypeError('문자열이 필요합니다.');
  const nfc = input.normalize('NFC');
  const text = (o.separator ? nfc.split(o.separator).join('') : nfc).replace(/[\s-]/gu, '');
  if (!text) throw new RangeError('빈 코드입니다.');
  let prev = '';
  let key = '';
  for (const letter of text) {
    const entry = byLetter.get(letter);
    if (!entry || blocked(prev, entry.i, o)) throw new RangeError('허용되지 않는 음절 또는 연결입니다.');
    key += entry.key;
    prev = entry.f;
  }
  return key;
}

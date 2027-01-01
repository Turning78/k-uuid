import rules from '../../spec/phonetic-rules.json' with { type: 'json' };

// Unicode Hangul composition order, independent of the selected preset.
const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const vowels = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const finals = new Map([['', 0], ['ㄱ', 1], ['ㄴ', 4], ['ㄹ', 8], ['ㅁ', 16], ['ㅂ', 17], ['ㅅ', 19], ['ㅇ', 21]]);
function compose(i, v, f) {
  return String.fromCharCode(0xac00 + (initials.indexOf(i) * 21 + vowels.indexOf(v)) * 28 + finals.get(f));
}

export const alphabet = [];
export const byLetter = new Map();
for (const i of initials) for (const v of rules.vowels) for (const f of finals.keys()) {
  const letter = compose(i, v, f);
  const key = compose(i, rules.aliasInitials.includes(i) ? rules.aliases[v] ?? v : v, f);
  const entry = { i, v, f, letter, key };
  alphabet.push(entry);
  byLetter.set(letter, entry);
}

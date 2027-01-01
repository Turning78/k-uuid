import rules from '../../spec/phonetic-rules.json' with { type: 'json' };
import presets from '../../spec/presets.json' with { type: 'json' };

export const MAX_LENGTH = 256;
export const standard = { ...presets.standard, preset: 'standard', groupSize: 3 };

export function options(input) {
  if (typeof input === 'number') input = { length: input };
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RangeError('양의 정수 길이 또는 옵션 객체가 필요합니다.');
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(standard, key) || typeof value !== typeof standard[key]) {
      throw new TypeError('지원하지 않는 옵션 또는 타입: ' + key);
    }
  }
  const name = input.preset ?? 'standard';
  if (!Object.hasOwn(presets, name)) throw new RangeError('알 수 없는 프리셋');
  const o = { ...standard, ...presets[name], ...input };
  // Preserve the 0.3 opt-in restriction on dense unless explicitly overridden.
  if (o.avoidComplexSyllables && !Object.hasOwn(input, 'restrictFinalCombinations')) {
    o.restrictFinalCombinations = true;
  }
  if (!Object.hasOwn(input, 'groupSize')) o.groupSize = o.length % 3 ? 4 : 3;
  for (const n of [o.length, o.groupSize]) {
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('길이와 그룹 크기는 양의 정수여야 합니다.');
  }
  if (!(o.maxFinalRatio >= 0 && o.maxFinalRatio <= 1)) throw new RangeError('받침 비율은 0~1입니다.');
  o.separator = o.separator.normalize('NFC');
  if (/[^\p{P}\p{S} ]/u.test(o.separator)) throw new RangeError('구분자는 기호, 공백 또는 빈 문자열이어야 합니다.');
  if (o.length > MAX_LENGTH) throw new RangeError('최대 길이는 256자입니다.');
  for (const [key, chars] of [['initials', rules.initials], ['vowels', rules.vowels], ['finals', rules.finals]]) {
    if ([...o[key]].some(c => !chars.includes(c))) throw new RangeError('허용되지 않는 자모: ' + key);
  }
  if (!Array.isArray(o.excludeSyllables) || o.excludeSyllables.some(c => typeof c !== 'string' || !/^[가-힣]$/u.test(c))) {
    throw new TypeError('제외 음절은 한글 한 글자씩 지정하세요.');
  }
  return o;
}

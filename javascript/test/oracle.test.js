import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { options } from '../src/options.js';
import { blocked, candidates } from '../src/phonetics.js';
import { makeSpace } from '../src/space.js';

const tiny = { initials: 'ㄱ', vowels: 'ㅏ', finals: 'ㄴ' };

// With k closed syllables, choose k positions out of n (adjacent allowed),
// n-k+1 (no adjacency), or n-k (also reserve the last position).
test('독립 조합식과 길이·홀짝·연속 받침별 결과 대조', () => {
  for (const [length, maxFinalRatio, allowConsecutiveFinals, expected] of [
    [1, 1, false, 1], [2, 0.5, false, 3], [3, 0.5, false, 3],
    [4, 0.25, false, 5], [4, 0.5, false, 8], [5, 0.2, false, 5],
    [5, 1, false, 8], [6, 0.5, false, 21], [7, 0.29, false, 17],
    [7, 0.5, false, 21], [4, 0.5, true, 11], [4, 1, true, 16],
    [5, 0.4, true, 16], [10, 0.3, true, 176],
    [3, 1 / 3, true, 4], [3, 0.33333333333333326, true, 1],
    [12, 1 / 3, true, 794], [12, 1e-7, true, 1],
  ]) {
    const gen = create({ ...tiny, length, maxFinalRatio, allowConsecutiveFinals });
    assert.equal(gen.info().combinationCount, String(expected));
  }
});

test('받침 위치에 따른 순번과 경계', () => {
  const o = options({ ...tiny, length: 4 });
  const space = makeSpace(candidates(o), o, (p, i) => blocked(p, i, o));
  const expected = ['가가가가', '가가가간', '가가간가', '가간가가',
    '가간가간', '간가가가', '간가가간', '간가간가'];
  const actual = expected.map((_, r) => space.unrank(BigInt(r)).map(forms => forms[0]).join(''));
  assert.deepEqual(actual, expected);
  assert.throws(() => space.unrank(BigInt(expected.length)), RangeError);
});

test('dense 프리셋의 기존 복잡한 조합 제외 옵션 유지', () => {
  for (const [length, expected] of [[1, '585'], [2, '236025']]) {
    const info = create({ preset: 'dense', avoidComplexSyllables: true, length }).info();
    assert.equal(info.syllableCount, 585);
    assert.equal(info.combinationCount, expected);
  }
});

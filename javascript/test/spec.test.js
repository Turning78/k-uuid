import test from 'node:test';
import assert from 'node:assert/strict';
import KUUID, { generate, create } from 'k-uuid';
import vectors from '../../spec/test-vectors.json' with { type: 'json' };
import { options } from '../src/options.js';
import { candidates, blocked } from '../src/phonetics.js';
import { makeSpace } from '../src/space.js';

function spaceFor(input) {
  const o = options(input);
  return makeSpace(candidates(o), o, (prev, initial) => blocked(prev, initial, o));
}

function at(space, rank) {
  const forms = space.unrank(BigInt(rank));
  return KUUID.normalize(forms.map(group => group[0]).join(''));
}

test('공통 규격 조합 수, 순번, 정규화 벡터', () => {
  for (const { options, count, minimum } of vectors.counts) {
    const info = create(options).info();
    assert.equal(info.combinationCount, count);
    if (minimum !== undefined) assert.equal(info.recommendedLengthForUUID, minimum);
  }
  for (const { options, keys } of vectors.ranks) {
    const space = spaceFor(options);
    assert.equal(space.info().combinationCount, String(keys.length));
    assert.deepEqual(keys.map((_, i) => at(space, i)), keys);
    assert.throws(() => space.unrank(BigInt(keys.length)), RangeError);
  }
  for (const { options, input, key } of vectors.normalization) {
    const gen = create(options);
    if (key === null) assert.throws(() => gen.normalize(input), RangeError);
    else assert.equal(gen.normalize(input), key);
  }
});

test('지원 길이 상한과 임의 길이 캐시 교체', () => {
  for (const n of [257, 10000, Number.MAX_SAFE_INTEGER]) assert.throws(() => create(n), /256/);
  for (const n of [1,2,3,4,5,6,7,8,9,10,11,1,16]) assert.equal(KUUID.normalize(generate(n)).length, n);
  for (const preset of ['standard', 'readable', 'simple', 'dense']) {
    const g = create({ length: 256, preset });
    assert.equal(g.normalize(g.generate()).length, 256);
    const first = g.info();
    first.combinationCount = '0';
    assert.notEqual(g.info().combinationCount, '0');
  }
});

test('구분자 NFC/NFD 왕복 및 받침 제한 독립 설정', () => {
  for (const separator of ['≠', '≠'.normalize('NFD')]) {
    const g = create({ separator, length: 2, groupSize: 1 });
    const code = g.generate();
    assert.equal(g.normalize(code.normalize('NFD')), g.normalize(code));
  }
  const o = { length: 2, initials: 'ㅋ', vowels: 'ㅏ', finals: 'ㄴ', excludeSyllables: ['카'],
    allowConsecutiveFinals: true, maxFinalRatio: 1 };
  assert.throws(() => create(o));
  assert.equal(generate({ ...o, restrictFinalCombinations: false }), '칸칸');
  assert.throws(() => create({ ...o, preset: 'dense', avoidComplexSyllables: true }));
  assert.equal(generate({ ...o, preset: 'dense', avoidComplexSyllables: true, restrictFinalCombinations: false }), '칸칸');
});

test('작은 알파벳의 모든 유효 키가 정확히 한 순번을 차지한다', () => {
  for (const length of [3, 4, 5]) {
    for (const allowConsecutiveFinals of [true, false]) {
      for (const maxFinalRatio of [0.25, 0.5, 1]) {
        const space = spaceFor({ length, allowConsecutiveFinals, maxFinalRatio,
          initials: 'ㄱㅇ', vowels: 'ㅏ', finals: 'ㄴ' });
        const expected = new Set();
        for (let i = 0; i < 4 ** length; i++) {
          const s = Array.from(i.toString(4).padStart(length, '0'), j => '가간아안'[j]).join('');
          if (/[간안][아안]/.test(s)) continue;
          if (!allowConsecutiveFinals && (/[간안]{2}/.test(s) || (length % 2 && /[간안]$/.test(s)))) continue;
          if (s.replace(/[가아]/g, '').length > length * maxFinalRatio) continue;
          expected.add(s);
        }
        const size = Number(space.info().combinationCount);
        assert.equal(size, expected.size);
        for (let i = 0; i < size; i++) assert.ok(expected.delete(at(space, i)));
        assert.equal(expected.size, 0);
      }
    }
  }
});

test('dense 복잡 조합 제한 시 허용 연결을 독립 열거', () => {
  // Count by first final and second initial, independently of the DP and alias map.
  const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const finals = ['','ㄱ','ㄴ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ'];
  const counts = [];
  for (const initial of initials) {
    for (const final of finals) {
      const vowels = final ? ('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅍㅎ'.includes(initial) ? 5 : 0)
        : ('ㄱㄴㄹㅁㅂㅅㅇㅎ'.includes(initial) ? 11 : 7);
      counts.push({ initial, final, vowels });
    }
  }
  let pairs = 0;
  for (const a of counts) for (const b of counts) {
    if (a.final && 'ㅇㄹ'.includes(b.initial)) continue;
    if (a.final === 'ㄹ' && b.initial === 'ㄴ') continue;
    if (a.final && 'ㄱㅂㅅ'.includes(a.final) && 'ㄴㅁㄱㄷㅂㅅㅈㅎ'.includes(b.initial)) continue;
    pairs += a.vowels * b.vowels;
  }
  assert.equal(counts.reduce((n, c) => n + c.vowels, 0), 585);
  assert.equal(pairs, 236025);
});

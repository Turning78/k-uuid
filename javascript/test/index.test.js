import test from 'node:test';
import assert from 'node:assert/strict';
import KUUID, { generate, normalize } from '../src/index.js';

test('길이, 그룹, 정규화 왕복', () => {
  assert.deepEqual(KUUID.generate().split('-').map(s => s.length), [3, 3, 3, 3]);
  for (const n of [1, 2, 6, 8, 9, 12, 13, 32]) {
    const code = generate(n);
    const key = normalize(code);
    assert.equal(key.length, n);
    assert.equal(normalize(key), key);
    assert.equal(normalize(code.normalize('NFD')), key);
    assert.equal(code, code.replaceAll('-', '').match(n % 3 ? /.{1,4}/g : /.{1,3}/g).join('-'));
  }
  for (const n of [0, -1, 1.5, '8', null, Infinity]) assert.throws(() => generate(n), RangeError);
});

test('같은 소리 통합, 구분자 경계에서도 금지 조합 검사', () => {
  assert.equal(normalize(' 쟈-츄 쪄 죵 '), '자추쩌종');
  for (const code of ['-', '간-아', '감 리', '달나', '국물', '밥구', '옷하', '듣', '흫', '떫', '게', 'a']) {
    assert.throws(() => normalize(code), RangeError);
  }
  assert.equal(normalize('갑카-말소'), '갑카말소');
});

test('현대 한글 전체의 허용 음절과 정규화된 연결 수', () => {
  const keys = new Set();
  let accepted = 0;
  for (let c = 0xac00; c <= 0xd7a3; c++) {
    const letter = String.fromCharCode(c);
    const parts = letter.normalize('NFD');
    const allowed = 'ᅡᅢᅣᅥᅧᅩᅭᅮᅲᅳᅵ'.includes(parts[1]) &&
      (parts.length === 2 || 'ᆨᆫᆯᆷᆸᆺᆼ'.includes(parts[2]));
    if (allowed) {
      keys.add(normalize(letter));
      accepted++;
    } else assert.throws(() => normalize(letter), RangeError);
  }
  assert.equal(accepted, 1672);
  assert.equal(keys.size, 1576);
  let count = 0;
  for (const first of '가각간갈감갑갓강') {
    for (const next of keys) {
      if (next.normalize('NFD').length !== 2) continue;
      try { normalize(first + next); count++; }
      catch (err) { assert.ok(err instanceof RangeError); }
    }
  }
  assert.equal(count, 1159);
});

test('모든 길이에서 무받침 절반 이상, 연속 받침 금지와 쉬운 받침 조합', () => {
  for (const n of [1, 2, 3, 5, 6, 7, 8, 12, 15, 16, 33]) {
    for (let i = 0; i < 100; i++) {
      const raw = generate(n).replaceAll('-', '');
      assert.equal(normalize(raw).length, n);
      let count = 0;
      let previousClosed = false;
      for (const letter of raw) {
        const [initial, vowel, final] = letter.normalize('NFD');
        if (final) {
          assert.ok(!previousClosed);
          assert.ok('ᄀᄂᄃᄅᄆᄇᄉᄋᄌᄎᄑᄒ'.includes(initial));
          assert.ok('ᅡᅥᅩᅮᅵ'.includes(vowel));
          assert.ok('ᆫᆷᆼ'.includes(final));
          count++;
        }
        previousClosed = Boolean(final);
      }
      assert.ok(count * 2 <= n);
      if (n % 2) assert.ok(!previousClosed);
    }
  }
});

test('프리셋별 조합 수와 권장 길이', () => {
  assert.equal(KUUID.create(2).info().combinationCount, '105769');
  for (const [preset, syllables, minimum] of [
    ['standard', 377, 15], ['simple', 98, 19], ['readable', 345, 16], ['dense', 1576, 12],
  ]) {
    const gen = KUUID.create({ preset, length: 8 });
    const info = gen.info();
    assert.equal(info.syllableCount, syllables);
    assert.equal(info.recommendedLengthForUUID, minimum);
    if (preset === 'simple') assert.equal(info.combinationCount, String(98n ** 8n));
    if (preset === 'dense') assert.equal(info.combinationCount, String(1576n * 1159n ** 7n));
    for (let n = 1; n <= minimum; n++) {
      const count = KUUID.create({ preset, length: n }).info().combinationCount;
      assert.equal(BigInt(count) >= 2n ** 122n, n === minimum);
    }
    for (let n = 0; n < 100; n++) {
      const sample = gen.generate();
      const key = normalize(sample);
      assert.equal(key.length, 8);
      const closed = [...key].filter(c => c.normalize('NFD').length === 3);
      if (preset === 'simple') assert.equal(closed.length, 0);
      if (preset === 'readable') {
        assert.ok(closed.length <= 2);
        assert.doesNotMatch(sample.normalize('NFD'), /[ᄁᄃᄄᄈᄊᄌᄍᄎᄏᄐᄑ][ᅣᅧᅭᅲ]/u);
      }
    }
  }
});

test('작은 문자 집합 전수 열거와 옵션 조합 수 비교', () => {
  for (const allowConsecutiveFinals of [true, false]) {
    for (const avoidLiaison of [true, false]) {
      const gen = KUUID.create({ length: 4, initials: 'ㄱㅇ', vowels: 'ㅏ', finals: 'ㄴ',
        excludeSyllables: ['안'], allowConsecutiveFinals, avoidLiaison,
        groupSize: 2, separator: '·' });
      const keys = new Set();
      for (let n = 0; n < 81; n++) {
        const s = Array.from(n.toString(3).padStart(4, '0'), i => '가간아'[i]).join('');
        if ([...s].filter(c => c === '간').length > 2) continue;
        if (!allowConsecutiveFinals && s.includes('간간')) continue;
        if (avoidLiaison && s.includes('간아')) continue;
        keys.add(s);
      }
      assert.equal(gen.info().combinationCount, String(keys.size));
      for (let i = 0; i < 50; i++) {
        const sample = gen.generate();
        assert.equal(sample[2], '·');
        assert.ok(keys.has(gen.normalize(sample)));
      }
    }
  }
});

test('프리셋 덮어쓰기, 동음 제외, 잘못된 옵션', () => {
  const fixed = { preset: 'simple', length: 4, initials: 'ㄲ', vowels: 'ㅑ',
    allowDoubleConsonants: true, allowYVowels: true, separator: '' };
  assert.equal(generate(fixed), '꺄꺄꺄꺄');
  assert.equal(KUUID.create(fixed).info().recommendedLengthForUUID, null);
  const one = KUUID.create({ length: 1, initials: 'ㅈ', vowels: 'ㅏㅑ' });
  assert.equal(one.info().combinationCount, '1');
  const relaxed = KUUID.create({ avoidAssimilation: false });
  assert.equal(relaxed.normalize('국물'), '국물');
  for (const input of [{ preset: 'unknown' }, { maxFinalRatio: NaN }, { separator: '가' },
    { groupSize: 0 }, { vowels: 'ㅔ' }, { finals: 'ㅎ' }, { unknown: 3 },
    { initials: 'ㅈ', vowels: 'ㅏㅑ', excludeSyllables: ['자'], allowFinals: false }]) {
    assert.throws(() => KUUID.create(input));
  }
});

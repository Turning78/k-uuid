import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBelow } from '../src/random.js';

test('난수 추출에서 초과 구간 거부 및 53비트 초과 순번 보존', t => {
  const calls = [];
  const values = [[255], [2], [255, 255, 255, 255, 255, 255, 255, 255, 255]];
  t.mock.method(globalThis.crypto, 'getRandomValues', buffer => {
    calls.push(buffer.length);
    buffer.set(values.shift());
    return buffer;
  });
  assert.equal(randomBelow(1n), 0n);
  assert.equal(randomBelow(3n), 2n);
  assert.equal(randomBelow(2n ** 65n), 2n ** 65n - 1n);
  assert.deepEqual(calls, [1, 1, 9]);
});

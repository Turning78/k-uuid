import KUUID from './index.js';

const count = Number(process.argv[2] ?? 5);
if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('양의 정수를 입력하세요.');
for (let i = 0; i < count; i++) {
  console.log([6, 8, 12].map(n => KUUID.generate(n)).join('  |  '));
}

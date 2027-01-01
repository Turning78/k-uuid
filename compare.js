import { create } from './index.js';

const length = Number(process.argv[2] ?? 8);
const count = Number(process.argv[3] ?? 5);
if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('양의 정수가 필요합니다.');
const presets = ['standard', 'readable', 'simple', 'dense'];
const generators = presets.map(preset => create({ preset, length }));
console.log(presets.join(' | '));
for (let i = 0; i < count; i++) {
  console.log(generators.map(g => g.generate()).join(' | '));
}

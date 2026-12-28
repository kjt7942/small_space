// 그래픽카드 이름으로 처음 화질을 고르는 규칙
import assert from 'node:assert';
import { tierOf } from './shared.js';
const d3d = n => `ANGLE (x, ${n} (0x00003E92) Direct3D11 vs_5_0 ps_5_0, D3D11)`;
for (const [want, names] of Object.entries({
  min: ['Intel(R) UHD Graphics 630', 'Intel(R) HD Graphics 520', 'Microsoft Basic Render Driver', 'Google SwiftShader'],
  mid: ['Intel(R) Iris(R) Xe Graphics', 'Intel(R) Arc(TM) Graphics', 'Intel(R) Arc(TM) 140V GPU Graphics', 'AMD Radeon(TM) Graphics', 'AMD Radeon 780M Graphics', 'AMD Radeon(TM) Vega 8 Graphics', 'NVIDIA GeForce MX450'],
  high: ['NVIDIA GeForce RTX 3070 Ti', 'NVIDIA GeForce GTX 1650', 'Intel(R) Arc(TM) A770 Graphics', 'Intel(R) Arc(TM) B580 Graphics', 'AMD Radeon RX 6600', 'Radeon RX Vega', 'Apple M2'],
})) for (const n of names) assert.equal(tierOf(d3d(n)), want, n);
console.log('화질 고르기 ok');

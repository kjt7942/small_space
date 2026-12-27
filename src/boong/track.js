// delivery_boong의 track.js 자리를 대신한다. 옮겨 온 모델이 쓰는 잡음과 땅 높이만 남겼다.
export { height } from '../ground.js';
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
export const MOVER_R = { snail: 0.85, chestnut: 0.6, snowball: 0.72, acorn: 0.56, squirrel: 0.56 };

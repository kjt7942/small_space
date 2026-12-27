import assert from 'node:assert/strict';
import { swim } from './fish.js';
import { height, WATER_Y } from './ground.js';
const s = swim(), sec = 300, range = s.fish.map(() => [9, -9]), guests = new Set(), at = { up: 0, bridge: 0, down: 0 }; let rises = 0, seen = 0, crowd = 0;
for (let i = 0; i < 30 * sec; i++) { // 5분: 물 밖이나 바닥 속으로 나가지 않는다
  if (i % 900 === 0) s.scare(s.fish[0].x + 0.1, s.fish[0].z);
  s.step(1 / 30, i / 30, () => rises++); let here = 0;
  s.fish.forEach((f, k) => { assert(Number.isFinite(f.x + f.y + f.z + f.yaw)); assert(f.y < WATER_Y && f.y > height(f.x, f.z), `물 밖 ${f.x},${f.y},${f.z}`); range[k][0] = Math.min(range[k][0], f.z); range[k][1] = Math.max(range[k][1], f.z); if (f.z > 1.4 && f.z < 4.4) { here++; guests.add(k); at.bridge++; } else at[f.z < 1.4 ? 'up' : 'down']++; });
  seen += here > 0; crowd += here > 14;
}
const n = 30 * sec, all = n * s.fish.length; for (const k in at) at[k] = +(at[k] / all).toFixed(2);
console.log('물낯', rises, '머문 곳', at, '다리 밑에 한 마리라도', (seen / n).toFixed(2), '절반 넘게 몰림', (crowd / n).toFixed(2), '다녀간 수', guests.size);
assert(rises > 10); range.forEach(([a, b], k) => assert(a < -2 && b > 4.5, `${k}번이 오가지 않음 ${a}..${b}`)); assert.equal(guests.size, s.fish.length); assert(at.bridge < 0.4 && at.up > 0.2 && at.down > 0.13); assert(seen / n > 0.6); assert(crowd / n < 0.1); console.log('fish ok');

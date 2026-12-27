import assert from 'node:assert/strict';
import { swim } from './minnows.js';
import { height, WATER_Y } from './ground.js';
const s = swim(); let rises = 0, seen = 0, lo = 9, hi = -9, t0 = performance.now();
for (let i = 0; i < 30 * 240; i++) { // 4분: 물 밖이나 바닥 속으로 나가지 않는다
  if (i % 400 === 0) s.scare(s.fish[0].x + 0.1, s.fish[0].z);
  s.step(1 / 30, i / 30, i > 5400, () => rises++);
  for (const f of s.fish) { assert(Number.isFinite(f.x + f.y + f.z + f.yaw)); assert(f.y < WATER_Y && f.y > height(f.x, f.z), `물 밖 ${f.x},${f.y},${f.z}`); lo = Math.min(lo, f.z); hi = Math.max(hi, f.z); }
  if (i > 6000 && s.fish.filter(f => f.z > 1.6 && f.z < 4.4).length >= 5) seen++; { }
}
seen /= 1199; assert(rises > 10); assert(seen > 0.8, `들여다볼 때 다섯 마리 이상 보인 비율 ${seen}`); assert(lo < -7 && hi > 7, `오간 범위 ${lo}..${hi}`);
console.log('minnows ok, 물낯', rises, '다리 곁', seen.toFixed(2), '오간 z', lo.toFixed(1), hi.toFixed(1), '한 걸음', ((performance.now() - t0) / 7200).toFixed(3), 'ms');

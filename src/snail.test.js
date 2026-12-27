// 달팽이의 등뼈: 목이 어떻게 돌아도 마디 길이가 그대로이고, 갑자기 꺾이거나 튀지 않는다
import assert from 'node:assert/strict';
import { landSnailWalk } from './life.js';
import { SIZE, spine } from './snail.js';

const me = landSnailWalk(), line = spine(me), dt = 1 / 30, step = 2 / 15 * SIZE, bend = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
let last, jump = 0, sharp = 0, turned = 0, was = me.yaw;
for (let i = 0; i < 1200 * 30; i++) {
  me.step(dt); line.pull(); turned += bend(me.yaw, was); was = me.yaw;
  line.q.slice(1).forEach((p, k) => assert.ok(Math.abs(Math.hypot(p.x - line.q[k].x, p.z - line.q[k].z) - step) < 1e-3, '마디 길이'));
  for (let k = 1; k < 15; k++) sharp = Math.max(sharp, bend(line.a[k], line.a[k - 1]));
  if (last) line.q.forEach((p, k) => { jump = Math.max(jump, Math.hypot(p.x - last[k].x, p.z - last[k].z)); });
  last = line.q.map(p => ({ ...p }));
}
assert.ok(turned > 3, '돌지 않았다 ' + turned);
assert.ok(sharp < .18, '꺾임 ' + sharp); assert.ok(jump < .02, '튐 ' + jump);
console.log('달팽이 등뼈: 돈 각', turned.toFixed(1), '가장 꺾인 마디', sharp.toFixed(2), '한 장면에 가장 멀리', jump.toFixed(4));

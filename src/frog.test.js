import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import { hopper, poser, restPose, BONES } from './frog.js';
import { height, WATER_Y } from './ground.js';
const me = hopper(); let lo = 9, hi = -9, sit = 0, far = 0, was = false; const n = 30 * 900;
for (let i = 0; i < n; i++) { // 15분: 물에 빠지지 않고 개울을 따라 오간다
  me.step(1 / 30); assert([me.x, me.y, me.z, me.yaw].every(Number.isFinite)); if (me.mode !== 'hop') assert(height(me.x, me.z) > WATER_Y, `물에 빠짐 ${me.x},${me.z}`); lo = Math.min(lo, me.z); hi = Math.max(hi, me.z); sit += me.mode === 'sit';
  if (me.mode === 'hop' && !was) far = Math.max(far, ...me.feet.map(f => f.off)); was = me.mode === 'hop';
}
console.log('frog', { hops: me.hops, walks: me.walks, crossings: me.crossings, lo: lo.toFixed(1), hi: hi.toFixed(1), 앉음: (sit / n).toFixed(2) }); assert(me.hops > 30 && me.walks > 10 && me.crossings > 0 && hi - lo > 8); assert(sit / n > 0.4); assert(far < 0.2, `발이 꼬인 채 뛴다 ${far}`);

{ // 다리: 무릎은 늘 바깥으로 굽고, 어느 뼈도 한 장면 사이에 튀거나 뒤집히지 않는다
  const f = hopper(9), pose = restPose(), rig = poser(pose), P = pose.map(() => new Vector3()), Q = pose.map(() => new Quaternion()), p = new Vector3(), q = new Quaternion(), one = new Vector3(), top = {}, note = (k, v, i) => { if (!(v <= (top[k]?.v ?? -1))) top[k] = { v: +v.toFixed(3), at: `${BONES[i]} ${f.mode} ${f.u.toFixed(2)}` }; };
  for (let n = 0; n < 60 * 300; n++) {
    f.step(1 / 60); rig(f, 1 / 60, n / 60);
    pose.forEach((m, i) => { m.decompose(p, q, one); assert(Number.isFinite(p.x + q.x), BONES[i]); if (n > 60) { note(f.mode === 'hop' || f.landed ? 'hopMove' : 'move', p.distanceTo(P[i]), i); note(f.mode === 'hop' || f.landed ? 'hopTurn' : 'turn', q.angleTo(Q[i]), i); } P[i].copy(p); Q[i].copy(q); });
    if (n > 60) for (const [j, s] of [[2, 1], [9, -1]]) { note('knee', (P[j].x - P[j + 1].x) * s, j); note('cross', -P[j + 3].x * s, j + 3); }
  }
  console.log('관절', top); assert(top.knee.v < -0.03, '무릎이 안으로 굽음'); assert(top.cross.v < 0, '발이 엇갈림'); assert(top.move.v < 0.13 && top.hopMove.v < 0.42, '마디가 튐'); assert(top.turn.v < 0.45 && top.hopTurn.v < 0.9, '뼈가 뒤집힘');
}

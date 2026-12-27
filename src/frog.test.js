import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import { hopper, poser, restPose, BONES } from './frog.js';
import { height, WATER_Y } from './ground.js';
const me = hopper(); let lo = 9, hi = -9, sit = 0, was = 'sit', last = -99, rest = 99, reach = 9, walk = 0; const n = 30 * 3600;
for (let i = 0; i < n; i++) { // 한 시간: 물에 빠지지 않고 개울을 따라 오간다
  me.step(1 / 30); assert([me.x, me.y, me.z, me.yaw].every(Number.isFinite)); if (me.mode !== 'hop') assert(height(me.x, me.z) > WATER_Y, `물에 빠짐 ${me.x},${me.z}`); lo = Math.min(lo, me.z); hi = Math.max(hi, me.z); sit += me.mode === 'sit';
  if (me.mode === 'hop' && was !== 'hop') { rest = Math.min(rest, i / 30 - last); reach = Math.min(reach, me.far); } if (me.landed) last = i / 30; if (me.mode === 'walk') walk = Math.max(walk, me.steps); was = me.mode;
}
console.log('frog', { hops: me.hops, walks: me.walks, crossings: me.crossings, lo: lo.toFixed(1), hi: hi.toFixed(1), 앉음: (sit / n).toFixed(2), 쉼: rest.toFixed(1), 뜀: reach.toFixed(2), 걸음: walk }); assert(me.hops > 60 && me.walks > 60 && me.crossings > 0 && hi - lo > 8); assert(sit / n > 0.7); assert(rest > 20, '쉬지 않고 뛴다'); assert(reach > 2, '너무 짧게 뛴다'); assert(walk <= 3, '세 걸음을 넘는다');

{ // 다리: 무릎은 늘 바깥으로 굽고, 어느 뼈도 한 장면 사이에 튀거나 뒤집히지 않는다
  const f = hopper(9), pose = restPose(), rig = poser(pose), P = pose.map(() => new Vector3()), Q = pose.map(() => new Quaternion()), p = new Vector3(), q = new Quaternion(), one = new Vector3(), top = {}, note = (k, v, i) => { if (!(v <= (top[k]?.v ?? -1))) top[k] = { v: +v.toFixed(3), at: `${BONES[i]} ${f.mode} ${f.u.toFixed(2)}` }; };
  for (let n = 0; n < 60 * 300; n++) {
    f.step(1 / 60); rig(f, 1 / 60, n / 60);
    pose.forEach((m, i) => { m.decompose(p, q, one); assert(Number.isFinite(p.x + q.x), BONES[i]); if (n > 60) { note(f.mode === 'hop' || f.landed ? 'hopMove' : 'move', p.distanceTo(P[i]), i); note(f.mode === 'hop' || f.landed ? 'hopTurn' : 'turn', q.angleTo(Q[i]), i); } P[i].copy(p); Q[i].copy(q); });
    if (n > 60) for (const [j, s] of [[2, 1], [9, -1]]) { note('knee', (P[j].x - P[j + 1].x) * s, j); note('cross', -P[j + 3].x * s, j + 3); }
  }
  console.log('관절', top); assert(top.knee.v < -0.03, '무릎이 안으로 굽음'); assert(top.cross.v < 0, '발이 엇갈림'); assert(top.move.v < 0.13 && top.hopMove.v < 0.42, '마디가 튐'); assert(top.turn.v < 0.45 && top.hopTurn.v < 0.9, '뼈가 뒤집힘');
}
for (const seed of [3, 4, 9, 17]) { // 어디서도 갇히지 않는다: 두 시간 동안 1분 반 넘게 같은 자리에 있지 않는다
  const f = hopper(seed); let still = 0, most = 0, x = f.x; for (let i = 0; i < 30 * 7200; i++) { f.step(1 / 30); still = f.x === x ? still + 1 / 30 : 0; x = f.x; most = Math.max(most, still); } console.log('가장 오래 앉은 시간', seed, most.toFixed(0) + '초', f.hops, f.crossings); assert(most < 90, '갇힘');
}

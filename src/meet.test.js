import assert from 'node:assert/strict';
import { meetings, sidestep } from './meet.js';
import { flight } from './life.js';
import { surface } from './surface.js';

const dt = 1 / 30, calls = [], say = k => (...a) => calls.push([k, ...a]);
// 개미가 공벌레와 달팽이를 스치면 반응하고, 곁에 머물러도 금세 되풀이하지 않는다
const ant = { pos: { x: 0, y: 0, z: 0 }, speed: 1, afloat: false, look: say('look'), startle: say('startle') };
const pill = { x: .5, z: 0, held: false, hide: say('hide') }, snail = { x: 9, z: 0, face: { x: .8, z: 0 }, flinch: say('flinch') };
const fish = { fish: [], lure: null, scare: say('scare') }, frog = { x: 1, y: 0, z: 0, mode: 'walk', landed: 0, go: say('frog') };
const lady = { x: 20, y: 0, z: 0, flying: false, wings: 0, go: say('lady') };
let step = meetings({ ants: [ant], pill, snail, frog, lady, fish });
for (let i = 0; i < 300; i++) step(dt);
const count = k => calls.filter(c => c[0] === k).length;
assert.equal(count('hide'), 1); assert.equal(count('flinch'), 1); assert.equal(count('lady'), 0);
// 물에 빠지는 순간 한 번 흩어지고, 떠 있는 동안은 모여든다
ant.afloat = true; for (let i = 0; i < 60; i++) step(dt);
assert.equal(count('scare'), 1); assert.equal(fish.lure, ant.pos);
ant.afloat = false; step(dt); assert.equal(fish.lure, null);
// 개구리가 내려앉으면 가까운 이웃만 놀란다
frog.landed = 2; lady.x = 2; step(dt); assert.equal(count('lady'), 1); assert.equal(count('startle'), 1);

// 움직이는 등에 내려앉아 함께 움직이고, 자리가 없어지면 날아오른다
const far = { x: 4, y: surface(4, 2), z: 2 }, back = { x: 0, y: 2, z: 2, flower: {}, ride: () => up }; let up = true, rode = 0;
const bug = flight(far, [far, back], { seed: 4, speed: 3, rest: [.5, 1], lift: .6 });
for (let i = 0; i < 1200; i++) {
  back.x -= .1 * dt; const before = { ...bug }; bug.step(dt);
  assert.ok(Math.hypot(bug.x - before.x, bug.y - before.y, bug.z - before.z) < .4, '위치가 튐');
  if (bug.site === back && !bug.flying) { rode++; assert.ok(Math.hypot(bug.x - back.x, bug.y - back.y, bug.z - back.z) < 1e-9); }
}
assert.ok(rode > 20, '등에 타지 않음'); up = false;
for (let i = 0; i < 200; i++) bug.step(dt); assert.ok(bug.site !== back); assert.ok(!back.flower.claimed);
// 춤이 끝나면 다시 제 길을 간다
bug.dance(t => ({ x: 2 + Math.cos(t), y: 3, z: 2 + Math.sin(t) }), 2); assert.ok(bug.busy);
for (let i = 0; i < 200; i++) bug.step(dt); assert.ok(!bug.busy);

const p = { x: .2, z: 0 }; assert.ok(sidestep(p, [{ x: 0, z: 0, r: .5 }], .3, () => true)); assert.ok(Math.abs(p.x - .8) < 1e-9);
const q = { x: .2, z: 0 }; sidestep(q, [{ x: 0, z: 0, r: .5 }], .3, () => false); assert.equal(q.x, .2);
console.log('meet ok');

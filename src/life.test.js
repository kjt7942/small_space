import assert from 'node:assert/strict';
import { height, ROCKS, WATER_Y } from './ground.js';
import { surface, stampSolid } from './surface.js';
import { clear, dragonFlight, dry, landingSites, landSnailWalk, ladyFlight, pillWalk, visitorFlight } from './life.js';

const dt = 1 / 30, frames = 300 * 30;
const distance = (a, b) => Math.hypot(a.x - b.x, (a.y ?? 0) - (b.y ?? 0), a.z - b.z);

// Node에서도 겉면 표본에 솟은 바위를 넣고 그 위에 내려앉는지 확인한다.
const stone = [0, 1.65, 0, -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
stampSolid(ROCKS.map(({x,z,r}) => [stone, [0,1,2,0,2,3,0,3,4,0,4,1],
  [r,0,0,0,0,1,0,0,0,0,r,0,x,height(x,z),z,1]]));

for (const [me, speed, radius, name] of [[pillWalk(), .23, .34, '공벌레'], [landSnailWalk(), .075, .78, '달팽이']]) {
  const home = {...me};
  let far = 0, travelled = 0, waits = 0;
  for (let i = 0; i < frames; i++) {
    const before = {...me};
    if (i === 180 || i === 570) me.hide(30);
    const held = i >= 180 && i < 1468;
    const dryRest = name === '달팽이' && i > 4500 && i < 5400;
    me.step(dt, dryRest);
    assert.ok(clear(me.x, me.z, radius), name + ' 물 또는 장애물 진입');
    const d = distance(me, before);
    assert.ok(Math.hypot(d, surface(me.x, me.z) - surface(before.x, before.z)) < .06, name + " 겉면에서 위치가 튐");
    assert.ok(d <= speed * dt + 1e-8, name + ' 한 걸음 ' + d);
    if (held || dryRest) assert.equal(d, 0, name + ' 숨은 동안 이동');
    waits += !me.moving;
    travelled += d;
    far = Math.max(far, distance(me, home));
  }
  assert.ok(far > 1 && travelled > 7 && waits > 1700, name + ' 이동 범위 ' + far + ', 이동 거리 ' + travelled);
  console.log(name, '이동 거리', travelled.toFixed(1), '범위', far.toFixed(1));
}

const leaf = {x: 1.82, z: 2.1, y: surface(1.82, 2.1) + .52};
const sites = [leaf, ...landingSites(173)];
const lady = ladyFlight(leaf, sites);
const visited = new Set();
let far = 0, changed = 0, last = leaf;
for (let i = 0; i < frames; i++) {
  if (i % 900 === 100) lady.poke();
  const before = {...lady}, winter = i > 8100;
  const site = lady.step(dt, winter);
  assert.ok(distance(lady, before) < .54, '무당벌레 위치가 튐');
  assert.ok(lady.y > WATER_Y && lady.y >= surface(lady.x, lady.z) - .025,
    '무당벌레 물 또는 바위 내부 ' + [i, lady.x, lady.y, lady.z]);
  if (!lady.flying) {
    assert.ok(dry(lady.x, lady.z), '무당벌레 물 위에 착지');
    if (lady.wings === 0 && site.height) assert.ok(Math.abs(lady.y - surface(lady.x, lady.z)) < 1e-8);
    if (lady.wings === 0) visited.add(site);
  }
  if (site !== last) { changed++; far = Math.max(far, distance(last, site)); last = site; }
}
assert.ok(visited.size >= 7 && changed >= 10 && far > 12, [visited.size, changed, far].join(", "));
assert.ok([...visited].some(({x,z}) => ROCKS.some(o => x === o.x && z === o.z)));
assert.equal(lady.wings, 0);
const winter = {...lady};
let naps = 0, strolls = 0, moves = 0, at = lady.site;
for (let i = 0; i < 3600; i++) { const { x, z } = lady; lady.step(dt, true); moves += lady.site !== at; at = lady.site; if (lady.x === x && lady.z === z) naps++; else strolls++; }
assert.ok(naps > 400 && strolls > 600 && moves > 1, '무당벌레가 겨울에 굳음 ' + [naps, strolls, moves]);
lady.poke(); let woke = false; for (let i = 0; i < 600; i++) { lady.step(dt, true); woke ||= lady.flying; }
assert.ok(woke && !lady.flying && lady.site.roam && distance(winter, lady) > .5, '겨울에 만져도 날지 않음');
console.log('무당벌레 착지점', visited.size, '최장 이동', far.toFixed(1));

const blooms = [[7,2],[9,-1],[8,-5],[11,-6]].map(([x,z],i) => ({x,y:height(x,z)+1.2+.26*i,z}));
const hovering = blooms.map(p => ({...p, hover:true, x:p.x+.5}));
const pool = [[-6,2.05,-3],[-5.8,1.65,-6.9],[-7.5,1.9,-1.8],[-6.7,2.45,-4.7],[-5.9,2.9,-8.3]]
  .map(([x,y,z])=>({x,y,z,hover:true}));
const dragonSites = [...pool, {x:-4.67,y:.69,z:1.09}, {x:-3.82,y:1.71,z:-3.26}];
const fliers = [
  ...['배추흰나비','호랑나비','남방부전나비'].map((name,i) => [name, visitorFlight(i,blooms[i],[...blooms,...sites]), .5]),
  ['꿀벌', visitorFlight(3,hovering[3],hovering), .58],
  ['잠자리', dragonFlight(pool[0],dragonSites), .84],
];
for (const [name, me, step] of fliers) {
  const touched = new Set();
  const home = {...me};
  let far = 0, paused = 0;
  for (let i = 0; i < frames; i++) {
    const before = {...me};
    const site = me.step(dt, i > 8400);
    const d = distance(me, before);
    assert.ok(d < step, name + ' 한 프레임 이동량 ' + d);
    assert.ok(me.y >= surface(me.x, me.z) - .025 && me.y > WATER_Y, name + ' 물 또는 바위 내부');
    if (d < .005) { paused++; touched.add(site); }
    if (name === '잠자리' && me.z > .75) assert.ok(me.x > -5.4, '다리 가운데를 가로지름');
    far = Math.max(far, distance(me, home));
  }
  assert.ok(far > 4 && paused > 280 && touched.size >= 4, name + ' 정지와 이동 범위');
  if (name === '잠자리') assert.ok(dragonSites.slice(-2).every(site => touched.has(site)), '풀 끝과 다리 착지');
  console.log(name, '머문 자리', touched.size, '범위', far.toFixed(1));
}
const sharedFlowers = blooms.map(p => ({...p, flower:{}}));
const flock = sharedFlowers.map((p,i) => visitorFlight(i,p,sharedFlowers.map(q => i === 3 ? {...q, hover:true} : q)));
for (let i = 0; i < frames; i++) {
  const resting = flock.map(me => {
    const site = me.step(dt);
    return !me.flying && me.wings === 0 ? site.flower : null;
  }).filter(Boolean);
  assert.equal(new Set(resting).size, resting.length, '꽃에 앉은 곤충이 겹침');
}

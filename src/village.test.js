// 시설 순서와 도감 셈
import assert from 'node:assert';
import { SITES, BOOK, stage, entries } from './book.js';
import { clearance, height, stemDist, WATER_Y, lineDist, lines } from './ground.js';
assert.deepEqual([0, 5, 6, 17, 18, 36, 59, 60, 999].map(n => stage(n).built), [0, 0, 1, 1, 2, 3, 3, 4, 4]);
assert.deepEqual([stage(0).have, stage(0).need, stage(7).have, stage(7).need], [0, 6, 1, 12]);
assert.equal(stage(60).next, null);
for (const s of SITES) { assert(clearance(s.x, s.z) > s.r * .8 && stemDist(s.x, s.z) > s.r * .5 && height(s.x, s.z) > WATER_Y + .1, s.name + ' 터가 막혔다'); assert(lineDist(lines.path, s.x, s.z) > s.r * .8, s.name + '이 길을 막는다'); assert(BOOK.some(b => b.id === s.guest), s.guest); }
assert.equal(new Set(BOOK.map(b => b.id)).size, BOOK.length);
const e = entries(['달팽이', '엉뚱한 이름', 'car:tractor', '달팽이'], 6);
assert.deepEqual([e.met, e.cars.length, e.carsAll], [1, 1, 11]); assert.equal(e.book.find(b => b.id === '톡토기').clue.includes('청사초롱'), true);
console.log('시설과 도감 ok');

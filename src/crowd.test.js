// 불빛의 자리: 가득 차도 모두 정원 안에 있고, 누구의 화면에서나 같다
import assert from 'node:assert';
import { places, FULL } from './crowd.js';
import { height, WATER_Y } from './ground.js';
const t = performance.now(), a = places(), b = places(), all = Array.from({ length: FULL }, () => a.next().value);
for (let i = 0; i < 500; i++) assert.deepEqual(b.next().value, all[i]);
for (const [x, y, z] of all) assert(Math.abs(x) <= 16.5 && z >= -14.3 && z <= 13 && y > Math.max(height(x, z), WATER_Y) + .05 && y < 14, [x, y, z].join());
for (const [x, , z] of all.slice(0, 20)) assert(Math.hypot(x - 2, z) < 14, '처음 온 사람의 빛이 너무 멀다');
console.log('불빛 자리', FULL, (performance.now() - t).toFixed(0) + 'ms ok');

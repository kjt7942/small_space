import assert from 'node:assert';
import * as G from './ground.js';
for (const [x, z] of G.lines.path) if (z < 11 && z > -7) assert(G.walkable(x, z), `길이 막힘 ${x},${z}`);
for (const [x, z] of G.lines.trail) if (x > -16) assert(G.walkable(x, z), `샛길이 막힘 ${x},${z}`);
for (const [x, z] of G.lines.brook) assert(G.height(x, z) < G.WATER_Y, `물이 마름 ${x},${z}`);
assert(!G.walkable(G.ROCKS[0].x, G.ROCKS[0].z)); assert(!G.walkable(-6.9, 4.4));
for (const o of G.SLABS) { const up = G.stand(o.x, o.z) - G.height(o.x, o.z); assert(up > 0.04 && up < 0.35, `디딤돌 높이 ${up}`); assert(G.walkable(o.x, o.z)); assert.equal(G.stand(o.x + o.r * 2, o.z + o.r * 2), G.height(o.x + o.r * 2, o.z + o.r * 2)); }
let m = 0, n = 0; for (let x = -16; x < 16; x += 0.5) for (let z = -13; z < 12; z += 0.5) { n++; m += G.mossMask(x, z); }
assert(m / n > 0.35, `이끼가 적음 ${m / n}`);
console.log('ground ok, moss', (m / n).toFixed(2));

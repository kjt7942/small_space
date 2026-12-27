import assert from 'node:assert/strict';
import { route } from './walk.js';
import { walkable, onBridge, height, WATER_Y } from './ground.js';
let x = -1.5, z = 9.5, crossed = false;
for (const [a,b] of route(x,z,-16,1.5)) {
  for (let i=1;i<=200;i++) {
    const u=x+(a-x)*i/200, v=z+(b-z)*i/200;
    assert(walkable(u,v));
    if (height(u,v)<WATER_Y) { assert(onBridge(u,v)); crossed=true; }
  }
  x=a; z=b;
}
assert(crossed);
assert.deepEqual([x,z],[-16,1.5]);
assert(walkable(...route(x,z,-7,3).at(-1)));

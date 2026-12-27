import assert from 'node:assert/strict';
import { route } from './walk.js';
import { reachable, onBridge, height, WATER_Y, STEMS, ROCKS, stemDist } from './ground.js';
let x = -1.5, z = 9.5, crossed = false;
for (const [a,b] of route(x,z,-16,1.5)) {
  for (let i=1;i<=200;i++) {
    const u=x+(a-x)*i/200, v=z+(b-z)*i/200;
    assert(reachable(u,v));
    if (height(u,v)<WATER_Y) { assert(onBridge(u,v)); crossed=true; }
  }
  x=a; z=b;
}
assert(crossed);
assert.deepEqual([x,z],[-16,1.5]);
assert.deepEqual(route(x,z,-7,3).at(-1),[-7,3]); // 물속을 눌러도 헤엄쳐 간다
for (const o of ROCKS) assert.deepEqual(route(1,6,o.x,o.z).at(-1),[o.x,o.z]); // 바위 꼭대기에도 간다

// 버섯 무리를 가로지르거나 그 속을 눌러도 자루에 부딪히지 않고, 언제나 갈 길이 있다
let near = 9, gone = 0;
for (const o of STEMS) for (let i=0;i<16;i++) {
  const a=i*Math.PI/8, r=o.r+1.2; let [u,v]=[o.x+Math.cos(a)*r,o.z+Math.sin(a)*r]; if (!reachable(u,v)) continue;
  for (const to of [[o.x-Math.cos(a)*r,o.z-Math.sin(a)*r],o.list[i%o.list.length]]) {
    const way=route(u,v,...to); assert(way.length); gone++; let x=u, z=v;
    for (const [p,q] of way) { for (let k=0;k<=60;k++) near=Math.min(near,stemDist(x+(p-x)*k/60,z+(q-z)*k/60)); x=p; z=q; }
  }
}
console.log('버섯 둘레 길',gone,'가장 가까웠던 자루',near.toFixed(2)); assert(gone>60 && near>.5);

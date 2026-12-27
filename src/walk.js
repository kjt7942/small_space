import { BOUND, reachable, height, WATER_Y, onBridge, mossMask, clearance, BRIDGE } from './ground.js';
import { solid } from './surface.js';

const w = 8 * BOUND.x + 1, n = w * (4 * (BOUND.z1 - BOUND.z0) + 1);
const X = i => i % w / 4 - BOUND.x, Z = i => (i / w | 0) / 4 + BOUND.z0;
const cost = new Uint8Array(n), parent = new Int32Array(n), dist = new Float64Array(n);
const heap = new Int32Array(n + 1), slot = new Int32Array(n), score = new Float64Array(n);
const dirs = [-1,1,-w,w,-w-1,-w+1,w-1,w+1];
const neighbors = new Int32Array(n*8);

// 어디든 갈 수 있지만 맨땅과 다리를 좋아하고, 바위 넘기와 헤엄은 돌아가는 길이 멀 때만 고른다.
for (let i = 0; i < n; i++) {
  const x = X(i), z = Z(i);
  if (onBridge(x,z)) cost[i] = Math.abs(z - BRIDGE.z) < .12 ? 1 : 9;
  else if (reachable(x,z)) cost[i] = height(x,z) < WATER_Y + .1 ? 8 : clearance(x,z) < .1 ? 5 : mossMask(x,z) > .45 ? 2 : 1;
}
/** 심어 놓은 열매처럼 나중에 놓인 것 위는 바위처럼 돌아간다 */
export function settleCosts() { for (let i=0;i<n;i++) if (cost[i] && cost[i]<5 && solid(X(i),Z(i))>.12) cost[i]=5; }
for (let i=0;i<n;i++) if(cost[i]) {
  for (let k=0;k<8;k++) {
    const dir=dirs[k], j=i+dir;
    if (!cost[j]) continue;
    if (k>=4 && (!cost[i+Math.sign(dir)*w] || !cost[j-Math.sign(dir)*w])) continue;
    neighbors[i*8+k]=j;
  }
}
// 버섯 무리 속처럼 둘러싸여 갈 수 없는 칸은 지운다. 거기를 누르면 닿을 수 있는 가장 가까운 곳까지 간다.
{
  const seen=new Uint8Array(n), todo=[nearest(1,6)]; seen[todo[0]]=1;
  while (todo.length) { const i=todo.pop(); for (let k=0;k<8;k++) { const j=neighbors[i*8+k]; if (j && !seen[j]) { seen[j]=1; todo.push(j); } } }
  for (let i=0;i<n;i++) if (!seen[i]) cost[i]=0;
}
function nearest(x,z) {
  const ix=Math.round((x+BOUND.x)*4), iz=Math.round((z-BOUND.z0)*4);
  if (ix>=0 && ix<w && cost[iz*w+ix]) return iz*w+ix;
  let best = Infinity, id;
  for (let i = 0; i < n; i++) if (cost[i]) {
    const d = (X(i)-x)**2 + (Z(i)-z)**2;
    if (d < best) { best = d; id = i; }
  }
  return id;
}
function put(k,i) { heap[k] = i; slot[i] = k; }

// 직선이 통과하는 칸과 원래 경로 비용을 비교한다.
function clear(a,b) {
  const dx = (X(b)-X(a))*4, dz = (Z(b)-Z(a))*4;
  const steps = 2*Math.max(Math.abs(dx),Math.abs(dz));
  let sum = 0;
  for (let j=1; j<=steps; j++) {
    const c = cost[a+Math.round(dx*j/steps)+w*Math.round(dz*j/steps)];
    if (!c) return false;
    sum += c;
  }
  return sum * Math.sqrt(dx*dx+dz*dz) <= steps * (dist[b]-dist[a]+.01);
}
export function route(x,z,tx,tz) {
  const start = nearest(x,z), end = nearest(tx,tz);
  dist.fill(Infinity); slot.fill(0);
  let size = 0;
  function push(i,d,from) {
    dist[i] = d; parent[i] = from;
    const a = Math.abs(X(i)-X(end)), b = Math.abs(Z(i)-Z(end));
    score[i] = d + 4*(Math.max(a,b)+(Math.SQRT2-1)*Math.min(a,b));
    let k = slot[i] || ++size;
    while (k>1 && score[heap[k>>1]]>score[i]) { put(k,heap[k>>1]); k >>= 1; }
    put(k,i);
  }
  push(start,0,-1);
  while (size) {
    const i = heap[1], last = heap[size--];
    if (i === end) break;
    let k = 1;
    while (2*k <= size) {
      let j = 2*k;
      if (j<size && score[heap[j+1]]<score[heap[j]]) j++;
      if (score[last]<=score[heap[j]]) break;
      put(k,heap[j]); k=j;
    }
    put(k,last); slot[i] = -1;
    for (let m=0;m<8;m++) {
      const j=neighbors[i*8+m];
      if (!j || slot[j]<0) continue;
      const d=dist[i]+cost[j]*(m>=4?Math.SQRT2:1);
      if (d < dist[j]) push(j,d,i);
    }
  }
  if (!Number.isFinite(dist[end])) return [];
  const path = [], points = [];
  for (let i=end; i!==-1; i=parent[i]) path.push(i);
  for (let a=path.length-1; a>0;) {
    let b = a-1;
    while (b>0 && clear(path[a],path[b-1])) b--;
    points.push([X(path[b]),Z(path[b])]); a=b;
  }
  if (reachable(tx,tz) && Math.hypot(tx-X(end),tz-Z(end))<.19) {
    if (points.length) points.pop();
    points.push([tx,tz]);
  } else if (!points.length) points.push([X(end),Z(end)]);
  return points;
}

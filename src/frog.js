// 청개구리: 개울가를 따라 걷고, 뛰고, 이따금 개울을 건너뛴다. 몸은 tools/bake_frog.mjs가 빚어 둔 것(mdl/frog.bin)을 뼈대로 움직인다. 앞이 +z, 몸길이 1
import * as THREE from 'three';
import { height, stand, walkable, mossMask, smooth, rng, lines, BRIDGE } from './ground.js';

const V = (...a) => new THREE.Vector3(...a), { sin, cos, PI, hypot, atan2, max, min, abs, exp } = Math, wrap = a => atan2(sin(a), cos(a)), UP = V(0, 1, 0);
export const SIZE = 1.5;
/** 빚을 때의 마디 자리(오른쪽). 살이 서로 붙지 않게 팔다리를 벌려 둔다 */
export const REST = { body: [0, 0.28, -0.05], head: [0, 0.38, 0.12], hip: [0.13, 0.19, -0.32], knee: [0.52, 0.19, -0.20], ankle: [0.66, 0.17, -0.574], ball: [0.912, 0.156, -0.454], footDir: [0.902, 0, 0.431], shoulder: [0.16, 0.26, 0.17], elbow: [0.34, 0.22, 0.246], wrist: [0.516, 0.161, 0.387], handDir: [0.75, 0, 0.66] };
export const BONES = ['body', 'head', ...['R', 'L'].flatMap(s => ['thigh', 'shin', 'tarsus', 'foot', 'arm', 'fore', 'hand'].map(n => n + s))];
const flip = (a, s) => V(a[0] * s, a[1], a[2]);
const _x = V(), _y = V(), _z = V(), frame = (m, at, dir, ref) => { _z.copy(dir).normalize(); _x.crossVectors(ref, _z).normalize(); _y.crossVectors(_z, _x); return m.makeBasis(_x, _y, _z).setPosition(at); };
/** 마디 자리에서 다리 하나의 뼈 넷(팔은 셋)을 놓는다 */
const _n = V(), _d = V(), _e = V();
function lay(m, i, a, b, c, end, dir, up, side = UP) { // 위 뼈 a-b, 아래 뼈 b-c, (발목뼈 c-end), 발바닥 dir
  _d.subVectors(b, a); _e.subVectors(c, b); _n.crossVectors(_d, _e); frame(m[i++], a, _d, _n); frame(m[i++], b, _e, _n); if (end) frame(m[i++], c, _d.subVectors(end, c), side); frame(m[i], end ?? c, dir, up);
}
const _r = new THREE.Matrix4(), roll = (m, a) => m.multiply(_r.makeRotationZ(a)); // 제 길이 둘레로 돌린다
export function restPose() {
  const m = BONES.map(() => new THREE.Matrix4()); m[0].setPosition(...REST.body); m[1].setPosition(...REST.head);
  [1, -1].forEach((s, k) => { const j = n => flip(REST[n], s); lay(m, 2 + k * 7, j('hip'), j('knee'), j('ankle'), j('ball'), j('footDir'), UP); lay(m, 6 + k * 7, j('shoulder'), j('elbow'), j('wrist'), null, j('handDir'), UP); }); return m;
}

// ---- 어디로 어떻게 갈지. 그림과 무관하다 ----
const mid = z => lines.brook.reduce((a, b) => abs(b[1] - z) < abs(a[1] - z) ? b : a)[0], floor = (x, z) => stand(x, z) + 0.2 * mossMask(x, z);
/** 물가에서 설 만한 자리. side: -1 왼쪽, 1 오른쪽 */
export function bank(side, z) { const c = mid(z); for (let d = 0.9; d < 3; d += 0.1) { const x = c + side * d; if (abs(z - BRIDGE.z) > 0.8 && walkable(x, z, 0.6) && height(x, z) > -0.36 && abs(height(x + 0.5, z) - height(x - 0.5, z)) < 0.3) return { x, z, side }; } return null; }
const HOME = [[0.37, -0.06], [-0.37, -0.06], [0.26, 0.35], [-0.26, 0.35]]; // 뒷발 둘, 앞발 둘
export function hopper(seed = 3) {
  const r = rng(seed), at = bank(-1, 5.2), me = { x: at.x, z: at.z, y: floor(at.x, at.z), yaw: 0.9, side: -1, dir: -1, mode: 'sit', t: 0, wait: 4, nose: 0.42, dip: 0.1, vn: 0, vd: 0, w: 0, u: 0, goal: null, left: 0, hops: 0, walks: 0, crossings: 0, landed: 0, avoid: null };
  const toWorld = (lx, lz, y = me.yaw, x = me.x, z = me.z) => [x + (lx * cos(y) + lz * sin(y)) * SIZE, z + (lz * cos(y) - lx * sin(y)) * SIZE];
  me.feet = HOME.map(([lx, lz]) => { const [x, z] = toWorld(lx, lz); return { x, z, y: floor(x, z), k: 1, off: 0, from: [x, z], to: [x, z], yaw: me.yaw, lift: 0 }; });
  const clear = (a, b) => { for (let i = 1; i < 8; i++) if (!walkable(a.x + (b.x - a.x) * i / 8, a.z + (b.z - a.z) * i / 8, 0.3)) return false; return abs(a.z - BRIDGE.z) > 0.8 && (a.z - BRIDGE.z) * (b.z - BRIDGE.z) > 0; };
  function plan(far) {
    for (let n = 0; n < 12; n++) {
      if (r() < 0.13 || n > 7) { const p = bank(-me.side, me.z + (r() - 0.5)); if (p && hypot(p.x - me.x, p.z - me.z) < 4.2) return { ...p, how: 'hop' }; }
      const walk = !far && r() < 0.42; let z = me.z + me.dir * (walk ? 0.6 + r() * 0.8 : 1.1 + r() * 0.9); if (abs(z - BRIDGE.z) < 0.9) z = BRIDGE.z + me.dir * 0.95;
      const p = z > -9.5 && z < 9.5 && bank(me.side, z); if (!p) { me.dir *= -1; continue; } const d = hypot(p.x - me.x, p.z - me.z); if (d > 2.9 || d < 0.3) { me.dir *= n % 2 ? -1 : 1; continue; }
      return { ...p, how: walk && clear(me, p) ? 'walk' : 'hop' };
    } return null;
  }
  me.go = far => { if (me.mode === 'hop' || me.mode === 'ready') return; me.goal = plan(far); if (me.goal) { me.mode = 'turn'; me.t = 0; me.left = far ? 1 : max(me.left, 1); } };
  const STEP = 0.18, veer = (rate, k, dt) => { me.w += (rate - me.w) * (1 - exp(-dt * k)); me.yaw += me.w * dt; };
  function step(f, i, dt, vx, vz, gap) { // 제자리에서 벗어난 발을 대각선 짝끼리 옮긴다
    if (f.k < 1) { f.k = min(1, f.k + dt / STEP); const e = smooth(0, 1, f.k); f.x = f.from[0] + (f.to[0] - f.from[0]) * e; f.z = f.from[1] + (f.to[1] - f.from[1]) * e; f.lift = sin(PI * f.k) ** 2 * 0.1; f.y = floor(f.x, f.z); f.yaw += wrap(me.yaw - f.yaw) * (f.k < 1 ? 1 - exp(-dt * 18) : 1); return; }
    f.lift = 0; const [tx, tz] = toWorld(...HOME[i], me.yaw + me.w * STEP * 1.5, me.x + vx * STEP * 1.5, me.z + vz * STEP * 1.5), pair = (i === 0 || i === 3) ? [1, 2] : [0, 3]; // 한 걸음 뒤의 몸이 있을 자리를 딛는다
    f.off = hypot(tx - f.x, tz - f.z); // 더 뒤처진 짝이 먼저 디딘다
    if (f.off > gap && pair.every(j => me.feet[j].k >= 1 && !(me.feet[j].off > max(f.off, me.feet[3 - i].off)))) { f.from = [f.x, f.z]; f.to = [tx, tz]; f.k = 0; }
  }
  me.step = dt => {
    me.t += dt; me.landed = 0; let vx = 0, vz = 0; const g = me.goal, turn = g ? wrap(atan2(g.x - me.x, g.z - me.z) - me.yaw) : 0;
    if (me.mode === 'sit') { veer(0, 12, dt); if (me.t > me.wait) { if (me.left <= 0) me.left = 1 + (r() * 3 | 0); me.go(); if (me.mode === 'sit') me.t = 0; } }
    else if (me.mode === 'turn') { veer(max(-1.25, min(1.25, turn * 3.5)), 9, dt); if (abs(turn) < 0.05) { const a = me.avoid; if (a && hypot(a.x - g.x, a.z - g.z) < 1.3) { me.mode = 'sit'; me.t = 0; me.wait = 1.5; } else { me.mode = g.how === 'walk' ? 'walk' : 'ready'; me.t = 0; } } } // 개미가 있는 곳으로는 뛰지 않는다
    else if (me.mode === 'walk') { veer(max(-1, min(1, turn * 3)), 8, dt); const d = hypot(g.x - me.x, g.z - me.z), v = 0.55 * smooth(0, 0.25, me.t) * smooth(0, 0.2, d + 0.03); vx = sin(me.yaw) * v; vz = cos(me.yaw) * v; me.x += vx * dt; me.z += vz * dt; if (d < 0.07 || me.t > 6) { me.walks++; done(); } }
    else if (me.mode === 'ready') { veer(0, 12, dt); if (me.t > 0.34 && (me.feet.every(f => f.k >= 1 && f.off < 0.11) || me.t > 1.5)) { me.mode = 'hop'; me.t = 0; me.a = { x: me.x, z: me.z, y: me.y, dip: me.dip, nose: me.nose }; me.land = HOME.map(h => { const [x, z] = toWorld(...h, me.yaw, g.x, g.z); return { x, z, y: floor(x, z) }; }); me.far = hypot(g.x - me.x, g.z - me.z); me.T = 0.42 + 0.09 * me.far; me.gy = me.land.reduce((q, f) => q + f.y, 0) / 4; } }
    else if (me.mode === 'hop') {
      const w = min(1, me.t / me.T), u = me.u = w < 0.2 ? w * w / 0.36 : (w - 0.1) / 0.9, a = me.a; // 다리로 미는 동안 빨라지고, 뜬 뒤에는 고르게 난다
      me.x = a.x + (g.x - a.x) * u; me.z = a.z + (g.z - a.z) * u; me.y = a.y + (me.gy - a.y) * u + (0.3 + 0.25 * me.far + (abs(a.z - BRIDGE.z) < 2.2 && (a.z - BRIDGE.z) * (g.z - BRIDGE.z) < 0 ? 0.5 : 0)) * 4 * u * (1 - u);
      me.dip = a.dip * (1 - smooth(0, 0.16, u)); me.nose = a.nose + (0.55 - a.nose) * smooth(0, 0.2, u) - 0.72 * smooth(0.22, 0.95, u);
      if (u >= 1) { me.feet.forEach((f, i) => { Object.assign(f, me.land[i], { k: 1, off: 0, lift: 0, yaw: me.yaw }); }); if (g.side !== me.side) { me.side = g.side; me.crossings++; } me.hops++; me.landed = me.far; me.vd = 1.1; me.vn = 0; done(); }
    }
    if (me.mode !== 'hop') { me.u = 0; me.feet.forEach((f, i) => step(f, i, dt, vx, vz, me.mode === 'walk' ? 0.2 : me.mode === 'turn' ? 0.16 : 0.1)); const y = me.feet.reduce((s, f) => s + f.y, 0) / 4; me.y += (y - me.y) * (1 - exp(-dt * 14)); }
    else return; const [nose, dip] = me.mode === 'walk' ? [0.2, 0.05] : me.mode === 'ready' ? [0.16, 0.14] : [0.42, 0.1]; // 몸은 용수철에 매단 듯 자리를 잡는다. 내려앉으면 푹 꺼졌다 돌아온다
    me.vn += ((nose - me.nose) * 130 - me.vn * 17) * dt; me.nose += me.vn * dt; me.vd += ((dip - me.dip) * 170 - me.vd * 19) * dt; me.dip = min(0.2, me.dip + me.vd * dt);
  };
  function done() { me.left--; me.mode = 'sit'; me.t = 0; me.goal = null; me.wait = me.left > 0 ? 0.35 + r() * 0.9 : 5 + r() * 9; }
  return me;
}

// ---- 몸 ----
function eyeSkin() { // 금빛 홍채에 옆으로 긴 눈동자
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), q = rng(8), r = g.createRadialGradient(128, 128, 20, 128, 128, 122); for (const [k, c] of [[0, '#c79a5c'], [0.4, '#966636'], [0.7, '#5f3d1f'], [0.86, '#2a180b'], [1, '#080504']]) r.addColorStop(k, c); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { const a = q() * 7, d = 40 + 66 * q(), l = 6 + 16 * q(); g.strokeStyle = q() < 0.5 ? 'rgba(48,26,8,.4)' : 'rgba(236,196,130,.3)'; g.lineWidth = 0.8 + q(); g.beginPath(); g.moveTo(128 + cos(a) * d, 128 + sin(a) * d); g.quadraticCurveTo(128 + cos(a + 0.08) * (d + l / 2), 128 + sin(a + 0.08) * (d + l / 2), 128 + cos(a) * (d + l), 128 + sin(a) * (d + l)); g.stroke(); }
  g.fillStyle = '#e8bd72'; g.beginPath(); g.ellipse(128, 128, 64, 41, 0, 0, 7); g.fill(); g.fillStyle = '#040302'; g.beginPath(); g.ellipse(128, 128, 60, 37, 0, 0, 7); g.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const wet = { roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.38 };
function skinMat() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...wet }); m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = position;');
    sh.fragmentShader = `varying vec3 vL; float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float wart(vec3 p){ p=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*p+.35*sin(p.yzx*.7); vec3 i=floor(p),f=fract(p); float d=1.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 o=vec3(x,y,z),c=o+vec3(hh(i+o),hh(i+o+7.),hh(i+o+19.))-f; d=min(d,dot(c,c)); } return smoothstep(.45,.0,d); }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n float wa=wart(vL*62.), wb=wart(vL*150.), px=length(fwidth(vL))*62.; wa=mix(wa,.3,smoothstep(.35,1.,px)); wb=mix(wb,.3,smoothstep(.15,.42,px)); float bare=smoothstep(.5,.85,diffuseColor.r/max(diffuseColor.g,.001)); diffuseColor.rgb*=.97+.05*wa*bare+.03*wb;') // 등은 매끈하고 배와 옆구리는 오톨도톨하다
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float hgt=wa*mix(.0003,.0015,bare)+wb*.00035; vec3 sx=dFdx(vViewPosition), sy=dFdy(vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); normal=normalize(abs(det)*normal+sign(det)*(dFdx(hgt)*r1+dFdy(hgt)*r2)*1.5); }')
      .replace('#include <opaque_fragment>', '{ float back=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); outgoingLight+=diffuseColor.rgb*vec3(.9,1.1,.35)*back*.10*dot(irradiance,vec3(.33)); }\n#include <opaque_fragment>'); // 얇은 살에 비치는 빛
  }; return m;
}
/** 걸음(hopper)에서 뼈 열여섯을 놓는다 */
export function poser(pose) {
  const len = (p, q) => V(...REST[p]).distanceTo(V(...REST[q])), L = { th: len('hip', 'knee'), sh: len('knee', 'ankle'), ta: len('ankle', 'ball'), ar: len('shoulder', 'elbow'), fo: len('elbow', 'wrist') };
  const a = V(), b = V(), c = V(), e = V(), dir = V(), pole = V(), foot = V(), up = V(), tar = V(), side = V(), rot = new THREE.Matrix4(), eul = new THREE.Euler(), mix = (p, q, k) => p + (q - p) * k;
  /** 두 마디가 닿도록 가운데 마디를 놓는다. 너무 멀면 끝을 당긴다. 굽는 쪽(was)은 서서히 바뀐다 */
  function bend(from, to, l1, l2, was, k0) { dir.subVectors(to, from); let d = dir.length(); const m = (l1 + l2) * 0.985; dir.divideScalar(d); if (d > m) { d = m; to.copy(from).addScaledVector(dir, d); } d = max(d, 0.1); const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); was.lerp(pole, k0); pole.copy(was).addScaledVector(dir, -was.dot(dir)).normalize(); was.copy(pole); b.copy(from).addScaledVector(dir, k).addScaledVector(pole, Math.sqrt(max(0, l1 * l1 - k * k))); }
  /** 앞(0)에서 아래(90도)를 거쳐 뒤로 넘어가는 방향과, 그때의 등 쪽. 수직을 지나도 뒤집히지 않는다 */
  const swing = (v, back, az, th) => { v.set(sin(az) * cos(th), -sin(th), cos(az) * cos(th)); back.set(sin(az) * sin(th), cos(th), cos(az) * sin(th)); };
  const bent = [1, -1].map(s => [V(s, 0.1, 1), V(s, 0.2, -0.5)]); let gaze = 0, lift = 0, front = 0, pitch = 0.42, lean = 0, sway = 0;
  return (me, dt, t) => {
    const cy = cos(me.yaw), sy = sin(me.yaw), hop = me.mode === 'hop', u = me.u, breath = 0.004 * sin(t * 2.1), F = me.feet, ease = k => 1 - exp(-dt * k), slope = hop && u > 0.5 ? me.land : F, on = (v, q, s) => v.set(q[0] * s - REST.body[0], q[1] - REST.body[1], q[2] - REST.body[2]).applyMatrix4(pose[0]);
    const local = (v, f, h) => { const dx = f.x - me.x, dz = f.z - me.z; return v.set((dx * cy - dz * sy) / SIZE, (f.y - me.y) / SIZE + h, (dx * sy + dz * cy) / SIZE); };
    front += (Math.atan((slope[2].y + slope[3].y - slope[0].y - slope[1].y) / 2 / SIZE / 0.46) * 0.8 - front) * ease(10); const tip = front * (me.mode === 'sit' ? 0.45 : 1); pitch += (me.nose + tip - pitch) * ease(hop ? 60 : 14); lean += (Math.atan((slope[0].y + slope[2].y - slope[1].y - slope[3].y) / 2 / SIZE / 0.66) * 0.8 - lean) * ease(10);
    sway += ((F[0].lift + F[3].lift - F[1].lift - F[2].lift) * 5 - sway) * ease(12); // 딛는 다리 쪽으로 몸이 실린다
    rot.makeRotationFromEuler(eul.set(-pitch, sway * 0.06, lean - sway * 0.03, 'YXZ')); pose[0].copy(rot).setPosition(REST.body[0], REST.body[1] - me.dip + breath, REST.body[2]);
    let need = 0; if (!hop) for (const s of [1, -1]) need = max(need, (F[s > 0 ? 0 : 1].y - me.y) / SIZE - 0.02 - on(a, REST.hip, s).y); // 비탈에서 엉덩이가 발보다 내려앉지 않게 받친다
    lift += (need - lift) * ease(12); pose[0].elements[13] += lift;
    gaze += ((me.mode === 'sit' ? 0.22 * sin(t * 0.37) * smooth(0.2, 0.7, abs(sin(t * 0.21))) : 0) - gaze) * ease(3); on(a, REST.head, 1); rot.makeRotationFromEuler(eul.set(-pitch * 0.38, gaze - sway * 0.04, lean * 0.5, 'YXZ')); pose[1].copy(rot).setPosition(a);
    [1, -1].forEach((s, k) => {
      const j = 2 + k * 7, down = hop ? smooth(0.78, 1, u) : 1; let f = F[k], air = hop ? smooth(0.05, 0.34, u) * (1 - down) : 0;
      { // 뒷다리: 발목은 엉덩이 옆에 머물고 발만 땅에 남는다. 발이 뒤처지면 뒤꿈치가 들리고, 뛸 때는 넓적다리, 정강이, 발목이 차례로 뒤로 펴진다
        const out = hop ? 1 - smooth(0.4, 0.84, u) : 0, w = wrap(f.yaw - me.yaw) * (hop && u > 0.5 ? 0 : 1); on(a, REST.hip, s); local(foot, hop && u > 0.5 ? me.land[k] : f, 0.03 + f.lift);
        e.set(foot.x - a.x - s * 0.17, 0, foot.z - a.z + 0.14); const far = max(1e-4, e.length()), r = min(far, L.ta * 0.96); tar.copy(e).multiplyScalar(r / far); tar.y = -Math.sqrt(L.ta * L.ta - r * r); c.copy(foot).sub(tar);
        if (air) { swing(e, up, s * 0.2, 0.35 + 2.35 * out); tar.lerp(e.multiplyScalar(L.ta), air); e.set(s * mix(0.19, 0.08, out), mix(-0.09, -0.16, out), mix(-0.06, -0.74, out)).add(a); c.lerp(e, air); }
        const back = smooth(0.05, 0.5, a.z - c.z); pole.set(s * 1, 0.12, mix(1, 0.15, back)); bend(a, c, L.th, L.sh, bent[k][0], ease(hop ? 40 : 18)); b.x = s * max(b.x * s, a.x * s + 0.08); tar.normalize(); side.set(0, tar.z, -tar.y); foot.copy(c).addScaledVector(tar, L.ta);
        swing(e, up, s * 0.62 * (1 - 0.6 * air * out) + w, mix(2.5 * f.lift, 0.2 + 2.3 * out, air)); lay(pose, j, a, b, c, foot, e, up, side);
        const tw = s * air * smooth(0, 0.7, out); roll(pose[j], 0.8 * tw); roll(pose[j + 1], 1.5 * tw); roll(pose[j + 2], -0.6 * tw); } // 쭉 펴면 발목 하나에 몰리는 비틀림을 다리 전체에 나눈다
      f = F[2 + k]; { // 앞다리: 옆구리에 붙였다가 땅을 짚으러 내민다
        const w = wrap(f.yaw - me.yaw) * (hop && u > 0.5 ? 0 : 1); on(a, REST.shoulder, s); local(foot, hop && u > 0.5 ? me.land[2 + k] : f, 0.042 + f.lift); let toe = 2.5 * f.lift, tw = 0;
        if (hop) { const go = smooth(0.38, 0.76, u), aw = smooth(0.02, 0.24, u) * (1 - down); e.set(s * 0.13, mix(-0.12, -0.27, go), mix(-0.27, 0.2, go)).add(a); foot.lerp(e, aw); toe = mix(0, mix(2.2, 0.5, go), aw); tw = -s * aw * (1 - go); }
        c.copy(foot); pole.set(s * 0.9, 0.2, -0.45).transformDirection(pose[0]); bend(a, c, L.ar, L.fo, bent[k][1], ease(hop ? 40 : 13)); swing(e, up, s * 0.32 + w, toe); lay(pose, j + 4, a, b, c, null, e, up); roll(pose[j + 4], 1.2 * tw); roll(pose[j + 5], 0.55 * tw); }
    });
  };
}
export async function treeFrog() {
  const buf = await (await fetch('mdl/frog.bin')).arrayBuffer(), [n, t] = new Uint32Array(buf, 0, 2), geo = new THREE.BufferGeometry(); let o = 8; const take = (T, k, size, norm) => { const a = new THREE.BufferAttribute(new T(buf, o, k * size), size, norm); o += a.array.byteLength; return a; };
  geo.setAttribute('position', take(Float32Array, n, 3)); geo.setIndex(take(Uint32Array, t, 1)); geo.setAttribute('normal', take(Int8Array, n, 4, true)); geo.setAttribute('color', take(Uint8Array, n, 4, true)); geo.setAttribute('skinIndex', take(Uint8Array, n, 4)); geo.setAttribute('skinWeight', take(Uint8Array, n, 4, true));
  const g = new THREE.Group(), rest = restPose(), bones = rest.map(m => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrix.copy(m); g.add(b); return b; }), pose = bones.map(b => b.matrix), mesh = new THREE.SkinnedMesh(geo, skinMat()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.bind(new THREE.Skeleton(bones, rest.map(m => m.clone().invert())), new THREE.Matrix4()); g.add(mesh); g.scale.setScalar(SIZE);
  const head = bones[1], put = (o, x, y, z) => { o.position.set(x - REST.head[0], y - REST.head[1], z - REST.head[2]); head.add(o); return o; }, ball = new THREE.SphereGeometry(0.066, 32, 24), p = ball.attributes.position, uv = ball.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getZ(i) / 0.134, 0.5 + p.getY(i) / 0.134);
  const iris = new THREE.MeshPhysicalMaterial({ map: eyeSkin(), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.02 }), lidMat = new THREE.MeshPhysicalMaterial({ color: 0x5f9c1a, ...wet }), cap = new THREE.SphereGeometry(0.0695, 24, 12, 0, PI * 2, 0, PI / 2);
  const eyes = [1, -1].map(s => { const e = put(new THREE.Mesh(ball, iris), s * 0.176, 0.485, 0.283), lid = put(new THREE.Mesh(cap, lidMat), s * 0.176, 0.485, 0.283); e.rotation.set(0, -s * 0.25, s * 0.2); lid.castShadow = e.castShadow = true; return { lid, s }; });
  const sac = put(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xd6c99c, roughness: 0.3, clearcoat: 0.7 })), 0, 0.28, 0.36); sac.castShadow = true;
  const rig = poser(pose); let blink = 0, nextBlink = 2;
  return { g, blink() { blink = 0.3; }, draw(me, dt, t, sing) {
    g.rotation.y = me.yaw; const hop = me.mode === 'hop'; rig(me, dt, t);
    for (const q of bones) q.matrixWorldNeedsUpdate = true;
    if ((nextBlink -= dt) < 0) { nextBlink = 2.5 + 5 * abs(sin(t * 7.3)); blink = 0.3; } if (me.landed) blink = 0.24; blink = max(0, blink - dt); const shut = hop ? 0.25 : sin(PI * min(1, blink / 0.3)); // 뛸 때는 눈을 조금 감는다
    for (const { lid, s } of eyes) lid.rotation.set(0, 0, s * (1.9 - 2.65 * shut));
    const call = t * 0.16 % 1, puff = sing && me.mode === 'sit' && call < 0.42 ? sin(call / 0.42 * PI) ** 0.4 * (0.72 + 0.28 * sin(t * 19)) : 0, q = 0.058 + 0.004 * sin(t * 11) + 0.10 * puff; sac.scale.set(q * 1.15, q, q); sac.position.set(0, 0.285 - q * 0.3 - REST.head[1], 0.31 + q * 0.45 - REST.head[2]);
  } };
}

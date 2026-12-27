// 청개구리: 개울가를 따라 걷고, 뛰고, 이따금 개울을 건너뛴다. 몸은 tools/bake_frog.mjs가 빚어 둔 것(mdl/frog.bin)을 뼈대로 움직인다. 앞이 +z, 몸길이 1
import * as THREE from 'three';
import { height, stand, walkable, mossMask, smooth, rng, lines, BRIDGE } from './ground.js';
import { LOW } from './shared.js';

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
const FAST = 0.3, SLOW = 0.46, REACH = 0.8, TURN = 0.9; // 한 걸음 시간(놀랐을 때, 평소), 세 걸음에 가는 거리와 도는 각
export function hopper(seed = 3) {
  const r = rng(seed), at = bank(-1, 5.2), me = { x: at.x, z: at.z, y: floor(at.x, at.z), yaw: 0.9, side: -1, dir: -1, mode: 'sit', t: 0, wait: 4, calm: 12, nose: 0.42, dip: 0.1, vn: 0, vd: 0, u: 0, goal: null, hops: 0, walks: 0, steps: 0, crossings: 0, landed: 0, avoid: null };
  const spot = ([lx, lz], x, z, y) => { const X = x + (lx * cos(y) + lz * sin(y)) * SIZE, Z = z + (lz * cos(y) - lx * sin(y)) * SIZE; return { x: X, z: Z, y: floor(X, Z), yaw: y }; };
  me.feet = HOME.map(h => ({ ...spot(h, me.x, me.z, me.yaw), k: 1, q: 1, lift: 0 }));
  /** 지난번에 있던 물가에서 잇는다 */
  me.resume = (x, z, yaw = me.yaw, side = me.side) => { const p = abs(z) < 9.5 && abs(side) === 1 && bank(side, z); if (!p) return; Object.assign(me, { x: p.x, z: p.z, y: floor(p.x, p.z), yaw, side }); me.feet = HOME.map(h => ({ ...spot(h, me.x, me.z, yaw), k: 1, q: 1, lift: 0 })); };
  const clear = (a, b) => { for (let i = 1; i < 9; i++) if (!walkable(a.x + (b.x - a.x) * i / 8, a.z + (b.z - a.z) * i / 8, 0.3)) return false; return height(b.x, b.z) > -0.36 && abs(a.z - BRIDGE.z) > 0.8 && (a.z - BRIDGE.z) * (b.z - BRIDGE.z) > 0; };
  const facing = p => wrap(atan2(p.x - me.x, p.z - me.z) - me.yaw);
  function walkTo() { // 물가를 따라 세 걸음 안쪽
    for (let n = 0; n < 8; n++) { const z = me.z + me.dir * (0.6 + 0.5 * r()), p = abs(z) < 9.5 && bank(me.side, z), d = p ? hypot(p.x - me.x, p.z - me.z) : 0, k = min(1, REACH / d), q = p && { x: me.x + (p.x - me.x) * k, z: me.z + (p.z - me.z) * k, side: me.side, how: 'walk' }; if (d > 0.4 && clear(me, q)) return q; if (n % 2) me.dir *= -1; } return null;
  }
  function hopTo(far) { // 몸길이의 한 배 반에서 두 배 반. 놀랐으면 덜 돌아도 되는 쪽으로
    const list = []; for (let n = 0; n < 24 && list.length < (far ? 6 : 1); n++) {
      const over = r() < 0.2, dir = far && n % 2 ? -me.dir : me.dir; let z = over ? me.z + 1.6 * (r() - 0.5) : me.z + dir * (2.3 + 1.2 * r()); if (abs(z - BRIDGE.z) < 0.95) z = BRIDGE.z + dir * 0.98;
      const p = abs(z) < 9.5 && bank(over ? -me.side : me.side, z), d = p ? hypot(p.x - me.x, p.z - me.z) : 0; if (d > (over ? 1.6 : 2.1) && d < 4.2) list.push({ ...p, how: 'hop' }); else if (n % 3 === 2) me.dir *= -1;
    } return list.sort((a, b) => abs(facing(a)) - abs(facing(b)))[0] ?? null;
  }
  me.go = far => { if (me.mode === 'hop' || me.mode === 'ready') return; if (far && me.goal?.how === 'hop') return; if (me.mode === 'sit') begin((far || me.calm <= 0 ? hopTo(far) : null) ?? walkTo(), far); else me.scared = true; };
  function begin(g, far) { me.goal = g; me.t = 0; if (!g) { me.wait = 2; return; } g.fast = far; const turn = facing(g);
    if (abs(turn) > (g.how === 'hop' ? 0.5 : 0.35)) gait('turn', { x: me.x, z: me.z, yaw: me.yaw + max(-TURN, min(TURN, turn)) }); // 크게 돌아야 하면 먼저 제자리에서 돈다
    else if (g.how === 'walk') gait('walk', { x: g.x, z: g.z, yaw: me.yaw + turn }); else { me.mode = 'ready'; } }
  /** 대각선 두 발씩 많아야 세 걸음. 처음 짝은 절반, 다음 짝은 끝까지, 처음 짝이 마저 온다 */
  function gait(mode, to) { const far = max(hypot(to.x - me.x, to.z - me.z) / REACH, abs(to.yaw - me.yaw) / TURN); me.mode = mode; me.steps = 0; me.lead = r() < 0.5 ? 0 : 1; me.plan = far > 0.5 ? [0.42, 1, 1] : [1, 1]; me.from = { x: me.x, z: me.z, yaw: me.yaw }; me.to = to; me.q = me.vq = 0; me.gap = 0; for (const f of me.feet) { f.q = 0; f.a = { ...f }; } }
  const between = q => [me.from.x + (me.to.x - me.from.x) * q, me.from.z + (me.to.z - me.from.z) * q, me.from.yaw + (me.to.yaw - me.from.yaw) * q];
  function pace(dt) { // 발을 옮기고, 몸은 네 발의 가운데로 실려 간다
    const T = me.goal.fast ? FAST : SLOW, still = me.feet.every(f => f.k >= 1); me.gap = still ? me.gap + dt : 0;
    if (me.steps < me.plan.length && (me.steps === 0 || me.gap > T * 0.12)) { const aim = me.plan[me.steps], pair = (me.steps + me.lead) % 2 ? [1, 2] : [0, 3]; for (const i of pair) { const f = me.feet[i]; f.a = { ...f }; f.b = { ...spot(HOME[i], ...between(aim)), q: aim }; f.k = i < 2 ? -0.22 : 0; } me.steps++; me.gap = 0; } // 앞발이 먼저, 뒷발이 조금 뒤따른다
    for (const f of me.feet) if (f.k < 1) { f.k = min(1, f.k + dt / T); const k = max(0, f.k), e = smooth(0.08, 0.95, k), a = f.a, b = f.b; f.x = a.x + (b.x - a.x) * e; f.z = a.z + (b.z - a.z) * e; f.y = a.y + (b.y - a.y) * e; f.yaw = a.yaw + wrap(b.yaw - a.yaw) * e; f.q = a.q + (b.q - a.q) * e; f.lift = sin(PI * k) ** 1.5 * 0.13; if (f.k === 1) f.lift = 0; }
    const q = me.feet.reduce((s, f) => s + f.q, 0) / 4; me.vq += ((q - me.q) * 220 - me.vq * 28) * dt; me.q += me.vq * dt; [me.x, me.z, me.yaw] = between(me.q);
    return me.steps === me.plan.length && still && abs(1 - me.q) < 0.004 && abs(me.vq) < 0.05;
  }
  me.step = dt => {
    me.t += dt; me.calm -= dt; me.landed = 0; const g = me.goal;
    if (me.mode === 'sit') { if (g ? me.t > (g.fast ? 0.05 : 0.5) : me.t > me.wait) { if (g) begin(g, g.fast); else me.go(); } }
    else if (me.mode === 'turn' || me.mode === 'walk') { if (pace(dt)) { me.yaw = wrap(me.yaw); if (me.scared) { me.scared = false; me.mode = 'sit'; begin(hopTo(true), true); } else if (me.mode === 'turn') { me.mode = 'sit'; me.t = 0; } else { me.walks++; rest(6 + 8 * r()); } } }
    else if (me.mode === 'ready') { const a = me.avoid; if (a && hypot(a.x - g.x, a.z - g.z) < 1.3) rest(2); else if (me.t > 0.34) { me.mode = 'hop'; me.t = 0; const yaw = me.yaw + facing(g); me.a = { x: me.x, z: me.z, y: me.y, dip: me.dip, nose: me.nose, yaw: me.yaw, to: yaw }; me.land = HOME.map(h => spot(h, g.x, g.z, yaw)); me.far = hypot(g.x - me.x, g.z - me.z); me.T = 0.4 + 0.085 * me.far; me.gy = me.land.reduce((q, f) => q + f.y, 0) / 4; } } // 개미가 있는 곳으로는 뛰지 않는다
    else if (me.mode === 'hop') {
      const w = min(1, me.t / me.T), u = me.u = w < 0.2 ? w * w / 0.36 : (w - 0.1) / 0.9, a = me.a; // 다리로 미는 동안 빨라지고, 뜬 뒤에는 고르게 난다
      me.x = a.x + (g.x - a.x) * u; me.z = a.z + (g.z - a.z) * u; me.yaw = a.yaw + (a.to - a.yaw) * smooth(0, 0.45, u); me.y = a.y + (me.gy - a.y) * u + (0.35 + 0.2 * me.far + (abs(a.z - BRIDGE.z) < 3.4 && (a.z - BRIDGE.z) * (g.z - BRIDGE.z) < 0 ? 0.5 : 0)) * 4 * u * (1 - u);
      for (const f of me.feet) f.yaw = a.yaw + (a.to - a.yaw) * smooth(0.1, 0.48, u);
      me.dip = a.dip * (1 - smooth(0, 0.16, u)); me.nose = a.nose + (0.55 - a.nose) * smooth(0, 0.2, u) - 0.72 * smooth(0.22, 0.95, u);
      if (u >= 1) { me.yaw = wrap(me.yaw); me.feet.forEach((f, i) => Object.assign(f, me.land[i], { yaw: me.yaw, k: 1, lift: 0 })); if (g.side !== me.side) { me.side = g.side; me.crossings++; } me.hops++; me.landed = me.far; me.vd = 1.1; me.vn = 0; me.calm = 22 + 16 * r(); rest(9 + 7 * r()); } // 한 번 뛰면 한참 쉰다
    }
    if (me.mode === 'hop') return; me.u = 0; const y = me.feet.reduce((s, f) => s + f.y, 0) / 4; me.y += (y - me.y) * (1 - exp(-dt * 14));
    const [nose, dip] = me.mode === 'walk' ? [0.26, 0.05] : me.mode === 'turn' ? [0.34, 0.07] : me.mode === 'ready' ? [0.16, 0.14] : [0.42, 0.1]; // 몸은 용수철에 매단 듯 자리를 잡는다. 내려앉으면 푹 꺼졌다 돌아온다
    me.vn += ((nose - me.nose) * 90 - me.vn * 17) * dt; me.nose += me.vn * dt; me.vd += ((dip - me.dip) * 130 - me.vd * 19) * dt; me.dip = min(0.2, me.dip + me.vd * dt);
  };
  function rest(wait) { me.mode = 'sit'; me.t = 0; me.goal = null; me.wait = wait; }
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
    const w = me.mode === 'sit' && me.watch, look = w ? wrap(atan2(w.x - me.x, w.z - me.z) - me.yaw) : 9;
    gaze += ((abs(look) < 1.7 ? max(-0.62, min(0.62, look)) : me.mode === 'sit' ? 0.22 * sin(t * 0.37) * smooth(0.2, 0.7, abs(sin(t * 0.21))) : 0) - gaze) * ease(3); on(a, REST.head, 1); rot.makeRotationFromEuler(eul.set(-pitch * 0.38, gaze - sway * 0.04, lean * 0.5, 'YXZ')); pose[1].copy(rot).setPosition(a);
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
  const g = new THREE.Group(), rest = restPose(), bones = rest.map(m => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrix.copy(m); g.add(b); return b; }), pose = bones.map(b => b.matrix), mesh = new THREE.SkinnedMesh(geo, skinMat()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = LOW; mesh.bind(new THREE.Skeleton(bones, rest.map(m => m.clone().invert())), new THREE.Matrix4()); g.add(mesh); g.scale.setScalar(SIZE);
  if (LOW) mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,.3,0), 1.7); // 뻗은 발끝까지 포함한다.
  const head = bones[1], put = (o, x, y, z) => { o.position.set(x - REST.head[0], y - REST.head[1], z - REST.head[2]); head.add(o); return o; }, ball = new THREE.SphereGeometry(0.066, 32, 24), p = ball.attributes.position, uv = ball.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getZ(i) / 0.134, 0.5 + p.getY(i) / 0.134);
  const iris = new THREE.MeshPhysicalMaterial({ map: eyeSkin(), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.02 }), lidMat = new THREE.MeshPhysicalMaterial({ color: 0x5f9c1a, ...wet }), cap = new THREE.SphereGeometry(0.0695, 24, 12, 0, PI * 2, 0, PI / 2);
  const eyes = [1, -1].map(s => { const e = put(new THREE.Mesh(ball, iris), s * 0.176, 0.485, 0.283), lid = put(new THREE.Mesh(cap, lidMat), s * 0.176, 0.485, 0.283); e.rotation.set(0, -s * 0.25, s * 0.2); lid.castShadow = e.castShadow = !LOW; return { lid, s }; });
  const sac = put(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xd6c99c, roughness: 0.3, clearcoat: 0.7 })), 0, 0.28, 0.36); sac.castShadow = !LOW;
  const rig = poser(pose); let blink = 0, nextBlink = 2;
  return { g, blink() { blink = 0.3; }, draw(me, dt, t, sing) {
    g.rotation.y = me.yaw; const hop = me.mode === 'hop'; rig(me, dt, t);
    for (const q of bones) q.matrixWorldNeedsUpdate = true;
    if ((nextBlink -= dt) < 0) { nextBlink = 2.5 + 5 * abs(sin(t * 7.3)); blink = 0.3; } if (me.landed) blink = 0.24; blink = max(0, blink - dt); const shut = hop ? 0.25 : sin(PI * min(1, blink / 0.3)); // 뛸 때는 눈을 조금 감는다
    for (const { lid, s } of eyes) lid.rotation.set(0, 0, s * (1.9 - 2.65 * shut));
    const call = t * 0.16 % 1, puff = sing && me.mode === 'sit' && call < 0.42 ? sin(call / 0.42 * PI) ** 0.4 * (0.72 + 0.28 * sin(t * 19)) : 0, q = 0.058 + 0.004 * sin(t * 11) + 0.10 * puff; sac.scale.set(q * 1.15, q, q); sac.position.set(0, 0.285 - q * 0.3 - REST.head[1], 0.31 + q * 0.45 - REST.head[2]);
  } };
}

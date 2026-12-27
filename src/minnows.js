// 송사리 떼: 세 무리가 개울 위아래를 오가며 물살을 거슬러 서 있다가, 톡 차고 나가 미끄러지고, 서로 쫓고, 놀라면 흩어진다. 앞이 +z, 몸길이 1
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, lines, rng, smooth, BRIDGE, WATER_Y } from './ground.js';

const { sin, cos, PI, hypot, atan2, max, min, exp } = Math, wrap = a => atan2(sin(a), cos(a));
const deep = -0.7; // 바닥이 이보다 높은 곳으로는 가지 않는다
const REACH = [-10.5, 10]; // 오가는 물길의 위아래 끝
const middle = z => lines.brook.reduce((a, b) => Math.abs(b[1] - z) < Math.abs(a[1] - z) ? b : a)[0];

/** 헤엄만 셈한다(그림과 무관). events.rise(x,z): 물낯을 톡 건드림 */
export function swim(n = 24, seed = 5) {
  const r = rng(seed), fish = Array.from({ length: n }, (_, i) => { const g = i % 3, z = [2.2, -4, 7][g] + r() * 1.6 - 0.8; return { x: middle(z) + (r() - 0.5) * 0.7, z, y: -0.72, yaw: PI + r() - 0.5, v: 0.2, kick: r() * 2, beat: r() * 9, amp: 0.3, turn: 0, g, size: 0.27 + 0.16 * r(), lane: r(), way: r() * 9, rise: 0, fear: 0, i }; });
  const packs = [2.2, -4, 7].map(z => ({ z, to: z, wait: 3 + r() * 5 })); let game = null, nextGame = 2, nextRise = 3;
  const api = { fish, scare(x, z, reach = 2) { for (const f of fish) { const d = hypot(f.x - x, f.z - z); if (d < reach) { f.fear = 1.1 - 0.4 * d / reach; f.yaw += wrap(atan2(f.x - x, f.z - z) - f.yaw) * 0.55; f.v = 2.6 - d * 0.5; } } },
    step(dt, t, watcher, rise) { // watcher: 다리 위에서 들여다보는 개미
      const by = BRIDGE.z + 1.3, far = packs.reduce((a, b) => Math.abs(b.z - by) > Math.abs(a.z - by) ? b : a); // 누가 다리에서 들여다보면 먼 무리만 빼고 놀러 온다
      for (const p of packs) { if (watcher && p !== far) p.to = by + (p === packs[0] ? -0.35 : 0.45); else if (Math.abs(p.to - p.z) < 0.1 && (p.wait -= dt) < 0) { p.wait = 2 + r() * 6; p.to = REACH[0] + r() * (REACH[1] - REACH[0]); } p.z += max(-0.42, min(0.42, p.to - p.z)) * dt; p.x = middle(p.z) + 0.25 * sin(t * 0.3 + p.wait); }
      if ((nextGame -= dt) < 0) { nextGame = 5 + r() * 5; const a = fish[r() * n | 0], b = fish.filter(f => f !== a && f.g === a.g).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))[0]; game = { a, b, left: 2.6 }; }
      if (game && (game.left -= dt) < 0) game = null;
      if ((nextRise -= dt) < 0) { nextRise = 3 + r() * 5; fish[r() * n | 0].rise = 1.6; }
      for (const f of fish) {
        const { x: cx, z: cz } = packs[f.g], chase = game?.a === f, run = game?.b === f; let ax = 0.16 * sin(t * 0.7 + f.way), az = -0.24 + 0.1 * sin(t * 0.53 + f.way * 2); // 물 흐르는 쪽(+z)을 거슬러 선다
        const hx = cx - f.x, hz = cz - f.z, hd = hypot(hx, hz); if (hd > 0.6) { ax += hx * 0.6; az += hz * 0.6; }
        for (const o of fish) if (o !== f) { const dx = f.x - o.x, dz = f.z - o.z, d = hypot(dx, dz) || 0.01; if (d < 0.26) { ax += dx / d * (0.26 - d) * 5; az += dz / d * (0.26 - d) * 5; } else if (d < 1) { ax += sin(o.yaw) * 0.03; az += cos(o.yaw) * 0.03; } }
        if (chase) { ax += (game.b.x - f.x) * 3; az += (game.b.z - f.z) * 3; } if (run) { ax += cos(t * 2.2) * 0.9; az += sin(t * 2.2) * 0.9; }
        const ahead = 0.3 + f.v * 0.3, wall = smooth(deep - 0.12, deep + 0.05, height(f.x + sin(f.yaw) * ahead, f.z + cos(f.yaw) * ahead)); if (wall) { ax += (middle(f.z) - f.x) * 3 * wall; az += (cz - f.z) * 0.8 * wall; }
        f.fear = max(0, f.fear - dt); const hot = f.fear > 0 || chase || run, turn = wrap(atan2(ax, az) - f.yaw), rate = f.fear > 0 ? (wall ? 9 : 1.5) : hot ? 6 : 2.6, dy = max(-rate, min(rate, turn * 4)) * dt;
        f.yaw = wrap(f.yaw + dy); f.turn += (dy / max(dt, 1e-3) * 0.09 - f.turn) * min(1, dt * 10);
        if ((f.kick -= dt) < 0) { f.kick = hot ? 0.25 : 0.7 + r() * 1.7; f.v = max(f.v, (hot ? 1.25 : hd > 1 ? 1 : 0.32) * (0.8 + 0.4 * r())); f.amp = 1; } // 톡 차고
        f.v += (0.07 - f.v) * (1 - exp(-dt * (f.fear > 0 ? 0.9 : 1.5))); f.amp += ((f.fear > 0 ? 1.2 : 0.26) - f.amp) * (1 - exp(-dt * 3)); f.beat += dt * (6 + 17 * min(1.3, f.v + f.amp * 0.35)); // 미끄러진다
        const x = f.x + sin(f.yaw) * f.v * dt, z = f.z + cos(f.yaw) * f.v * dt; if (height(x, z) < deep) { f.x = x; f.z = z; } else { f.v *= 0.5; f.yaw += wrap(atan2(middle(f.z) - f.x, cz - f.z) - f.yaw) * min(1, dt * 8); }
        const bed = height(f.x, f.z) + 0.16 * f.size, roof = WATER_Y - 0.1 * f.size; let y = bed + (roof - bed) * (0.45 + 0.5 * f.lane); if (f.rise > 0) { f.rise -= dt; y = roof + 0.02; if (f.rise < 0.5) { f.rise = 0; rise?.(f.x, f.z); } } f.climb = y - f.y; f.y += f.climb * min(1, dt * 2.6); f.y = max(bed, f.y);
      }
    } };
  return api;
}

// ---- 생김새: 등이 평평하고 입이 위를 보는 송사리. 큰 눈, 뒤로 물러난 등지느러미, 긴 뒷지느러미 ----
const W = 2048, H = 1024, SKIN = 768, EYE = [1916, 900], uv = (x, y) => [x / W, 1 - y / H];
const sheet = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const BACK = [[0, 62, 52, 32], [0.05, 104, 89, 56], [0.16, 142, 124, 82], [0.34, 176, 162, 118], [0.46, 190, 188, 160], [0.62, 214, 217, 204], [1, 246, 243, 232]]; // 등에서 배로
const tone = (k, m = 1) => { let i = 1; while (i < BACK.length - 1 && BACK[i][0] < k) i++; const a = BACK[i - 1], b = BACK[i], f = max(0, min(1, (k - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(q => (a[q] + (b[q] - a[q]) * f) * m | 0).join(); };
/** 몸 무늬와 요철. 가로는 코에서 꼬리, 세로는 등에서 배 */
function paint() {
  const [c, g] = sheet(), [d, h] = sheet(W / 2, H / 2), r = rng(77), dot = (x, y, q, s) => { g.fillStyle = s; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }; h.scale(0.5, 0.5);
  for (let y = 0; y < SKIN; y += 4) { g.fillStyle = `rgb(${tone(y / SKIN)})`; g.fillRect(0, y, W, 4); } h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
  for (let i = 40; i >= 0; i--) for (let j = 0; j < 17; j++) { // 비늘: 앞 비늘이 뒤 비늘을 덮도록 꼬리부터 얹는다
    const x = 470 + (i + j % 2 / 2) * 40, y = 6 + j * 46, q = 36, k = y / SKIN, m = 0.93 + 0.14 * r(), edge = 0.62 * (1 - k * 0.72); const f = g.createRadialGradient(x - 8, y, 4, x, y, q); f.addColorStop(0, `rgb(${tone(k, m * 1.10)})`); f.addColorStop(0.72, `rgb(${tone(k, m)})`); f.addColorStop(0.9, `rgb(${tone(k, m * (1 - edge * 0.45))})`); f.addColorStop(1, `rgb(${tone(k, m * (1 - edge * 0.8))})`);
    g.fillStyle = f; g.beginPath(); g.ellipse(x, y, q, 30, 0, 0, 7); g.fill(); const b = h.createLinearGradient(x - q, 0, x + q, 0); b.addColorStop(0, '#5c5c5c'); b.addColorStop(0.9, '#bcbcbc'); b.addColorStop(1, '#8a8a8a'); h.fillStyle = b; h.beginPath(); h.ellipse(x, y, q, 30, 0, 0, 7); h.fill();
    if (k < 0.6) for (let n = 0; n < 12 * (1 - k); n++) { const a = (r() - 0.5) * 2.2, e = q * (0.66 + 0.3 * r()); dot(x + cos(a) * e, y + sin(a) * e * 0.83, 0.9 + 1.3 * r(), `rgba(38,30,16,${0.55 - 0.5 * k})`); } } // 비늘 끝에 모인 먹점
  const head = g.createLinearGradient(400, 0, 540, 0); head.addColorStop(0, 'rgba(0,0,0,1)'); head.addColorStop(1, 'rgba(0,0,0,0)'); { const [q, p] = sheet(560, SKIN); for (let y = 0; y < SKIN; y += 4) { p.fillStyle = `rgb(${tone(y / SKIN, 1.02)})`; p.fillRect(0, y, 560, 4); } p.globalCompositeOperation = 'destination-in'; p.fillStyle = head; p.fillRect(0, 0, 560, SKIN); g.drawImage(q, 0, 0); } // 매끈한 머리
  for (let i = 0; i < 2600; i++) { const y = 330 * r() ** 1.8; dot(r() * (r() < 0.6 ? 560 : W), y, 0.8 + 2.1 * r() ** 2, `rgba(40,31,16,${0.25 + 0.4 * r()})`); }
  const line = (y, w, col, a) => { const l = g.createLinearGradient(330, 0, 640, 0); l.addColorStop(0, `rgba(${col},0)`); l.addColorStop(1, `rgba(${col},${a})`); g.fillStyle = l; g.beginPath(); for (let x = 330; x <= W; x += 24) g.lineTo(x, y - w - 2 * sin(x * 0.09)); for (let x = W; x >= 330; x -= 24) g.lineTo(x, y + w + 2 * sin(x * 0.07)); g.fill(); };
  line(0, 17, '34,26,14', 0.85); line(40, 12, '226,196,120', 0.34); line(330, 6, '30,36,38', 0.6); line(352, 13, '150,196,206', 0.34); // 등줄, 그 곁의 금빛, 옆줄, 푸른 기운
  // 아가미뚜껑, 볼, 입
  const lid = g.createRadialGradient(350, 420, 20, 350, 420, 210); lid.addColorStop(0, 'rgba(250,246,228,.85)'); lid.addColorStop(0.7, 'rgba(224,214,176,.55)'); lid.addColorStop(1, 'rgba(210,190,140,0)'); g.fillStyle = lid; g.fillRect(140, 200, 420, 440); g.lineCap = 'round';
  for (const [w, s, o] of [[26, 'rgba(188,92,76,.30)', 20], [9, 'rgba(58,40,24,.62)', 0], [4, 'rgba(255,248,222,.6)', -9]]) { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.ellipse(330 + o, 430, 158, 236, 0, -1.15, 1.25); g.stroke(); } h.strokeStyle = '#2c2c2c'; h.lineWidth = 12; h.beginPath(); h.ellipse(334, 430, 158, 236, 0, -1.15, 1.25); h.stroke(); h.strokeStyle = '#d8d8d8'; h.lineWidth = 16; h.beginPath(); h.ellipse(316, 430, 158, 236, 0, -1.1, 1.2); h.stroke();
  g.strokeStyle = 'rgba(48,30,20,.8)'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 300); g.quadraticCurveTo(60, 330, 112, 420); g.stroke(); h.strokeStyle = '#202020'; h.lineWidth = 14; h.beginPath(); h.moveTo(0, 300); h.quadraticCurveTo(60, 330, 112, 420); h.stroke(); dot(92, 150, 7, 'rgba(24,16,10,.85)'); // 입과 콧구멍
  // 지느러미: 끝에서 갈라지는 살과 그 사이 얇은 막
  g.clearRect(0, SKIN, W, H - SKIN); const y0 = SKIN + 10, y1 = H - 4; g.fillStyle = 'rgba(214,202,168,.32)'; g.fillRect(0, y0, 1760, y1 - y0);
  for (let x = 10; x < 1760; x += 21) { const w = 3 * (r() - 0.5); for (const [lw, s] of [[6, 'rgba(120,100,62,.5)'], [2.6, 'rgba(240,226,182,.85)']]) { g.strokeStyle = s; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0 + 120); g.lineTo(x + w - 5, y1); g.moveTo(x + w, y0 + 120); g.lineTo(x + w + 6, y1); g.stroke(); } for (let y = y0 + 12; y < y1; y += 15) { g.fillStyle = 'rgba(70,54,30,.42)'; g.fillRect(x - 3 + w, y, 6, 2); if (r() < 0.3) dot(x + 9 * r(), y, 1.8, 'rgba(36,28,16,.6)'); } }
  g.globalCompositeOperation = 'destination-out'; const fade = g.createLinearGradient(0, y1 - 90, 0, y1); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = fade; g.fillRect(0, y1 - 90, 1760, 100); for (let x = 20; x < 1760; x += 21) dot(x, y1 + 5, 13, '#000'); g.globalCompositeOperation = 'source-over';
  const root = g.createLinearGradient(0, y0, 0, y0 + 95); root.addColorStop(0, 'rgba(178,170,134,1)'); root.addColorStop(0.3, 'rgba(182,172,134,.8)'); root.addColorStop(1, 'rgba(190,178,140,0)'); g.fillStyle = root; g.fillRect(0, y0 - 10, 1760, 105); // 뿌리는 살빛으로 이어진다
  // 눈: 검은 눈동자, 금빛 안테, 은빛 홍채, 위쪽의 어두운 살빛
  g.fillStyle = '#5b4d30'; g.fillRect(1790, SKIN, 258, 256); for (const [q, v] of [[116, '#4a3f28'], [104, '#87795a'], [95, '#c9c6ae'], [78, '#aebfbb'], [62, '#d8bd6c'], [55, '#7c5a22'], [51, '#040405']]) dot(...EYE, q, v); for (let i = 0; i < 150; i++) { const a = r() * 7, q = 58 + 36 * r(); g.strokeStyle = r() < 0.5 ? 'rgba(255,252,232,.35)' : 'rgba(54,58,52,.3)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(EYE[0] + cos(a) * q, EYE[1] + sin(a) * q); g.lineTo(EYE[0] + cos(a) * (q + 11), EYE[1] + sin(a) * (q + 11)); g.stroke(); }
  h.fillStyle = '#808080'; h.fillRect(1790, SKIN, 258, 256); const map = new THREE.CanvasTexture(c), bump = new THREE.CanvasTexture(d); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bump.anisotropy = 8; return { map, bump };
}
function mesh(nu, nv, at, soft = () => 0) { // at(u,v) = [x,y,z, 그림x,그림y], soft = 물살에 나풀대는 정도
  const p = [], q = [], w = [], id = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, a, b] = at(i / nu, j / nv); p.push(x, y, z); q.push(...uv(a, b)); w.push(soft(i / nu, j / nv)); if (i && j) { const k = p.length / 3 - 1, o = k - nv - 1; id.push(o - 1, k - 1, o, o, k - 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('soft', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(id); g.computeVertexNormals(); return g;
}
function body() {
  const get = (...k) => { const pts = new THREE.SplineCurve(k.map(a => new THREE.Vector2(...a))).getPoints(200); return u => { let i = 1; while (i < 200 && pts[i].x < u) i++; const a = pts[i - 1], b = pts[i], f = max(0, min(1, (u - a.x) / (b.x - a.x || 1))); return a.y + (b.y - a.y) * f; }; };
  const top = get([0, 0.030], [0.03, 0.046], [0.09, 0.060], [0.2, 0.076], [0.36, 0.083], [0.56, 0.069], [0.72, 0.044], [0.83, 0.041]), low = get([0, 0.010], [0.03, -0.020], [0.09, -0.056], [0.2, -0.094], [0.33, -0.112], [0.47, -0.096], [0.62, -0.064], [0.74, -0.042], [0.83, -0.038]), wide = get([0, 0.024], [0.03, 0.044], [0.09, 0.064], [0.18, 0.076], [0.3, 0.078], [0.46, 0.062], [0.62, 0.036], [0.74, 0.018], [0.83, 0.007]);
  const lid = (u, c) => 0.0065 * smooth(0.11, 0.19, u) * (1 - smooth(0.196, 0.212, u)) * smooth(-0.95, -0.2, c) * (1 - smooth(0.35, 0.8, c)); // 볼록한 아가미뚜껑
  const parts = [mesh(80, 40, (k, v) => { const u = 0.83 * k ** 1.25, a = v * 2 * PI, m = (top(u) + low(u)) / 2, hh = (top(u) - low(u)) / 2, end = smooth(-0.004, 0.012, u) ** 0.5, c = cos(a), s = sin(a); return [-(wide(u) + lid(u, c)) * Math.sign(s) * Math.abs(s) ** 0.94 * end, m + hh * Math.sign(c) * Math.abs(c) ** (c > 0 ? 0.78 : 1) * end, 0.5 - u, u / 0.83 * W, 6 + (SKIN - 12) * (v < 0.5 ? v * 2 : 2 - v * 2)]; })];
  const fy = v => SKIN + 12 + 242 * v, out = (u, v) => v * v;
  const fin = (u0, u1, base, tip, lean, a, b) => parts.push(mesh(18, 8, (k, v) => { const u = u0 + (u1 - u0) * k, l = tip * (0.5 + 0.5 * sin(PI * min(1, 0.2 + k * 0.72))) * (1 - 0.25 * k); return [0, base(u) - 0.004 * Math.sign(tip) + l * v, 0.5 - u - lean * v * (0.6 + 0.4 * k), a + (b - a) * k, fy(v)]; }, out));
  fin(0.62, 0.725, top, 0.098, 0.075, 10, 200); fin(0.5, 0.735, low, -0.082, 0.055, 210, 640); // 등, 뒷지느러미
  parts.push(mesh(22, 12, (k, v) => { const s = k * 2 - 1, l = 0.185 - 0.022 * s ** 4 - 0.01 * (1 - s * s); return [0, 0.0015 + s * (0.037 + 0.082 * v ** 0.75), 0.5 - 0.815 - l * v, 660 + 420 * k, fy(v)]; }, (k, v) => 0.8 * v * v)); // 꼬리: 끝이 반듯하다
  for (const s of [-1, 1]) {
    parts.push(mesh(12, 8, (k, v) => { const q = (k - 0.5) * (0.2 + 1.15 * v ** 0.7), l = 0.108 * v; return [s * (0.07 + l * cos(q) * 0.72), -0.02 - l * 0.30 + 0.012 * sin(PI * v) + (0.5 - k) * 0.024 * (1 - v), 0.5 - 0.225 - l * 0.55 - l * sin(q) * 0.9, 1100 + 230 * k, fy(v)]; }, (k, v) => s * 1.6 * v)); // 가슴지느러미
    parts.push(mesh(8, 6, (k, v) => [s * (0.022 + 0.03 * v), -0.103 - 0.036 * v, 0.5 - 0.40 - 0.05 * v - k * (0.02 + 0.035 * v), 1350 + 130 * k, fy(v)], out)); // 배지느러미
    const R = 0.035, eye = new THREE.SphereGeometry(R, 28, 20), p = eye.attributes.position, q = eye.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.acos(max(-1, min(1, p.getX(i) * s / R))) / (PI / 2) * 104, l = hypot(p.getY(i), p.getZ(i)) || 1; q.setXY(i, ...uv(EYE[0] + p.getZ(i) / l * min(a, 118), EYE[1] - p.getY(i) / l * min(a, 118))); }
    eye.scale(0.6, 1, 1).rotateZ(s * 0.16).translate(s * 0.0575, 0.018, 0.5 - 0.098); eye.setAttribute('soft', new THREE.Float32BufferAttribute(new Float32Array(p.count), 1)); parts.push(eye);
  }
  const lip = new THREE.TorusGeometry(0.02, 0.0055, 8, 20, PI).rotateX(PI / 2).scale(1.05, 1, 0.75).translate(0, 0.021, 0.489), n = lip.attributes.uv; for (let i = 0; i < n.count; i++) n.setXY(i, ...uv(60, 250)); lip.setAttribute('soft', new THREE.Float32BufferAttribute(new Float32Array(n.count), 1)); parts.push(lip); // 위로 열린 아랫입술
  return mergeGeometries(parts);
}
const BEND = `attribute vec3 move; attribute float soft; vec2 bend(float z){ float k=clamp(.62-z,0.,1.2), a=move.y*.105, w=k*7.-move.x; return vec2(a*k*k*sin(w)-move.z*k*k*.42, a*(2.*k*sin(w)+7.*k*k*cos(w))-move.z*k*.84); }\n`; // 옆으로 밀린 거리와 기울기
const wiggle = sh => { sh.vertexShader = BEND + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n { float b=bend(position.z).y; objectNormal=normalize(vec3(objectNormal.x, objectNormal.y, objectNormal.z+objectNormal.x*b)); }').replace('#include <begin_vertex>', `#include <begin_vertex>
  { float s=abs(soft), side=sign(soft)*step(1e-4,s); if(position.z>.12 && abs(position.x)>.069){ float f=sin(move.x*.9+position.z*26.+side); transformed.y+=s*.016*f; transformed.z+=s*.012*cos(move.x*.9+side); } // 가슴지느러미는 노처럼 젓는다
    else transformed.x+=s*.014*sin(move.x*1.3-position.z*30.+position.y*24.); transformed.x+=bend(position.z).x; }`); };

/** 물속에 떼를 풀어 놓는다. ripple(x,z,세기) */
export function minnows(scene, ripple) {
  const school = swim(), n = school.fish.length, geo = body(), move = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); move.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('move', move);
  const { map, bump } = paint(), mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.4, roughness: 0.34, metalness: 0.12, iridescence: 0.75, iridescenceIOR: 1.38, iridescenceThicknessMaximum: 420, clearcoat: 0.6, clearcoatRoughness: 0.22, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, envMapIntensity: 1.5 }); mat.onBeforeCompile = wiggle;
  const m = new THREE.InstancedMesh(geo, mat, n); m.name = 'minnows'; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.customDepthMaterial.onBeforeCompile = wiggle; scene.add(m);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return { school, update(dt, t, watcher) {
    if (dt) school.step(dt, t, watcher, (x, z) => ripple(x, z, 0.35));
    school.fish.forEach((f, i) => { m.setMatrixAt(i, M.compose(P.set(f.x, f.y, f.z), Q.setFromEuler(E.set(max(-0.5, min(0.5, -(f.climb ?? 0) * 1.6)), f.yaw, -f.turn * 0.5, 'YXZ')), S.setScalar(f.size))); move.setXYZ(i, f.beat, f.amp, f.turn); });
    m.instanceMatrix.needsUpdate = move.needsUpdate = true;
  } };
}

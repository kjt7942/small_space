// 각시붕어와 구피: 다섯 무리가 개울 위아래를 오가며 물살을 거슬러 서 있다가, 톡 차고 나가 미끄러지고, 서로 쫓고, 놀라면 흩어진다. 앞이 +z, 몸길이 1
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, lines, rng, smooth, BRIDGE, WATER_Y } from './ground.js';
import { LOW } from './shared.js';

const { sin, cos, PI, hypot, atan2, max, min, exp } = Math, wrap = a => atan2(sin(a), cos(a));
const deep = -0.7; // 바닥이 이보다 높은 곳으로는 가지 않는다
const START = [2.4, -4, 7, -9, 5]; // 무리마다 처음 있는 곳
const middle = z => lines.brook.reduce((a, b) => Math.abs(b[1] - z) < Math.abs(a[1] - z) ? b : a)[0];

/** 헤엄만 셈한다(그림과 무관). events.rise(x,z): 물낯을 톡 건드림 */
export function swim(n = 27, seed = 5, perKind = 3) {
  const r = rng(seed), fish = Array.from({ length: n }, (_, i) => { const g = i % 5, z = START[g] + r() * 1.6 - 0.8; return { x: middle(z) + (r() - 0.5) * 0.7, z, y: -0.72, yaw: PI + r() - 0.5, v: 0.2, kick: r() * 2, beat: r() * 9, amp: 0.3, turn: 0, g, kind: (i / perKind | 0) % 9, size: 0.92 + 0.16 * r(), lane: r(), way: r() * 9, rise: 0, fear: 0, i }; }); for (const f of fish) { f.size *= KINDS[f.kind].size; f.tall = { bitterling: 0.19, dame: 0.16 }[KINDS[f.kind].shape] ?? 0.13; }
  const packs = START.map((z, i) => ({ z, to: z, wait: r() * 3, down: i % 2 > 0 })); let game = null, nextGame = 2, nextRise = 3;
  const api = { fish, packs, lure: null, /** 떼마다 지난번에 놀던 곳에서 잇는다 */ resume(zs) { if (!zs?.every(z => z > -11 && z < 10.5)) return; for (const f of fish) { const off = f.x - middle(f.z); f.z += zs[f.g] - packs[f.g].z; f.x = middle(f.z) + off; } packs.forEach((p, i) => { p.z = p.to = zs[i]; }); }, scare(x, z, reach = 2) { for (const f of fish) { const d = hypot(f.x - x, f.z - z); if (d < reach) { f.fear = 1.1 - 0.4 * d / reach; f.yaw += wrap(atan2(f.x - x, f.z - z) - f.yaw) * 0.55; f.v = 2.6 - d * 0.5; } } },
    step(dt, t, rise) {
      for (const p of packs) { // 상류와 하류를 번갈아 오가니 갈 때마다 다리 밑을 지난다. 가끔 다리 곁에서 잠깐 논다
        if (Math.abs(p.to - p.z) < 0.1 && (p.wait -= dt) < 0) { const play = r() < 0.25 && Math.abs(p.z - BRIDGE.z) > 3; p.wait = 1.5 + r() * 3.5; if (play) p.to = BRIDGE.z + 0.8 + r() * 1.4; else { p.down = !p.down; p.to = p.down ? 5.5 + r() * 4.5 : -3 - r() * 7.5; } }
        p.z += max(-0.5, min(0.5, p.to - p.z)) * dt; p.x = middle(p.z) + 0.25 * sin(t * 0.3 + p.wait);
      }
      if ((nextGame -= dt) < 0) { nextGame = 5 + r() * 5; const a = fish[r() * n | 0], b = fish.filter(f => f !== a && f.g === a.g).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))[0]; game = { a, b, left: 2.6 }; }
      if (game && (game.left -= dt) < 0) game = null;
      if ((nextRise -= dt) < 0) { nextRise = 3 + r() * 5; fish[r() * n | 0].rise = 1.6; }
      for (const f of fish) {
        const cz = packs[f.g].z + (f.lane - 0.5) * 1.8, cx = packs[f.g].x, chase = game?.a === f, run = game?.b === f; let ax = 0.16 * sin(t * 0.7 + f.way), az = -0.24 + 0.1 * sin(t * 0.53 + f.way * 2); // 물 흐르는 쪽(+z)을 거슬러 선다
        const hx = cx - f.x, hz = cz - f.z, hd = hypot(hx, hz); if (hd > 0.6) { ax += hx * 0.6; az += hz * 0.6; }
        for (const o of fish) if (o !== f) { const dx = f.x - o.x, dz = f.z - o.z; if (LOW && dx * dx + dz * dz >= 1) continue; const d = hypot(dx, dz) || 0.01; if (d < 0.26) { ax += dx / d * (0.26 - d) * 5; az += dz / d * (0.26 - d) * 5; } else if (d < 1) { ax += sin(o.yaw) * 0.03; az += cos(o.yaw) * 0.03; } }
        const lx = api.lure ? api.lure.x + 0.42 * sin(f.way * 5) - f.x : 9, lz = api.lure ? api.lure.z + 0.42 * cos(f.way * 5) - f.z : 9, keen = f.fear <= 0 && f.lane > 0.35 && lx * lx + lz * lz < 6; // 물낯의 새 손님에게 몇 마리가 모여든다
        if (keen) { ax += lx * 2.4; az += lz * 2.4; if (f.rise <= 0 && lx * lx + lz * lz < 0.06 && r() < dt * 0.2) f.rise = 1.1; }
        if (chase) { ax += (game.b.x - f.x) * 3; az += (game.b.z - f.z) * 3; } if (run) { ax += cos(t * 2.2) * 0.9; az += sin(t * 2.2) * 0.9; }
        const ahead = 0.3 + f.v * 0.3, wall = smooth(deep - 0.12, deep + 0.05, height(f.x + sin(f.yaw) * ahead, f.z + cos(f.yaw) * ahead)); if (wall) { ax += (middle(f.z) - f.x) * 3 * wall; az += (cz - f.z) * 0.8 * wall; }
        f.fear = max(0, f.fear - dt); const hot = f.fear > 0 || chase || run, turn = wrap(atan2(ax, az) - f.yaw), rate = f.fear > 0 ? (wall ? 9 : 1.5) : hot ? 6 : 2.6, dy = max(-rate, min(rate, turn * 4)) * dt;
        f.yaw = wrap(f.yaw + dy); f.turn += (dy / max(dt, 1e-3) * 0.09 - f.turn) * min(1, dt * 10);
        if ((f.kick -= dt) < 0) { f.kick = hot ? 0.25 : 0.7 + r() * 1.7; f.v = max(f.v, (hot ? 1.25 : hd > 1 ? 1 : 0.32) * (0.8 + 0.4 * r())); f.amp = 1; } // 톡 차고
        f.v += (0.07 - f.v) * (1 - exp(-dt * (f.fear > 0 ? 0.9 : 1.5))); f.amp += ((f.fear > 0 ? 1.2 : 0.26) - f.amp) * (1 - exp(-dt * 3)); f.beat += dt * (6 + 17 * min(1.3, f.v + f.amp * 0.35)); // 미끄러진다
        const x = f.x + sin(f.yaw) * f.v * dt, z = f.z + cos(f.yaw) * f.v * dt, bottom = height(x, z); if (bottom < deep) { f.x = x; f.z = z; } else { f.v *= 0.5; f.yaw += wrap(atan2(middle(f.z) - f.x, cz - f.z) - f.yaw) * min(1, dt * 8); }
        const bed = (bottom < deep ? bottom : height(f.x, f.z)) + f.tall * f.size + 0.01, roof = WATER_Y - f.tall * f.size; let y = bed + (roof - bed) * (keen ? 0.86 : 0.45 + 0.5 * f.lane); if (f.rise > 0) { f.rise -= dt; y = roof + 0.02; if (f.rise < 0.5) { f.rise = 0; rise?.(f.x, f.z); } } f.climb = y - f.y; f.y += f.climb * min(1, dt * 2.6); f.y = max(bed, f.y);
      }
    } };
  return api;
}

// ---- 생김새. 종마다 옆모습(위, 아래, 너비), 지느러미, 빛깔이 다르다. L = 몸통이 끝나고 꼬리지느러미가 시작되는 곳 ----
const W = 2048, H = 1536, SKIN = 768, EYE = [1916, 900], uv = (x, y) => [x / W, 1 - y / H], FINS = { dorsal: [10, 330], anal: [340, 560], tail: [570, 1330], arm: [1340, 1560], belly: [1570, 1750] };
const SHAPE = {
  bitterling: { L: 0.79, eye: [0.031, 0.012], rows: 18, // 각시붕어: 납작하고 높은 몸, 작은 입, 긴 등지느러미와 뒷지느러미
    top: [[0, 0.004], [0.03, 0.030], [0.09, 0.070], [0.2, 0.124], [0.35, 0.164], [0.5, 0.138], [0.67, 0.074], [0.79, 0.050]], low: [[0, -0.018], [0.03, -0.040], [0.09, -0.074], [0.2, -0.120], [0.36, -0.152], [0.5, -0.132], [0.66, -0.066], [0.79, -0.046]], wide: [[0, 0.016], [0.03, 0.034], [0.09, 0.052], [0.2, 0.066], [0.36, 0.064], [0.55, 0.044], [0.7, 0.022], [0.79, 0.009]],
    dorsal: [0.36, 0.65, 0.125, 0.07], anal: [0.47, 0.68, -0.115, 0.05], tail: (s, v) => [0.055 + 0.105 * v ** 0.8, 0.125 + 0.085 * Math.abs(s) ** 1.6], flow: 0.7 },
  dame: { L: 0.80, eye: [0.031, 0.014], rows: 18, // 각시붕어 암컷: 수컷보다 낮고 길쭉하다
    top: [[0, 0.010], [0.03, 0.036], [0.09, 0.070], [0.2, 0.108], [0.35, 0.133], [0.5, 0.119], [0.67, 0.072], [0.8, 0.047]], low: [[0, -0.014], [0.03, -0.036], [0.09, -0.070], [0.2, -0.112], [0.36, -0.140], [0.5, -0.124], [0.66, -0.066], [0.8, -0.044]], wide: [[0, 0.016], [0.03, 0.034], [0.09, 0.052], [0.2, 0.066], [0.36, 0.066], [0.55, 0.044], [0.7, 0.022], [0.8, 0.009]],
    dorsal: [0.38, 0.65, 0.098, 0.07], anal: [0.49, 0.67, -0.088, 0.06], tail: (s, v) => [0.05 + 0.105 * v ** 0.8, 0.110 + 0.095 * Math.abs(s) ** 1.4], flow: 0.7 },
  guppy: { L: 0.60, eye: [0.028, 0.012], rows: 18, // 구피 수컷: 가는 몸, 돛 같은 등지느러미, 부채꼴 꼬리
    top: [[0, 0.018], [0.03, 0.030], [0.1, 0.050], [0.2, 0.060], [0.34, 0.056], [0.48, 0.045], [0.6, 0.042]], low: [[0, 0.004], [0.03, -0.018], [0.1, -0.048], [0.2, -0.064], [0.32, -0.056], [0.46, -0.042], [0.6, -0.039]], wide: [[0, 0.018], [0.03, 0.031], [0.1, 0.044], [0.2, 0.048], [0.34, 0.036], [0.48, 0.021], [0.6, 0.009]],
    dorsal: [0.31, 0.42, 0.135, 0.22], anal: [0.34, 0.39, -0.055, 0.07], tail: (s, v) => [0.040 + 0.165 * v ** 0.85, 0.385 - 0.035 * s * s], flow: 2.2 },
  lyre: { tail: (s, v) => [0.040 + 0.150 * v ** 0.8, 0.24 + 0.19 * Math.abs(s) ** 1.7] }, // 구피와 같은 몸에 제비꼬리
  hen: { L: 0.75, eye: [0.031, 0.016], rows: 18, // 구피 암컷: 배가 부르고 수수하다
    top: [[0, 0.018], [0.03, 0.034], [0.1, 0.060], [0.24, 0.078], [0.42, 0.070], [0.6, 0.049], [0.75, 0.043]], low: [[0, 0.004], [0.03, -0.022], [0.1, -0.066], [0.26, -0.120], [0.4, -0.108], [0.54, -0.058], [0.75, -0.040]], wide: [[0, 0.02], [0.03, 0.038], [0.1, 0.056], [0.26, 0.078], [0.42, 0.062], [0.58, 0.028], [0.75, 0.009]],
    dorsal: [0.44, 0.54, 0.09, 0.07], anal: [0.48, 0.55, -0.07, 0.05], tail: (s, v) => [0.042 + 0.07 * v ** 0.8, 0.235 - 0.03 * s * s], flow: 1 },
};
SHAPE.lyre = { ...SHAPE.guppy, ...SHAPE.lyre };
const rgba = (c, a) => `rgba(${c},${a})`, speck = (g, x, y, q, s, k = 1) => { g.fillStyle = s; g.beginPath(); g.ellipse(x, y, q, q * k, 0, 0, 7); g.fill(); };
const glow = (g, x, y, a, b, c, o) => { g.save(); g.translate(x, y); g.scale(a, b); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, rgba(c, o)); f.addColorStop(0.6, rgba(c, o * 0.75)); f.addColorStop(1, rgba(c, 0)); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore(); };
const inFin = (g, name, draw) => { const [a, b] = FINS[name]; g.save(); g.beginPath(); g.rect(a, SKIN + 10, b - a, H); g.clip(); g.translate(0, SKIN + 10); g.scale(1, (H - SKIN - 14) / 242); draw(a, b, 0, 242); g.restore(); };
/** 꼬리처럼 넓은 지느러미를 찌그러짐 없이 그린다. (왼쪽, 오른쪽, 뿌리, 끝) */
const inFan = (g, name, draw) => { const [a, b] = FINS[name]; g.save(); g.beginPath(); g.rect(a, SKIN + 10, b - a, H); g.clip(); draw(a, b, SKIN + 10, H - 4); g.restore(); };
const band = (g, name, v0, v1, c, o) => inFin(g, name, (a, b, y0, y1) => { const f = g.createLinearGradient(0, y0 + (y1 - y0) * v0, 0, y0 + (y1 - y0) * v1); f.addColorStop(0, rgba(c, 0)); f.addColorStop(0.3, rgba(c, o)); f.addColorStop(0.7, rgba(c, o)); f.addColorStop(1, rgba(c, v1 >= 1 ? o : 0)); g.fillStyle = f; g.fillRect(a, y0 + (y1 - y0) * v0, b - a, (y1 - y0) * (v1 - v0)); });
/** 뱀 무늬처럼 구불구불 이어지는 그물 */
const snake = (g, r, x0, x1, y0, y1, n, c, w) => { g.strokeStyle = c; g.lineCap = 'round'; for (let i = 0; i < n; i++) { let x = x0 + (x1 - x0) * r(), y = y0 + (y1 - y0) * r(), a = r() * 7; g.lineWidth = w * (0.6 + 0.8 * r()); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 2.6; x += cos(a) * w * 2.6; y += sin(a) * w * 2.2; g.lineTo(x, y); } g.stroke(); } };
// 각시붕어 사진에서 부위마다 잰 색. 가로는 주둥이에서 꼬리자루, 세로는 등에서 배
const grid = rows => rows.map(l => l.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)))), HUE = grid(['3a2c1c 3e2e1c 44351f 46382a 463830 44342e 48302a 4e2e24 5a3220 5e3420', '4a3a26 4e4030 5a5242 66605a 686266 64585a 644c4c 66463c 6a4030 6c3e2a', '5a4a34 6a604e 8a8078 7c8088 748090 6c7480 6a6470 6e5a60 72504c 6e4636', '6a5434 a89c8c c4a48c 8498a0 7c98a4 7690a0 747c90 78708a 7a6470 74504a', '785a30 d8d0cc b8c0b8 94b0b0 8cb0b0 86a6b0 8090a8 7c7ca0 7c6c88 785860',
  '8a6428 e0d4c0 c8c4a8 a8bcb0 a4bcb4 9cb0b4 929cb4 9084b4 8a70a0 80607c', '9a6a20 d0a860 d8b448 ccbc7c b8b890 acaea4 a8a0bc a884c4 9a6cac 8a5c80', 'a4701a b87c1e dca41e e4b82c d8b450 bca47c b090a4 b07cbc a066a4 8c5874', 'a8701a b4741a d89018 ecb420 dcac38 c09858 b08490 ae74a8 98609a 885068']);
const HUE_F = grid(['7c7658 6e6840 6a6438 6c683c 6e6a40 706c42 706c3e 726c3a 746e38 767038', '8e8868 7e7850 7c7444 80784a 827a4a 847c4c 867c46 867a40 867a3c 84783a', 'a09a78 9a9264 988848 a08c48 9c8a4c 968850 96864a 948442 92803a 8c7c38', 'aca88a b4ac7c b09848 b89840 ac9450 a09058 a08c4c a08838 a08430 968034', 'b0a888 c4bc94 c0a040 b0a068 a8a07c a89c78 a8945c a88c3c a88834 a08838',
  'b4a880 ccc090 cca030 b8ac88 b8b2a0 b8ae9c b8a888 b09c68 ac9450 a89048', 'b8a870 ccb878 d4a028 c4ac70 c4bca8 c4b8a8 c0b0a0 b8a688 b49c6c ac9858', 'b8a468 c8aa58 d09c28 cca844 c8b890 c8b8a4 c4b0a0 bca890 b4a078 ac9860', 'b49c5c c09c40 c89428 cca038 c8b070 c8b498 c0aa90 b8a284 b09a70 a89258']);
/** 색판을 매끄러운 곡면으로 이어 한 장으로 편다. dim은 등을 얼마나 어둡게 할지 */
function wash(hue, dim) {
  const w = LOW ? 128 : 256, h = w/2, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), at = (a, i) => a[max(0, min(a.length - 1, i))], cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1) * (hue[0].length - 1), v = y / (h - 1) * (hue.length - 1), i = Math.floor(u), j = Math.floor(v); for (let n = 0; n < 3; n++) { const row = k => { const q = at(hue, k); return cr(at(q, i - 1)[n], at(q, i)[n], at(q, i + 1)[n], at(q, i + 2)[n], u - i); }, z = cr(row(j - 1), row(j), row(j + 1), row(j + 2), v - j); im.data[(y * w + x) * 4 + n] = z * (dim + (1 - dim) * smooth(0, 0.3, y / h)); } im.data[(y * w + x) * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
/** 몸 가운데에서 가늘게 시작해 꼬리자루에서 굵어지는 형광 하늘색 줄 */
const glowLine = (g, o) => { for (const [w, c, k] of [[26, '20,110,160', 0.45], [13, '24,204,232', 1], [4.5, '180,255,255', 0.85]]) { const f = g.createLinearGradient(1130, 0, 1420, 0); f.addColorStop(0, rgba(c, 0)); f.addColorStop(1, rgba(c, k * o)); g.fillStyle = f; g.beginPath(); g.moveTo(1130, 372); g.quadraticCurveTo(1500, 372 - w * 0.7, W, 372 - w * 1.7); g.lineTo(W, 372 + w * 1.7); g.quadraticCurveTo(1500, 372 + w * 0.7, 1130, 372); g.fill(); } };
const goldBelly = (g, o) => { glow(g, 620, 780, 760, 250, '242,184,14', o); glow(g, 210, 640, 330, 220, '244,158,24', o); };
/** 뒤 옆구리 비늘 끝의 보랏빛, 앞쪽의 푸른 잔빛 */
const shimmer = (g, r, o) => scales(18, (x, y, a, b) => { const k = Math.exp(-(((x - 1450) / 420) ** 2) - ((y - 560) / 130) ** 2), q = Math.exp(-(((x - 900) / 420) ** 2) - ((y - 420) / 170) ** 2); for (const [m, c] of [[k, r() < 0.7 ? '206,132,246' : '120,160,255'], [q * 0.55, r() < 0.6 ? '120,190,230' : '176,150,236']]) if (m > 0.12) { g.strokeStyle = rgba(c, m * o * (0.5 + 0.5 * r())); g.lineWidth = 8; g.beginPath(); g.ellipse(x - 4, y, a, b * 0.8, 0, -0.9, 0.9); g.stroke(); } });
/** 암컷의 가는 남색 줄. 몸 가운데에서 시작해 꼬리자루 아래쪽으로 흐른다 */
const navyLine = g => { for (const [w, c, k] of [[20, '70,84,84', 0.3], [8, '22,30,48', 0.92]]) { const f = g.createLinearGradient(1060, 0, 1330, 0); f.addColorStop(0, rgba(c, 0)); f.addColorStop(1, rgba(c, k)); g.fillStyle = f; g.beginPath(); g.moveTo(1060, 384); g.quadraticCurveTo(1500, 408 - w, W, 418 - w * 1.5); g.lineTo(W, 418 + w * 1.5); g.quadraticCurveTo(1500, 408 + w, 1060, 384); g.fill(); } };
/** 올리브빛 등의 그물 무늬와 옆구리의 금빛 비늘줄 */
const olive = (g, r) => scales(18, (x, y, a, b) => { const k = y / SKIN; for (const [m, c, d, w] of [[0.34 * (1 - smooth(0.42, 0.62, k)), '52,46,22', 0, 7], [0.6 * smooth(0.12, 0.26, k) * (1 - smooth(0.42, 0.56, k)) * r(), '232,184,72', -8, 9], [0.4 * smooth(0.5, 0.65, k) * r(), '246,232,226', -7, 8]]) if (m > 0.05) { g.strokeStyle = rgba(c, m); g.lineWidth = w; g.beginPath(); g.ellipse(x + d, y, a, b * 0.84, 0, -1, 1); g.stroke(); } });
/** 금빛 배 비늘에 튀는 잔빛 */
const flecks = (g, r) => { for (let i = 0; i < 420; i++) { const v = r(), x = 480 + 900 * r(), y = 740 - 230 * v * v; g.strokeStyle = rgba(['255,236,130', '255,252,214', '255,170,60'][r() * 3 | 0], 0.25 + 0.5 * r()); g.lineWidth = 3 + 4 * r(); g.beginPath(); g.ellipse(x, y, 13, 14, 0, -0.8, 0.8); g.stroke(); } };
/** 진주빛 볼 */
const pearl = (g, r, o = 1) => { glow(g, 340, 390, 140, 170, '240,242,236', 0.9 * o); for (let i = 0; i < 26; i++) glow(g, 230 + 230 * r(), 290 + 260 * r(), 16 + 26 * r(), 14 + 26 * r(), ['150,226,206', '240,176,196', '255,214,120', '255,255,255'][r() * 4 | 0], 0.5 * o); };
// 구피 색판. 앞몸은 살이 비치는 올리브빛, 뒷몸에 품종의 빛깔이 오른다
const HUES = Object.fromEntries(Object.entries({
  cobra: ['4a4420 56501e 625e1c 6a661c 746c1c 7a6c1a', '8a8240 989034 a89e2c b8aa28 c4ac24 c8a020', 'c8bc78 ccc05c d4c640 dcc830 e2c22a e4b024', 'ece4c0 e8dfa0 e6da78 e8d650 ecce3c eabc30', 'fbf6e6 f8f0d0 f4eab0 f0e288 eed45c ecc040'],
  red: ['4c4636 4a4a48 48505e 584458 742c38 8c1c20', '8a8268 7c8a90 6c8ca8 847898 b04450 cc2420', 'ccc4a4 b4c4c8 94b8d0 a890b4 d05458 e4302a', 'f0e8d4 e4e8e4 ccd8e0 d8b4bc e07870 ec4434', 'fdf8ec faf6ee f2eeea f0d6d0 ee9c8c ee6048'],
  blue: ['3a4448 2a4c6c 1c4a86 1c3e92 1c3690 1a2e84', '7c8c88 4c8cb0 2e84cc 2c70dc 2c60d8 2a50c8', 'ccd4c0 98c4d4 64b4ea 4a98f0 4080ec 3a6cdc', 'f0eedc d8e6e4 b0d8f0 84bcf4 64a0f0 5088e4', 'fdfaf0 f6f6f0 e2eef4 bcd8f4 90b8ee 70a0e6'],
  tux: ['564e38 605842 4c4840 1c1c26 16161e 16161e', '9c9068 aaa07c 88826e 24262e 181a26 181a26', 'd8cca0 e2d8b4 c0b8a4 343844 1e2230 1c1e2a', 'f4eccc f8f0d8 e0d8c8 525660 2a2e3c 24262e', 'fffbee fffaee f4eee2 787a80 383c48 2c2e36'],
  mosaic: ['4c443c 544a58 50467a 4c388c 482e8c 502c74', '8c8070 8c84a0 8478bc 7a5cd0 7448c8 80409c', 'd0c4a8 c0b8c8 aca4dc a080e4 9464d8 a854ac', 'f2ead6 e6e0e2 d4cce8 c4aaea b888dc c470b4', 'fdf9ee f8f4f0 eee6f0 e0cef0 d2ace0 d890bc'],
  leopard: ['46482e 3c5838 2c6040 1e6648 1c6a50 206850', '88906a 6ca070 4aac7c 2eb088 2cb08c 30a484', 'ccd0a0 b0d4a4 88d8a8 5cd4a8 50cca4 50bc98', 'f0eed4 e0eecc c4ecc8 9ce4c4 84d8b8 7cc8a8', 'fdfaec f8f8e8 e8f6e0 cceeda b0e2ca a4d4b8'],
  hen: ['5a5434 645c36 6a6238 6c643a 6a623a 665e38', '968c5c a09662 a49a64 a49a66 a09666 988e62', 'c8be94 d0c698 ccc498 c6be96 bcb48e b0a884', 'eee6cc f2ecd4 ece6ce e2dcc4 d4ceb4 c4bca0', 'fdf8ec fffbf2 fbf7ec f2ecdc e4dec8 d2cab0'],
}).map(([k, v]) => [k, grid(v)]));
/** 비늘마다 다른 빛으로 반짝인다. 가운데에서 멀수록 옅다 */
const gleam = (g, r, x0, y0, sx, sy, cols, o) => scales(18, (x, y, a, b) => { const m = Math.exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2) * o * (0.25 + 0.75 * r()); if (m > 0.06 && x > 500) { const c = cols[r() * cols.length | 0]; speck(g, x + 2, y, a * 0.6, rgba(c, m * 0.35), 1); g.strokeStyle = rgba(c, m); g.lineWidth = 6; g.beginPath(); g.ellipse(x - 4, y, a, b * 0.8, 0, -0.95, 0.95); g.stroke(); } });
/** 가장자리가 번지는 색점 */
const spot = (g, x, y, a, b, c) => { glow(g, x, y, a * 1.7, b * 1.7, c, 0.55); glow(g, x, y, a, b, c, 0.95); };
const blot = (g, r, x, y, q, k, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 9; i++) { const t = i / 9 * 2 * PI, e = q * (0.75 + 0.5 * r()); g.lineTo(x + cos(t) * e, y + sin(t) * e * k); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = q * 0.35; g.fill(); g.stroke(); };
/** 지느러미 뿌리, 가운데, 끝의 빛깔을 잇는다 */
const fan = (g, a, b, y0, y1, [p, q, e], mid = 0.45) => { const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, rgba(p, 0.96)); f.addColorStop(mid, rgba(q, 0.94)); f.addColorStop(0.8, rgba(q, 0.92)); f.addColorStop(1, rgba(e, 0.92)); g.clearRect(a, y0, b - a, y1 - y0); g.fillStyle = f; g.fillRect(a, y0, b - a, y1 - y0); for (const x of [a, b]) glow(g, x, (y0 + y1) / 2, 90, y1 - y0, p, 0.5); };
const streaks = (g, r, a, b, y0, y1, n, cols, o) => { for (let i = 0; i < n; i++) { const x = a + (b - a) * r(), y = y0 + (y1 - y0) * r() * 0.8, l = 60 + 220 * r(); glow(g, x, y + l / 2, 3 + 7 * r(), l / 2, cols[i % cols.length], o * (0.4 + 0.6 * r())); } };
/** 뱀가죽: 살을 따라 길쭉하게 굽이치는 짧은 줄 */
const cells = (g, r, a, b, y0, y1, n, c, w) => { g.strokeStyle = c; g.lineCap = 'round'; for (let i = 0; i < n; i++) { let x = a + (b - a) * r(), y = y0 + (y1 - y0) * r(), t = 1.57 + (r() - 0.5) * 2.4; const v = (y - y0) / (y1 - y0); g.lineWidth = w * (1.15 - 0.6 * v) * (0.6 + 0.6 * r()); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { t += (r() - 0.5) * 2.2; x += cos(t) * w * 1.3; y += sin(t) * w * 1.7; g.lineTo(x, y); } g.stroke(); } };
/** 품종: shape, size, 등에서 배로 가는 빛깔, 지느러미 막의 빛깔과 진하기, 그 위의 무늬 */
export const KINDS = [
  { name: '각시붕어 수컷', shape: 'bitterling', size: 0.45, sheen: 0.18, hue: [HUE, 0.62], back: [[0, 40, 31, 20], [0.09, 66, 55, 38], [0.2, 88, 82, 70], [0.34, 122, 122, 118], [0.5, 156, 156, 156], [0.66, 188, 182, 168], [0.82, 220, 192, 104], [1, 232, 190, 60]], fin: ['232,158,84', 0.5],
    art(g, r) { band(g, 'dorsal', 0.5, 1, '240,96,44', 0.5); inFin(g, 'dorsal', (a, b, y0) => glow(g, a + 30, y0 + 130, 70, 150, '236,84,40', 0.6)); band(g, 'anal', 0.3, 0.8, '244,176,70', 0.4); inFin(g, 'anal', (a, b, y0, y1) => { for (let x = a; x < b; x += 12) if (r() < 0.88) speck(g, x + 5 * r(), y0 + (y1 - y0) * (0.78 + 0.06 * r()), 8 + 3 * r(), 'rgba(10,8,10,1)', 2 + r()); }); band(g, 'tail', 0, 1, '240,176,92', 0.42); inFin(g, 'tail', (a, b, y0) => { glow(g, (a + b) / 2, y0 + 50, 74, 120, '232,62,26', 0.95); }); for (const f of ['arm', 'belly']) band(g, f, -0.3, 1, '246,196,50', 0.6); },
    face(g, r) { glowLine(g, 1.0); goldBelly(g, 0.5); flecks(g, r); // 사진의 순서대로: 금빛 배, 어깨의 주황과 옥색, 보랏빛 비늘, 하늘색 줄
      glow(g, 575, 270, 62, 100, '240,140,84', 0.55); glow(g, 690, 350, 110, 190, '30,150,160', 0.22); shimmer(g, r, 0.7); pearl(g, r); } },
  { name: '코브라 구피', shape: 'guppy', size: 0.36, hue: [HUES.cobra, 0.75], back: [[0, 92, 88, 34], [0.4, 206, 190, 70], [1, 244, 236, 170]], fin: ['255,206,40', 0.95],
    art(g, r) { snake(g, r, 700, W, 30, 640, 190, 'rgba(24,26,14,.82)', 8); for (let i = 0; i < 13; i++) { const x = 560 + i * 62; glow(g, x, 330, 15, 210, '30,34,18', 0.6 * (1 - i / 15)); } }, // 뱀 무늬와 어깨의 세로띠
    face(g, r) { gleam(g, r, 1250, 380, 700, 230, ['120,255,170', '255,240,120', '90,220,230'], 0.75); spot(g, 780, 440, 62, 74, '255,112,24'); spot(g, 1500, 520, 46, 40, '255,150,30'); pearl(g, r, 0.20); },
    fins(g, r) { for (const f of ['tail', 'dorsal']) inFan(g, f, (a, b, y0, y1) => { fan(g, a, b, y0, y1, ['206,170,30', '255,214,44', '255,150,24']); cells(g, r, a, b, y0 + 50, y1, f === 'tail' ? 330 : 130, 'rgba(20,18,14,.9)', 12); }); } },
  { name: '붉은꼬리 구피', shape: 'guppy', size: 0.35, hue: [HUES.red, 0.7], back: [[0, 74, 70, 66], [0.4, 170, 120, 118], [1, 236, 226, 214]], fin: ['232,20,14', 0.97],
    art(g) { glow(g, 1750, 400, 560, 420, '214,18,16', 0.8); }, face(g, r) { gleam(g, r, 900, 330, 420, 190, ['90,220,255', '150,255,230', '190,170,255'], 0.85); gleam(g, r, 1700, 400, 420, 260, ['255,120,70', '255,70,60'], 0.6); spot(g, 830, 500, 40, 34, '16,16,24'); pearl(g, r, 0.25); },
    fins(g, r) { for (const f of ['tail', 'dorsal']) inFan(g, f, (a, b, y0, y1) => { fan(g, a, b, y0, y1, ['150,6,14', '238,24,16', '255,72,28']); streaks(g, r, a, b, y0, y1, 150, ['110,0,12', '255,120,70'], 0.4); }); } },
  { name: '각시붕어 암컷', shape: 'dame', size: 0.42, sheen: 0.12, hue: [HUE_F, 0.85], back: [[0, 104, 98, 58], [0.3, 160, 144, 76], [0.6, 190, 178, 146], [1, 204, 176, 100]], fin: ['216,204,150', 0.36],
    iris: [[118, '#7a6c44'], [97, '#5c4428'], [88, '#a87c44'], [66, '#dcc48a'], [44, '#fff0c8'], [30, '#3a2a18'], [26, '#040405']], brow: '204,72,34',
    art(g) { inFin(g, 'tail', (a, b, y0) => glow(g, (a + b) / 2, y0 + 50, 80, 120, '236,170,28', 0.9)); inFin(g, 'anal', (a, b, y0) => { glow(g, a + 60, y0 + 160, 80, 90, '246,186,24', 0.85); speck(g, a + 40, y0 + 212, 20, 'rgba(14,12,12,.95)', 0.8); }); inFin(g, 'dorsal', (a, b, y0) => glow(g, a + 60, y0 + 130, 60, 70, '70,64,44', 0.45)); band(g, 'arm', -0.3, 1, '236,206,110', 0.35); },
    face(g, r) { olive(g, r); navyLine(g); glow(g, 575, 500, 66, 250, '238,168,24', 0.6); glow(g, 700, 750, 420, 90, '232,170,30', 0.5); speck(g, 585, 280, 15, 'rgba(20,92,78,.8)', 1.2); pearl(g, r, 0.5); } },
  { name: '푸른 구피', shape: 'guppy', size: 0.35, hue: [HUES.blue, 0.65], back: [[0, 30, 52, 92], [0.4, 70, 146, 206], [1, 216, 230, 232]], fin: ['70,160,240', 0.95],
    art(g) { glow(g, 1600, 340, 640, 330, '20,84,214', 0.6); }, face(g, r) { gleam(g, r, 1300, 340, 760, 250, ['120,230,255', '70,150,255', '170,190,255'], 0.9); spot(g, 800, 470, 44, 40, '236,84,170'); spot(g, 1180, 520, 26, 24, '16,18,40'); pearl(g, r, 0.25); },
    fins(g, r) { for (const f of ['tail', 'dorsal']) inFan(g, f, (a, b, y0, y1) => { fan(g, a, b, y0, y1, ['30,90,200', '96,196,250', '40,104,226']); for (let i = 0, n = f === 'tail' ? 1500 : 480; i < n; i++) { const v = r() ** 0.8; speck(g, a + (b - a) * r(), y0 + 40 + (y1 - y0 - 40) * v, 2.6 + 3.6 * r(), rgba('12,20,82', 0.55 + 0.4 * r()), 1.3 + 1.8 * r()); } }); } }, // 풀잎 같은 잔점
  { name: '턱시도 구피', shape: 'guppy', size: 0.36, hue: [HUES.tux, 0.8], back: [[0, 60, 56, 50], [0.4, 120, 116, 112], [1, 200, 192, 180]], fin: ['250,240,218', 0.96],
    art(g) { const f = g.createLinearGradient(850, 0, 1060, 0); f.addColorStop(0, 'rgba(10,12,22,0)'); f.addColorStop(1, 'rgba(10,12,22,.97)'); g.fillStyle = f; g.beginPath(); g.moveTo(850, 0); g.quadraticCurveTo(1010, 400, 900, SKIN); g.lineTo(W, SKIN); g.lineTo(W, 0); g.fill(); },
    face(g, r) { gleam(g, r, 1500, 330, 560, 230, ['60,150,255', '80,220,240', '130,110,255'], 0.7); gleam(g, r, 720, 380, 260, 220, ['255,226,150', '255,255,240'], 0.6); spot(g, 760, 420, 40, 52, '255,140,40'); pearl(g, r, 0.30); },
    fins(g, r) { for (const f of ['tail', 'dorsal']) inFan(g, f, (a, b, y0, y1) => { fan(g, a, b, y0, y1, ['120,116,118', '255,250,236', '255,176,72'], 0.1); streaks(g, r, a, b, y0, y1, 90, ['255,214,140', '180,170,170'], 0.35); }); } },
  { name: '모자이크 구피', shape: 'guppy', size: 0.36, hue: [HUES.mosaic, 0.7], back: [[0, 66, 54, 74], [0.4, 150, 120, 176], [1, 240, 226, 220]], fin: ['255,104,26', 0.96],
    art(g) { glow(g, 1650, 380, 520, 330, '84,44,190', 0.6); }, face(g, r) { gleam(g, r, 1500, 360, 600, 240, ['170,120,255', '90,170,255', '255,140,220'], 0.85); gleam(g, r, 850, 380, 260, 180, ['80,255,200', '140,240,255'], 0.85); spot(g, 800, 480, 48, 40, '255,96,40'); spot(g, 1120, 440, 30, 30, '14,12,24'); pearl(g, r, 0.25); },
    fins(g, r) { for (const f of ['tail', 'dorsal']) inFan(g, f, (a, b, y0, y1) => { fan(g, a, b, y0, y1, ['190,40,30', '255,112,30', '255,70,24']); for (let i = 0, n = f === 'tail' ? 150 : 46; i < n; i++) { const v = r(), x = a + (b - a) * r(), y = y0 + 30 + (y1 - y0) * v, q = 21 - 11 * v + 7 * r(), k = 0.9 + 1.3 * r(); blot(g, r, x, y, q, k, 'rgba(18,14,58,.92)'); blot(g, r, x, y, q * 0.55, k, 'rgba(54,120,232,.9)'); speck(g, x - q * 0.1, y, q * 0.2, 'rgba(170,230,255,.9)', k); } }); } }, // 남색 얼룩 속의 푸른 심
  { name: '레오파드 구피', shape: 'lyre', size: 0.35, hue: [HUES.leopard, 0.7], back: [[0, 48, 78, 56], [0.4, 96, 178, 140], [1, 232, 240, 212]], fin: ['176,236,150', 0.94],
    art(g) { glow(g, 1600, 400, 560, 330, '10,150,120', 0.5); }, face(g, r) { gleam(g, r, 1350, 360, 720, 250, ['120,255,200', '210,255,130', '90,230,240'], 0.85); spot(g, 860, 330, 64, 44, '255,190,30'); spot(g, 1240, 470, 30, 28, '12,18,16'); spot(g, 1560, 300, 34, 26, '255,120,60'); pearl(g, r, 0.23); },
    fins(g, r) { for (const f of ['tail', 'dorsal']) inFan(g, f, (a, b, y0, y1) => { fan(g, a, b, y0, y1, ['40,150,110', '190,244,150', '250,232,96']); for (let i = 0, n = f === 'tail' ? 170 : 56; i < n; i++) { const x = a + (b - a) * r(), y = y0 + 40 + (y1 - y0) * r(), q = 10 + 9 * r(), k = 1.1 + 0.7 * r(); speck(g, x, y, q, 'rgba(120,170,40,.5)', k); g.strokeStyle = 'rgba(12,40,30,.92)'; g.lineWidth = 5 + 2 * r(); for (let m = 0, t = r() * 7; m < 3; m++, t += 2.1) { g.beginPath(); g.ellipse(x, y, q, q * k, 0, t, t + 1.2 + 0.6 * r()); g.stroke(); } } }); } }, // 세 토막으로 끊긴 고리
  { name: '구피 암컷', shape: 'hen', size: 0.42, hue: [HUES.hen, 0.8], back: [[0, 88, 82, 48], [0.4, 176, 166, 112], [1, 246, 240, 220]], fin: ['232,214,150', 0.5],
    art(g) { glow(g, 1130, 560, 120, 150, '40,32,30', 0.7); }, face(g, r) { gleam(g, r, 1000, 330, 700, 200, ['255,232,150', '190,230,210'], 0.5); gleam(g, r, 900, 600, 520, 130, ['255,255,250', '230,236,255'], 0.6); pearl(g, r, 0.30); },
    fins(g, r) { inFan(g, 'tail', (a, b, y0, y1) => { glow(g, (a + b) / 2, y1 - 160, 420, 330, '255,176,50', 0.65); for (let i = 0; i < 60; i++) speck(g, a + (b - a) * r(), y0 + 120 + (y1 - y0) * r(), 5 + 6 * r(), 'rgba(24,22,30,.7)', 1.3 + r()); }); } },
];
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = LOW ? w/2 : w; c.height = LOW ? h/2 : h; const g = c.getContext('2d'); g.scale(c.width / W, c.height / H); return [c, g]; };
const scales = (rows, f) => { if (LOW) rows = Math.ceil(rows * 0.65); const dy = SKIN / rows, dx = 440 / rows, n = 1600 / dx | 0; for (let i = n; i >= 0; i--) for (let j = 0; j <= rows; j++) f(470 + (i + j % 2 / 2) * dx, 6 + j * dy, dx * 0.9, dy * 0.66); }; // 앞 비늘이 뒤 비늘을 덮도록 꼬리부터 얹는다
const oval = (g, x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }, lid = (g, x, s, w) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.ellipse(x, 430, 158, 236, 0, -1.15, 1.25); g.stroke(); };
/** 비늘과 아가미뚜껑의 요철. 비늘 줄 수가 같은 품종끼리 함께 쓴다 */
function relief(rows) {
  const [c, h] = sheet(W / 2, H / 2); h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
  scales(rows, (x, y, a, b) => { const f = h.createLinearGradient(x - a, 0, x + a, 0); f.addColorStop(0, '#5c5c5c'); f.addColorStop(0.9, '#bcbcbc'); f.addColorStop(1, '#8a8a8a'); h.fillStyle = f; oval(h, x, y, a, b); });
  lid(h, 334, '#2c2c2c', 12); lid(h, 316, '#d8d8d8', 16); h.strokeStyle = '#202020'; h.lineWidth = 14; h.beginPath(); h.moveTo(0, 300); h.quadraticCurveTo(60, 330, 112, 420); h.stroke(); h.fillStyle = '#808080'; h.fillRect(0, SKIN, W, H); return new THREE.CanvasTexture(c);
}
/** 품종 하나의 무늬. 가로는 코에서 꼬리, 세로는 등에서 배, 아래쪽은 지느러미와 눈 */
function paint(kind, seed) {
  const [c, g] = sheet(W / 2, H / 2), [q, p] = sheet(W / 2, H / 2), r = rng(seed), B = kind.back, tone = (k, m = 1) => { let i = 1; while (i < B.length - 1 && B[i][0] < k) i++; const a = B[i - 1], b = B[i], f = max(0, min(1, (k - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(n => min(255, (a[n] + (b[n] - a[n]) * f) * m) | 0).join(); };
  for (let y = 0; y < SKIN; y += 8) { g.fillStyle = p.fillStyle = `rgb(${tone(y / SKIN)})`; g.fillRect(0, y, W, 9); p.fillRect(0, y, 560, 9); }
  if (kind.hue) { const w = wash(...kind.hue); g.imageSmoothingQuality = 'high'; g.drawImage(w, 0, 0, W, SKIN); p.drawImage(w, 0, 0, W, SKIN); }
  kind.art(g, r); // 몸 무늬 위에 비늘 결을 얹는다. 지느러미 무늬는 아래에서 다시 그린다
  const fine = 11 / SHAPE[kind.shape].rows; scales(SHAPE[kind.shape].rows, (x, y, a, b) => { const k = y / SKIN, e = 0.42 * (1 - k * 0.6); speck(g, x + 10, y, a * 0.55, `rgba(255,255,246,${0.05 + 0.14 * r()})`, 1.1); for (const [d, w, c] of [[0, 5 * fine, rgba('24,22,18', e)], [-5 * fine, 3 * fine, `rgba(255,255,250,${0.16 + 0.14 * r()})`]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x + d, y, a, b * 0.86, 0, -1.05, 1.05); g.stroke(); } }); // 비늘 끝만 초승달처럼
  const fade = p.createLinearGradient(400, 0, 540, 0); fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)'); p.globalCompositeOperation = 'destination-in'; p.fillStyle = fade; p.fillRect(0, 0, 560, SKIN); g.drawImage(q, 0, 0, W, H); // 매끈한 머리
  for (let i = 0; i < 1100; i++) speck(g, r() * (r() < 0.6 ? 560 : W), 330 * r() ** 1.8, 0.8 + 2.1 * r() ** 2, `rgba(34,28,18,${0.25 + 0.4 * r()})`);
  kind.face?.(g, r);
  g.fillStyle = 'rgba(28,24,18,.7)'; g.fillRect(330, 0, W, 14); glow(g, 350, 420, 210, 210, '252,246,226', kind.sheen ? 0.26 : 0.1); lid(g, 350, 'rgba(188,92,76,.3)', 26); lid(g, 330, 'rgba(48,36,26,.46)', 8); lid(g, 321, 'rgba(255,248,226,.4)', 4);
  g.strokeStyle = 'rgba(48,30,20,.8)'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 300); g.quadraticCurveTo(60, 330, 112, 420); g.stroke(); speck(g, 92, 150, 7, 'rgba(24,16,10,.85)'); // 입과 콧구멍
  // 지느러미: 얇은 막, 품종 무늬, 끝에서 갈라지는 살
  g.clearRect(0, SKIN, W, H - SKIN); const y0 = SKIN + 10, y1 = H - 4, [col, thick] = kind.fin; for (const [n, [a, b]] of Object.entries(FINS)) { g.fillStyle = rgba(col, n === 'arm' || n === 'belly' ? thick * 0.4 : thick); g.fillRect(a, y0, b - a, y1 - y0); }
  g.save(); g.beginPath(); g.rect(0, SKIN, 1760, H); g.clip(); (kind.fins ?? kind.art)(g, r); const root = g.createLinearGradient(0, y0, 0, y0 + 210); root.addColorStop(0, `rgb(${tone(0.35)})`); root.addColorStop(1, rgba(tone(0.35), 0)); g.fillStyle = root; g.fillRect(0, y0 - 10, 1760, 222);
  for (let x = 10; x < 1760; x += 21) { const w = 3 * (r() - 0.5), m = y0 + 330 + 90 * r(), n = m + 210; for (const [d, lw, c] of [[1.6, 4.5, 'rgba(50,36,26,.26)'], [0, 1.8, 'rgba(255,246,220,.42)']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x + d, y0); g.lineTo(x + d + w, m); for (const q of [-5, 5]) { g.moveTo(x + d + w, m); g.lineTo(x + d + w + q * 0.8, n); g.lineTo(x + d + w + q * 1.35, y1); g.moveTo(x + d + w + q * 0.8, n); g.lineTo(x + d + w + q * 0.45, y1); } g.stroke(); } for (let y = y0 + 60; y < y1; y += 26) { g.fillStyle = 'rgba(60,44,30,.16)'; g.fillRect(x - 2, y + 6 * r(), 4, 2.5); } } // 마디가 있고 두 번 갈라지는 살
  g.globalCompositeOperation = 'destination-out'; const thin = g.createLinearGradient(0, y1 - 210, 0, y1); thin.addColorStop(0, 'rgba(0,0,0,0)'); thin.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = thin; g.fillRect(0, y1 - 210, 1760, 220); for (let x = 20; x < 1760; x += 10.5) speck(g, x, y1 + 5, 5, '#000', 1.5 + 2.5 * r()); g.restore();
  // 눈: 검은 눈동자, 금빛 안테, 은빛 홍채
  g.fillStyle = `rgb(${tone(0.1)})`; g.fillRect(1790, SKIN, 258, 256); for (const [w, v] of kind.iris ? kind.iris : kind.shape === 'bitterling' ? [[118, '#4a3d2a'], [97, '#2a231c'], [90, '#8a7d6a'], [74, '#a3998a'], [52, '#7d7163'], [37, '#e2d3ae'], [31, '#fff6de'], [26, '#040405']] : [[118, '#4c4632'], [98, '#2e2a20'], [91, '#7d765f'], [76, '#a5a692'], [56, '#87907f'], [42, '#c9a850'], [35, '#f0dca0'], [31, '#040405']]) speck(g, ...EYE, w, v); if (kind.sheen) glow(g, EYE[0], EYE[1] - 78, 60, 26, kind.brow ?? '30,26,22', 0.75);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function mesh(nu, nv, at, soft = () => 0) { // at(u,v) = [x,y,z, 그림x,그림y], soft = 물살에 나풀대는 정도. 10을 넘으면 노처럼 젓는 가슴지느러미
  if (LOW) { nu = Math.ceil(nu/2); nv = Math.ceil(nv/2); }
  const p = [], q = [], w = [], id = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, a, b] = at(i / nu, j / nv); p.push(x, y, z); q.push(...uv(a, b)); w.push(soft(i / nu, j / nv)); if (i && j) { const k = p.length / 3 - 1, o = k - nv - 1; id.push(o - 1, k - 1, o, o, k - 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('soft', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(id); g.computeVertexNormals(); return g;
}
function body(o) {
  const get = k => { const pts = new THREE.SplineCurve(k.map(a => new THREE.Vector2(...a))).getPoints(200); return u => { let i = 1; while (i < 200 && pts[i].x < u) i++; const a = pts[i - 1], b = pts[i], f = max(0, min(1, (u - a.x) / (b.x - a.x || 1))); return a.y + (b.y - a.y) * f; }; }, top = get(o.top), low = get(o.low), wide = get(o.wide), L = o.L;
  const bulge = (u, c) => 0.006 * smooth(0.13 * L, 0.225 * L, u) * (1 - smooth(0.236 * L, 0.256 * L, u)) * smooth(-0.95, -0.2, c) * (1 - smooth(0.35, 0.8, c)); // 볼록한 아가미뚜껑
  const parts = [mesh(72, 36, (k, v) => { const u = L * k ** 1.2, a = v * 2 * PI, m = (top(u) + low(u)) / 2, h = (top(u) - low(u)) / 2, end = smooth(-0.004, 0.012, u) ** 0.5, c = cos(a), s = sin(a); return [-(wide(u) + bulge(u, c)) * Math.sign(s) * Math.abs(s) ** 0.94 * end, m + h * c * end, 0.5 - u, u / L * W, 6 + (SKIN - 12) * (v < 0.5 ? v * 2 : 2 - v * 2)]; })];
  const fy = v => SKIN + 12 + (H - SKIN - 16) * v, cell = (n, k) => FINS[n][0] + 6 + (FINS[n][1] - FINS[n][0] - 12) * k, fl = o.flow;
  for (const [n, base] of [['dorsal', top], ['anal', low]]) { const [u0, u1, tip, lean] = o[n]; parts.push(mesh(18, 10, (k, v) => { const u = u0 + (u1 - u0) * k, l = tip * (0.55 + 0.45 * sin(PI * min(1, 0.2 + k * 0.7))) * (1 - 0.3 * k); return [0, base(u) - 0.005 * Math.sign(tip) + l * v, 0.5 - u - lean * v * (0.55 + 0.45 * k), cell(n, k), fy(v)]; }, (k, v) => fl * v * v)); }
  parts.push(mesh(44, 22, (k, v) => { const s = k * 2 - 1, [hh, l] = o.tail(s, v); return [o.flow > 2 ? 0.014 * v * sin(s * 8 + v * 2) : 0, 0.0015 + s * hh, 0.5 - L + 0.012 - l * v, cell('tail', k), fy(v)]; }, (k, v) => fl * v * v));
  const arm = 0.265 * L, ax = wide(arm), ay = low(arm) * 0.25;
  for (const s of [-1, 1]) {
    parts.push(mesh(10, 6, (k, v) => { const q = (k - 0.5) * (0.2 + 1.1 * v ** 0.7), l = 0.1 * v; return [s * (ax * 0.93 + l * cos(q) * 0.6), ay - l * 0.32 + 0.01 * sin(PI * v) + (0.5 - k) * 0.022 * (1 - v), 0.5 - arm - l * 0.6 - l * sin(q) * 0.85, cell('arm', k), fy(v)]; }, (k, v) => s * (10 + 1.5 * v)));
    parts.push(mesh(8, 6, (k, v) => [s * (0.018 + 0.028 * v), low(0.46 * L) + 0.008 - 0.05 * v, 0.5 - 0.46 * L - 0.055 * v - k * (0.02 + 0.03 * v), cell('belly', k), fy(v)], (k, v) => v * v));
    const [R, y] = o.eye, u = 0.12 * L, e = new THREE.SphereGeometry(R, LOW ? 12 : 22, LOW ? 8 : 16), p = e.attributes.position, q = e.attributes.uv; for (let i = 0; i < p.count; i++) { const a = min(118, Math.acos(max(-1, min(1, p.getX(i) * s / R))) / (PI / 2) * 104), l = hypot(p.getY(i), p.getZ(i)) || 1; q.setXY(i, ...uv(EYE[0] + p.getZ(i) / l * a, EYE[1] - p.getY(i) / l * a)); }
    e.scale(0.55, 1, 1).rotateZ(s * 0.12).translate(s * (wide(u) - R * 0.2), y, 0.5 - u); e.setAttribute('soft', new THREE.Float32BufferAttribute(new Float32Array(p.count), 1)); parts.push(e);
  }
  return mergeGeometries(parts);
}
const BEND = `attribute vec3 move; attribute float soft; vec2 bend(float z){ float k=clamp(.62-z,0.,1.2), a=move.y*.105, w=k*7.-move.x; return vec2(a*k*k*sin(w)-move.z*k*k*.42, a*(2.*k*sin(w)+7.*k*k*cos(w))-move.z*k*.84); }\n`; // 옆으로 밀린 거리와 기울기
const wiggle = sh => { sh.vertexShader = BEND + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n { float b=bend(position.z).y; objectNormal=normalize(vec3(objectNormal.x, objectNormal.y, objectNormal.z+objectNormal.x*b)); }').replace('#include <begin_vertex>', `#include <begin_vertex>
  { float s=abs(soft); if(s>9.){ s-=10.; float f=sin(move.x*.9+position.z*26.+sign(soft)); transformed.y+=s*.016*f; transformed.z+=s*.012*cos(move.x*.9+sign(soft)); }
    else transformed.x+=s*.014*sin(move.x*.9+position.z*17.+position.y*13.); transformed.x+=bend(position.z).x; }`); };

/** 물속에 떼를 풀어 놓는다. ripple(x,z,세기) */
export function brookFish(scene, ripple, camera) {
  const school = LOW ? swim(18, 5, 2) : swim(), bumps = {}, forms = {}, depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); depth.onBeforeCompile = wiggle;
  const groups = KINDS.map((kind, i) => {
    const mine = school.fish.filter(f => f.kind === i), geo = (forms[kind.shape] ??= body(SHAPE[kind.shape])).clone(), move = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 3), 3); move.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('move', move);
    const mat = new THREE.MeshPhysicalMaterial({ map: paint(kind, 77 + i * 13), bumpMap: bumps[SHAPE[kind.shape].rows] ??= relief(SHAPE[kind.shape].rows), bumpScale: 0.7, roughness: 0.36, metalness: 0, iridescence: kind.sheen ?? 0.2, iridescenceIOR: 1.38, iridescenceThicknessMaximum: 420, clearcoat: 0.2, clearcoatRoughness: 0.24, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, envMapIntensity: 1.25 }); mat.onBeforeCompile = wiggle;
    const m = new THREE.InstancedMesh(geo, mat, mine.length); m.name = kind.name; m.castShadow = !LOW; m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = depth; scene.add(m); return { m, mine, move };
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const view = LOW && camera ? new THREE.Frustum() : null, bounds = new THREE.Sphere(P, 1.25);
  const rise = (x, z) => ripple(x, z, 0.35);
  return { school, update(dt, t) {
    if (dt) school.step(dt, t, rise);
    if (view) view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { m, mine, move } of groups) {
      let i = 0;
      for (const f of mine) {
        P.set(f.x, f.y, f.z);
        if (view && !view.intersectsSphere(bounds)) continue;
        m.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(max(-0.5, min(0.5, -(f.climb ?? 0) * 1.6)), f.yaw, -f.turn * 0.5 + 0.2 * sin(t * 0.6 + f.way), 'YXZ')), S.setScalar(f.size)));
        move.setXYZ(i++, f.beat, f.amp, f.turn);
      }
      if (view) { m.count = i; m.visible = i > 0; }
      if (i) m.instanceMatrix.needsUpdate = move.needsUpdate = true;
    }
  } };
}

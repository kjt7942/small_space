// 청개구리를 빚어 public/mdl/frog.bin에 담는다: node tools/bake_frog.mjs
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { sculpt } from '../src/boong/sculpt.js';
import { noise } from '../src/ground.js';
import { REST, BONES } from '../src/frog.js';
const C = h => new THREE.Color(h), LIME = C(0x7cad22), LEAF = C(0x639617), CREAM = C(0xe8dcb8), TAN = C(0xb0935f), BROWN = C(0x553a1e), INK = C(0x1c110a), PAD = C(0xb07f3c), PALE = C(0xe6dca6);
const near = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, id = n => BONES.indexOf(n), B = [];
const egg = (bone, a, e, k = 0.09, tilt = 0) => B.push({ a, e, k, tilt, bone: id(bone) }), rod = (bone, a, b, r, r2, k) => B.push({ a, b, r, r2, k, bone: id(bone) }), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
egg('body', [0, 0.29, -0.08], [0.214, 0.150, 0.372], 0.05, -0.32); egg('body', [0, 0.36, 0.06], [0.170, 0.108, 0.22], 0.12, -0.12); egg('body', [0, 0.20, -0.36], [0.134, 0.098, 0.13], 0.11); // 몸통, 등, 엉덩이
egg('head', [0, 0.41, 0.24], [0.224, 0.122, 0.205], 0.12, -0.05); egg('head', [0, 0.388, 0.385], [0.150, 0.082, 0.112], 0.10); egg('head', [0, 0.30, 0.27], [0.155, 0.086, 0.165], 0.09); // 머리, 주둥이, 턱
for (const [S, s] of [['R', 1], ['L', -1]]) {
  const j = n => [REST[n][0] * s, REST[n][1], REST[n][2]], fan = (bone, at, dir, toes) => { const q = Math.atan2(dir[0], dir[2]); for (const [a, l] of toes) { const w = q + a * s, tip = [at[0] + Math.sin(w) * l, at[1] - 0.004, at[2] + Math.cos(w) * l], kn = mix(at, tip, 0.52); kn[1] += 0.016; rod(bone, at, kn, 0.019, 0.0135, 0.022); rod(bone, kn, tip, 0.0135, 0.0115, 0.012); egg(bone, [tip[0], tip[1], tip[2]], [0.026, 0.016, 0.026], 0.012); } };
  egg('head', [s * 0.146, 0.477, 0.275], [0.078, 0.066, 0.092], 0.08); rod('head', [s * 0.135, 0.532, 0.21], [s * 0.128, 0.524, 0.35], 0.014, 0.012, 0.06); rod('body', [s * 0.182, 0.43, 0.17], [s * 0.176, 0.33, 0.02], 0.022, 0.014, 0.06); // 눈두덩, 귀 뒤의 주름
  const [hip, knee, ankle, ball] = ['hip', 'knee', 'ankle', 'ball'].map(j); rod('thigh' + S, hip, knee, 0.094, 0.058, 0.07); egg('thigh' + S, mix(hip, knee, 0.42), [0.13, 0.071, 0.076], 0.055); rod('shin' + S, knee, ankle, 0.056, 0.033, 0.03); egg('shin' + S, mix(knee, ankle, 0.34), [0.058, 0.055, 0.115], 0.05); rod('tarsus' + S, ankle, ball, 0.034, 0.026, 0.025); fan('foot' + S, ball, j('footDir'), [[-0.75, 0.15], [-0.38, 0.22], [-0.04, 0.30], [0.26, 0.27], [0.6, 0.19]]);
  const [sh, el, wr] = ['shoulder', 'elbow', 'wrist'].map(j); rod('arm' + S, sh, el, 0.062, 0.043, 0.06); rod('fore' + S, el, wr, 0.045, 0.029, 0.025); egg('fore' + S, mix(el, wr, 0.35), [0.05, 0.046, 0.06], 0.04); fan('hand' + S, wr, j('handDir'), [[-0.8, 0.15], [-0.25, 0.20], [0.22, 0.21], [0.75, 0.16]]);
}
const gap = (q, x, y, z) => { const p = [x, y, z]; if (q.e) { const u = p.map((v, i) => (v - q.a[i]) / q.e[i]), k = Math.hypot(...u); return (k - 1) * Math.min(...q.e); } const d = q.b.map((v, i) => v - q.a[i]), l = d.reduce((a, v) => a + v * v, 0), t = Math.min(1, Math.max(0, d.reduce((a, v, i) => a + v * (p[i] - q.a[i]), 0) / l)); q.t = t; return Math.hypot(...p.map((v, i) => v - q.a[i] - d[i] * t)) - q.r - (q.r2 - q.r) * t; };
const SI = [], SW = [], f3 = (x, y, z, s) => noise(x * s + 3 + z * s * 0.4, z * s + y * s * 0.7);
const geo = sculpt(B, 0.0118, (c, x, y, z, up) => {
  const d = new Array(BONES.length).fill(9), t = []; let best = B[0], low = 9; for (const q of B) { const g = gap(q, x, y, z); if (g < d[q.bone]) { d[q.bone] = g; t[q.bone] = q.t ?? 0; } if (g < low) { low = g; best = q; } }
  const w = d.map((v, i) => [i, Math.exp(-(v - low) / 0.03)]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, v) => a + v[1], 0); let q = w.map(v => Math.round(v[1] / sum * 255)); q[0] += 255 - q.reduce((a, v) => a + v, 0); SI.push(...w.map(v => v[0])); SW.push(...q);
  const ax = Math.abs(x), limb = w.filter(v => v[0] > 1).reduce((a, v) => a + v[1], 0) / sum, name = BONES[best.bone], n = 0.6 * f3(x, y, z, 9) + 0.4 * f3(x, y, z, 24), fine = noise(x * 70, z * 70 + y * 50);
  const green = new THREE.Color().copy(LIME).lerp(LEAF, near(f3(x, y, z, 3), 0.3, 0.7)).multiplyScalar(0.95 + 0.1 * fine); c.copy(green); // 등은 무늬 없이 고른 초록
  const B0 = 1 - limb, hem = 0.375 - near(z, 0.2, -0.3) * 0.10 + 0.05 * (n - 0.5) * near(z, 0.15, 0); // 초록이 끝나는 가장자리
  const skin = new THREE.Color().copy(TAN).lerp(BROWN, 0.45 * near(n, 0.5, 0.66)).lerp(CREAM, near(y + up * 0.05, hem - 0.01, hem - 0.075 + 0.05 * near(z, 0.2, 0))); c.lerp(skin, B0 * near(y + up * 0.03, hem + 0.004, hem - 0.010) * near(up, 0.8, 0.45)); // 옆구리는 얼룩진 황갈색, 배는 우윳빛
  c.lerp(PALE, B0 * 0.8 * near(Math.abs(y + up * 0.03 - hem - 0.008), 0.009, 0.002) * near(up, 0.8, 0.5)); // 초록 끝의 옅은 테
  const front = z > 0.28, mid = front ? 0.468 - (z - 0.34) * 0.24 : 0.352 + 0.098 * near(z, -0.08, 0.2), wide = front ? 0.006 + 0.03 * Math.max(0, 0.42 - z) : 0.046 * near(z, -0.13, 0.08), off = Math.abs(y - mid + 0.008 * (n - 0.5)); // 눈 뒤에서 고막과 어깨까지 이어지는 띠
  const behind = B0 * near(z, 0.31, 0.25); // 띠는 눈 뒤에만 둔다
  c.lerp(PALE, behind * 0.55 * near(off, wide + 0.013, wide + 0.005) * near(ax, 0.04, 0.09) * near(z, -0.1, 0)); c.lerp(INK, behind * near(off, wide + 0.006, wide - 0.002) * near(ax, 0.035, 0.075) * near(z, -0.13, -0.05)); c.lerp(BROWN, behind * 0.9 * near(off, wide - 0.004, wide - 0.016) * near(ax, 0.12, 0.15) * near(z, -0.1, 0));
  const drum = Math.hypot(y - 0.405, z - 0.135); c.lerp(TAN, B0 * 0.45 * near(drum, 0.032, 0.022) * near(ax, 0.14, 0.17)); c.lerp(INK, B0 * 0.6 * near(Math.abs(drum - 0.033), 0.008, 0.002) * near(ax, 0.14, 0.17)); // 고막
  c.lerp(INK, B0 * 0.9 * near(Math.hypot(ax - 0.18, y - 0.485, z - 0.283), 0.088, 0.074)); // 눈가
  const lip = y - 0.352 - 0.02 * near(z, 0.2, 0.45); c.lerp(PALE, B0 * 0.7 * near(Math.abs(lip - 0.012), 0.011, 0.004) * near(z, 0.14, 0.22)); c.lerp(BROWN, B0 * 0.85 * near(Math.abs(lip), 0.007, 0.002) * near(z, 0.14, 0.22)); // 입술과 입
  if (Math.hypot(ax - 0.055, y - 0.436, z - 0.478) < 0.013) c.setScalar(0.01);
  if (limb > 0.02) { const l = green.clone(), toe = /foot|hand/.test(name), under = toe ? 1 : /tarsus/.test(name) ? 0.75 : near(up, -0.12, -0.3);
    l.lerp(new THREE.Color().copy(PAD).lerp(TAN, 0.5 * n).lerp(CREAM, toe ? 0.05 : 0.45), under); if (!toe) { l.lerp(PALE, 0.8 * near(Math.abs(up + 0.16), 0.09, 0.03)); l.lerp(BROWN, 0.45 * near(Math.abs(up + 0.32), 0.09, 0.03)); } if (best.e && best.e[0] < 0.04) l.lerp(PALE, 0.25); c.lerp(l, Math.min(1, limb)); } // 발은 황갈색, 다리 옆선에는 옅은 줄
});
const P = geo.attributes.position, N = geo.attributes.normal, K = geo.attributes.color, I = geo.index, n = P.count, nor = new Int8Array(n * 4), col = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(N.array[i * 3 + k] * 127); col[i * 4 + k] = Math.round(Math.min(1, K.array[i * 3 + k]) * 255); }
const out = Buffer.concat([new Uint32Array([n, I.count]), new Float32Array(P.array), new Uint32Array(I.array), nor, col, new Uint8Array(SI), new Uint8Array(SW)].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
writeFileSync(new URL('../public/mdl/frog.bin', import.meta.url), out); console.log('점', n, '삼각형', I.count / 3, (out.length / 1024 | 0) + 'KB');

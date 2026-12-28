// 가까이서 보는 나비와 무당벌레. 둘 다 머리가 -z, 땅이 y=0 쪽이다.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, V, random } from './boong/plants.js';
import { fur } from './boong/squirrel.js';
import { thru } from './boong/world.js';
import { BUTTERFLIES } from './boong/crafts.js';
import { LOW } from './shared.js';

const { sin, cos, PI, exp, abs, max, min } = Math, ss = T.MathUtils.smoothstep, C = h => new T.Color(h);
const paint = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i), p.getZ(i)).toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
export const ball = (x, y, z, a, b, c, f, n = 28) => { if (LOW) n = Math.max(8, Math.ceil(n*.65)); return paint(new T.SphereGeometry(1, n, n * 0.7 | 0).scale(a, b, c).translate(x, y, z), typeof f === 'function' ? f : () => C(f)); };
export const rod = (pts, r, color, sides = 7) => { const b = new Builder(), c = C(color).toArray(); b.tube(new T.CatmullRomCurve3(pts.map(p => V(...p))).getPoints(pts.length * 5), typeof r === 'function' ? r : () => r, sides, () => c, [0, 0, 0, 0]); const g = b.build(); g.deleteAttribute('part'); return g; };
export const mesh = (to, g, m) => { const o = new T.Mesh(g, m); o.castShadow = !LOW; o.receiveShadow = true; to.add(o); return o; };
export const board = (w, h) => { const c = document.createElement('canvas'); c.width = LOW ? w/2 : w; c.height = LOW ? h/2 : h; const g = c.getContext('2d'); if (LOW) g.scale(.5,.5); return g; };
export const picture = (g, color) => { const t = new T.CanvasTexture(g.canvas); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
export const blot = (g, x, y, r, color, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${color},${a})`); q.addColorStop(0.7, `rgba(${color},${a * 0.8})`); q.addColorStop(1, `rgba(${color},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

// 날개 한 장: 무늬 그림과 굴곡 그림. 맥은 뿌리에서 갈라져 나가고, 비늘 가루는 맥을 따라 눕는다
function wing(k, hind) {
  const S = 1024, g = board(S, S), b = board(S, S), r = random(hind ? 19 : 9), shape = new Path2D(hind ? k.hind : k.fore), dark = C(k.c1).getHSL({}).l < 0.4;
  for (const q of [g, b]) { q.scale(S / 512, S / 512); q.lineJoin = q.lineCap = 'round'; }
  const tint = g.createLinearGradient(0, 260, 460, 160); tint.addColorStop(0, k.base); tint.addColorStop(0.22, hind ? k.c2 : k.c1); tint.addColorStop(1, hind ? k.c2 : k.c1); g.fillStyle = tint; g.fill(shape); g.save(); g.clip(shape); k.mark(g, blot, hind, shape);
  b.fillStyle = '#777'; b.fillRect(0, 0, 512, 512);
  for (let i = 0; i < (LOW ? 2400 : 9000); i++) { const x = r() * 512, y = r() * 512, a = Math.atan2(y - 268, x) + (r() - 0.5) * 0.3, l = 2 + r() * 4; g.strokeStyle = `rgba(${r() < 0.5 ? '255,250,230' : '40,34,24'},${r() * (dark ? 0.09 : 0.13)})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); if (i % 3 === 0) { b.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.22)'; b.lineWidth = 0.9; if (LOW) { b.beginPath(); b.moveTo(x,y); b.lineTo(x+cos(a)*l,y+sin(a)*l); b.stroke(); } else b.stroke(new Path2D(`M${x} ${y}l${cos(a) * l} ${sin(a) * l}`)); } }
  const fold = (x, y, X, Y, mx, my, w) => { const p = new Path2D(`M${x} ${y}Q${mx} ${my} ${X} ${Y}`); g.strokeStyle = k.vein; g.lineWidth = (k.veinW ?? 2) * w; g.stroke(p); b.strokeStyle = 'rgba(255,255,255,.35)'; b.lineWidth = 6 * w; b.stroke(p); b.strokeStyle = '#fff'; b.lineWidth = 2.4 * w; b.stroke(p); };
  for (let i = 0; i < 9; i++) { const t = i / 8, [x, y, mx, my] = hind ? [340 - t * 170, 270 + t * 235, 120, 310 + t * 30] : [500 - t * 210, 10 + t * 290, 210, 190 - 40 * (1 - t)]; fold(6, 270, x, y, mx, my, 1); if (i % 2) fold((6 + 2 * mx + x) / 4, (270 + 2 * my + y) / 4, x + 26, y + 34, (mx + x) / 2 + 14, (my + y) / 2 + 12, 0.7); }
  if (hind) fold(120, 290, 200, 420, 215, 330, 0.7); else fold(210, 130, 290, 215, 285, 150, 0.7); // 가운데 방을 막는 맥
  g.restore(); g.strokeStyle = k.edge; g.lineWidth = 3; g.stroke(shape);
  return [picture(g, true), picture(b)];
}
const sheet = (() => { let g; return () => { if (g) return g; g = new T.PlaneGeometry(1, 1, 26, 26).rotateX(-PI / 2).translate(0.5, 0, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z - 0.02, x + 0.02); p.setY(i, 0.05 * sin(PI * x) * (0.6 - z) - 0.05 * x * x + 0.007 * sin(a * 17) * ss(x, 0.05, 0.3)); } g.computeVertexNormals(); return g; }; })();

function butterflyBody(k) {
  const fluff = C(k.body).lerp(C(0xcfc6ae), k.name === '배추흰나비' || k.name === '남방부전나비' ? 0.55 : 0.2), dark = C(k.body).multiplyScalar(0.45), parts = [];
  const chest = ball(0, 0.012, -0.055, 0.047, 0.05, 0.082, (x, y) => dark.clone().lerp(fluff, ss(y, -0.02, 0.045))); parts.push(chest, fur(chest, 1100, 0.034, 1, 0.75));
  const prof = Array.from({ length: 45 }, (_, i) => { const u = i / 44, seg = abs((u * 8) % 1 - 0.5) * 2; return new T.Vector2(max(0.0004, 0.036 * sin(PI * min(1, 0.12 + u * 0.88)) ** 0.55 * (1 - 0.35 * u) * (1 - 0.10 * seg ** 8)), u * 0.27); });
  const tail = paint(new T.LatheGeometry(prof, 22).rotateX(PI / 2), (x, y, z) => { const seg = abs((z / 0.27 * 8) % 1 - 0.5) * 2; return dark.clone().lerp(fluff, 0.25 + 0.45 * ss(-y, 0, 0.03) + 0.45 * seg ** 6 + 0.2 * exp(-((x / 0.008) ** 2))); });
  { const p = tail.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.006 - p.getZ(i) ** 2 * 0.5); tail.computeVertexNormals(); } parts.push(tail, fur(tail, 420, 0.016, 1, 0.35));
  const head = ball(0, 0.012, -0.152, 0.032, 0.032, 0.028, () => dark.clone().lerp(fluff, 0.45), 18); parts.push(head, fur(head, 200, 0.02, 1, 0.8));
  const curl = Array.from({ length: 15 }, (_, i) => { const a = i * 0.72, r = 0.024 * (1 - i / 17); return [0, -0.030 + r * cos(a) * 0.9, -0.172 - r * sin(a)]; }); parts.push(rod([[0, 0.0, -0.176], ...curl], 0.0034, 0x3a2a1a, 5)); // 돌돌 만 입
  for (const s of [-1, 1]) {
    parts.push(rod([[s * 0.010, 0.036, -0.168], [s * 0.045, 0.085, -0.25], [s * 0.095, 0.122, -0.36], [s * 0.118, 0.128, -0.41]], t => 0.0032 + 0.0065 * ss(t, 0.84, 0.95) - 0.004 * ss(t, 0.97, 1), 0x2a2018, 6)); // 끝이 뭉툭한 더듬이
    parts.push(rod([[s * 0.010, 0.0, -0.170], [s * 0.012, 0.012, -0.196], [s * 0.011, 0.03, -0.208]], t => 0.0085 * (1 - 0.7 * t), fluff.getHex(), 6));
    for (const [z, out, end] of [[-0.10, 0.075, -0.17], [-0.06, 0.092, -0.05], [-0.02, 0.085, 0.075]]) parts.push(rod([[s * 0.026, -0.018, z], [s * out * 0.75, -0.028, (z + end) / 2], [s * out, -0.085, end], [s * out * 1.12, -0.132, end * 1.05], [s * out * 1.25, -0.138, end * 1.15]], t => 0.0052 - 0.0028 * t, 0x35291d, 5));
  }
  return mergeGeometries(parts);
}
const eyeMat = new T.MeshPhysicalMaterial({ color: 0x1a120c, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }), bodyMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide });
/** { g, flap(앞날개 각, 뒷날개 각) }. 날개 길이 1 */
export function butterfly(name) {
  const k = BUTTERFLIES.find(q => q.name === name), g = new T.Group(); mesh(g, butterflyBody(k), bodyMat); mesh(g, mergeGeometries([-1, 1].map(s => ball(s * 0.024, 0.014, -0.162, 0.016, 0.020, 0.018, 0xffffff, 16))), eyeMat);
  const mats = [false, true].map(hind => { const [map, bumpMap] = wing(k, hind), m = new T.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.6, alphaTest: 0.5, alphaToCoverage: true, side: T.DoubleSide, roughness: 0.62 });
    m.color.setScalar(name === '배추흰나비' ? 0.5 : 0.8); m.customProgramCacheKey = () => 'wing'; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${thru(0.45)};`); }; return m; }); // 햇빛이 날개를 비친다
  const sides = [-1, 1].map(s => mats.map((m, i) => { const o = mesh(g, sheet(), m); o.scale.x = s; o.position.set(s * 0.012, i ? 0.018 : 0.03, i ? 0.0 : -0.03); return o; }));
  return { g, flap(fore, hind) { sides.forEach(([a, b], i) => { const s = i ? 1 : -1; a.rotation.z = s * fore; b.rotation.z = s * hind; }); } };
}

// ---- 칠성무당벌레 ----
/** paint: 딱지날개의 가운데, 가장자리, 꼭대기 빛깔. plain이면 점무늬가 없다 */
export function ladybird(root, hue = [0xb52a0c, 0x7e1306, 0xd0501a], plain = false) {
  const dark = C(0x120d0b), ivory = C(0xd9cba6), body = [], feel = [], tripods = [[], []], black = 0x1a1210;
  body.push(ball(0, 0.077, 0, 0.180, 0.062, 0.245, black));
  // 앞가슴등판: 까만 바탕의 앞 귀퉁이에 상앗빛 무늬
  const shield = new T.SphereGeometry(1, 56, 36); { const p = shield.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (0.142 - 0.022 * ss(-z, 0, 1)), 0.128 + y * 0.068, -0.178 + z * 0.088 + 0.03 * x * x); } shield.computeVertexNormals(); }
  const gloss = [paint(shield, (x, y, z) => dark.clone().lerp(ivory, ss(abs(x) + (y - 0.13) * 0.25 - (z + 0.2) * 0.7, 0.086, 0.098) * ss(y, 0.085, 0.105)))];
  gloss.push(ball(0, 0.103, -0.262, 0.074, 0.052, 0.048, (x, y, z) => dark.clone().lerp(ivory, ss(0.016 - Math.hypot(abs(x) - 0.030, y - 0.135), 0, 0.006))));
  for (const s of [-1, 1]) {
    gloss.push(ball(s * 0.062, 0.110, -0.272, 0.019, 0.023, 0.023, 0x060404, 16));
    feel.push(rod([[s * 0.040, 0.088, -0.300], [s * 0.066, 0.086, -0.335], [s * 0.098, 0.090, -0.348], [s * 0.120, 0.094, -0.345]], t => 0.0048 + 0.0062 * ss(t, 0.72, 0.9) - 0.006 * ss(t, 0.95, 1), 0x7a4a24, 7)); // 짧은 곤봉 더듬이
    body.push(rod([[s * 0.022, 0.078, -0.305], [s * 0.034, 0.055, -0.325], [s * 0.040, 0.045, -0.318]], t => 0.007 * (1 - 0.5 * t), 0x3a2416, 6));
    for (const [i, [z, fwd]] of [[-0.13, -0.10], [0.0, 0.015], [0.12, 0.12]].entries()) { // 넓적다리, 종아리, 발마디
      const x = s * 0.225, Z = z + fwd * 0.55, e = z + fwd;
      tripods[(i + (s > 0)) % 2].push(rod([[s * 0.09, 0.058, z], [s * 0.165, 0.074, z + fwd * 0.25], [x, 0.082, Z]], t => 0.013 + 0.011 * sin(PI * t), black, 9), rod([[x, 0.082, Z], [s * 0.255, 0.045, (Z + e) / 2], [s * 0.272, 0.014, e]], t => 0.011 - 0.003 * t, black, 8), rod([[s * 0.272, 0.014, e], [s * 0.293, 0.007, e + fwd * 0.12], [s * 0.318, 0.006, e + fwd * 0.22]], t => 0.0075 + 0.002 * sin(t * PI * 5), 0x2c1c14, 7));
    }
  }
  const horn = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: T.DoubleSide }); mesh(root, mergeGeometries(body), horn);
  const legs = tripods.map(g => mesh(root, mergeGeometries(g), horn)), feelers = mesh(root, mergeGeometries(feel).translate(0, -0.088, 0.29), horn); feelers.position.set(0, 0.088, -0.29); // 세 발씩 번갈아 딛는다
  // 딱지날개의 잔 점각: 가까이서만 보인다
  const g = board(512, 512), r = random(5); g.fillStyle = '#999'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) blot(g, r() * 512, r() * 512, 2 + r() * 2.5, '30,30,30', 0.55); const pits = picture(g); pits.wrapS = pits.wrapT = T.RepeatWrapping; pits.repeat.set(2, 1.5);
  const lacquer = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, bumpMap: pits, bumpScale: 0.5, clearcoat: 1, clearcoatRoughness: 0.09, side: T.DoubleSide }); mesh(root, mergeGeometries(gloss), lacquer);
  const veil = board(512, 256), membrane = new Path2D('M4 120C90 20 330 0 470 60C520 100 500 170 430 210C300 256 120 220 4 140Z'); veil.fillStyle = 'rgba(150,112,66,.42)'; veil.fill(membrane); veil.save(); veil.clip(membrane); veil.strokeStyle = 'rgba(60,36,16,.85)'; veil.lineWidth = 5; for (const d of ['M4 124C120 50 320 24 480 74', 'M4 128C140 90 300 80 400 110', 'M60 124C180 140 300 160 400 216', 'M40 130C120 170 200 200 260 236', 'M300 84L330 150']) veil.stroke(new Path2D(d)); veil.restore(); veil.lineWidth = 4; veil.stroke(membrane);
  const veilMat = new T.MeshStandardMaterial({ map: picture(veil, true), transparent: true, depthWrite: false, side: T.DoubleSide, roughness: 0.3 }), covers = [], wings = [];
  for (const s of [-1, 1]) {
    const e = new T.SphereGeometry(1, LOW ? 72 : 110, LOW ? 44 : 72, s > 0 ? PI / 2 : -PI / 2, PI, 0, PI / 2), p = e.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), x = abs(X), y = p.getY(i), z = p.getZ(i), rim = max(0, 1 - y / 0.16) ** 2, wob = 0.012 * sin(x * 23 + z * 17);
      const spot = min(Math.hypot(x, (z + 0.70) * 1.1) - 0.20, Math.hypot(x - 0.62, z + 0.28) - 0.18, Math.hypot(x - 0.36, z - 0.30) - 0.19, Math.hypot(x - 0.76, z - 0.36) - 0.145) + wob + (plain ? 9 : 0);
      const red = C(hue[0]).lerp(C(hue[1]), 0.65 * ss(1 - y, 0.35, 1)).lerp(C(hue[2]), 0.35 * ss(y, 0.75, 1)); dark.clone().lerp(red, ss(spot, -0.014, 0.014) * ss(x, 0.006, 0.02)).lerp(ivory, 0.8 * ss(0.11 - Math.hypot(x - 0.20, z + 0.93), 0, 0.03)).toArray(col, i * 3);
      p.setXYZ(i, X * 0.216 * (1 + 0.035 * rim) - s * 0.004 * exp(-((x / 0.05) ** 2)) * y, y ** 0.92 * 0.190 - 0.010 * exp(-((x / 0.035) ** 2)) * y, 0.196 + z * 0.242 * (1 + 0.03 * rim) + 0.012 * z * z);
    }
    e.setAttribute('color', new T.Float32BufferAttribute(col, 3)); e.computeVertexNormals(); const m = mesh(root, e, lacquer); m.position.set(s * 0.002, 0.087, -0.163); covers.push(m);
    const w = mesh(root, new T.PlaneGeometry(0.52, 0.22, 10, 4).rotateX(-PI / 2).translate(0.26, 0, 0).rotateY(-PI / 2).scale(s, 1, 1), veilMat); w.castShadow = false; w.position.set(s * 0.066, 0.098, -0.12); wings.push(w);
  }
  return { covers, wings, legs, feelers };
}

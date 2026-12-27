// 낙엽버섯 세 가지: 크림빛 큰낙엽버섯, 주황 애기낙엽버섯, 분홍 앵두낙엽버섯. 바위 그늘의 낙엽 더미에서 무리 지어 난다
import * as T from 'three';
import { LOW } from '../shared.js';
import { height, clearance, rng, stand, noise, FUNGI } from '../ground.js';
import { Builder, arc } from '../boong/plants.js';
import { instanced } from '../boong/world.js';

const { sin, cos, PI, min, max, abs, exp } = Math, V = (...a) => new T.Vector3(...a), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, C = h => new T.Color(h);
/** R 갓 반지름, H 갓 높이(반지름의 배), ribs 골 수, dent 골 깊이, gills 주름살 수, stem [길이, 굵기] */
const KINDS = {
  cream: { n: 17, R: 0.25, H: [0.62, 0.20], ribs: 27, dent: 0.055, gills: 22, stem: [0.7, 0.0155], rib: C(0xb08a5c), groove: C(0x6f4a28), eye: C(0x5c3517), edge: C(0xc4a377), under: C(0xa68560), foot: C(0x3d2414), neck: C(0xa87c4e), wavy: 1, heart: 0.40 },
  orange: { n: 24, R: 0.175, H: [1.12, 0.62], ribs: 15, dent: 0.105, gills: 15, stem: [0.92, 0.0088], rib: C(0xd2791a), groove: C(0x843c08), eye: C(0x7c3408), edge: C(0xda8f30), under: C(0xb89a6c), foot: C(0x0e0806), neck: C(0x4a2110), wavy: 0.25, heart: 0.30 },
  pink: { n: 9, R: 0.19, H: [0.86, 0.36], ribs: 18, dent: 0.032, gills: 16, stem: [0.8, 0.0105], rib: C(0xb0495c), groove: C(0x842a3c), eye: C(0x5e0c1c), edge: C(0xc87484), under: C(0xc0a29c), foot: C(0x2e100b), neck: C(0xa04c3e), wavy: 0.35, heart: 0.46, dust: true },
};
function model(k, open, seed, fine) {
  const b = new Builder(), r = rng(seed), R = k.R * mix(0.72, 1.12, open) * (0.92 + 0.16 * r()), H = R * mix(k.H[0], k.H[1], open), F = mix(1.52, 1.2, open), len = k.stem[0] * mix(0.86, 1.12, r()), ph = r() * 9, m = k.gills * (fine ? 8 : 4), c = new T.Color();
  const line = arc(V(0, -0.06, 0), r() * 6.3, 0.10 + 0.16 * r(), -0.16 - 0.2 * r(), len, fine ? 12 : 6); line.forEach((p, i) => { const t = i / (line.length - 1); p.x += 0.012 * sin(t * 7 + ph) * t; p.z += 0.012 * cos(t * 6 + ph) * t; });
  b.tube(line, t => k.stem[1] * (1.12 - 0.3 * t + 0.5 * exp(-t * 22)), fine ? 9 : 5, t => c.copy(k.foot).lerp(k.neck, step(0.35, 1, t) ** 1.5).multiplyScalar(0.9 + 0.2 * sin(t * 40 + ph) ** 2).toArray(), [0, 0.2, 0.05, 0.42]);
  const top = line.at(-1), axis = top.clone().sub(line.at(-3)).normalize().lerp(V((r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9).normalize(), 0.55).normalize(), turn = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis);
  const pleat = a => { const q = k.ribs * (a + 0.05 * sin(3 * a + ph) + 0.03 * sin(5 * a + ph * 2)) / 2; return abs(sin(q)) ** 0.6; }, wave = a => k.wavy * (0.55 * sin(2 * a + ph) + 0.45 * sin(5 * a + ph * 3) + 0.25 * sin(9 * a + ph));
  // 갓 겉면. 골은 가장자리로 갈수록 깊고, 한가운데는 살짝 꺼진다
  const cap = (t, a) => { const f = t * F, p = pleat(a), d = k.dent * t ** 1.25 * (p - 1) * (0.55 + 0.9 * noise(cos(a) * 7 + seed, sin(a) * 7)), rr = R * (sin(f) / sin(F) * (1 + 0.035 * wave(a) * t) + d * mix(0.9, 0.35, open)), y = H * (cos(f) - cos(F)) / (1 - cos(F)) + R * (d * mix(0.35, 0.8, open) - 0.05 * exp(-t * t * 90) + 0.06 * wave(a) * t ** 3 - 0.05 * p * step(0.9, 1, t) + 0.09 * open * t ** 7); return [rr, y]; };
  const place = (rr, y, a) => V(cos(a) * rr, y - H + 0.012, sin(a) * rr).applyQuaternion(turn).add(top);
  function skin(f, rows, flip, color, part) {
    const T_ = i => 0.004 + 0.996 * (i / rows) ** 0.85, A = j => (flip ? -j : j) / m * 2 * PI, P = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: m }, (_, j) => { const [q, y] = f(T_(i), A(j)); return place(q, y, A(j)); })), u = V(), v = V();
    // 법선은 이웃한 점의 차이로 구한다(표면 식을 꼭짓점마다 한 번만 계산)
    b.grid(P.map((row, i) => Array.from({ length: m + 1 }, (_, j) => { const n = V().crossVectors(u.subVectors(row[(j + 1) % m], row[(j + m - 1) % m]), v.subVectors(P[min(rows, i + 1)][j % m], P[max(0, i - 1)][j % m])).normalize(); return b.vert(row[j % m], n, 0.5, 0.5, color(T_(i), A(j)).toArray(), part); })));
  }
  skin(cap, fine ? 18 : 7, true, (t, a) => { const p = pleat(a), s = noise(cos(a) * t * 9 + seed, sin(a) * t * 9 + 5);
    c.copy(k.groove).lerp(k.rib, mix(1, step(0.15, 0.8, p), step(0.08, 0.5, t))).lerp(k.edge, 0.65 * step(0.55, 1, t) * p).lerp(k.eye, 0.95 * (1 - step(0.05, k.heart + 0.08 * s, t)));
    const fiber = noise(a * 60 + seed, t * 4), stain = step(0.62, 0.8, noise(cos(a) * t * 4 + seed * 2, sin(a) * t * 4 + 9)); c.lerp(k.eye, 0.35 * stain * k.wavy); if (k.dust && t > 0.15 && noise(cos(a) * t * 34 + seed, sin(a) * t * 34) > 0.86) c.lerp(k.under, 0.7); return c.multiplyScalar((0.80 + 0.26 * s) * (0.86 + 0.28 * fiber)); }, [0, 0.55, 0.42, 0.66]);
  // 밑면: 성긴 주름살. 하나 걸러 하나는 가장자리에만 있는 짧은 살
  const ridge = a => abs(cos(k.gills * a / 2)) ** 7, half = a => 0.5 + 0.5 * cos(k.gills * a / 2 * (k.gills % 2 ? 2 : 1));
  const under = (t, a) => { const [q, y] = cap(t, a), g = ridge(a) * mix(step(0.45, 0.65, t), 1, half(a) > 0.5 ? 1 : 0.25); return [q * 0.995, y - R * 0.035 * step(1, 0.8, t) - g * R * 0.19 * (1 - t) ** 0.6 * 1.3 * step(0.0, 0.12, t)]; };
  skin(under, fine ? 12 : 5, false, (t, a) => c.copy(k.under).multiplyScalar(mix(0.62, 1, ridge(a)) * mix(0.7, 1, step(0, 0.35, t))), [0, 0.35, 0.4, 0.75]);
  return b.build();
}
/** 무리마다 자리를 고른다: [x, z, 크기, 돌린 각] */
export function spots() {
  return FUNGI.map((o, i) => { const r = rng(700 + i * 13), k = KINDS[o.kind], n = o.n ?? k.n, out = []; let clump = null;
    for (let t = 0; t < 500 && out.length < n; t++) {
      if (!clump || r() < (o.kind === 'cream' ? 0.3 : 0.45)) { const a = r() * 6.283, d = o.r * Math.sqrt(r()) * 0.95; clump = [o.x + cos(a) * d, o.z + sin(a) * d]; }
      const a = r() * 6.283, d = 0.12 + 0.34 * r(), x = clump[0] + cos(a) * d, z = clump[1] + sin(a) * d, s = 0.62 + 0.5 * r() ** 0.8;
      if (Math.hypot(x - o.x, z - o.z) > o.r * 1.1 || clearance(x, z) < 0.03 || stand(x, z) > height(x, z) || height(x, z) < -0.3 || out.some(q => Math.hypot(q[0] - x, q[1] - z) < k.R * (q[2] + s) * 0.78)) continue; out.push([x, z, s, r() * 6.283]);
    } return { ...o, list: out }; });
}
export function fungi(scene, mat, leafGeos, leafMat) {
  leafMat.color.setRGB(0.25, 0.29, 0.34); // 젖어 삭은 낙엽
  const all = spots(), O = new T.Object3D(), put = (x, y, z, s, yaw, tx = 0, tz = 0) => { O.position.set(x, y, z); O.rotation.set(tx, yaw, tz); O.scale.setScalar(s); O.updateMatrix(); return O.matrix.clone(); }, V5 = LOW ? 3 : 5;
  for (const kind in KINDS) {
    const mats = Array.from({ length: V5 }, () => []); let i = 0; for (const o of all) if (o.kind === kind) for (const [x, z, s, yaw] of o.list) mats[i++ % V5].push(put(x, height(x, z), z, s, yaw));
    mats.forEach((q, v) => q.length && instanced(scene, model(KINDS[kind], v / (V5 - 1), 40 + v * 17 + KINDS[kind].ribs, !LOW), mat, q, { tint: (c, j) => c.setScalar(0.88 + 0.2 * noise(j * 3.7 + v, 2.2)) }));
  }
  const r = rng(977), beds = leafGeos.map(() => []); for (const o of all) for (let i = 0; i < (LOW ? 7 : 15) * o.r; i++) { const a = r() * 6.283, d = o.r * 1.15 * Math.sqrt(r()), x = o.x + cos(a) * d, z = o.z + sin(a) * d; if (clearance(x, z) > 0.05 && height(x, z) > -0.35) beds[i % beds.length].push(put(x, stand(x, z) + 0.02 + 0.03 * r(), z, 0.3 + 0.35 * r(), r() * 6.283, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5)); }
  beds.forEach((q, i) => q.length && instanced(scene, leafGeos[i], leafMat, q, { tint: (c, j) => c.setRGB(0.62, 0.44, 0.32).multiplyScalar(0.55 + 0.5 * noise(j * 5.1, i + 0.5)) }));
}

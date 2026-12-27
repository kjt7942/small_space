// 정원의 땅. 화면 코드와 떨어진 순수 계산이라 Node에서도 돈다.
// 길이 1 = 개미 몸길이. +x 오른쪽, +z 보는 사람 쪽, 담벼락은 z = WALL_Z.
export const WALL_Z = -15, BOUND = { x: 17, z0: -13.5, z1: 12 }, WATER_Y = -0.5;

export const PATH = [[-3, 14], [-1.5, 9.5], [1, 6], [0.4, 2], [2.6, -1.5], [6, -4], [9, -8], [9.5, -14]];
export const TRAIL = [[0.6, 3.2], [-3.4, 1.8], [-7, 1.2], [-11, 2.6], [-17, 1.5]]; // 다리를 건너는 샛길
export const BROOK = [[-9, -16], [-8, -10], [-4.8, -6], [-6.2, -1.5], [-7, 3], [-5.6, 7], [-8.5, 11.5], [-9, 17]];
export const WELL = { x: 4.4, z: -5.2, r: 1.15 };
export const LAMP = { x: 11.5, z: -13, r: 0.9 };
export const TOY = { x: 5.1, z: -11, r: 2.5, yaw: 0.95 }; // 누군가 두고 간 장난감 차
export const BUTTON = { x: -2.7, z: 4.3, r: 0.85 };
export const BRIDGE = { x: -6.75, z: 1.25, half: 2.3, width: 0.42, y: 0.42 }; // x축과 나란한 나뭇가지
// 큰 돌. s = 반지름쯤, h = 땅 위 높이 비율
export const ROCKS = [
  { x: -1.9, z: -3.4, s: 1.9, r: 1.8, yaw: 0.4, id: 0 }, { x: 5.2, z: 3.8, s: 1.5, r: 1.4, yaw: 2.1, id: 1 },
  { x: -10.8, z: -3.6, s: 2.4, r: 2.3, yaw: 1.2, id: 2 }, { x: 12.2, z: -2.2, s: 2.2, r: 2.1, yaw: 4.0, id: 3 },
  { x: -3.6, z: 6.4, s: 0.9, r: 0.8, yaw: 5.1, id: 1 }, { x: 9.6, z: 7.6, s: 1.8, r: 1.7, yaw: 3.3, id: 0 },
  { x: -12.5, z: 8.2, s: 1.7, r: 1.6, yaw: 0.9, id: 3 }, { x: 0.6, z: -10.2, s: 2.1, r: 2.0, yaw: 2.8, id: 2 },
];

const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
export const fbm = (x, y, n = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < n; i++, a /= 2, f *= 2.03) s += a * noise(x * f + i * 17.3, y * f - i * 9.1); return s; };
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 씨앗이 고정된 난수. 모든 배치는 이것만 쓴다(새로 열어도 같은 정원) */
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 꺾은선을 캣멀롬으로 잘게 나눠 둔다
function curve(p, n = 14) {
  const out = [], at = i => p[Math.min(p.length - 1, Math.max(0, i))];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  return [...out, p.at(-1)];
}
export const lines = { path: curve(PATH), trail: curve(TRAIL), brook: curve(BROOK) };
const flat = new Map(); // 선분마다 시작점, 방향, 1/길이²
function flatten(line) { const f = new Float64Array(line.length * 5 - 5); for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az; f.set([ax, az, dx, dz, dx * dx + dz * dz], i * 5 - 5); } flat.set(line, f); return f; }
export function lineDist(line, x, z) {
  const f = flat.get(line) ?? flatten(line); let m = 1e9;
  for (let i = 0; i < f.length; i += 5) {
    const px = x - f[i], pz = z - f[i + 1], dx = f[i + 2], dz = f[i + 3]; let t = (px * dx + pz * dz) / f[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const u = px - dx * t, v = pz - dz * t, d = u * u + v * v; if (d < m) m = d;
  }
  return Math.sqrt(m);
}
// 같은 자리를 높이, 길, 이끼가 잇따라 물으므로 마지막 답을 기억한다
const last = fn => { let a = NaN, b = NaN, r = 0; return (x, z) => { if (x !== a || z !== b) { r = fn(x, z); a = x; b = z; } return r; }; };
const edge = last((x, z) => (fbm(x * 0.9 + 40, z * 0.9, 3) - 0.44) * 1.5);
/** 0..1. 1이면 맨흙 길 한가운데 */
export const pathMask = last((x, z) => Math.max(1 - smooth(0.45, 1.35, lineDist(lines.path, x, z) + edge(x, z)), 0.9 * (1 - smooth(0.2, 0.95, lineDist(lines.trail, x, z) + edge(x, z)))));
/** 0..1. 1이면 물길 한가운데 */
export const brookMask = last((x, z) => 1 - smooth(0.35, 2.1, lineDist(lines.brook, x, z) + edge(x, z) * 0.7));
export function height(x, z) {
  const p = pathMask(x, z), b = brookMask(x, z);
  let h = (fbm(x * 0.16 + 5, z * 0.16 + 9, 3) - 0.42) * 3.2 + (fbm(x * 0.7, z * 0.7, 3) - 0.44) * 0.7;
  h += 0.9 * smooth(-9, -15, z) + 0.05;
  h = Math.max(h, -0.12);
  h = h * (1 - 0.62 * p) - 0.1 * p;
  const w = 1 - smooth(WELL.r, WELL.r + 1.6, Math.hypot(x - WELL.x, z - WELL.z)); h = h * (1 - w) + 0.18 * w;
  const c = 1 - smooth(TOY.r * 0.95, TOY.r + 1.4, Math.hypot(x - TOY.x, z - TOY.z)); h = h * (1 - c) + 0.35 * c; // 장난감 차가 선 평평한 자리
  return h * (1 - b) + (-1.05 + 0.18 * noise(x * 2.3, z * 2.3)) * b;
}
export function normal(x, z, e = 0.06) {
  const a = height(x - e, z) - height(x + e, z), b = height(x, z - e) - height(x, z + e), l = Math.hypot(a, 2 * e, b);
  return [a / l, 2 * e / l, b / l];
}
// 샛길의 디딤돌: 결 따라 쪼개진 판석. n = 모서리 수, up = 땅 위로 드러난 두께
export const SLABS = [{ x: -9.66, z: 2.02, r: 0.6, n: 7, seed: 3, up: 0.085 }, { x: -10.86, z: 2.42, r: 0.47, n: 6, seed: 11, up: 0.07 }].map(o => {
  const q = rng(o.seed * 97), rim = Array.from({ length: 12 }, (_, i) => height(o.x + 0.8 * o.r * Math.cos(i * 0.5236), o.z + 0.8 * o.r * Math.sin(i * 0.5236))), y = (height(o.x, o.z) + 2 * Math.max(...rim)) / 3, turn = q() * 6; return { ...o, y, tilt: [(q() - 0.5) * 0.07, (q() - 0.5) * 0.07], cut: Array.from({ length: o.n }, (_, i) => { const a = turn + (i + 0.6 * (q() - 0.5)) * 6.283 / o.n; return [Math.cos(a), Math.sin(a), o.r * (0.8 + 0.3 * q())]; }) };
});
/** 판석 가장자리에서 안쪽으로 들어온 거리(밖이면 음수) */
export function slabIn(o, x, z) { const u = x - o.x, v = z - o.z; let s = 0; for (const [a, b, d] of o.cut) s += Math.exp(-(d - a * u - b * v) * 22); return -Math.log(s) / 22 + (fbm(x * 5 + o.seed, z * 5, 3) - 0.44) * 0.09 + (noise(x * 31, z * 31) - 0.5) * 0.008; }
/** 판석 윗면의 높이. 얇은 켜가 계단처럼 떨어져 나가고 모서리는 닳아 둥글다 */
export function slabY(o, x, z, d = slabIn(o, x, z)) {
  const u = x - o.x, v = z - o.z, f = 1.2 + (u * o.cut[0][0] + v * o.cut[0][1]) / o.r * 1.5 + (Math.abs(noise(x * 2.3 + o.seed, z * 2.3) - 0.5) * 2 + 0.6 * Math.abs(noise(x * 6.1, z * 6.1) - 0.5)) * 1.3, k = Math.floor(f), step = k + smooth(0.82, 1, f - k), worn = 1 - smooth(0, 0.075, d);
  return o.y + o.up + o.tilt[0] * u + o.tilt[1] * v + (step - 1.5) * 0.010 + (fbm(x * 6, z * 6, 5) - 0.46) * 0.042 - 0.045 * worn * worn;
}
/** 발이 닿는 높이: 땅이나 디딤돌 */
export function stand(x, z) { let y = height(x, z); for (const o of SLABS) if (Math.hypot(x - o.x, z - o.z) < o.r * 1.3) { const d = slabIn(o, x, z); if (d > 0) y = Math.max(y, slabY(o, x, z, d)); } return y; }
/** 큰 것(돌, 우물, 가로등, 장난감 차)에서 떨어진 거리. 음수면 그 안 */
export function clearance(x, z) {
  let m = Math.min(Math.hypot(x - WELL.x, z - WELL.z) - WELL.r, Math.hypot(x - LAMP.x, z - LAMP.z) - LAMP.r, Math.hypot(x - TOY.x, z - TOY.z) - TOY.r, Math.hypot(x - BUTTON.x, z - BUTTON.z) - BUTTON.r, z - WALL_Z);
  for (const o of ROCKS) m = Math.min(m, Math.hypot(x - o.x, z - o.z) - o.r);
  return m;
}
// 낙엽버섯 무리: 해를 등진 바위 앞(+z)과 디딤돌 곁. 여기는 이끼가 성기고 낙엽이 쌓인다
const by = (i, deg, kind, r, n) => { const o = ROCKS[i], a = deg * Math.PI / 180, d = o.r + r * 0.62; return { x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, r, kind, n }; };
export const FUNGI = [by(0, 78, 'orange', 0.95, 28), by(1, 100, 'pink', 0.6), by(2, 62, 'cream', 1.0, 21), by(3, 118, 'orange', 0.85), by(4, 50, 'pink', 0.55), by(5, 112, 'cream', 0.9), by(6, 40, 'orange', 0.8), by(7, 88, 'cream', 0.9), { x: -11.2, z: 3.6, r: 0.42, kind: 'pink', n: 5 }];
const litter = (x, z) => { let m = 1; for (const o of FUNGI) { const d = Math.hypot(x - o.x, z - o.z); if (d < o.r * 1.5) m = Math.min(m, 0.05 + 0.95 * smooth(o.r * 0.8, o.r * 1.5, d)); } return m; };
/** 이끼가 얼마나 빽빽한지 0..1 */
export const mossMask = (x, z) => litter(x, z) * (1 - smooth(0.08, 0.5, pathMask(x, z))) * (1 - smooth(0.45, 0.8, brookMask(x, z))) * smooth(-0.05, 0.25, clearance(x, z)) * smooth(0.2, 0.36, fbm(x * 0.45 + 80, z * 0.45 + 3, 3) + 0.08);
export const CAPS = { cream: { n: 17, R: 0.25 }, orange: { n: 24, R: 0.175 }, pink: { n: 9, R: 0.19 } }; // 무리의 버섯 수, 갓 반지름
/** 버섯 하나하나의 자리. 무리마다 list = [x, z, 크기, 돌린 각] */
export const STEMS = FUNGI.map((o, i) => { const r = rng(700 + i * 13), k = CAPS[o.kind], n = o.n ?? k.n, out = []; let clump = null;
  for (let t = 0; t < 500 && out.length < n; t++) {
    if (!clump || r() < (o.kind === 'cream' ? 0.3 : 0.45)) { const a = r() * 6.283, d = o.r * Math.sqrt(r()) * 0.95; clump = [o.x + Math.cos(a) * d, o.z + Math.sin(a) * d]; }
    const a = r() * 6.283, d = 0.12 + 0.34 * r(), x = clump[0] + Math.cos(a) * d, z = clump[1] + Math.sin(a) * d, s = 0.62 + 0.5 * r() ** 0.8;
    if (Math.hypot(x - o.x, z - o.z) > o.r * 1.1 || clearance(x, z) < 0.03 || stand(x, z) > height(x, z) || height(x, z) < -0.3 || out.some(q => Math.hypot(q[0] - x, q[1] - z) < k.R * (q[2] + s) * 0.78)) continue; out.push([x, z, s, r() * 6.283]);
  } return { ...o, list: out }; });
/** 가장 가까운 버섯 자루까지의 거리(무리에서 멀면 9) */
export function stemDist(x, z) { let m = 9; for (const o of STEMS) if (Math.abs(x - o.x) < o.r + 1 && Math.abs(z - o.z) < o.r + 1) for (const q of o.list) m = Math.min(m, Math.hypot(x - q[0], z - q[1])); return m; }
export const onBridge = (x, z) => Math.abs(x - BRIDGE.x) < BRIDGE.half && Math.abs(z - BRIDGE.z) < BRIDGE.width;
export const TRUNK = { x: -14, z: -11, r: 2.7 }; // 담 밑 큰 나무
/** 개미가 갈 수 있는가: 바위, 이끼, 물 위까지. 가로등과 나무, 우물 속, 버섯 자루만 피한다 */
export const reachable = (x, z) => x > -BOUND.x && x < BOUND.x && z > BOUND.z0 && z < BOUND.z1 && Math.hypot(x - WELL.x, z - WELL.z) > WELL.r + 0.4 && Math.hypot(x - LAMP.x, z - LAMP.z) > LAMP.r + 0.35 && Math.hypot(x - TRUNK.x, z - TRUNK.z) > TRUNK.r && stemDist(x, z) > 0.62;
/** 개울 가운데의 x와 흐르는 방향 [x, dx, dz] */
export function stream(z) { const L = lines.brook; let i = 1; while (i < L.length - 1 && L[i][1] < z) i++; const [ax, az] = L[i - 1], dx = L[i][0] - ax, dz = L[i][1] - az, l = Math.hypot(dx, dz); return [ax + dx * (z - az) / dz, dx / l, dz / l]; }
/** 땅으로만 다니는 이웃이 설 수 있는가. 자루에서는 머리가 닿지 않을 만큼(0.62)만 떨어지면 된다 */
export const walkable = (x, z, r = 0.35) => x > -BOUND.x && x < BOUND.x && z > BOUND.z0 && z < BOUND.z1 && (onBridge(x, z) || (clearance(x, z) > r && stemDist(x, z) > Math.min(r, 0.62) && height(x, z) > WATER_Y + 0.06));

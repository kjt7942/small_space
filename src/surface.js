// 걸어 다닐 수 있는 겉면의 높이: 땅, 디딤돌, 바위와 놓인 물건, 이끼 꼭대기까지. 바위와 이끼는 심을 때 채워진다.
import { stand, smooth } from './ground.js';
const S = 0.1, X0 = -17.6, Z0 = -14.8, W = 353, H = 276, hard = new Float32Array(W * H), leafy = new Float32Array(W * H);
function read(a, x, z) {
  const u = (x - X0) / S, v = (z - Z0) / S, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > W - 2 || j > H - 2) return 0;
  const s = u - i, t = v - j, k = j * W + i; return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + W] * (1 - s) + a[k + W + 1] * s) * t;
}
export const surface = (x, z) => stand(x, z) + Math.max(read(hard, x, z), read(leafy, x, z));
/** 바위처럼 단단한 것이 땅에서 솟은 높이 */
export const solid = (x, z) => read(hard, x, z);
/** 단단한 것(바위, 단추, 열매, 장난감 차)의 겉면을 위에서 눌러 찍는다. parts = [[정점 배열, 색인, 놓인 행렬 16칸], ...] */
export function stampSolid(parts) {
  const top = new Map(), put = (k, y) => { if (!(top.get(k) >= y)) top.set(k, y); };
  for (const [p, index, m] of parts) {
    const n = p.length / 3, q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; q[i * 3] = (m[0] * x + m[4] * y + m[8] * z + m[12] - X0) / S; q[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; q[i * 3 + 2] = (m[2] * x + m[6] * y + m[10] * z + m[14] - Z0) / S; }
    for (let i = 0, l = index ? index.length : n; i < l; i += 3) {
      const [a, b, c] = [0, 1, 2].map(j => 3 * (index ? index[i + j] : i + j)), ax = q[a], az = q[a + 2], bx = q[b] - ax, bz = q[b + 2] - az, cx = q[c] - ax, cz = q[c + 2] - az, d = bx * cz - bz * cx; if (Math.abs(d) < 1e-9) continue;
      for (let v = Math.max(0, Math.ceil(az + Math.min(0, bz, cz))), v1 = Math.min(H - 1, az + Math.max(0, bz, cz)); v <= v1; v++) for (let u = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx))), u1 = Math.min(W - 1, ax + Math.max(0, bx, cx)); u <= u1; u++) {
        const s = ((u - ax) * cz - (v - az) * cx) / d, t = ((v - az) * bx - (u - ax) * bz) / d; if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue; put(v * W + u, q[a + 1] + s * (q[b + 1] - q[a + 1]) + t * (q[c + 1] - q[a + 1]));
      }
    }
  }
  for (const [k, y] of top) hard[k] = Math.max(hard[k], y - stand(X0 + k % W * S, Z0 + (k / W | 0) * S));
}
/** three의 물체를 통째로 찍는다 */
export function stampMesh(root) {
  const parts = []; root.updateWorldMatrix(true, true);
  root.traverse(o => { if (!o.isMesh || o.material.transparent) return; const p = o.geometry.attributes.position, a = p.isInterleavedBufferAttribute || p.normalized || !(p.array instanceof Float32Array) ? Float32Array.from({ length: p.count * 3 }, (_, i) => p[['getX', 'getY', 'getZ'][i % 3]](i / 3 | 0)) : p.array, id = o.geometry.index?.array;
    if (!o.isInstancedMesh) return parts.push([a, id, o.matrixWorld.elements]);
    for (let i = 0; i < o.count; i++) parts.push([a, id, o.instanceMatrix.array.slice(i * 16, i * 16 + 16)]); });
  stampSolid(parts);
}
/** 이끼 한 다발. r 퍼진 반지름, h 키. 다 찍은 뒤 settle로 고르게 한다 */
export function stampMoss(x, z, r, h) {
  for (let j = Math.max(0, Math.ceil((z - r - Z0) / S)), j1 = Math.min(H - 1, (z + r - Z0) / S); j <= j1; j++) for (let i = Math.max(0, Math.ceil((x - r - X0) / S)), i1 = Math.min(W - 1, (x + r - X0) / S); i <= i1; i++) {
    const k = j * W + i, y = h * (1 - smooth(0.6, 1, Math.hypot(X0 + i * S - x, Z0 + j * S - z) / r)); if (y > leafy[k]) leafy[k] = y;
  }
}
/** 시설 터를 고른다: 둥근 자리의 이끼 높이를 지운다 */
export function mow(x, z, r) { for (let k = 0; k < W * H; k++) if (Math.hypot(X0 + k % W * S - x, Z0 + (k / W | 0) * S - z) < r) leafy[k] = 0; }
export function settle() { // 잎 사이의 틈을 메워 폭신한 언덕으로
  const t = new Float32Array(W * H); for (const [a, b, d] of [[leafy, t, 1], [t, leafy, W]]) for (let k = 2 * W + 2; k < W * H - 2 * W - 2; k++) b[k] = (a[k - 2 * d] + 2 * a[k - d] + 2 * a[k] + 2 * a[k + d] + a[k + 2 * d]) / 8;
}

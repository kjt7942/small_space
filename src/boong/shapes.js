// 붕붕의 모델들이 함께 쓰는 도구: 그림판, 격자 곡면, 관, 칠
import * as THREE from 'three';

const { PI, sin, cos, min, max } = Math;
export const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// (nu+1)×(nv+1) 격자 곡면. at(u, v)는 [x, y, z, 색, 텍스처 u, 텍스처 v]
export function surface(nu, nv, at) {
  const P = [], C = [], U = [], I = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, c, s, t] = at(i / nu, j / nv); P.push(x, y, z); C.push(c.r, c.g, c.b); U.push(s, t); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
// 뼈대 [x, y, 옆 반지름, 위 반지름]을 부드럽게 이은 관. 양 끝은 둥글게 닫는다
export function loft(keys, nu, nv, tint, bend = () => 1) {
  const n = keys.length - 1, K = (u, c) => { const f = min(u, 0.99999) * n, i = f | 0, t = f - i, k = j => keys[max(0, min(n, j))][c], [a, b, d, e] = [k(i - 1), k(i), k(i + 1), k(i + 2)]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3); };
  return surface(nu, nv, (s, v) => {
    const u = 0.5 - 0.5 * cos(PI * s), a = (v * 2 - 1) * PI, x = K(u, 0), y = K(u, 1), e = 0.002, tx = K(min(1, u + e), 0) - K(max(0, u - e), 0), ty = K(min(1, u + e), 1) - K(max(0, u - e), 1), l = Math.hypot(tx, ty) || 1;
    const end = min(1, Math.sqrt(max(0, 1 - max(0, (u - 0.88) / 0.12) ** 2))) * min(1, Math.sqrt(u / 0.03)), w = bend(u, a), h = K(u, 3) * cos(a) * end * w, X = x - (ty / l) * h, Y = y + (tx / l) * h, Z = K(u, 2) * sin(a) * end * w;
    return [X, Y, Z, tint(X, Y, Z, a), u * 5, v * 3];
  });
}

// 한 색으로 칠한다
export const dye = (g, c) => { c = new THREE.Color(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

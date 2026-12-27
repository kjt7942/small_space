// delivery_boong의 world.js 자리를 대신하는 작은 다리. 옮겨 온 모델 파일은 원본 그대로 두고, 심는 함수만 이 정원에 맞춘다.
import * as THREE from 'three';
import { U, loadTex } from '../shared.js';
import { plantMat } from './plants.js';
const atlas = {}, far = { value: 200 };
export function tex(name, srgb) { const t = new THREE.Texture(); loadTex(`tex/boong_${name}`, true, t); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
export function instanced(scene, geo, mat, mats, { cast = true, receive = true, tint } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, mats.length), c = new THREE.Color(); mats.forEach((x, i) => { m.setMatrixAt(i, x); if (tint) m.setColorAt(i, tint(c, i)); });
  m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); scene.add(m); return m;
}
/** 잎 뒤에서 비쳐 나오는 햇빛 */
export const thru = (k = 1) => `
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.25,1.1,.5) * directLight.color * saturate(dot(-geometryNormal, directLight.direction)) * RECIPROCAL_PI * ${k.toFixed(3)}`;
/** file: plants | autumn | veg | crop | kaki | bark | gourd (public/tex/boong_*.webp) */
export function skin(file, sway = 0, o = {}) { if (file) atlas[file] ??= { map: tex(`${file}.webp`, true), normalMap: tex(`${file}_n.webp`) }; return plantMat({ ...(file ? atlas[file] : {}), sway, light: thru(), uTime: U.uTime, uFar: far, ...o }); }
export function plant(scene, geos, mats, sway = 0, opts = {}, pick = i => i % geos.length) {
  const mat = skin(geos.grass ? null : geos.file ?? 'plants', sway, { soft: geos.soft });
  return geos.map((g, k) => { const ids = mats.map((_, i) => i).filter(i => pick(i) === k); return ids.length && instanced(scene, g, mat, ids.map(i => mats[i]), { ...opts, tint: opts.tint && ((c, i) => opts.tint(c, ids[i])) }); }).filter(Boolean);
}

// 모든 셰이더가 함께 읽는 값. main.js가 매 프레임 채우고, 다른 파일은 읽기만 한다.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 },
  uWind: { value: 0.35 },                              // 0..1 바람 세기
  uWet: { value: 0.25 },                               // 0..1 젖음(비가 오면 1)
  uTint: { value: new THREE.Vector3(1, 1, 1) },         // 계절마다 이끼와 풀에 곱하는 빛깔
  uSnow: { value: 0 },                                 // 0..1 서리와 눈
  uFrog: { value: new THREE.Vector4(0, -99, 0, 1) },   // xyz 청개구리 발밑, w 이끼가 눌리는 반지름
  uSnail: { value: [0, 1, 2].map(() => new THREE.Vector3(0, -99, 0)) }, // 달팽이의 꼬리, 몸통, 머리 밑
  uTouch: { value: new THREE.Vector4(0, 0, 0, 0) },    // xyz 손끝이 스친 자리, w 세기 0..1
  uSunDir: { value: new THREE.Vector3(-0.5, 0.6, -0.6).normalize() }, // 땅에서 해 쪽으로
  uSunColor: { value: new THREE.Color(1, 0.9, 0.7) },  // 세기를 곱한 값
};
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
export const params = q;
export const LOW = q.get('q') === 'low' || (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches);
/** 폰에서는 public/m 의 가벼운 파일을 받는다(tools/light_tex.py, light_mdl.mjs) */
export const asset = p => (LOW ? 'm/' : '') + p;
/** 그림 파일을 다른 스레드에서 풀어 텍스처로 만든다(그냥 올리면 첫 프레임이 그만큼 멈춘다). flip은 여기서 끝나므로 나중에 flipY를 바꿔도 소용없다 */
export function loadTex(url, flip = true, t = new THREE.Texture()) {
  t.flipY = false;
  if (LOW) t.onUpdate = () => { t.onUpdate = null; t.image.close?.(); }; // 그래픽 카드에 올렸으면 메모리에서 비운다
  return fetch(asset(url)).then(r => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.blob(); })
    .then(b => createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    .then(i => { t.image = i; t.needsUpdate = true; return t; });
}

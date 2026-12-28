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
const web = typeof document !== 'undefined', kept = k => { try { return localStorage.getItem(k); } catch { return null; } }; // 저장소를 막아 둔 브라우저는 null
/** 그래픽카드 이름으로 고르는 처음 화질. 틀려도 main.js가 실제 프레임을 재서 한 단계씩 낮춘다 */
export function tierOf(name) {
  if (/swiftshader|llvmpipe|basic render|\bU?HD Graphics|mali|adreno|powervr/i.test(name)) return 'min';
  if (/iris|intel(?!.*arc\(tm\) [ab]\d).*graphics|radeon.*(vega \d+ graphics|\(tm\) graphics|\b\d{3}m\b)|geforce mx/i.test(name)) return 'mid';
  return 'high';
}
function card() {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }); if (!gl) return 'high';
  const e = gl.getExtension('WEBGL_debug_renderer_info'), name = gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER); gl.getExtension('WEBGL_lose_context')?.loseContext(); return tierOf(name);
}
const touch = web && matchMedia('(pointer:coarse)').matches, asked = q.get('q') ?? (web ? kept('small_space_q') : null);
/** 사람이 화질을 고른 적이 없다. 이때만 스스로 낮춘다 */
export const AUTO = web && !asked;
const tier = asked ?? (web ? kept('small_space_auto') ?? (touch ? 'low' : card()) : 'high');
/** 가벼운 화질: 폰 모드에서 후처리와 이끼 그림자까지 뺀다. 내장그래픽과 보급형 폰용 */
export const MIN = tier === 'min';
/** 폰 모드: 작은 그림과 가벼운 모델 */
export const LOW = MIN || tier === 'low' || touch;
/** PC 중간 화질: 그림과 촘촘함은 그대로 두고 그림자, 먼 모델, 후처리를 줄인다 */
export const MID = !LOW && tier === 'mid';
/** 폰 모드와 중간 화질이 함께 줄이는 것 */
export const LITE = LOW || MID;
export const TIER = MIN ? 'min' : LOW ? 'low' : MID ? 'mid' : 'high';
/** 다음에 열 때 쓸 한 단계 낮은 화질을 적어 둔다. 더 낮출 수 없거나 적지 못하면 false(다시 열기를 되풀이하지 않게) */
export function lower() { const v = { high: 'mid', mid: 'min', low: 'min' }[TIER]; if (!AUTO || !v) return false; try { localStorage.setItem('small_space_auto', v); return true; } catch { return false; } }
/** 모델은 처음에 한 번 만들므로 화질을 바꾸면 다시 연다. 있던 자리는 main.js가 적어 둔다 */
export function setQuality(v) { localStorage.setItem('small_space_q', v); const u = new URL(location.href); u.searchParams.delete('q'); location.replace(u); }
/** 폰에서는 public/m 의 가벼운 파일을 받는다(tools/light_tex.py, light_mdl.mjs) */
export const asset = p => (LOW ? 'm/' : '') + p;
// 순서대로 짓느라 늦게 부르던 파일을 미리 받는다. 하늘빛 지도가 가장 먼저다(모든 셰이더가 기다린다)
if (web) for (const [i, u] of [asset('tex/env.hdr'), 'mdl/moss.glb', LOW ? 'mdl/ant_small.glb' : 'mdl/ant.glb', asset('mdl/rocks.glb'), 'mdl/moss_scans.glb'].entries()) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', fetchPriority: i < 3 ? 'high' : 'auto', href: u }));
let done = 0;
/** 여는 동안의 진행 막대. 모두 합쳐 100 */
export function tick(n) { done = Math.min(100, done + n); const b = document.getElementById('bar'); if (b) { b.firstElementChild.style.width = done + '%'; b.setAttribute('aria-valuenow', Math.round(done)); } }
/** 그림 파일을 다른 스레드에서 풀어 텍스처로 만든다(그냥 올리면 첫 프레임이 그만큼 멈춘다). flip은 여기서 끝나므로 나중에 flipY를 바꿔도 소용없다 */
export function loadTex(url, flip = true, t = new THREE.Texture()) {
  t.flipY = false;
  if (LOW) t.onUpdate = () => { t.onUpdate = null; t.image.close?.(); }; // 그래픽 카드에 올렸으면 메모리에서 비운다
  return fetch(asset(url)).then(r => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.blob(); })
    .then(b => createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    .then(i => { t.image = i; t.needsUpdate = true; return t; });
}

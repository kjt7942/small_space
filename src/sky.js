// 하루의 빛. 해(또는 달)는 나뭇잎 무늬를 비추는 스포트라이트 하나다. 무늬는 매 프레임 조금씩 흔들린다.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, LOW, MIN, LITE } from './shared.js';
import { rng, LAMP } from './ground.js';

const C = (r, g, b) => new THREE.Color(r, g, b);
// 시각, 방위(도: 0 = 담 쪽 정면, 음수 = 왼쪽), 높이(도), 빛, 환경빛, 하늘빛, 먼 공기, 빛줄기, 노출, 가로등
const DAY = [
  [0, -28, 48, C(.42, .62, 1.0), .08, C(.05, .09, .18), C(.006, .010, .022), .05, 1.25, 1],
  [5.2, -40, 34, C(.24, .32, .50), .05, C(.06, .09, .17), C(.014, .022, .04), .08, 1.2, 1],
  [6.6, -58, 17, C(3.6, 2.3, 1.45), .22, C(.16, .19, .27), C(.12, .115, .11), .30, 1.05, .15],
  [8.5, -48, 32, C(11.5, 8.9, 5.8), .30, C(.12, .17, .20), C(.12, .14, .10), .26, .98, 0],
  [12.5, -22, 56, C(12.5, 11.0, 8.6), .36, C(.13, .18, .18), C(.15, .19, .13), .13, .92, 0],
  [15.5, 30, 38, C(11.5, 8.8, 5.6), .30, C(.12, .15, .17), C(.18, .17, .11), .20, .96, 0],
  [17.4, 52, 16, C(8.6, 4.9, 2.3), .24, C(.13, .12, .18), C(.10, .065, .045), .15, 1.05, .25],
  [18.7, 40, 24, C(.55, .50, .66), .08, C(.09, .10, .19), C(.03, .03, .05), .10, 1.2, 1],
  [20.5, -28, 48, C(.42, .62, 1.0), .08, C(.05, .09, .18), C(.006, .010, .022), .05, 1.25, 1],
  [24, -28, 48, C(.42, .62, 1.0), .08, C(.05, .09, .18), C(.006, .010, .022), .05, 1.25, 1],
];
function leaves() { // 나뭇잎 틈의 빛은 해 모양의 둥근 얼룩이 겹친 것이다
  const c = document.createElement('canvas'), n = c.width = c.height = 1024, g = c.getContext('2d'), r = rng(77); g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 1500; i++) {
    const gap = r() ** 2, x = r() * n, y = r() * n, s = 9 + gap * 62, k = 0.10 + r() * 0.34;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -90 || x + ox > n + 90 || y + oy < -90 || y + oy > n + 90) continue;
      const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); f.addColorStop(0, `rgba(255,255,255,${k})`); f.addColorStop(0.62, `rgba(255,255,255,${k * 0.85})`); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(x + ox - s, y + oy - s, 2 * s, 2 * s); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function createSky({ scene, renderer }, post) {
  const sun = new THREE.SpotLight(0xffffff, 1, 0, 0.40, 0.12, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(MIN ? 1024 : LITE ? 2048 : 4096); sun.shadow.camera.near = 25; sun.shadow.camera.far = 100; sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0002; sun.shadow.radius = 2.2;
  sun.target.position.set(0, 0, -1); scene.add(sun, sun.target);
  const sky = new THREE.HemisphereLight(0xffffff, 0x1a1408, 1); scene.add(sky);
  const lamp = new THREE.SpotLight(0xffc896, 0, 0, 0.5, 0.85, 0); lamp.position.set(LAMP.x - 1.2, 26, LAMP.z + 1.5); lamp.target.position.set(LAMP.x - 7, 0, LAMP.z + 7.5); lamp.castShadow = true; lamp.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048); lamp.shadow.camera.near = 8; lamp.shadow.camera.far = 60; lamp.shadow.radius = 4; lamp.shadow.normalBias = 0.03; scene.add(lamp, lamp.target);
  for (const l of [sun, sky, lamp]) l.layers.enable(2); // 물과 이슬 층에서 빛이 빠지면 three가 프레임마다 모든 재질을 다시 검사한다
  const gobo = new THREE.WebGLRenderTarget(LOW ? 256 : 512, LOW ? 256 : 512, { type: THREE.HalfFloatType, depthBuffer: false }), sway = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: leaves() }, time: U.uTime, wind: U.uWind, open: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float time,wind,open; void main(){ vec2 a=vec2(sin(time*.31)+.5*sin(time*.83),cos(time*.27)+.4*sin(time*.71))*.006*(.4+wind), b=vec2(cos(time*.43+1.),sin(time*.37+2.))*.009*(.4+wind);
      float k=texture2D(t,vUv*1.15+a).r*texture2D(t,vUv.yx*.8+b+.37).r*2.6; k=smoothstep(.16,.62,k); k=mix(k,.6,open); gl_FragColor=vec4(vec3(.03+.97*k),1.); }` });
  sun.map = gobo.texture; post.S.tG.value = gobo.texture; const quad = new FullScreenQuad(sway); renderer.setRenderTarget(gobo); renderer.compile(new THREE.Mesh(new THREE.PlaneGeometry(), sway), new THREE.Camera()); renderer.setRenderTarget(null); // 미리 맡겨 첫 update가 기다리지 않게
  const col = C(0, 0, 0), h1 = C(0, 0, 0), d = new THREE.Vector3(), s = { night: 0, lamp: 0, beam: 0 };
  function update(hour, rain, dt) {
    hour = ((hour % 24) + 24) % 24; let i = 0; while (DAY[i + 1][0] <= hour) i++; const a = DAY[i], b = DAY[i + 1], k = (hour - a[0]) / (b[0] - a[0]), m = j => a[j] + (b[j] - a[j]) * k, dim = 1 - 0.72 * rain;
    const az = m(1) * Math.PI / 180, el = m(2) * Math.PI / 180; d.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    sun.position.copy(sun.target.position).addScaledVector(d, 58); col.lerpColors(a[3], b[3], k).multiplyScalar(dim); sun.color.copy(col); U.uSunDir.value.copy(d); U.uSunColor.value.copy(col);
    scene.environmentIntensity = m(4) * (1 - 0.15 * rain); sky.color.lerpColors(a[5], b[5], k).multiplyScalar(6); sky.intensity = 1; sky.groundColor.setRGB(.05, .04, .02).multiplyScalar(m(4) * 2);
    h1.lerpColors(a[6], b[6], k); post.S.haze.value.copy(h1); post.S.hazeK.value = 0.0035 + 0.012 * rain; scene.background.copy(h1).multiplyScalar(1.6);
    s.lamp = m(9); lamp.intensity = 2.4 * s.lamp; lamp.castShadow = lamp.visible = s.lamp > 0.02; s.night = 1 - THREE.MathUtils.smoothstep(m(4), 0.05, 0.2);
    post.S.beam.value.copy(col).multiplyScalar(m(7) * 0.0038 * (1 - rain * 0.7)); renderer.toneMappingExposure = m(8); sway.uniforms.open.value = rain * 0.7;
    renderer.setRenderTarget(gobo); quad.render(renderer); renderer.setRenderTarget(null);
  }
  return { update, sun, lamp, dome: sky, state: s, gobo };
}

// 공기 속에 있는 것: 햇살의 먼지, 비, 눈, 반딧불이
import * as THREE from 'three';
import { U, LOW } from './shared.js';
import * as G from './ground.js';
import { streaks, crowns } from './boong/rain.js';

const points = (n, seed, size, frag, move, extra = {}) => {
  const r = G.rng(seed), a = new Float32Array(n * 3).map(() => r()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, k: { value: 0 }, tall: { value: 900 }, col: { value: new THREE.Color() }, ...extra }, vertexShader: `uniform float uTime,k,tall; varying float vA; void main(){ vec3 s=position,w; float a=1.; ${move} vec4 p=viewMatrix*vec4(w,1.); float d=-p.z, px=${size}*tall*projectionMatrix[1][1]*.5/d; vA=a*min(1.,px*px/3.)*smoothstep(2.,5.,d); gl_PointSize=max(px,1.7); gl_Position=projectionMatrix*p; }`, fragmentShader: `uniform float k; uniform vec3 col; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=${frag}; gl_FragColor=vec4(col*a*vA*k,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 8; m.onBeforeRender = q => { m.material.uniforms.tall.value = q.getRenderTarget()?.height ?? q.domElement.height; }; return m;
};
export function createAir(scene) {
  const dust = points(LOW ? 260 : 700, 31, '.026', 'smoothstep(1.,.2,r)', 'w=vec3(-16.,.2,-13.)+vec3(32.,7.,26.)*fract(s+vec3(uTime*.0035*(s.y-.3),uTime*.004*(s.x-.35),uTime*.003*(s.z-.5)))+.35*sin(uTime*.35*(s.zxy+.4)+s*40.); a=.35+.65*pow(.5+.5*sin(uTime*(.6+s.x)+s.y*50.),2.);');
  const snow = points(LOW ? 500 : 1400, 32, '.07', 'smoothstep(1.,.35,r)', 'vec3 b=vec3(34.,13.,30.); w=vec3(-17.,0.,-15.)+mod(s*b+vec3(sin(uTime*.4+s.y*30.)*.7+uTime*.12,-uTime*(.55+s.x*.5),cos(uTime*.33+s.x*30.)*.6),b);');
  const fly = points(26, 33, '.36', '(pow(max(1.-r,0.),2.5)*.5+smoothstep(.24,.08,r)*4.)', 'float t=uTime*.16; w=vec3(-13.,.9,-10.)+vec3(26.,3.2,18.)*s+vec3(sin(t*(1.+s.y)+s.x*30.)*2.2,sin(t*1.7+s.z*20.)*.6,cos(t*(1.2+s.x)+s.y*30.)*2.); a=pow(.5+.5*sin(uTime*(.9+s.z*.6)+s.x*60.),3.);');
  scene.add(dust, snow, fly);
  // 비: delivery_boong의 빗줄기와 물보라
  const r = G.rng(8), before = scene.children.length; streaks(scene, U.uTime, LOW ? 700 : 1700, r, 0.09); const lines = scene.children[before], glow = { value: 1 }, spots = [];
  for (let i = 0; i < (LOW ? 160 : 520); i++) { const x = (r() - 0.5) * 30, z = r() * 25 - 13, h = G.height(x, z); spots.push([x, Math.max(h, G.WATER_Y) + 0.02 + G.mossMask(x, z) * 0.55, z, h < G.WATER_Y ? 1 : 0]); }
  const splash = crowns([], U.uTime, !LOW), crown = splash.make(spots); scene.add(crown);
  for (const m of [lines.material, splash.mat]) { m.uniforms.glow = glow; m.fragmentShader = 'uniform float glow;\n' + m.fragmentShader.replace(/gl_FragColor=vec4\((mix\(.*\)|c), ?(.*)\);/s, 'gl_FragColor=vec4(($1)*glow,$2);'); }
  for (const m of [lines, crown, dust, snow, fly]) m.layers.set(2); // 물보다 뒤에 그린다
  return { update(sky, rain, snowing, season) {
    const night = sky.state.night, c = U.uSunColor.value; dust.material.uniforms.col.value.copy(c).multiplyScalar(0.22).add(new THREE.Color(1, .6, .3).multiplyScalar(0.25 * sky.state.lamp)); dust.material.uniforms.k.value = 1 - rain; dust.visible = rain < 0.95;
    snow.visible = snowing > 0.01; snow.material.uniforms.k.value = snowing; snow.material.uniforms.col.value.setRGB(.5, .55, .62).multiplyScalar(0.12 + scene.environmentIntensity * 1.6);
    const f = night * (1 - rain) * (season === 'winter' ? 0 : 1); fly.visible = f > 0.01; fly.material.uniforms.k.value = f; fly.material.uniforms.col.value.setRGB(1.5, 1.9, .35);
    lines.visible = crown.visible = rain > 0.02; glow.value = (0.08 + scene.environmentIntensity * 1.5) * rain * 0.55;
  } };
}

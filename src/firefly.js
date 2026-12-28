// 반딧불이 떼. 멀리서는 부드러운 빛, 가까이서는 몸을 갖춘 벌레다. 자리와 깜박임은 셰이더와 CPU가 같은 식으로 셈한다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, rod, board, picture } from './insects.js';
import { U, LOW, MIN, LITE } from './shared.js';
import { rng } from './ground.js';

const { sin, cos, PI, min, max, abs, sqrt, exp, hypot, floor } = Math, V = THREE.Vector3, C = h => new THREE.Color(h), ss = THREE.MathUtils.smoothstep, fract = x => x - floor(x);
const LONG = .30; // 몸길이
export const FIRES = LITE ? 8 : 24; // 둘레를 비추는 빛의 수(post.js)

// ---- 몸: 머리 -z, 빛나는 배마디가 원점 ----
function body() {
  const black = C(0x15100c), brown = C(0x3a281a), red = C(0xb8371a), rim = C(0xe0793a), cream = C(0xe9e3a8), n = LITE ? 12 : 30, dull = [], lamp = [], t = new THREE.Color();
  // 배: 마디가 겹치고 끝 두 마디가 빛난다. 딱지날개 아래로 살짝 처진다
  const rings = LITE ? 16 : 44, prof = Array.from({ length: rings }, (_, i) => { const u = i / (rings - 1), seg = abs((u * 7) % 1 - .5) * 2; return new THREE.Vector2(max(.0005, .098 * sin(PI * min(1, .16 + u * .84)) ** .5 * (1 - .07 * seg ** 8)), u * .56); });
  const belly = new THREE.LatheGeometry(prof, n).rotateX(PI / 2).scale(1, .62, 1).translate(0, 0, -.44); { const p = belly.attributes.position, col = [], lit = []; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = ss(z, -.105, -.085), seg = abs(((z + .44) / .56 * 7) % 1 - .5) * 2; t.copy(brown).lerp(black, .5 + .4 * seg ** 6).lerp(cream, k); t.toArray(col, i * 3); lit.push(k * (1 - .35 * seg ** 8) + (1 - k) * .30 * ss(z, -.30, -.09)); } belly.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); belly.setAttribute('lamp', new THREE.Float32BufferAttribute(lit, 1)); }
  lamp.push(belly);
  dull.push(ball(0, .015, -.50, .098, .062, .11, (x, y) => black.clone().lerp(brown, ss(y, -.02, .06)), n));
  // 앞가슴등판: 머리를 덮는 붉은 갓, 가운데 검은 줄
  dull.push(ball(0, .035, -.645, .108, .040, .088, (x, y, z) => t.copy(red).lerp(rim, ss(hypot(x / .108, (z + .645) / .088), .72, 1)).lerp(black, ss(.030 + .012 * sin(z * 60) - abs(x), -.006, .006) * ss(y, .02, .035)).clone(), n));
  dull.push(ball(0, .002, -.705, .052, .034, .042, 0x120c0a, n * .7 | 0));
  for (const s of [-1, 1]) {
    dull.push(ball(s * .040, .004, -.722, .029, .030, .029, 0x070505, n * .7 | 0));
    dull.push(rod([[s * .020, .018, -.745], [s * .055, .045, -.82], [s * .115, .060, -.90], [s * .165, .040, -.965]], u => .0062 * (1 - .45 * u) + .0016 * abs(sin(u * 34)), 0x1d1510, LITE ? 4 : 7)); // 열한 마디 더듬이
    for (const [z, x, e, d] of [[-.60, .10, -.70, .115], [-.50, .135, -.47, .15], [-.42, .125, -.27, .155]]) dull.push(rod([[s * .045, -.03, z], [s * x, -.055, (z + e) / 2]], u => .0125 - .003 * u, 0x2a1c12, LITE ? 4 : 7), rod([[s * x, -.055, (z + e) / 2], [s * (x + .012), -.055 - d * .55, e]], u => .0088 - .003 * u, 0x20160f, LITE ? 4 : 6), rod([[s * (x + .012), -.055 - d * .55, e], [s * (x + .03), -.06 - d * .78, e + .045]], u => .0055 - .002 * u, 0x150e0a, 5)); // 날 때 늘어뜨린 다리
    // 딱지날개: 길고 나란하며 가는 골이 진다. 날 때는 비스듬히 들린다
    const e = new THREE.SphereGeometry(1, LITE ? 14 : 40, LITE ? 8 : 24, 0, PI * 2, 0, PI / 2), p = e.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rib = .5 + .5 * cos(x * 21); t.copy(black).lerp(brown, .35 * rib + .25 * ss(abs(x), .8, 1)); t.toArray(col, i * 3); p.setXYZ(i, x * .062 * (1 - .22 * max(0, z) ** 2), y * .034 + .0022 * rib * y, z * .265); }
    e.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); e.computeVertexNormals(); dull.push(e.translate(s * .055, 0, .245).rotateX(-.42).rotateY(s * .62).translate(s * .012, .055, -.555));
  }
  for (const g of dull) g.setAttribute('lamp', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  return mergeGeometries([...dull, ...lamp]);
}
function wings() {
  const g = board(512, 256), edge = new Path2D('M4 120C90 20 330 0 470 60C520 100 500 170 430 210C300 256 120 220 4 140Z'); g.fillStyle = 'rgba(120,98,70,.34)'; g.fill(edge); g.save(); g.clip(edge); g.strokeStyle = 'rgba(52,36,20,.8)'; g.lineWidth = 4;
  for (const d of ['M4 124C120 50 320 24 480 74', 'M4 128C140 90 300 80 400 110', 'M60 124C180 140 300 160 400 216', 'M40 130C120 170 200 200 260 236', 'M300 84L330 150', 'M210 92L230 146']) g.stroke(new Path2D(d)); g.restore(); g.lineWidth = 3; g.stroke(edge);
  const parts = []; for (const s of [-1, 1]) for (const ghost of [0, 1]) { const w = new THREE.PlaneGeometry(.56, .25, 6, 2).rotateX(-PI / 2).translate(.28, 0, .03).rotateY(-.22).scale(s, 1, 1); w.setAttribute('flap', new THREE.Float32BufferAttribute(Array.from({ length: w.attributes.position.count }, () => [s, ghost]).flat(), 2)); parts.push(w); }
  return [mergeGeometries(parts), picture(g, true)];
}
let kit; const parts = () => {
  if (kit) return kit; const [flat, veil] = wings();
  const coat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .25 });
  coat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lamp,glow; varying float vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp=lamp*glow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.7,1.35,.38)*vLamp;'); };
  const film = new THREE.MeshStandardMaterial({ map: veil, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .3 });
  film.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 flap; attribute float glow; uniform float uTime; varying float vFade;').replace('#include <begin_vertex>', `vec3 transformed=position; { float a=sin(uTime*43.+float(gl_InstanceID)*2.3-flap.y*.75)*.72+.28, c=cos(a), n=sin(a)*flap.x; transformed.xy=mat2(c,n,-n,c)*transformed.xy; transformed+=vec3(0.,.05,-.53); vFade=1.-.55*flap.y; }`); // 떠는 날개의 잔상
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a*=vFade;'); };
  return kit = { flat, coat, film, solid: body() };
};

/** 반딧불이 떼 하나. next는 자리를 하나씩 내어 준다. near: 몸을 갖추는 수, hue: 두 빛깔 */
export function swarm(scene, { cap, near, next, hue, seed = 5 }) {
  const at = new Float32Array(cap * 3), sd = new Float32Array(cap * 4), sq = new Float32Array(cap * 4), r = rng(seed), g = new THREE.BufferGeometry(); for (let i = 0; i < cap * 4; i++) { sd[i] = r(); sq[i] = r(); }
  const pos = new THREE.BufferAttribute(at, 3); g.setAttribute('position', pos); g.setAttribute('sd', new THREE.BufferAttribute(sd, 4)); g.setAttribute('sq', new THREE.BufferAttribute(sq, 4)); g.setDrawRange(0, 0);
  const u = { uTime: U.uTime, tall: { value: 900 }, shown: { value: 0 }, size: { value: .5 }, k: { value: 1 }, sync: { value: 0 }, ha: { value: C(0).setRGB(...hue[0]) }, hb: { value: C(0).setRGB(...hue[1]) } };
  const dots = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute vec4 sd,sq; uniform float uTime,tall,shown,size,k,sync; uniform vec3 ha,hb; varying vec3 vC;
      void main(){ float t=uTime*(.10+.10*sd.x);
        vec3 w=position+vec3(sin(t*2.1+sd.y*40.)*.7+sin(t*5.3+sq.x*40.)*.16,sin(t*2.9+sd.z*40.)*.22,cos(t*1.8+sq.y*40.)*.7+cos(t*4.7+sq.z*40.)*.16);
        float x=fract(uTime*(.17+.11*sq.x)+sd.x), own=smoothstep(0.,.24,x)*(1.-smoothstep(.24,.86,x)), wave=pow(.5+.5*sin(uTime*.62-(w.x*.8+w.z*.45)*.42+sin(w.z*.5+uTime*.11)*1.2+sd.y*.9),3.); // 부드럽게 켜졌다 더 천천히 사그라든다. 많아지면 숨결처럼 물결친다
        float a=(.10+.90*mix(own,wave,sync))*clamp(shown-float(gl_VertexID),0.,1.);
        vec4 p=viewMatrix*vec4(w,1.); float d=-p.z, px=size*(.8+.4*sq.y)*tall*projectionMatrix[1][1]*.5/d; p.z+=.05;
        vC=mix(ha,hb,sq.z)*a*k*min(1.,px*px/36.)*smoothstep(1.5,5.,d); gl_PointSize=clamp(px,6.,260.); gl_Position=a<.002?vec4(2.,2.,2.,1.):projectionMatrix*p; }`,
    // 가운데가 도드라지지 않게 세 겹의 번짐을 포갠다. 어디에도 테두리가 없다
    fragmentShader: `varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float e=1.-r*r; e*=e; float r2=r*r; float s=exp(-r2*52.)*.82+exp(-r2*13.)*.30+exp(-r2*3.6)*.092; gl_FragColor=vec4(mix(vC,vec3(dot(vC,vec3(.4,.5,.1))),exp(-r2*68.)*.28)*s*e,1.); }` }));
  dots.frustumCulled = false; dots.renderOrder = 9; dots.layers.set(2); dots.onBeforeRender = q => { u.tall.value = q.getRenderTarget()?.height ?? q.domElement.height; }; scene.add(dots);
  const { solid, flat, coat, film } = parts(), glow = new THREE.InstancedBufferAttribute(new Float32Array(near), 1), flies = [[solid, coat], [flat, film]].map(([a, m]) => { const q = a.clone(); q.setAttribute('glow', glow); const o = new THREE.InstancedMesh(q, m, near); o.count = 0; o.frustumCulled = false; scene.add(o); return o; });

  const way = (i, time, o) => { const a = i * 4, t = time * (.10 + .10 * sd[a]); return o.set(at[i * 3] + sin(t * 2.1 + sd[a + 1] * 40) * .7 + sin(t * 5.3 + sq[a] * 40) * .16, at[i * 3 + 1] + sin(t * 2.9 + sd[a + 2] * 40) * .22, at[i * 3 + 2] + cos(t * 1.8 + sq[a + 1] * 40) * .7 + cos(t * 4.7 + sq[a + 2] * 40) * .16); };
  const shine = (i, w, time) => { const a = i * 4, x = fract(time * (.17 + .11 * sq[a]) + sd[a]), own = ss(x, 0, .24) * (1 - ss(x, .24, .86)), wave = (.5 + .5 * sin(time * .62 - (w.x * .8 + w.z * .45) * .42 + sin(w.z * .5 + time * .11) * 1.2 + sd[a + 1] * .9)) ** 3; return .1 + .9 * (own + (wave - own) * u.sync.value); };
  const bins = new Uint32Array(120), eye = new V(), p = new V(), q = new V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new V(), yaw = new Float32Array(cap).fill(NaN); let built = 0, picked = [], reach = 30, goal = 30, again = 0;
  /** 화면 안에서 카메라에 가까운 것들을 고른다 */
  function pick(camera, shown) {
    camera.getWorldDirection(eye); const { x, y, z } = camera.position, spread = max(.8, cos(Math.atan(Math.tan(camera.fov * PI / 360) * hypot(1, camera.aspect)) + .06)), out = []; bins.fill(0);
    for (let i = 0; i < shown; i++) { const a = at[i * 3] - x, b = at[i * 3 + 1] - y, c = at[i * 3 + 2] - z, d = sqrt(a * a + b * b + c * c); if (d < 30 && a * eye.x + b * eye.y + c * eye.z > d * spread - 1) { bins[d * 4 | 0]++; out.push(i, d); } }
    let sum = 0, k = 0; while (k < 120 && sum + bins[k] <= near) sum += bins[k++]; goal = k / 4; picked = []; for (let j = 0; j < out.length; j += 2) if (out[j + 1] < goal && picked.length < near) picked.push(out[j]);
  }
  return {
    uniforms: u, get built() { return built; },
    /** 자리를 to개까지 짓는다. 한 프레임에 조금씩 */
    grow(to) { if (built >= to) return; for (const end = min(to, built + 1536, cap); built < end; built++) at.set(next.next().value, built * 3); pos.needsUpdate = true; },
    /** lamps에 둘레를 비출 빛을 보탠다: [x, y, z, 세기, 거리] */
    update(dt, camera, shown, k, lamps) {
      const time = U.uTime.value, n = Math.ceil(shown); u.shown.value = shown; u.k.value = k; g.setDrawRange(0, n); dots.visible = shown > .01 && k > .004; for (const f of flies) f.visible = dots.visible; if (!dots.visible) return;
      if ((again -= dt) <= 0 || picked.some(i => i >= n)) { again = .3; pick(camera, n); } reach += (goal - reach) * min(1, dt * 3);
      let c = 0; for (const i of picked) {
        way(i, time, p); way(i, time + .06, q).sub(p); const d = p.distanceTo(camera.position), size = (1 - ss(d, reach * .8, reach)) * ss(d, 2, 3.6) * min(1, shown - i); if (size <= .01) continue;
        const to = Math.atan2(-q.x, -q.z); if (yaw[i] !== yaw[i]) yaw[i] = to; yaw[i] += Math.atan2(sin(to - yaw[i]), cos(to - yaw[i])) * min(1, dt * 3); const b = shine(i, p, time);
        M.compose(p, Q.setFromEuler(E.set(.62 + .10 * sin(time * 1.3 + i), yaw[i], .14 * sin(time * .9 + i * 2))), S.setScalar(LONG * size * (.88 + .24 * sq[i * 4 + 3]))); flies[0].setMatrixAt(c, M); flies[1].setMatrixAt(c, M); glow.array[c++] = b * (.35 + .65 * k); // 머리를 들고 배를 늘어뜨려 난다
        lamps.push([p.x, p.y, p.z, b * size * k, d]);
      }
      for (const f of flies) { f.count = c; f.instanceMatrix.needsUpdate = true; } glow.needsUpdate = true;
    },
  };
}

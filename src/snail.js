// 달팽이: 유니티판의 SnailBody.cs, SnailSkin.shader, SnailShell.shader를 옮긴 것. 몸은 mdl/snail.glb(tools/snail_glb.py).
// 살은 기어온 길을 따라 휘고 껍데기는 단단한 채로 얹혀 간다. 앞이 +z, 몸길이 1.5
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solid, surface } from './surface.js';
import { smooth, stand } from './ground.js';
import { asset, LOW } from './shared.js';

const { atan2, cos, exp, max, min, PI, sin } = Math, V = THREE.Vector3;
export const SIZE = 2;
const N = 16, Z0 = -0.95, GAP = 2 / (N - 1), LEAD = 9, SEAT = -0.12, STEP = GAP * SIZE, BEND = 0.17; // LEAD: 길을 이끄는 목의 자리, SEAT: 껍데기가 얹힌 곳
const rad = PI / 180, wrap = a => atan2(sin(a), cos(a)), near = (a, b, k) => a + (b - a) * k;
/** 배가 닿는 높이. 몸무게로 이끼를 살짝 누르고 지나간다 */
const floor = (x, z) => { const hard = stand(x, z) + solid(x, z); return hard + 0.72 * max(0, surface(x, z) - hard); };
/** 느리게 흔들리는 값 -0.5..0.5 */
const drift = (t, s) => (sin(t * 3.1 + s) + 0.6 * sin(t * 5.3 + s * 2.3) + 0.8 * sin(t * 1.7 + s * 0.7)) / 4.8;

/** 등뼈: 목이 가는 대로 꼬리가 따라온다. 그림과 무관해 Node에서 시험한다 */
export function spine(me) {
  const q = Array.from({ length: N }, () => ({ x: 0, z: 0 })), a = new Float32Array(N).fill(me.yaw);
  let laid = false;
  return { q, a, pull(yaw = 0, reach = 0) {
    if (Math.hypot(q[LEAD].x - me.x, q[LEAD].z - me.z) > 1) laid = false; // 자리를 옮겨 놓았으면 몸을 새로 편다
    Object.assign(q[LEAD], { x: me.x, z: me.z });
    for (let i = LEAD - 1; i >= 0; i--) { // 한 마디에 BEND보다 더 꺾이지 않는다
      const front = i === LEAD - 1 ? me.yaw : a[i + 1], to = laid ? atan2(q[i + 1].x - q[i].x, q[i + 1].z - q[i].z) : front;
      a[i] = front + max(-BEND, min(BEND, wrap(to - front))); q[i].x = q[i + 1].x - sin(a[i]) * STEP; q[i].z = q[i + 1].z - cos(a[i]) * STEP;
    }
    for (let i = LEAD + 1; i < N; i++) { const w = smooth(0, 1, (Z0 + i * GAP - 0.3) / 0.5), s = STEP * (1 + reach * w); a[i - 1] = me.yaw + yaw * w; q[i].x = q[i - 1].x + sin(a[i - 1]) * s; q[i].z = q[i - 1].z + cos(a[i - 1]) * s; }
    laid = true;
  } };
}

const FRAME = /* glsl */`
uniform vec3 uP[${N}], uT[${N}], uU[${N}]; uniform float uIn;
void frame(float z, out vec3 P, out vec3 T, out vec3 S, out vec3 U) {
  float f = (z - (${Z0})) / ${GAP}, c = clamp(f, 0., ${N - 1}. - .001), t = fract(c), t2 = t * t, t3 = t2 * t; int i = int(c);
  vec3 a = uP[i], b = uP[i + 1]; float L = distance(a, b);
  P = (2.*t3 - 3.*t2 + 1.) * a + (t3 - 2.*t2 + t) * L * uT[i] + (3.*t2 - 2.*t3) * b + (t3 - t2) * L * uT[i + 1];
  T = normalize(mix(uT[i], uT[i + 1], t)); P += T * (f - c) * ${STEP};
  S = normalize(cross(mix(uU[i], uU[i + 1], t), T)); U = cross(T, S);
}`;
const FLESH = FRAME + /* glsl */`
#define BONES 20
attribute float bone, kind; attribute vec3 rest; uniform mat4 uBone[BONES]; uniform float uPhase; varying vec3 vOp, vSl; varying float vPlain;
void bend(out vec3 q, out vec3 n) {
  mat4 B = uBone[int(bone + .5)]; vec3 L = (B * vec4(position, 1.)).xyz; if (kind < .5) L = mix(rest, L, smoothstep(.24, .5, rest.z)); /* 목은 고개를 따라 서서히 돈다 */ n = normalize(mat3(B) * normal);
  float skin = kind > .5 ? 0. : 1.; vPlain = kind > 1.5 ? 1. : 0.; vOp = kind > .5 ? position * 1.8 : rest - vec3(0., .1, 0.); vSl = vec3(L.zy, skin);
  // 발바닥의 물결은 머리 쪽으로 흐르고, 옆구리 살이 따라 출렁인다
  float low = clamp(1. - L.y / .07, 0., 1.) * skin, side = 1. - clamp(n.y * 1.5 + .2, 0., 1.), wave = sin(L.z * 13.823 - uPhase);
  L.z += .012 * wave * low; L.y += .004 * max(0., wave) * low * clamp(L.y / .012, 0., 1.);
  L += n * .006 * (sin(L.z * 25. - uPhase) * .6 + sin(L.z * 11. - uPhase * .5 + 1.3) * .4) * (.35 + .65 * side) * skin;
  // 껍데기 속으로: 머리가 먼저 당겨지고 몸통이 따라 들어간다
  float far = L.z - (${SEAT}), k = clamp(uIn * (1. + .8 * smoothstep(0., .75, far)), 0., 1.);
  L.z = ${SEAT} + far * mix(1., .24, k); L.x *= mix(1., .82, k); L.y *= mix(1., .6, k);
  vec3 P, T, S, U; frame(L.z, P, T, S, U); q = P + (S * L.x + U * L.y) * ${SIZE.toFixed(1)}; n = S * n.x + U * n.y + T * n.z;
}`;
const SHELL = FRAME + /* glsl */`
uniform mat4 uShell; varying vec2 vWhorl;
void bend(out vec3 q, out vec3 n) {
  vec3 L = (uShell * vec4(position, 1.)).xyz, P, T, S, U; n = mat3(uShell) * normal; vWhorl = uv;
  frame(${SEAT}, P, T, S, U); q = P + (S * L.x + U * L.y + T * (L.z - (${SEAT}))) * ${SIZE.toFixed(1)}; n = normalize(S * n.x + U * n.y + T * n.z);
}`;
const BUMP = 'vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); normal=normalize(abs(det)*normal-sign(det)*(dFdx(hgt)*r1+dFdy(hgt)*r2)';
/** 살은 빛이 번지고 껍데기는 뒤에서 비친 빛이 호박색으로 샌다. 해의 그림자는 그대로 받는다 */
const glow = body => `#include <lights_physical_pars_fragment>
void RE_Direct_Snail(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  RE_Direct_Physical(l, p, n, v, cn, m, r); float nl = dot(n, l.direction), nv = clamp(dot(n, v), 0., 1.); vec3 lit = l.color * m.diffuseContribution * RECIPROCAL_PI; ${body}
}
#undef RE_Direct
#define RE_Direct RE_Direct_Snail`;

function mould(m, key, pars, uniforms, fragment) {
  const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + pars)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal, bent; bend(bent, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = bent;');
    fragment(s);
  };
  depth.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + pars).replace('#include <begin_vertex>', 'vec3 transformed, bn; bend(transformed, bn);'); };
  m.customProgramCacheKey = () => 'snail-' + key; depth.customProgramCacheKey = () => 'snail-depth-' + key;
  return depth;
}
function skinMat(uniforms) {
  const m = LOW ? new THREE.MeshStandardMaterial({ roughness: 0.3 }) : new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.16 }); // 점액이 덮여 반들거린다
  return [m, mould(m, 'skin', FLESH, uniforms, s => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOp, vSl; varying float vPlain;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
float cell(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z),c=i+g,r=g+vec3(h3(c),h3(c+17.13),h3(c+41.7))*.85-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(b)-sqrt(a); }`)
      .replace('#include <color_fragment>', `
  float flesh=1.-vPlain, px=length(fwidth(vOp))*45.; vec3 sp=vOp*45.45; // 살결의 돌기 하나가 몸길이의 1/70
  float groove=${LOW ? '0.' : '(1.-smoothstep(0.,.55,cell(sp*vec3(1.,1.,1.6))))'}*flesh*clamp(1.6-px*1.4,0.,1.), fine=n3(sp*4.3), mid=n3(sp*.6), big=n3(sp*.12), up=clamp(normalize(vOp+vec3(0.,.02,0.)).y,0.,1.);
  float fringe=smoothstep(.004,.012,vSl.y)*(1.-smoothstep(.03,.06,vSl.y))*vSl.z, wave=sin(vSl.x*13.823-uPhase);
  const vec3 dark=vec3(.033,.024,.0165); vec3 flesh0=mix(vec3(.106,.084,.069),vec3(.214,.155,.101),vSl.z);
  vec3 c=mix(flesh0,dark,clamp(up*.55+big*.35-.15,0.,1.)); c*=.9+.2*fine; c*=1.-.42*groove*groove; c+=vec3(.03,.025,.02)*smoothstep(.6,.9,mid);
  c=mix(c,c*vec3(1.12,1.06,.96)*1.25,fringe); c*=1.-fringe*(.12*smoothstep(.2,1.,wave)+.1*smoothstep(.6,1.,sin(vSl.x*240.+fine*3.)));
  diffuseColor.rgb=mix(c*vec3(1.02,1.,.92),vec3(.0015,.0015,.002),vPlain);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness*(1.15-.35*mid),.06,vPlain);')
      .replace('#include <normal_fragment_maps>', `{ float hgt=(-groove+.25*fine*clamp(1.5-px*2.,0.,1.))*.0036*flesh; ${BUMP}); }`)
      .replace('#include <lights_physical_pars_fragment>', glow('float wrap=clamp((nl+.5)/1.5,0.,1.)-clamp(nl,0.,1.), back=pow(clamp(dot(v,-normalize(l.direction+n*.35)),0.,1.),3.); r.directDiffuse+=lit*vec3(.89,.42,.2)*1.5*(wrap*.7+back*(.6+.8*(1.-nv)*(1.-nv)))*(1.-vPlain);'))
      .replace('varying vec3 vOp', 'uniform float uPhase; varying vec3 vOp');
  })];
}
function shellMat(uniforms) {
  const m = LOW ? new THREE.MeshStandardMaterial({ roughness: 0.34, side: THREE.DoubleSide }) : new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  return [m, mould(m, 'shell', SHELL, uniforms, s => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vWhorl; float gThin=0.;
float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); const vec2 k=vec2(1.,57.); return mix(mix(h1(dot(i,k)),h1(dot(i+vec2(1,0),k)),f.x),mix(h1(dot(i+vec2(0,1),k)),h1(dot(i+1.,k)),f.x),f.y); }
float line(float b,float at,float w){ return 1.-smoothstep(0.,w,abs(b-at)); }`)
      .replace('#include <color_fragment>', `
  float u=vWhorl.x, v=vWhorl.y, bv=v+u*.35+.03*sin(u*9.)+.02*(n1(u*14.)-.5), fb=fract(bv);
  float bands=line(fb,.18,.035)+line(fb,.34,.05)*.9+line(fb,.47,.025)*.7+line(fb,.62,.06); bands=clamp(bands*(.45+.55*smoothstep(.35,.65,n2(vec2(u*22.,bv*6.)))),0.,1.); // 띠는 불꽃무늬로 끊긴다
  float aa=clamp(1.5-length(fwidth(vec2(u*260.,bv*28.)))*.8,0.,1.), growth=mix(.5,n1(u*260.),aa)*.5+n1(u*85.)*.5, check=smoothstep(.9,.98,n1(u*11.));
  const vec3 band=vec3(.0273,.00855,.0033);
  vec3 c=mix(vec3(.40,.118,.024),vec3(.43,.21,.075),smoothstep(.45,.85,n2(vec2(u*19.,bv*3.+7.))))*(.58+.58*growth+.2*n2(vec2(u*98.,bv*33.)))*(.76+.35*n2(vec2(u*37.+sin(bv*14.),bv*5.)));
  c=mix(c,band,bands*.93); c=mix(c,band*1.3,check*.5);
  float apex=1.-smoothstep(.2,1.6,u), worn=apex*smoothstep(.4,.7,n2(vec2(u,v)*40.)), lip=smoothstep(4.25,4.3,u), dirt=smoothstep(.55,.8,n2(vec2(u*6.,v*3.+u)))*(1.-lip);
  c=mix(c,vec3(.571,.394,.196),apex); c=mix(c,vec3(.64,.57,.45),worn*.6); c=mix(c,vec3(.54,.22,.047),lip*.64); c*=1.-dirt*.18;
  diffuseColor.rgb=c; gThin=(1.-bands)*(1.-lip)*(1.-worn);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness-.08*growth+check*.2+worn*.3+dirt*.15,.1,1.);')
      .replace('#include <normal_fragment_maps>', `{ float hgt=(growth*.7+check*.8+.25*sin(bv*175.93)*(1.-apex)*aa+lip*.5)*.0026; ${BUMP}); }`)
      .replace('#include <lights_physical_pars_fragment>', glow('float back=pow(clamp(dot(v,-normalize(l.direction+n*.25)),0.,1.),4.); r.directDiffuse+=lit*vec3(1.25,.75,.32)*back*gThin*4.;'));
  })];
}

export async function landSnail() {
  const root = (await new GLTFLoader().loadAsync(asset('mdl/snail.glb'))).scene, bones = [root], segs = [], parts = [];
  root.rotation.y = PI; root.updateMatrixWorld(true); // 모델은 -z를 본다
  const node = n => root.getObjectByName(n), isBone = o => /^(Head|Tent[UL][LR]\d)$/.test(o.name);
  root.traverse(o => { if (isBone(o)) bones.push(o); });
  const solid = (o, into) => { // 정규화된 정수로 줄여 둔 값도 실수로 풀어 합친다
    const g = new THREE.BufferGeometry(), src = o.geometry;
    for (const k of ['position', 'normal', 'uv']) { const a = src.attributes[k]; if (a) g.setAttribute(k, new THREE.Float32BufferAttribute(Float32Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent(i / a.itemSize | 0, i % a.itemSize)), a.itemSize)); }
    return g.setIndex(Array.from(src.index.array)).applyMatrix4(new THREE.Matrix4().copy(into.matrixWorld).invert().multiply(o.matrixWorld));
  };
  root.traverse(o => {
    if (!o.isMesh || o.name === 'Shell') return; let b = o; while (b !== root && !isBone(b)) b = b.parent;
    const g = solid(o, b), n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('rest', g.attributes.position.clone().applyMatrix4(b.matrixWorld));
    g.setAttribute('bone', new THREE.BufferAttribute(new Float32Array(n).fill(bones.indexOf(b)), 1)); g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(n).fill(o.name.startsWith('Eye') ? 2 : o.name.startsWith('Tent') ? 1 : 0), 1)); parts.push(g);
  });
  const shell = solid(node('Shell'), root).rotateY(PI), head = node('Head');
  for (const tag of ['UL', 'UR', 'LL', 'LR']) {
    const chain = []; for (let i = 0, t; (t = node('Tent' + tag + i)); i++) chain.push(t); const end = node('Tent' + tag + (tag[0] === 'U' ? 'Bulb' : 'Tip'));
    chain.forEach((t, i) => { const dir = (chain[i + 1] ?? end).position.clone().normalize(), a1 = new V().crossVectors(dir, new V(0, 1, 0)).normalize(); segs.push({ t, a1, a2: new V().crossVectors(a1, dir).normalize(), d: (i + 1) / chain.length, i, side: tag[1] === 'L' ? -1 : 1, upper: tag[0] === 'U', seed: segs.length * 1.37 }); });
  }

  const vecs = () => ({ value: Array.from({ length: N }, () => new V()) }), P = vecs(), T = vecs(), Up = vecs(), uIn = { value: 0 }, uPhase = { value: 0 }, uShell = { value: new THREE.Matrix4() }, uBone = { value: bones.map(b => b.matrixWorld) };
  const spineU = { uP: P, uT: T, uU: Up, uIn }, g = new THREE.Group();
  for (const [geo, [mat, depth]] of [[mergeGeometries(parts), skinMat({ ...spineU, uBone, uPhase })], [shell, shellMat({ ...spineU, uShell })]]) {
    geo.boundingSphere = new THREE.Sphere(new V(0, 0.8, 0), 3); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; g.add(m);
  }

  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1), arm = new V(), seatAt = new V(0, 0.45, SEAT), one = new V(1, 1, 1), h = new Float32Array(N), tilt = new Float32Array(N), move4 = new THREE.Matrix4(), right = new V();
  let phase = 0, rock = 0, going = 0, lean = 0, idle = 0, was = null;
  /** 등뼈의 한 자리(머리 끝 0.75, 꼬리 -0.75)를 세계 좌표로 */
  const at = (z, y, out) => { const f = max(0, min(N - 1.001, (z - Z0) / GAP)), i = f | 0, k = f - i; return out.lerpVectors(P.value[i], P.value[i + 1], k).addScaledVector(Up.value[i], y * SIZE).add(g.position); };
  return { g, at, /** shy: 0 나와 있음 .. 1 껍데기 속, pull: 더듬이를 거둔 만큼 */ draw(me, line, dt, t, speed, shy, pull) {
    const ease = k => 1 - exp(-dt * k), on = me.moving ? 1 : 0; going += (on - going) * ease(3); phase += (speed * on / SIZE * 2.2 * 2 * PI * 3 + 0.6) * dt; rock += speed * on * dt / SIZE * 2.2 * 2 * PI * 3; uPhase.value = phase; uIn.value = shy;
    // 멈추면 머리를 천천히 휘두르며 살피고, 가는 동안에는 덜 흔든다
    const out = 1 - shy, yaw = drift(t * 0.24, 3.1) * near(1.1, 0.4, going) * out;
    line.pull(yaw, 0.07 * going * (0.7 + 0.3 * sin(phase * 0.5)));
    // 물결치는 땅을 부드럽게 따라 눕는다
    const { q, a } = line; for (let i = 0; i < N; i++) h[i] = floor(q[i].x, q[i].z);
    for (let i = 0; i < N; i++) { const d = a[min(i, N - 2)], c = cos(d) * 0.34, s = sin(d) * 0.34; tilt[i] = (floor(q[i].x + c, q[i].z - s) - floor(q[i].x - c, q[i].z + s)) / 0.68; }
    const even = (v, i) => { let sum = 0, w = 0; for (let k = -2; k <= 2; k++) { const e = 3 - Math.abs(k); sum += v[max(0, min(N - 1, i + k))] * e; w += e; } return sum / w; };
    const ox = q[6].x, oz = q[6].z, oy = even(h, 6); g.position.set(ox, oy, oz);
    for (let i = 0; i < N; i++) P.value[i].set(q[i].x - ox, even(h, i) - oy + 0.012, q[i].z - oz);
    for (let i = 0; i < N; i++) { const d = a[min(i, N - 2)]; T.value[i].subVectors(P.value[min(i + 1, N - 1)], P.value[max(i - 1, 0)]).normalize(); right.set(cos(d), even(tilt, i) * 0.6, -sin(d)); Up.value[i].crossVectors(T.value[i], right).normalize(); }
    // 껍데기는 발걸음에 맞춰 좌우로 기우뚱거린다. 숨으면 땅에 내려앉는다
    const turned = was == null || !dt ? 0 : wrap(a[6] - was) / dt; was = a[6]; lean += (max(-1, min(1, turned * 12)) * 1.6 * going - lean) * ease(4);
    q1.setFromAxisAngle(Z, (sin(rock * 0.53 - 0.55) * 2.65 * going + lean) * rad).multiply(q2.setFromAxisAngle(X, sin(rock - 1.1) * 1.25 * going * rad));
    arm.set(0, 0.15, 0).applyQuaternion(q1); arm.y += 0.3 - 0.09 * smooth(0.45, 1, shy); arm.z += SEAT; uShell.value.compose(arm, q1, one).multiply(move4.makeTranslation(-seatAt.x, -seatAt.y, -seatAt.z));
    // 머리와 더듬이. 눈자루는 이따금 제풀에 움츠러든다
    head.quaternion.setFromAxisAngle(X, (drift(t * 0.2, 5.7) * 10 + sin(phase) * 1.2 * going + 3 * going) * rad).multiply(q2.setFromAxisAngle(Y, yaw * 0.25));
    const want = max(0, min(1, (drift(t * 0.15, 9.3) - 0.3) * 8)) * (1 - going * 0.7); idle += (want - idle) * ease(want > idle ? 3 : 0.8);
    const curl = max(idle, pull), sway = near(1, 0.55, going) * (1 - pull);
    for (const s of segs) {
      const tt = t * (s.upper ? 0.9 : 1.6) + s.seed * 0.2, amp = (s.upper ? 7 : 9) * sway * (0.4 + s.d);
      const w1 = sin(tt * 1.3 - s.i * 0.55) * 0.6 + drift(tt * 0.7, s.i * 0.3 + s.side) * 1.6, w2 = sin(tt * 1.1 - s.i * 0.5 + 1.9) * 0.5 + drift(tt * 0.66, s.i * 0.3 + 7) * 1.4;
      s.t.quaternion.setFromAxisAngle(s.a1, (w2 * amp - (s.upper ? 2.2 : -4) * going - (s.upper ? idle * 20 * (1 - pull) : 0)) * rad).multiply(q2.setFromAxisAngle(s.a2, w1 * amp * s.side * rad));
      s.t.scale.setScalar(s.i ? 1 - 0.12 * curl : 1 - 0.86 * pull - 0.15 * idle * (1 - pull)); // 뿌리부터 살 속으로 말려 든다
    }
    root.updateMatrixWorld(true);
  } };
}

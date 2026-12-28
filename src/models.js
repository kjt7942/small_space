// 이슬로 짓는 시설과 손님의 세밀한 모양: 돌탑, 꽈리 등불, 소금쟁이, 톡토기. 손님은 머리가 +z, 땅이 y=0이다.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, fbm, smooth, rng, height } from './ground.js';
import { fur } from './boong/squirrel.js';
import { ball, rod, mesh, board, picture, blot } from './insects.js';
import { U, LITE } from './shared.js';

const { sin, cos, PI, abs, max, min, exp, floor, hypot } = Math, V = T.Vector3, C = h => new T.Color(h), bell = x => exp(-x * x);

// ---- 돌 ----
const n3 = (x, y, z, f, s) => (noise(x * f + s, y * f + s * .7) + noise(y * f - s, z * f + 3.1) + noise(z * f + 7.7, x * f - s * .4)) / 3;
/** 여러 평면으로 깎인 뒤 모서리가 닳은 돌. 이음매가 없다 */
function rock(seed, w, h, d, n, strata = 0) {
  const r = rng(seed), cut = Array.from({ length: 15 }, () => { const y = r() * 2 - 1, a = r() * 2 * PI, q = Math.sqrt(1 - y * y); return [q * cos(a), y, q * sin(a), .74 + .24 * r()]; }); cut.push([.03, 1, 0, .66], [0, -1, .03, .66]);
  let g = new T.SphereGeometry(1, n, n * .66 | 0); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let s = 1; for (const [a, b, c, k] of cut) { const e = (x * a + y * b + z * c) / k; if (e > 0) s += e ** 16; }
    const k = s ** (-1 / 16) * (1.06 + .16 * (n3(x, y, z, 2.1, seed) - .5) + .05 * (n3(x, y, z, 7, seed) - .5) + strata * .07 * (noise(floor(y * 9 + noise(x * 2, z * 2)) * 3.7 + seed, 1.5) - .5)); p.setXYZ(i, x * k * w, y * k * h, z * k * d);
  }
  return g;
}
/** 돌의 결: 알갱이, 층, 석영 줄, 지의류, 이끼. 칠의 네 번째 값은 이끼, kind는 [알갱이, 층, 석영 줄] */
let rockMat; const rocky = () => {
  if (rockMat) return rockMat; const m = rockMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .84 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWet: U.uWet, uSnow: U.uSnow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 kind; varying vec3 vP,vUp,vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz; vUp=normalize(mat3(modelMatrix)*normal); vKind=kind;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP,vUp,vKind; uniform float uWet,uSnow; float gMo,gLi;
      float hh(vec3 p){ p=fract(p*vec3(.1031,.1137,.1379)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
      float nn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1); return mix(mix(mix(hh(i),hh(i+e.yxx),f.x),mix(hh(i+e.xyx),hh(i+e.yyx),f.x),f.y),mix(mix(hh(i+e.xxy),hh(i+e.yxy),f.x),mix(hh(i+e.xyy),hh(i+e.yyy),f.x),f.y),f.z); }
      float relief(vec3 p){ float a=nn(p*13.)*.5+nn(p*37.)*.3+nn(p*88.)*.2, pit=smoothstep(.70,.84,nn(p*24.+9.)); float lay=nn(vec3(p.x*2.,p.y*46.+nn(p*5.)*3.,p.z*2.)); return a-pit*.45+lay*vKind.y*.8; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float px=length(fwidth(vP)), far=smoothstep(.35,1.1,px*90.); vec3 p=vP+7.; mat3 tw=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6); float big=nn(p*3.2), mid=nn(p*11.), g1=nn(tw*p*120.+big*6.)*.65+nn(tw*p.zxy*210.)*.35, g2=nn(tw*p.yzx*78.+mid*3.)*.7+nn(p*170.)*.3, re=relief(p);
        diffuseColor.rgb*=(.70+.42*big)*(.72+.5*re);
        diffuseColor.rgb*=mix(1.,mix(.62,1.08,smoothstep(.2,.62,g1)),vKind.x*(1.-far)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.47,.42),smoothstep(.55,.85,g2)*vKind.x*.45*(1.-far));
        float lay=nn(vec3(p.x*1.5,p.y*30.+nn(p*4.)*3.,p.z*1.5)); diffuseColor.rgb*=mix(1.,.62+.7*lay,vKind.y);
        float q=abs(dot(p,vec3(.45,.8,.38))+.10*nn(p*5.)-floor(dot(p,vec3(.45,.8,.38))*3.)/3.-.17); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.54,.50),smoothstep(.012,.004,q)*vKind.z*smoothstep(.3,.5,nn(p*7.+3.)));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,.92,.62),smoothstep(.55,.78,nn(p*4.6+12.))*.6); // 쇳물이 밴 자리
        float li=nn(p*6.3+40.)+.22*(nn(p*42.)-.5); gLi=smoothstep(.70,.73,li)*smoothstep(-.35,.3,vUp.y)*(1.-far*.5)*step(0.,vColor.a); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.20,.21,.14),vec3(.34,.34,.24),smoothstep(.73,.86,li))*(.5+1.*nn(p*70.)),gLi*.7);
        float fz=.45*nn(p*130.)+.35*nn(p*64.)+.2*mid; gMo=smoothstep(.36,.62,vColor.a+.5*(fz-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.018,.030,.006),vec3(.105,.135,.026),smoothstep(.25,.75,fz))*(.7+.6*big),gMo);
        diffuseColor.rgb*=mix(1.,.55,uWet*(1.-gMo*.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.67,.72),uSnow*smoothstep(.45,.95,vUp.y+.3*mid)*.6*step(0.,vColor.a)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness-.12*vKind.y,.96,max(gMo,gLi)); roughnessFactor=mix(roughnessFactor,.28,uWet*.75*(1.-gMo));');
    if (!LITE) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 p=vP+7., dx=dFdx(vP), dy=dFdy(vP), sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); float k=.011*(1.-smoothstep(.006,.03,length(dx)+length(dy))), h0=relief(p); vec2 dh=vec2(relief(p+dx)-h0,relief(p+dy)-h0)*k; vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1)*faceDirection; normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2)); }`);
  };
  return m;
};
const dress = (g, f, kind) => { const p = g.attributes.position, N = g.attributes.normal, k = new Float32Array(p.count * 4), q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { k.set(f(p.getX(i), p.getY(i), p.getZ(i), N.getY(i)), i * 4); q.set(kind, i * 3); } g.setAttribute('color', new T.BufferAttribute(k, 4)); g.setAttribute('kind', new T.BufferAttribute(q, 3)); return g; };

/** 웅덩이 바닥에 깔린 모래와 잔돌 */
export function gravel(to, x, y, z, R) {
  const r = rng(17), tones = [0xa08a62, 0x8a8578, 0x6d6a4c, 0xb7a98a, 0x7a5638, 0x596160].map(C), parts = [], sand = new T.RingGeometry(.001, R + .06, 48, 10).rotateX(-PI / 2).translate(x, y, z); sand.deleteAttribute('uv'); parts.push(dress(mergeVertices(sand), (X, Y, Z) => { const k = .62 + .5 * fbm(X * 5, Z * 5, 3) - .35 * smooth(R * .6, R, hypot(X - x, Z - z)); return [.27 * k, .21 * k, .125 * k, -1]; }, [.35, 0, 0]));
  for (let i = 0; i < (LITE ? 45 : 130); i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, s = .025 + .065 * r() ** 2.2, c = tones[i % 6], g = rock(300 + i, s, s * .5, s * (.7 + .3 * r()), LITE ? 8 : 14).rotateY(a * 3).translate(x + cos(a) * d, y + s * .22, z + sin(a) * d); g.computeVertexNormals(); parts.push(dress(g, (X, Y) => { const k = .3 + .4 * smooth(0, s * .4, Y - y); return [c.r * k, c.g * k, c.b * k, -1]; }, [.45, i % 5 ? 0 : .7, i % 7 ? 0 : 1])); }
  const m = new T.Mesh(mergeGeometries(parts), rocky()); m.receiveShadow = true; to.add(m); return m;
}

/** 돌탑: 저마다 다른 돌을 실제로 맞닿을 때까지 내려놓는다 */
export function cairn(to, x, z) {
  // [씨앗, 너비, 높이, 깊이 비율, 빛깔, [알갱이, 층, 석영 줄], 이끼]
  const STONES = [[11, .62, .27, .88, 0x77756a, [.9, 0, 0], .75], [23, .52, .17, .86, 0x5c6468, [.1, 1, 0], .5], [38, .41, .22, .92, 0x8d7354, [.5, .25, 0], .42], [42, .33, .13, .8, 0x565a5c, [.15, .3, 1], .28], [57, .215, .15, .9, 0x9b9484, [1, 0, 0], .2], [66, .125, .1, .85, 0x7d5844, [.3, .4, 0], 0]];
  const cell = LITE ? .11 : .05, key = (a, b) => floor(a / cell) * 4096 + floor(b / cell), r = rng(5), done = []; let under = null;
  const chart = (g, up) => { const p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = key(p.getX(i), p.getZ(i)), y = p.getY(i), o = m.get(k); if (o === undefined || (up ? y > o : y < o)) m.set(k, y); } return m; };
  STONES.forEach(([seed, w, h, d, ...look], i) => {
    const g = rock(seed, w, h, w * d, LITE ? 30 : i > 3 ? 72 : 110, look[1][1]); g.rotateX(.05 * (r() - .5) * (i ? 1 : 0)).rotateZ(.06 * (r() - .5) * (i ? 1 : 0)).rotateY(r() * 6.28).translate(x + (i ? .11 * (r() - .5) : 0), 0, z + (i ? .11 * (r() - .5) : 0));
    const low = chart(g, false); let drop; if (under) { drop = -9; for (const [k, y] of low) if (under.has(k)) drop = max(drop, under.get(k) - y); drop -= .028; } else drop = height(x, z) + h * .72;
    g.translate(0, drop, 0); g.computeVertexNormals(); for (const [k, y] of low) low.set(k, y + drop); done.push({ g, look, low, below: under, mid: drop }); under = chart(g, true);
  });
  const parts = done.map(({ g, look: [hue, kind, moss], low, below, mid }, i) => { const c = C(hue), over = done[i + 1]?.low; return dress(g, (X, Y, Z, up) => {
    const k = key(X, Z), gap = Y < mid ? Y - (below ? below.get(k) ?? -9 : height(X, Z)) : (over?.get(k) ?? 99) - Y, near = exp(-max(0, gap) / .045), s = 1 - .8 * near, patch = smooth(.36, .6, fbm(X * 4 + i * 5, Z * 4 + Y * 3, 3));
    return [c.r * s, c.g * s, c.b * s, min(1, moss * (1.25 * patch * smooth(.1, .75, up) + .9 * exp(-max(0, gap - .02) / .05) * smooth(.3, .5, fbm(X * 6, Z * 6 + i, 2)) + (i ? 0 : .8 * smooth(.2, 0, Y - height(X, Z)))))]; }, kind); });
  const top = new V(0, -9); { const p = done.at(-1).g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > top.y) top.fromBufferAttribute(p, i); }
  for (const [a, d, s, hue] of [[.5, .74, .11, 0x8a7a62], [.95, .82, .06, 0x5f6668], [2.6, .72, .085, 0x6d6a5a], [3.9, .78, .13, 0x716455], [4.25, .9, .055, 0xa39b88], [5.4, .75, .07, 0x59504a]]) { const X = x + cos(a) * d, Z = z + sin(a) * d, c = C(hue), y = height(X, Z), g = rock(a * 100 | 0, s, s * .62, s * .85, LITE ? 12 : 34).rotateY(a).translate(X, y + s * .3, Z); g.computeVertexNormals(); parts.push(dress(g, (p, q, o, up) => { const k = .3 + .7 * smooth(0, s * .5, q - y); return [c.r * k, c.g * k, c.b * k, .5 * smooth(.5, 1, up) * smooth(.4, .6, fbm(p * 9, o * 9, 2))]; }, [.7, .2, 0])); }
  const solid = new T.Mesh(mergeGeometries(parts), rocky()); solid.castShadow = solid.receiveShadow = true; to.add(solid);
  if (!LITE) { // 이끼 낀 자리에 진짜 잎을 세운다
    const p = solid.geometry.attributes.position, N = solid.geometry.attributes.normal, K = solid.geometry.attributes.color, P = [], Q = [], H = [], a = new V(), n = new V(), e = new V(), dark = C(0x2c3a0a), pale = C(0xa8b838), t = new T.Color();
    for (let i = 0; i < p.count; i++) if (K.getW(i) > .5 && r() < .8) for (let j = 0; j < 3; j++) {
      a.fromBufferAttribute(p, i); n.fromBufferAttribute(N, i); a.x += (r() - .5) * .022; a.y += (r() - .5) * .006 - .003; a.z += (r() - .5) * .022; const l = .016 + .026 * r(), w = .0035 + .002 * r(), q = r() * 6.28; e.copy(n).add(new V(cos(q * 2.3), .5, sin(q * 2.3)).multiplyScalar(.6)).normalize(); t.copy(dark).lerp(pale, .25 + .75 * r());
      P.push(a.x - cos(q) * w, a.y, a.z - sin(q) * w, a.x + cos(q) * w, a.y, a.z + sin(q) * w, a.x + e.x * l, a.y + e.y * l, a.z + e.z * l); for (let k = 0; k < 3; k++) { Q.push(n.x, n.y, n.z); const c = k < 2 ? .35 : 1; H.push(t.r * c, t.g * c, t.b * c); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(H, 3)); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T.DoubleSide })); m.receiveShadow = true; to.add(m);
  }
  return { solid, top };
}

// ---- 꽈리 등불 ----
/** 그물 잎맥의 진하기. 껍질 두 장이 함께 쓴다 */
let veins; const HUSK = LITE ? 256 : 512;
function net() {
  if (veins) return veins; const S = HUSK, r = rng(38), NU = 60, NV = 34, jit = Array.from({ length: NU * NV * 2 }, () => .15 + .7 * r()); veins = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, a = u * 10, d = abs(a - Math.round(a)), line = (Math.round(a) % 2 === 0 ? .055 : .032) * (1.1 - .4 * v), side = abs(((v * 11 - d * 2.6) % 1 + 1) % 1 - .5) * 2; // 세로 맥 열 줄과 비스듬한 곁맥
    const U0 = u * NU, V0 = v * NV, I = floor(U0), J = floor(V0); let f1 = 99, f2 = 99; for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) { const k = (((j + NV) % NV) * NU + (i + NU) % NU) * 2, p = i + jit[k] - U0, w = j + jit[k + 1] - V0, q = p * p + w * w; if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; }
    veins[y * S + x] = max(smooth(line, line * .6, d), smooth(.84, .92, side) * .9, smooth(.17, .07, Math.sqrt(f2) - Math.sqrt(f1)) * .8);
  }
  return veins;
}
/** 꽈리 껍질 그림. rot이 클수록 살이 삭아 그물 잎맥만 남는다 */
function husk(rot) {
  const S = HUSK, mesh = net(), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), skin0 = C(0xe2611a), skin1 = C(0xf0a23a), rib = C(0x8a3a12), bone = C(0xc39a62), t = new T.Color();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, net = mesh[y * S + x], w = cos(u * 2 * PI), z = sin(u * 2 * PI), flesh = smooth(-.05, .03, fbm(w * 2.2 + 5 + rot * 9, z * 2.2 + v * 5, 4) + (.5 - v) * .35 - rot + .1);
    t.copy(skin0).lerp(skin1, smooth(.45, 0, v) * .7 + .25 * fbm(u * 40, v * 30, 2)).lerp(rib, net * .55); if (flesh < 1) t.lerp(bone, 1 - flesh); const k = (y * S + x) * 4; t.convertLinearToSRGB(); im.data.set([t.r * 255, t.g * 255, t.b * 255, 255 * max(net, flesh)], k);
  }
  g.putImageData(im, 0, 0); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.wrapS = T.RepeatWrapping; m.anisotropy = 8; return m;
}
/** 껍질 모양: 다섯 모서리로 부풀었다가 끝이 뾰족하게 모인다. 꼭지가 y=0 */
function pod(R, H, seed) {
  const g = new T.PlaneGeometry(1, 1, LITE ? 30 : 70, LITE ? 18 : 40), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = 1 - uv.getY(i), a = u * 2 * PI, body = sin(PI * min(1, v * .93 + .035)) ** .62 * (1.12 - .42 * v) * (1 - .85 * smooth(.8, 1, v)), rib = 1 + .10 * abs(cos(a * 2.5)) ** 4 - .05 + .03 * (noise(cos(a) * 3 + seed, sin(a) * 3 + v * 4) - .5) + .012 * cos(a * 10), q = R * body * rib + .004; p.setXYZ(i, cos(a) * q, -H * v - .02 * R * cos(a * 5) * (1 - v), sin(a) * q); uv.setXY(i, u, 1 - v); }
  g.computeVertexNormals(); const N = g.attributes.normal, nx = g.parameters.widthSegments, a = new V(); for (let j = 0; j < p.count; j += nx + 1) { a.fromBufferAttribute(N, j).add(new V().fromBufferAttribute(N, j + nx)).normalize(); N.setXYZ(j, a.x, a.y, a.z); N.setXYZ(j + nx, a.x, a.y, a.z); } return g;
}
function leafPicture() {
  const S = 512, g = board(S, S), r = rng(8), edge = new Path2D(), L = [], w = t => 176 * sin(PI * t ** .72) ** .85 * (1 - .25 * t); for (let i = 0; i <= 90; i++) { const t = i / 90; L.push([256 + w(t) + (i % 9 < 5 ? (i % 9) * 2.4 : (9 - i % 9) * 2) * sin(PI * t), 12 + t * 488]); }
  edge.moveTo(256, 8); for (const [x, y] of L) edge.lineTo(x, y); for (const [x, y] of L.reverse()) edge.lineTo(512 - x, y); edge.closePath(); g.fillStyle = '#5f7a2c'; g.fill(edge); g.save(); g.clip(edge);
  for (let i = 0; i < 260; i++) blot(g, r() * S, r() * S, 10 + r() * 34, r() < .5 ? '122,146,54' : '52,78,26', .16); for (let i = 0; i < 9; i++) blot(g, r() * S, r() * S, 4 + r() * 12, '134,92,40', .5);
  g.lineCap = 'round'; const line = (a, b, c, d, e, f, k) => { g.strokeStyle = 'rgba(38,58,18,.55)'; g.lineWidth = k * 2.4; const q = new Path2D(`M${a} ${b}Q${c} ${d} ${e} ${f}`); g.stroke(q); g.strokeStyle = 'rgba(178,190,104,.95)'; g.lineWidth = k; g.stroke(q); };
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = 40 + i * 58 + (s > 0 ? 12 : 0); line(256, y, 256 + s * 90, y + 34, 256 + s * 190, y + 120, 2.6); for (let j = 1; j < 5; j++) line(256 + s * j * 34, y + j * 15, 256 + s * (j * 34 + 12), y + j * 15 + 26, 256 + s * (j * 34 - 4), y + j * 15 + 56, .9); } line(256, 6, 258, 250, 256, 500, 5);
  g.restore(); return picture(g, true);
}
export function physalis(to, x, z, season) {
  const g = new T.Group(); g.position.set(x, height(x, z), z); g.rotation.y = 2.5; to.add(g);
  const main = [[0, -.08, 0], [.03, .5, .02], [-.02, 1.05, .03], [.08, 1.55, 0], [.34, 1.86, -.03], [.66, 1.88, -.05]], stem = [], berry = [], paper = [], bones = [], spots = [], leaves = [];
  stem.push(rod(main, t => (.034 - .02 * t) * (1 + .35 * bell(((t * 5) % 1 - .5) / .09)), 0x6b6a30, LITE ? 6 : 12)); // 마디가 굵은 줄기
  for (const [from, at, R, H, skeletal, tilt] of [[[.66, 1.88, -.05], [.80, 1.66, -.06], .235, .56, 0, .06], [[.12, 1.61, 0], [.30, 1.28, .22], .215, .5, 1, -.1], [[-.02, 1.05, .03], [-.30, .98, -.05], .19, .45, 1, .12]]) {
    const [ax, ay, az] = from, [bx, by, bz] = at; stem.push(rod([from, [(ax + bx) / 2, max(ay, by) + .05, (az + bz) / 2], [bx, by + .06, bz], [bx, by - .01, bz]], t => .011 + .006 * t, 0x8a5a26, LITE ? 5 : 8));
    const m = new T.Matrix4().compose(new V(bx, by, bz), new T.Quaternion().setFromEuler(new T.Euler(tilt, bx * 5, tilt)), new V(1, 1, 1)); (skeletal ? bones : paper).push(pod(R, H, bx * 9).applyMatrix4(m));
    const c = new V(0, -H * .50, 0).applyMatrix4(m), q = R * .46; berry.push(ball(c.x, c.y, c.z, q, q * .97, q, (X, Y, Z) => C(0xd6330a).lerp(C(0xf07a1c), smooth(-.4, 1, (Y - c.y) / q) * .5 + .2 * noise(X * 40, Z * 40)), 30), rod([[bx, by, bz], [c.x, c.y + q, c.z]], () => .006, 0xa0703a, 5)); spots.push(c);
  }
  for (const [h, yaw, s, dip] of [[.42, .4, .62, .5], [.5, 3.4, .7, .62], [.95, 1.9, .6, .45], [1.08, 5.0, .52, .5], [1.5, 2.9, .44, .3], [1.58, 4.4, .36, .35]]) {
    const q = new T.PlaneGeometry(1, 1, 10, 14).rotateX(-PI / 2).translate(0, 0, .5), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i); uv.setXY(i, X + .5, 1 - Z); p.setY(i, .28 * abs(X) - .55 * dip * Z * Z + .03 * sin(Z * 17) * abs(X) * 2); } q.computeVertexNormals();
    const px = h > 1.3 ? .06 : 0; q.scale(s, s, s).translate(0, .06, .13).rotateX(-.25).rotateY(yaw).translate(px, h, .02); leaves.push(q); const e = new V(0, .06, .15).applyAxisAngle(new V(1, 0, 0), -.25).applyAxisAngle(new V(0, 1, 0), yaw); stem.push(rod([[px, h - .02, .02], [px + e.x * .5, h + e.y * .4, .02 + e.z * .5], [px + e.x, h + e.y, .02 + e.z]], () => .011, 0x7a7a34, 6));
  }
  mesh(g, mergeGeometries(stem), new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }));
  const glow = (list, rot) => { const map = husk(rot), m = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xff8a3a, emissiveIntensity: 0, alphaTest: .42, side: T.DoubleSide, roughness: .68 }); mesh(g, mergeGeometries(list), m); return m; };
  const lit = [glow(paper, .38), glow(bones, .72)], fruit = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .8, clearcoatRoughness: .15, emissive: 0xff5a14, emissiveIntensity: 0 }); mesh(g, mergeGeometries(berry), fruit);
  const foliage = mesh(g, mergeGeometries(leaves), new T.MeshStandardMaterial({ map: leafPicture(), alphaTest: .5, side: T.DoubleSide, roughness: .62 }));
  g.updateMatrixWorld(true); return { spots: spots.map(p => p.applyMatrix4(g.matrixWorld)), light(k) { lit[0].emissiveIntensity = .75 * k; lit[1].emissiveIntensity = .4 * k; fruit.emissiveIntensity = 1.5 * k; const s = season(); foliage.visible = s !== 'winter'; foliage.material.color.set(s === 'autumn' ? 0xffc46a : 0xffffff); } };
}

// ---- 소금쟁이 ----
/** 여섯 다리 중 가운뎃다리(노)와 뒷다리(키)는 뿌리에서 돈다 */
export function strider(root) {
  const n = LITE ? 20 : 48, g = new T.SphereGeometry(1, n, n * 1.3 | 0).rotateX(PI / 2), p = g.attributes.position, col = [], top = C(0x33281a), wing = C(0x54432a), vein = C(0x9a7c48), silver = C(0xb9b6a6), rust = C(0xa5541c), t = new T.Color();
  const W = z => .036 * smooth(-1.02, -.1, z) ** .7 * (1 - .62 * smooth(.42, .72, z)) * Math.sqrt(max(0, 1 - max(0, z) ** 6)) + .001;
  for (let i = 0; i < p.count; i++) {
    const x0 = p.getX(i), y0 = p.getY(i), z = p.getZ(i), l = hypot(x0, y0) || 1, x = x0 / l, y = y0 / l, w = W(z), ring = z < .1 ? .035 * abs(sin((z + 1) * 14)) : 0; p.setXYZ(i, x * w * (1 - ring), .078 + y * w * (y > 0 ? .62 : .82), z * .2);
    const fold = max(smooth(.10, .03, abs(abs(x) * 1.1 - .28 - .35 * z)), smooth(.09, .02, abs(x) + (z > .2 ? 1 : 0))); t.copy(silver).lerp(rust, smooth(-.28, -.02, y)).lerp(top, smooth(.1, .3, y)); if (z < .28) t.lerp(wing, .75 * smooth(.35, .55, y)).lerp(vein, .7 * fold * smooth(.45, .6, y)); else t.lerp(vein, .55 * smooth(.13, .04, abs(x)) * smooth(.4, .7, y) * smooth(.75, .6, z)); t.multiplyScalar(.8 + .35 * noise(x * 9 + z * 30, y * 9)); t.toArray(col, i * 3);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const parts = [g, ball(0, .08, .197, .019, .016, .024, (x, y) => C(0x2c2116).lerp(silver, smooth(.076, .066, y)), 20)], eyes = []; if (!LITE) parts.push(fur(g, 1500, .007, -1, .25));
  for (const s of [-1, 1]) {
    eyes.push(ball(s * .0185, .084, .199, .0115, .0115, .0135, 0x3a0f08, 18));
    parts.push(rod([[s * .009, .088, .215], [s * .03, .1, .255], [s * .034, .099, .262], [s * .062, .092, .31], [s * .085, .082, .335]], u => .0042 - .0018 * u + .0012 * abs(sin(u * PI * 4)), 0x4a3018, 7)); // 네 마디 더듬이
    parts.push(rod([[s * .02, .07, .135], [s * .055, .078, .185], [s * .06, .07, .2]], u => .0085 * (1 - .35 * u), 0x6a4a24, 9), rod([[s * .06, .07, .2], [s * .066, .03, .24], [s * .06, .003, .275], [s * .058, .003, .292]], u => .0055 - .0025 * u, 0x33241a, 8)); // 먹이를 붙드는 짧은 앞다리
  }
  parts.push(rod([[0, .072, .215], [0, .058, .21], [0, .052, .18]], u => .005 - .003 * u, 0x20150e, 6));
  const coat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 }); mesh(root, mergeGeometries(parts), coat); mesh(root, mergeGeometries(eyes), new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .2, clearcoat: 1, clearcoatRoughness: .08 }));
  // 발끝이 누른 물: 가운데는 어둡고 가장자리는 밝다. 바닥에는 둥근 그림자가 따라다닌다
  const spot = (inner, rim) => { const q = board(128, 128), a = q.createRadialGradient(64, 64, 0, 64, 64, 62); a.addColorStop(0, `rgba(4,8,7,${inner})`); a.addColorStop(.5, `rgba(4,8,7,${inner * .8})`); a.addColorStop(.68, 'rgba(200,215,205,0)'); a.addColorStop(.8, `rgba(225,235,220,${rim})`); a.addColorStop(1, 'rgba(225,235,220,0)'); q.fillStyle = a; q.fillRect(0, 0, 128, 128); return new T.MeshBasicMaterial({ map: picture(q, true), transparent: true, depthWrite: false }); };
  const dent = spot(.4, .06), shade = spot(.55, .03), flat = new T.PlaneGeometry(1, 1).rotateX(-PI / 2), mark = (to, x, z, r) => { const a = new T.Mesh(flat, dent); a.position.set(x, .003, z); a.scale.set(r, 1, r * 1.5); a.layers.set(2); a.renderOrder = 6; const b = new T.Mesh(flat, shade); b.position.set(x + .03, -.052, z + .03); b.scale.set(r * 1.5, 1, r * 2); b.renderOrder = 1; to.add(a, b); };
  for (const s of [-1, 1]) mark(root, s * .059, .283, .05);
  const leg = (s, z, knee, foot, r) => { const q = new T.Group(), [kx, ky, kz] = knee, [fx, fz] = foot, a = Math.atan2(fx - kx, fz - kz), ex = fx + sin(a) * .07, ez = fz + cos(a) * .07; q.position.set(s * .026, .07, z); const hair = [];
    const parts = [rod([[0, 0, 0], [s * kx * .5, (ky - .07) * .75, kz * .5], [s * kx, ky - .07, kz]], u => r * (1.25 - .55 * u + .25 * bell((u - .06) / .05)), 0x5a4122, LITE ? 6 : 10), rod([[s * kx, ky - .07, kz], [s * (kx + fx) / 2, (ky + .012) / 2 - .064, (kz + fz) / 2], [s * fx, -.066, fz]], u => r * (.72 - .3 * u + .3 * bell(u / .04)), 0x2e2115, LITE ? 6 : 9), rod([[s * fx, -.066, fz], [s * ex, -.0665, ez]], u => r * (.5 - .2 * u), 0x1a120c, 6)];
    if (!LITE) for (let i = 0; i < 26; i++) { const u = i / 25, X = kx + (fx - kx) * u, Y = ky + (.004 - ky) * u - .07, Z = kz + (fz - kz) * u; hair.push(rod([[s * X, Y, Z], [s * (X + .008 * cos(i * 2.4) + .006), Y + .003, Z + .009 * sin(i * 2.4)]], () => .0007, 0x4a3a28, 3)); }
    mesh(q, mergeGeometries([...parts, ...hair]), coat); const h = new T.Group(); h.position.y = -.07; q.add(h); mark(h, s * (fx + ex) / 2, (fz + ez) / 2, .085); root.add(q); return { q, s, tip: new V(s * fx, 0, fz) }; };
  const row = [-1, 1].map(s => leg(s, .045, [.17, .125, .05], [.31, .14], .0088)), steer = [-1, 1].map(s => leg(s, .01, [.12, .118, -.15], [.21, -.33], .0078));
  return { row(k) { for (const o of row) o.q.rotation.y = o.s * .75 * k; for (const o of steer) o.q.rotation.y = o.s * -.12 * k; }, feet: row };
}

// ---- 톡토기 ----
/** 둥근톡토기: 구슬 같은 배, 얼룩무늬, 꺾인 더듬이, 배 밑에 접은 도약기 */
export function springtail(root, hue, seed) {
  const base = C(hue), dark = base.clone().multiplyScalar(.22), pale = base.clone().lerp(C(0xf2e6c4), .62), n = LITE ? 18 : 44, t = new T.Color();
  const coat = (x, y, z) => { const q = noise(x * 34 + seed, z * 34 + y * 22), b = noise(abs(x) * 62 + 9, z * 62 + seed), band = smooth(.35, .8, sin((z + .1) * 62 + abs(x) * 16) * .5 + .5); return t.copy(base).lerp(dark, .75 * smooth(.5, .66, q) + .3 * band * smooth(.05, .16, y)).lerp(pale, .5 * smooth(.6, .85, b) + .6 * smooth(.08, .03, y)); };
  const belly = ball(0, .118, -.03, .086, .088, .108, coat, n), tail = ball(0, .098, -.132, .034, .034, .034, coat, n >> 1), neck = ball(0, .108, .062, .042, .042, .035, coat, n >> 1), head = ball(0, .122, .104, .046, .056, .042, (x, y, z) => coat(x, y, z).lerp(pale, .7 * smooth(.125, .09, y)), n * .7 | 0), parts = [belly, tail, neck, head], legC = pale.clone().multiplyScalar(.62).getHex(), foot = dark.getHex();
  if (!LITE) { // 드문드문 선 가는 털
    const r = rng(seed + 3 | 0); for (const [g, count, l] of [[belly, 120, .022], [tail, 16, .02], [head, 30, .012]]) { const p = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < count; i++) { const k = r() * p.count | 0, [x, y, z, a, b, c] = [p.getX(k), p.getY(k), p.getZ(k), N.getX(k), N.getY(k), N.getZ(k)]; parts.push(rod([[x, y, z], [x + a * l * .6, y + b * l * .6, z + c * l * .6 - l * .12], [x + a * l, y + b * l, z + c * l - l * .4]], u => .0009 * (1 - .7 * u), 0xcdbf98, 3)); } }
  }
  for (const s of [-1, 1]) {
    parts.push(rod([[s * .018, .162, .125], [s * .032, .185, .14]], () => .0085, legC, 9), rod([[s * .032, .185, .14], [s * .058, .232, .158]], u => .0065 + .001 * u, foot, 9), rod([[s * .058, .232, .158], [s * .078, .228, .205], [s * .09, .205, .262]], u => .006 * (1 - .55 * u) + .0011 * sin(u * 70), base.clone().multiplyScalar(.5).getHex(), 8)); // 끝마디에 잔고리
    for (const [a, z, e] of [[0, .062, .105], [1, .022, .02], [2, -.022, -.07]]) parts.push(rod([[s * .035, .072, z], [s * (.078 + a * .008), .082, (z + e) / 2]], u => .0125 - .003 * u, legC, 9), rod([[s * (.078 + a * .008), .082, (z + e) / 2], [s * (.1 + a * .008), .032, e]], u => .0088 - .002 * u, legC, 8), rod([[s * (.1 + a * .008), .032, e], [s * (.112 + a * .008), .002, e * 1.08]], u => .006 - .003 * u, foot, 7));
    parts.push(rod([[s * .01, .05, -.115], [s * .016, .026, -.06], [s * .02, .03, .01]], u => .008 - .006 * u, legC, 7)); // 접어 둔 도약기
  }
  mesh(root, mergeGeometries(parts), new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .35, clearcoatRoughness: .35 }));
  const eyes = []; for (const s of [-1, 1]) for (const [a, b] of [[0, 0], [.009, .004], [-.007, .008], [.001, .013], [.004, -.009], [-.009, -.003]]) eyes.push(ball(s * (.034 - abs(b) * .25), .142 + b, .127 + a * .7, .0062, .0062, .0062, 0x0c0808, 10)); // 홑눈 여섯이 모인 눈
  mesh(root, mergeGeometries(eyes), new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .15, clearcoat: 1 }));
}

// 흙과 돌, 담벼락과 가로등, 도토리 우물, 잃어버린 단추. 실측 질감(Poly Haven CC0)을 자리마다 섞는다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, params, LOW, loadTex } from './shared.js';
import * as G from './ground.js';

export const tex = async (name, srgb, flip) => { const t = await loadTex(`tex/${name}.webp`, flip); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export const pbr = async n => { const flip = n !== 'rock', [map, normalMap, m] = await Promise.all([tex(n, true, flip), tex(n + '_n', false, flip), tex(n + '_m', false, flip)]); // 돌 GLB의 좌표는 위아래가 반대다
  return { map, normalMap, m }; };

// 돌, 담, 껍질에 함께 쓰는 재질: 세 방향 투영은 쓰지 않고 uv를 쓴다. 위쪽 면에 이끼, 젖으면 진하고 반들거림
function stone(p, { moss, grow = 0, low = 0, tint = 0xffffff, normal = 1, rough = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, map: p.map, normalMap: p.normalMap, normalScale: new THREE.Vector2(normal, normal), roughness: rough });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tM: { value: p.m }, uWet: U.uWet, uSnow: U.uSnow, tMoss: { value: moss?.map ?? null } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWN; uniform sampler2D tM,tMoss; uniform float uWet,uSnow; float gR; float gMoss;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 pm=texture2D(tM,vMapUv).rgb; gR=pm.g; diffuseColor.rgb*=mix(.45,1.,pm.r); gMoss=0.;
        ${moss ? `float up=smoothstep(.35,.9,vWN.y+pm.b*.35-.12)*${grow.toFixed(2)}+${low.toFixed(2)}*(1.-smoothstep(.0,2.6,vW.y+pm.b*2.)); gMoss=clamp(up,0.,1.); vec3 mo=texture2D(tMoss,vW.xz*.42+vW.y*.2).rgb; diffuseColor.rgb=mix(diffuseColor.rgb,mo*vec3(.72,.86,.5),gMoss*.85);` : ''}
        diffuseColor.rgb*=mix(1.,.55,uWet*(1.-gMoss*.5)); float fr=uSnow*smoothstep(.45,.95,vWN.y+pm.b*.3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.67,.72),fr*.4);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(gR*roughness,.05,1.),.95,gMoss); roughnessFactor=mix(roughnessFactor,.22+.3*gR,uWet*.75*(1.-gMoss));');
  };
  return m;
}
function shade(geo) { geo.computeVertexNormals(); return geo; }
const put = (scene, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };

const pictures = Promise.all(['soil', 'litter', 'moss', 'rock', 'brick', 'plaster', 'bark'].map(pbr)); // 렌더러와 하늘을 만드는 동안 미리 받아 푼다
const GRID = { w: 46, d: 40, nx: LOW ? 300 : 640, nz: LOW ? 260 : 560, dz: -0.5 }, relief = new Promise((ok, no) => { const w = new Worker(new URL('./ground.worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = no; w.postMessage(GRID); });
export async function createLand(scene, low) {
  // 땅: 가운데는 촘촘하게
  const geo = new THREE.PlaneGeometry(46, 40, GRID.nx, GRID.nz).rotateX(-Math.PI / 2), P = geo.attributes.position, { y, mask } = await relief;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i), y[i], P.getZ(i) + GRID.dz);
  const [soil, litter, moss, rock, brick, plaster, bark] = await pictures;
  geo.setAttribute('mask', new THREE.BufferAttribute(mask, 4)); shade(geo);
  const g = new THREE.MeshStandardMaterial({ map: soil.map, normalMap: soil.normalMap, roughness: 1 });
  g.onBeforeCompile = s => {
    Object.assign(s.uniforms, { sM: { value: soil.m }, lC: { value: litter.map }, lN: { value: litter.normalMap }, lM: { value: litter.m }, mC: { value: moss.map }, uWet: U.uWet, uSnow: U.uSnow, uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mask; varying vec4 vK; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=mask; vW=position;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vNormalMapUv=position.xz*.21;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vK; varying vec3 vW; uniform sampler2D sM,lC,lN,lM,mC; uniform float uWet,uSnow,uTime; float gR,gPud,gL;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`)
      .replace('#include <map_fragment>', `vec2 u=vMapUv, l=vW.zx*.21+.3; vec3 a=texture2D(map,u).rgb, a2=texture2D(map,u.yx*2.7+.4).rgb, b=texture2D(lC,l).rgb; vec3 am=texture2D(sM,u).rgb, bm=texture2D(lM,l).rgb;
        gL=smoothstep(.35,.65,(1.-vK.x)*1.15+(bm.b-am.b)*.7-.05); vec3 c=mix(a*(.55+.9*a2),b,gL); vec3 pm=mix(am,bm,gL); gR=pm.g;
        c=mix(c,texture2D(mC,vW.xz*.3).rgb*vec3(.42,.5,.26),vK.z*.8); // 이끼 밑은 어두운 풀빛
        c*=vec3(.95,.87,.76)*mix(.5,1.,pm.r)*mix(1.,.42,vK.z)*vK.w; float shore=smoothstep(-.02,-.42,vW.y+(pm.b-.5)*.2)*vK.y; float wet=max(uWet,shore);
        gPud=smoothstep(.62,.95,uWet)*smoothstep(.55,.32,pm.b+(vW.y+.05)*1.4)*vK.x; // 비가 오면 길의 낮은 곳에 물이 고인다
        c*=mix(1.05,.42,wet); c=mix(c,c*.5,gPud); c=mix(c,vec3(.55,.6,.66),uSnow*.4*smoothstep(.45,.75,pm.b+.15*h2(floor(vW.xz*60.)))*(1.-shore)); diffuseColor.rgb*=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(gR*1.1,.45,1.),.16+.42*gR,max(uWet*.8,vK.y*smoothstep(0.,-.4,vW.y))); roughnessFactor=mix(roughnessFactor,.03,gPud);')
      .replace('#include <normal_fragment_maps>', `vec3 mapN=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(lN,vW.zx*.21+.3).xyz,gL)*2.-1.; mapN.xy*=1.6*(1.-gPud);
        #ifdef USE_TANGENT
        #endif
        normal=normalize(tbn*mapN);`);
  };
  const land = new THREE.Mesh(geo, g); land.receiveShadow = true; scene.add(land);

  // 돌: 스캔한 이끼 돌
  const rm = stone(rock, { moss, grow: 0.55, normal: 1.1 }), set = (await new GLTFLoader().loadAsync('mdl/rocks.glb')).scene, kinds = []; set.traverse(o => o.isMesh && kinds.push(o));
  const stones = G.ROCKS.map(o => { const k = kinds[o.id % kinds.length], m = put(scene, k.geometry, rm, o.x, G.height(o.x, o.z) - o.s * 0.16, o.z); m.scale.setScalar(o.s * 1.08); m.rotation.y = o.yaw; return m; });

  // 담벼락: 오래된 벽돌을 높이 그림만큼 실제로 밀어낸다
  const wall = new THREE.PlaneGeometry(64, 26, low ? 200 : 520, low ? 80 : 210), W = wall.attributes.position, uv = wall.attributes.uv; const img = brick.m.image, cv = new OffscreenCanvas(512, 512), cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, 512, 512); const px = cx.getImageData(0, 0, 512, 512).data;
  for (let i = 0; i < W.count; i++) { const u = uv.getX(i) * 64 / 13, v = uv.getY(i) * 26 / 13; uv.setXY(i, u, v); const a = ((u % 1) * 512) | 0, b = 511 - (((1 - (v % 1)) * 511) | 0); W.setZ(i, px[(b * 512 + a) * 4 + 2] / 255 * 0.55 + (G.fbm(u * 2, v * 2, 2) - 0.4) * 0.5); }
  const wm = put(scene, shade(wall), stone(brick, { moss, low: 0.9, tint: 0xb9ad9c }), 0, 12, G.WALL_Z - 0.6); wm.castShadow = false;

  // 가로등 기둥과 받침
  const L = G.LAMP, ly = G.height(L.x, L.z), iron = new THREE.MeshStandardMaterial({ color: 0x1b2321, metalness: 0.55, roughness: 0.42, normalMap: plaster.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) });
  put(scene, new THREE.LatheGeometry([[0, -1], [.95, -1], [.95, .3], [.86, .42], [.84, .8], [.62, 1.0], [.56, 1.25], [.56, 1.5], [.47, 1.62], [.45, 30]].map(p => new THREE.Vector2(...p)), 48), iron, L.x, ly, L.z);

  // 도토리 깍지 우물: 비늘을 한 장씩 겹쳐 붙인다
  const w = G.WELL, wy = G.height(w.x, w.z), prof = t => { const a = t * Math.PI * 0.56; return [Math.sin(a) * w.r, -Math.cos(a) * w.r * 0.82 + 0.78]; }, r = G.rng(5), scales = [], scale = new THREE.SphereGeometry(1, 9, 7);
  for (let ring = 0; ring < 13; ring++) { const t = 0.16 + ring * 0.066, [rad, y] = prof(t), n = Math.max(8, Math.round(rad * 26)); for (let i = 0; i < n; i++) { const a = (i + (ring % 2) / 2 + r() * 0.2) / n * Math.PI * 2, s = 0.13 * (0.7 + 0.5 * t) * (0.9 + r() * 0.25), q = scale.clone().scale(s, s * 1.35, s * 0.42), m = new THREE.Matrix4().makeTranslation(Math.sin(a) * rad, y, Math.cos(a) * rad).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationX(0.95 - t * 1.05)); q.applyMatrix4(m); const c = 0.65 + r() * 0.5, col = new Float32Array(q.attributes.position.count * 3).map((_, j) => c * [1, 0.9, 0.78][j % 3]); q.setAttribute('color', new THREE.BufferAttribute(col, 3)); scales.push(q); } }
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x7d5a38, vertexColors: true, roughness: 0.78, normalMap: bark.normalMap, normalScale: new THREE.Vector2(0.5, 0.5) });
  const well = new THREE.Group(); well.position.set(w.x, wy, w.z); well.rotation.set(0.05, 0.4, -0.06); scene.add(well);
  const inner = [], N = 22; for (let i = 0; i <= N; i++) { const [a, y] = prof(i / N * 0.98 + 0.01); inner.push(new THREE.Vector2(Math.max(0.001, a - 0.09), y + 0.07)); } const [ra, ry] = prof(1); inner.push(new THREE.Vector2(ra - 0.05, ry + 0.1), new THREE.Vector2(ra + 0.04, ry + 0.09), new THREE.Vector2(ra + 0.03, ry - 0.05));
  for (const m of [new THREE.Mesh(mergeGeometries(scales), shellMat), new THREE.Mesh(new THREE.LatheGeometry(inner, 72), new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 0.62, map: bark.map, normalMap: bark.normalMap, side: THREE.DoubleSide }))]) { m.castShadow = m.receiveShadow = true; well.add(m); }

  // 누군가 잃어버린 빨간 단추
  const holes = new THREE.Shape(); holes.absarc(0, 0, 0.78, 0, Math.PI * 2); for (const [x, y] of [[.17, .17], [-.17, .17], [.17, -.17], [-.17, -.17]]) { const h = new THREE.Path(); h.absarc(x, y, 0.085, 0, Math.PI * 2, true); holes.holes.push(h); }
  const face = new THREE.ExtrudeGeometry(holes, { depth: 0.09, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 5, curveSegments: 48 }), rim = new THREE.TorusGeometry(0.74, 0.115, 18, 80).translate(0, 0, 0.1), red = new THREE.MeshPhysicalMaterial({ color: 0x5a1a14, roughness: 0.6, clearcoat: 0.16, clearcoatRoughness: 0.55, normalMap: plaster.normalMap, normalScale: new THREE.Vector2(0.28, 0.28) });
  const button = new THREE.Group(); for (const q of [face, rim]) { const m = new THREE.Mesh(q, red); m.castShadow = m.receiveShadow = true; button.add(m); } button.position.set(G.BUTTON.x, G.height(G.BUTTON.x, G.BUTTON.z) + 0.2, G.BUTTON.z); button.rotation.set(-1.26, 0.2, 0.5); scene.add(button);
  const { createToy } = await import('./toy.js');
  const toy = await createToy(scene, moss);
  return { pictures: [soil, litter, moss, rock, brick, bark].flatMap(Object.values), toy, toyPoke: toy, land, stones, well, wellY: wy, prof, mats: { bark, moss }, button };
}

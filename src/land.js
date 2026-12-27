// 흙과 돌, 담벼락과 가로등, 도토리 우물, 잃어버린 단추. 실측 질감(Poly Haven CC0)을 자리마다 섞는다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, params, LOW, loadTex, asset } from './shared.js';
import * as G from './ground.js';
import { SPOUT, BARE, createSpout, createPebbles } from './spout.js';

export const tex = async (name, srgb, flip) => { const t = await loadTex(`tex/${name}.webp`, flip); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = LOW ? 4 : 12; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export const pbr = async n => { const flip = n !== 'rock', [map, normalMap, m] = await Promise.all([tex(n, true, flip), tex(n + '_n', false, flip), tex(n + '_m', false, flip)]); // 돌 GLB의 좌표는 위아래가 반대다
  return { map, normalMap, m }; };

// 돌, 담, 껍질에 함께 쓰는 재질: 세 방향 투영은 쓰지 않고 uv를 쓴다. 위쪽 면에 이끼, 젖으면 진하고 반들거림
function stone(p, { moss, grow = 0, low = 0, tint = 0xffffff, normal = 1, rough = 1, painted = false, hole = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, map: p.map, normalMap: p.normalMap, normalScale: new THREE.Vector2(normal, normal), roughness: rough, vertexColors: painted });
  if (hole) m.customProgramCacheKey = () => 'wall-hole';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tM: { value: p.m }, uWet: U.uWet, uSnow: U.uSnow, tMoss: { value: moss?.map ?? null } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWN; uniform sampler2D tM,tMoss; uniform float uWet,uSnow; float gR; float gMoss;\nfloat h3(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float vn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h3(i),h3(i+vec2(1,0)),f.x),mix(h3(i+vec2(0,1)),h3(i+1.),f.x),f.y); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${hole ? `vec2 spD=vW.xy-vec2(${SPOUT.x.toFixed(2)},${SPOUT.y.toFixed(2)}); if(length(spD)<${(SPOUT.r + 0.05).toFixed(3)}) discard;` : ''}
        vec3 pm=texture2D(tM,vMapUv).rgb; gR=pm.g; diffuseColor.rgb*=mix(.45,1.,pm.r); gMoss=0.;
        ${moss ? `float up=smoothstep(.35,.9,vWN.y+pm.b*.35-.12)*${grow.toFixed(2)}+${low.toFixed(2)}*(1.-smoothstep(.0,2.6,vW.y+pm.b*2.)); ${hole ? 'float spStain=exp(-spD.x*spD.x*3.2)*smoothstep(.35,-.55,spD.y); up+=spStain*.55;' : ''} ${painted ? 'up+=smoothstep(.25,.75,vColor.a+(pm.b-.5)*.5)*smoothstep(-.2,.5,vWN.y);' : ''} gMoss=clamp(up,0.,1.); ${painted ? `mat2 tr=mat2(.8,.6,-.6,.8); float fz=.45*vn2(vMapUv*290.)+.35*vn2(tr*vMapUv*127.)+.2*vn2(tr*tr*vMapUv*53.), pt=vn2(tr*vMapUv*11.)*.6+vn2(vMapUv*27.)*.4; gMoss=smoothstep(.42,.70,gMoss*(.25+.75*pt)+.42*(fz-.5)+.12); vec3 mo=mix(vec3(.020,.030,.007),vec3(.105,.125,.030),smoothstep(.2,.8,fz))*(.75+.5*pt);` : 'vec3 mo=texture2D(tMoss,vW.xz*.42+vW.y*.2).rgb;'} diffuseColor.rgb=mix(diffuseColor.rgb,mo*vec3(.72,.86,.5),gMoss*.85);` : ''}
        ${hole ? 'diffuseColor.rgb*=1.-.42*exp(-spD.x*spD.x*4.5)*smoothstep(.25,-.35,spD.y)*(0.6+0.4*vn2(vW.xy*6.));' : ''}
        diffuseColor.rgb*=mix(1.,.55,uWet*(1.-gMoss*.5)); float fr=uSnow*smoothstep(.45,.95,vWN.y+pm.b*.3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.67,.72),fr*.4);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(clamp(gR*roughness,.05,1.),.95,gMoss); roughnessFactor=mix(roughnessFactor,.22+.3*gR,uWet*.75*(1.-gMoss)); ${hole ? 'roughnessFactor=mix(roughnessFactor,.16,exp(-spD.x*spD.x*4.5)*smoothstep(.2,-.3,spD.y)*(1.-gMoss*.6));' : ''}`);
  };
  return m;
}
function shade(geo) { geo.computeVertexNormals(); return geo; }
const put = (scene, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };

function flagstone(o, low) {
  const na = low ? 120 : 260, top = low ? 26 : 64, side = low ? 10 : 22, w = na + 1, P = [], K = [], T = [], I = [], C = new THREE.Color(), rust = new THREE.Color(0xa8744a), pale = new THREE.Color(0xf2ead8);
  for (let i = 0; i <= na; i++) {
    const a = i / na * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let lo = 0, hi = o.r * 1.6; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (G.slabIn(o, o.x + c * m, o.z + s * m) > 0) lo = m; else hi = m; }
    const rim = G.slabY(o, o.x + c * lo, o.z + s * lo, 0);
    for (let j = 0; j <= top + side; j++) {
      const t = Math.min(1, j / top), under = Math.max(0, j - top) / side, layer = Math.floor((under + 0.25 * G.noise(c * 3 + o.seed, s * 3)) * 6), out = under ? (G.noise(c * 6 + layer * 7.3, s * 6 + o.seed) - 0.45) * 0.05 * Math.min(1, under * 5) + (G.noise(a * 40, under * 26) - 0.5) * 0.01 + 0.03 * under : 0; // 켜마다 들쭉날쭉한 옆면
      const r = lo * (1 - (1 - t) ** 1.35) + out, x = o.x + c * r, z = o.z + s * r, d = under ? 0 : G.slabIn(o, x, z), y = under ? rim - under * 0.45 : G.slabY(o, x, z, Math.max(0, d)); P.push(x, y, z);
      const reach = r + under * 0.45; T.push((o.x + c * reach) * 0.5, (o.z + s * reach) * 0.5);
      const e = 0.012, dip = under ? 0 : (G.slabY(o, x + e, z) + G.slabY(o, x - e, z) + G.slabY(o, x, z + e) + G.slabY(o, x, z - e)) / 4 - y, n = G.fbm(x * 3 + 9, z * 3, 3), low01 = under ? Math.max(0, 1 - (y - G.height(x, z)) / 0.09) : 0; // dip: 둘레보다 꺼진 만큼 = 틈
      C.setScalar(1).lerp(rust, 0.7 * G.smooth(0.42, 0.6, n)).lerp(pale, 0.5 * G.smooth(0.0005, 0.005, -dip)).multiplyScalar((0.82 + 0.3 * G.noise(x * 45, z * 45 + y * 60)) * (1 - 0.32 * G.smooth(0.0005, 0.005, dip)) * (1 - 0.6 * Math.min(1, low01)) * (under ? 0.82 - 0.2 * (layer % 2) : 1));
      const mossy = Math.min(1, 0.7 * G.smooth(0.001, 0.005, dip) + 1.1 * G.smooth(-0.15, 0, -d) * G.smooth(0.36, 0.54, G.fbm(x * 2.4 + 30, z * 2.4, 3)) + 0.5 * low01); C.lerp(new THREE.Color(1.5, 1.5, 1.5), 0.8 * G.smooth(0.3, 0.8, mossy)); K.push(C.r, C.g, C.b, mossy);
    }
  }
  const h = top + side + 1; for (let i = 0; i < na; i++) for (let j = 0; j < h - 1; j++) { const p = i * h + j, q = p + h; if (j) I.push(p, q, p + 1); I.push(q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); shade(g);
  const N = g.attributes.normal; for (let j = 0; j < h; j++) { const a = j, b = na * h + j, v = new THREE.Vector3().fromBufferAttribute(N, a).add(new THREE.Vector3().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } // 처음과 끝이 만나는 이음매
  return g;
}

const pictures = Promise.all(['soil', 'litter', 'moss', 'rock', 'brick', 'plaster', 'bark'].map(pbr)); // 렌더러와 하늘을 만드는 동안 미리 받아 푼다
const GRID = { w: 46, d: 40, nx: LOW ? 200 : 640, nz: LOW ? 174 : 560, dz: -0.5 }, relief = new Promise((ok, no) => { const w = new Worker(new URL('./ground.worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = no; w.postMessage(GRID); });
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
      varying vec4 vK; varying vec3 vW; uniform sampler2D sM,lC,lN,lM,mC; uniform float uWet,uSnow,uTime; float gR,gPud,gL,gSand,gSub; vec2 gRip;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float vnL(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
      float bare(vec2 p){ return ${BARE}; }
      vec4 gravel(vec2 p){ vec2 i=floor(p),f=fract(p),o=vec2(0.); float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),q=i+g; vec2 d=g+.12+.76*vec2(h2(q),h2(q+37.))-f; float l=dot(d,d); if(l<a){ b=a; a=l; o=d; id=h2(q+11.); } else if(l<b) b=l; } return vec4(-o,sqrt(b)-sqrt(a),id); }
      float sandWave(vec2 p){
        float b=vnL(p*.65)*2.1+vnL(p*1.85)*.55, ph=p.y*18.5+b*3.3+sin(p.x*2.4+b)*1.6;
        float w=sin(ph+.34*sin(ph))*.72+sin(p.y*37.-b*2.+cos(p.x*4.2)*1.3)*.28;
        float d=length(p-vec2(${SPOUT.x.toFixed(2)},${SPOUT.zHit.toFixed(2)}));
        return mix(w,sin(d*22.+b*1.4),exp(-d*d*.85)*.75);
      }`)
      .replace('#include <map_fragment>', `vec2 u=vMapUv, l=vW.zx*.21+.3; vec3 a=texture2D(map,u).rgb, a2=texture2D(map,u.yx*2.7+.4).rgb, b=texture2D(lC,l).rgb; vec3 am=texture2D(sM,u).rgb, bm=texture2D(lM,l).rgb;
        gL=smoothstep(.35,.65,(1.-vK.x)*1.15+(bm.b-am.b)*.7-.05); vec3 c=mix(a*(.55+.9*a2),b,gL); vec3 pm=mix(am,bm,gL); gR=pm.g;
        c=mix(c,texture2D(mC,vW.xz*.3).rgb*vec3(.42,.5,.26),vK.z*.8); // 이끼 밑은 어두운 풀빛
        c*=vec3(.95,.87,.76)*mix(.5,1.,pm.r)*mix(1.,.42,vK.z)*vK.w; float shore=smoothstep(-.02,-.42,vW.y+(pm.b-.5)*.2)*vK.y; float wet=max(uWet,shore);
        gPud=smoothstep(.62,.95,uWet)*smoothstep(.55,.32,pm.b+(vW.y+.05)*1.4)*vK.x; // 비가 오면 길의 낮은 곳에 물이 고인다
        c*=mix(1.05,.42,wet); c=mix(c,c*.5,gPud);
        // 개울 바닥과 물가: 물결 자국이 있는 밝은 크림빛 고운 모래
        float gr=vnL(vW.xz*42.)*.6+vnL(vW.xz*125.)*.4;
        gSand=smoothstep(.16,.54,vK.y+(gr-.5)*.13)*smoothstep(-.12,-.44,vW.y+(am.b-.5)*.15)*(1.-smoothstep(.34,.82,vK.z));
        gSub=smoothstep(-.45,-.62,vW.y)*gSand;
        float rw=sandWave(vW.xz), re=.018;
        gRip=vec2(rw-sandWave(vW.xz+vec2(re,0.)),rw-sandWave(vW.xz+vec2(0.,re)))/re*gSub;
        vec3 fine=texture2D(map,vW.xz*1.05).rgb*.55+texture2D(map,vW.zx*2.4+.3).rgb*.45;
        float fLum=dot(fine,vec3(.333)), sandy=bare(vW.xz+(gr-.5)*.25);
        vec3 sandCol=vec3(.235,.18,.105)*(.84+.32*clamp(fLum*3.6,0.,1.28));
        sandCol*=1.-.4*smoothstep(.85,.96,h2(floor(vW.xz*98.+gr*2.))); sandCol*=1.+.125*rw*gSub*sandy;
        // 모래가 아닌 곳은 잔자갈: 가장 가까운 알갱이의 빛깔, 둥근 등, 어두운 틈
        vec4 peb=gravel(vW.xz*vec2(11.,12.5)+gr*.35); float lum=.55+.75*fract(peb.w*7.31);
        vec3 stoneCol=peb.w<.3?vec3(.21,.20,.175):peb.w<.55?vec3(.27,.165,.07):peb.w<.75?vec3(.135,.14,.065):peb.w<.86?vec3(.40,.35,.26):peb.w<.95?vec3(.10,.135,.155):vec3(.2,.065,.03);
        stoneCol*=.62*lum*(.6+.8*gr)*mix(.12,1.,smoothstep(.02,.3,peb.z));
        sandCol=mix(stoneCol,sandCol,sandy);
        gRip=mix(peb.xy*smoothstep(.0,.2,peb.z)*26.,gRip,sandy);
        sandCol*=mix(1.,.80,max(uWet*.7,smoothstep(-.40,-.54,vW.y)))*mix(.74,1.02,vK.w);
        c=mix(c,sandCol,gSand); gR=mix(gR,.70,gSand);
        c=mix(c,vec3(.55,.6,.66),uSnow*.4*smoothstep(.45,.75,pm.b+.15*h2(floor(vW.xz*60.)))*(1.-shore)); diffuseColor.rgb*=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(gR*1.1,.45,1.),.16+.42*gR,max(uWet*.8,vK.y*smoothstep(0.,-.4,vW.y))); roughnessFactor=mix(roughnessFactor,.62,gSub); roughnessFactor=mix(roughnessFactor,.03,gPud);')
      .replace('#include <normal_fragment_maps>', `vec3 mapN=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(lN,vW.zx*.21+.3).xyz,gL)*2.-1.; mapN.xy*=mix(1.6*(1.-gPud),.42,gSand); mapN.xy+=gRip*.028;
        #ifdef USE_TANGENT
        #endif
        normal=normalize(tbn*mapN);`);
  };
  const land = new THREE.Mesh(geo, g); land.receiveShadow = true; scene.add(land);

  // 돌: 스캔한 이끼 돌
  const rm = stone(rock, { moss, grow: 0.55, normal: 1.1 }), set = (await new GLTFLoader().loadAsync(asset('mdl/rocks.glb'))).scene, kinds = []; set.traverse(o => o.isMesh && kinds.push(o));
  const stones = G.ROCKS.map(o => { const k = kinds[o.id % kinds.length], m = put(scene, k.geometry, rm, o.x, G.height(o.x, o.z) - o.s * 0.16, o.z); m.scale.setScalar(o.s * 1.08); m.rotation.y = o.yaw; return m; });

  // 디딤돌: 쪼개진 판석을 윗면은 촘촘히, 옆면은 켜켜이 빚는다. 칠의 네 번째 값은 틈에 낀 이끼
  const sm = stone(plaster, { moss, normal: 2.2, painted: true, tint: 0xa3988a }); for (const o of G.SLABS) put(scene, flagstone(o, low), sm);

  // 담벼락: 오래된 벽돌을 높이 그림만큼 실제로 밀어낸다
  const wall = new THREE.PlaneGeometry(64, 26, low ? 120 : 520, low ? 50 : 210), W = wall.attributes.position, uv = wall.attributes.uv; const img = brick.m.image, cv = new OffscreenCanvas(512, 512), cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, 512, 512); const px = cx.getImageData(0, 0, 512, 512).data;
  const brickOut = (u, v) => { const a = (((u % 1) + 1) % 1 * 512) | 0, b = 511 - ((((1 - (((v % 1) + 1) % 1)) * 511)) | 0); return px[(b * 512 + a) * 4 + 2] / 255 * 0.55 + (G.fbm(u * 2, v * 2, 2) - 0.4) * 0.5; };
  for (let i = 0; i < W.count; i++) { const u = uv.getX(i) * 64 / 13, v = uv.getY(i) * 26 / 13; uv.setXY(i, u, v); W.setZ(i, brickOut(u, v)); }
  const wm = put(scene, shade(wall), stone(brick, { moss, low: 0.9, tint: 0xb9ad9c, hole: true }), 0, 12, G.WALL_Z - 0.6); wm.castShadow = false;
  createSpout(scene, { plaster, moss, low, wallZ: (x, y) => G.WALL_Z - 0.6 + brickOut((x + 32) / 13, (y + 1) / 13), stone });
  const boulders = createPebbles(scene, { plaster, low });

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
  return { pictures: [soil, litter, moss, rock, brick, plaster, bark].flatMap(Object.values), toy, toyPoke: toy, land, stones, boulders, well, wellY: wy, prof, mats: { bark, moss }, button };
}

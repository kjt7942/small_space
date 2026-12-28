// 담벼락 배수관(물구멍)과 물줄기, 개울 바닥의 둥근 자갈.
import * as THREE from 'three';
import { U, LOW, LITE } from './shared.js';
import * as G from './ground.js';

export const SPOUT = { x: -8.88, y: 0.54, r: 0.59, wall: 0.145, zLip: -14.56, zHit: -14.20 };

/** 자갈 사이로 고운 모래가 드러나는 곳 0..1 (land.js의 셰이더와 같은 식) */
export const BARE = 'smoothstep(.55,1.,sin(p.y*.83+1.3*sin(p.x*.9+.7))*.6+sin(p.y*2.1+p.x*1.7)*.4)';
const bare = (x, z) => G.smooth(0.55, 1, Math.sin(z * 0.83 + 1.3 * Math.sin(x * 0.9 + 0.7)) * 0.6 + Math.sin(z * 2.1 + x * 1.7) * 0.4);

const NOISE = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }`;
const ENV = `uniform sampler2D tEnv,tBack; uniform float envK; uniform vec2 res; uniform vec3 uSunDir,uSunColor;
  vec3 env(vec3 d){ return texture2D(tEnv,vec2(atan(d.z,d.x)*.15915+.5,asin(clamp(d.y,-1.,1.))*.31831+.5)).rgb*envK; }`;

/** 담벼락에 박힌 낡은 콘크리트 배수관과 모르타르 테두리 (0번 층) */
export function createSpout(scene, { plaster, moss, low, wallZ, stone }) {
  const { x: SX, y: SY, r: R, wall: W, zLip } = SPOUT, slope = 0.024;
  // 관 단면: [z, 반지름, 안쪽인가(0..1)]. 깊은 어둠 속(-18.8)에서 벽 바깥 주둥이(zLip)를 돌아 벽 속으로 들어간다
  const prof = [
    [-16.55, 0.00, 1], [-16.50, R * 0.55, 1], [-16.35, R * 0.95, 1], [-15.75, R * 0.99, 1], [-15.1, R, 1],
    [zLip - 0.10, R, 0.9], [zLip - 0.03, R + 0.012, 0.65], [zLip, R + 0.040, 0.35],
    [zLip + 0.010, R + 0.082, 0.12], [zLip - 0.012, R + W * 0.88, 0], [zLip - 0.048, R + W * 1.12, 0],
    [zLip - 0.16, R + W * 1.15, 0], [zLip - 0.25, R + W * 1.02, 0], [zLip - 0.42, R + W * 0.98, 0],
    [-15.35, R + W * 0.98, 0], [-16.1, R + W * 0.96, 0],
  ];
  const na = low ? 40 : 88, m = prof.length, P = [], T = [], K = [], I = [], C = new THREE.Color();
  const baseTone = new THREE.Color(0xdfd7c8), algae = new THREE.Color(0x212915), lime = new THREE.Color(0xeee9dc), stain = new THREE.Color(0x302b22);
  let arc = 0; const arcs = [0];
  for (let j = 1; j < m; j++) { arc += Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]); arcs.push(arc); }

  for (let i = 0; i <= na; i++) {
    const a = i / na * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); // ca: 좌우, sa: 위(+1)..아래(-1)
    for (let j = 0; j < m; j++) {
      const [z0, r0, inner] = prof[j], rim = G.smooth(-15.05, zLip, z0) * (1 - inner * 0.55);
      const chip = rim * ((G.fbm(ca * 3.2 + 4, sa * 3.2 + z0 * 2.2, 3) - 0.46) * 0.034 + (G.noise(a * 9.5, z0 * 14) - 0.5) * 0.013);
      const r = Math.max(0, r0 + chip + (1 - inner) * (G.fbm(ca * 2.2, z0 * 1.8 + sa * 2.2, 2) - 0.45) * 0.022);
      const z = z0 + rim * (G.noise(ca * 5 + 2, sa * 5) - 0.5) * 0.022;
      const yc = SY - (z - zLip) * slope, x = SX + ca * r, y = yc + sa * r;
      P.push(x, y, z); T.push(a / (Math.PI * 2) * 2.2, arcs[j] * 0.62);

      // 관 속 깊은 어둠, 아래쪽 짙은 물때와 하얀 석회 물자국, 위·옆쪽 이끼
      const cav = inner > 0.35 ? G.smooth(-15.95, zLip + 0.02, z) : 1;
      const bottom = G.smooth(-0.24, -0.92, sa);
      const waterLine = Math.exp(-((sa + 0.64) ** 2) / 0.022) + 0.5 * Math.exp(-((sa + 0.50) ** 2) / 0.016);
      const streak = (1 - inner * 0.7) * G.smooth(0.08, -0.95, sa) * Math.pow(G.fbm(ca * 8.5 + 11, z * 2.8, 3), 1.3);
      const n = G.fbm(x * 3.4 + 7, y * 3.4 + z * 2.5, 3);
      C.copy(baseTone).multiplyScalar(0.88 + 0.26 * n);
      C.lerp(stain, streak * 0.68);
      C.lerp(algae, Math.min(1, bottom * (0.82 * inner + 0.72 * rim) + waterLine * 0.42 * rim)); // 짙은 녹갈색 물때
      C.lerp(lime, Math.min(1, waterLine * (0.48 * inner * cav + 0.36 * rim) * (0.6 + 0.6 * n))); // 마른 물자국 테
      C.multiplyScalar(0.004 + 0.996 * Math.pow(cav, 1.7));

      const mossy = (1 - inner * 0.85) * cav * Math.min(1,
        G.smooth(-0.22, 0.65, sa) * (0.72 + 0.72 * G.fbm(ca * 2.9 + 19, z * 2.6 + sa * 2, 3)) +
        0.60 * waterLine * rim * G.smooth(0.30, 0.60, n));
      K.push(C.r, C.g, C.b, Math.max(0, Math.min(1, mossy)));
    }
  }
  for (let i = 0; i < na; i++) for (let j = 0; j < m - 1; j++) {
    const p = i * m + j, q = p + m; I.push(p, p + 1, q, q, p + 1, q + 1);
  }
  const pipeGeo = new THREE.BufferGeometry();
  pipeGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  pipeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  pipeGeo.setAttribute('color', new THREE.Float32BufferAttribute(K, 4));
  pipeGeo.setIndex(I); pipeGeo.computeVertexNormals();
  const N = pipeGeo.attributes.normal;
  for (let j = 0; j < m; j++) {
    const a = j, b = na * m + j;
    const v = new THREE.Vector3().fromBufferAttribute(N, a).add(new THREE.Vector3().fromBufferAttribute(N, b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
  }

  const pipeMat = stone(plaster, { moss, normal: 1.55, rough: 0.90, painted: true, tint: 0xd0c7b8 });
  const prev = pipeMat.onBeforeCompile;
  pipeMat.customProgramCacheKey = () => 'spout-pipe';
  pipeMat.onBeforeCompile = s => {
    prev(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nfloat spIn;')
      .replace('float roughnessFactor=', `spIn=1.-smoothstep(${(R + 0.03).toFixed(3)},${(R + 0.10).toFixed(3)},length(vW.xy-vec2(${SX.toFixed(2)},${SY.toFixed(2)})));
        float spWet=smoothstep(${(SY - 0.24).toFixed(2)},${(SY - 0.56).toFixed(2)},vW.y)*smoothstep(-16.5,${(zLip + 0.03).toFixed(2)},vW.z);
        diffuseColor.rgb*=mix(1.,.55,spWet*(1.-gMoss*.6));
        float roughnessFactor=`)
      .replace('uWet*.75*(1.-gMoss));', 'uWet*.75*(1.-gMoss)); roughnessFactor=mix(roughnessFactor,.12+.12*gR,spWet*(1.-gMoss*.5));')
      .replace('float fr=uSnow*', 'float fr=uSnow*(1.-spIn)*')
      .replace('#include <opaque_fragment>', `float spCav=mix(1.,smoothstep(-15.95,${(zLip - 0.02).toFixed(2)},vW.z),spIn);
        outgoingLight*=mix(.001,1.,spCav*spCav);
        #include <opaque_fragment>`);
  };
  const pipe = new THREE.Mesh(pipeGeo, pipeMat);
  pipe.castShadow = pipe.receiveShadow = true;
  scene.add(pipe);

  // 모르타르 테두리: 울퉁불퉁한 벽돌 면(wallZ)과 배수관 사이 틈을 시멘트 모르타르로 메운다
  const nr = low ? 5 : 10, MP = [], MT = [], MK = [], MI = [], rIn = R + W * 0.93;
  const mortarBase = new THREE.Color(0xc4baa8), mortarDamp = new THREE.Color(0x464535);
  for (let i = 0; i <= na; i++) {
    const a = i / na * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const span = 0.22 + 0.11 * G.fbm(ca * 2.1 + 5, sa * 2.1 + 8, 3) + 0.04 * G.noise(a * 4.5, 3);
    const wx = SX + ca * (rIn + span), wy = SY + sa * (rIn + span), wz = wallZ(wx, wy);
    const z0 = Math.min(zLip - 0.19, wz + 0.15);
    for (let j = 0; j <= nr; j++) {
      const t = j / nr, r = rIn + span * t;
      const x = SX + ca * r, y = SY + sa * r, wHere = wallZ(x, y);
      const bulge = Math.sin(t * Math.PI) * (0.068 + 0.035 * G.fbm(ca * 3.5, sa * 3.5 + t * 2, 2));
      const z = z0 * (1 - t) + (wHere - 0.045) * t + bulge;
      MP.push(x, y, z); MT.push(x * 0.7, y * 0.7);
      const damp = G.smooth(0.1, -0.9, sa) * (0.5 + 0.5 * (1 - t));
      C.copy(mortarBase).multiplyScalar(0.84 + 0.28 * G.fbm(x * 4, y * 4, 3)).lerp(mortarDamp, damp * 0.58);
      const mossy = Math.min(1, (0.50 * G.smooth(-0.15, 0.75, sa) + 0.55 * G.smooth(0.28, 0.95, t)) * G.smooth(0.30, 0.56, G.fbm(x * 2.8 + 13, y * 2.8, 3)));
      MK.push(C.r, C.g, C.b, mossy);
    }
  }
  const mh = nr + 1;
  for (let i = 0; i < na; i++) for (let j = 0; j < nr; j++) {
    const p = i * mh + j, q = p + mh; MI.push(p, q, p + 1, q, q + 1, p + 1);
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.Float32BufferAttribute(MP, 3));
  mGeo.setAttribute('uv', new THREE.Float32BufferAttribute(MT, 2));
  mGeo.setAttribute('color', new THREE.Float32BufferAttribute(MK, 4));
  mGeo.setIndex(MI); mGeo.computeVertexNormals();
  const mortar = new THREE.Mesh(mGeo, stone(plaster, { moss, normal: 1.85, rough: 0.95, painted: true, tint: 0xbcb2a2 }));
  mortar.castShadow = mortar.receiveShadow = true;
  scene.add(mortar);
}

/** 개울 바닥과 물가의 매끈한 둥근 자갈 (0번 층 인스턴스: 가운데는 모래를 비우고 가장자리·물굽이에 모은다) */
export function createPebbles(scene, { plaster, low }) {
  // 공유 정점 SphereGeometry로 각진 면 없이 매끈하게 닳은 강자갈 세 종류를 빚는다
  const shape = (k, nw, nh) => {
    const g = new THREE.SphereGeometry(1, nw, nh), p = g.attributes.position, s1 = 5.1 + k * 7.7;
    for (let i = 0; i < p.count; i++) {
      const x0 = p.getX(i), y0 = p.getY(i), z0 = p.getZ(i);
      // 이음매(x0,z0)에서도 값이 똑같도록 3차원 좌표로만 일그러뜨린다
      const n = 0.70 + 0.55 * G.fbm(x0 * 1.1 + s1, z0 * 1.1 + y0 * 0.9, 3) + 0.04 * G.noise(x0 * 3.5 + s1, z0 * 3.5);
      const x = x0 * n * (1.07 + 0.09 * (k === 1 ? 1 : -0.35));
      const y = y0 * (0.50 + 0.09 * (k % 2)) * (0.92 + 0.16 * G.noise(x0 * 1.8 + k, z0 * 1.8)) - (y0 < 0 ? 0.04 : 0);
      const z = z0 * n * (0.94 + 0.12 * (k === 2 ? 1 : 0));
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const N = g.attributes.normal, row = nw + 1;
    for (let j = 0; j <= nh; j++) {
      const a = j * row, b = a + nw;
      const v = new THREE.Vector3().fromBufferAttribute(N, a).add(new THREE.Vector3().fromBufferAttribute(N, b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
    }
    return g;
  };

  // 맑은 여울 사진에서 고른 강돌 빛깔: 회색, 황갈색, 올리브, 우윳빛, 청회색, 적갈색, 짙은 회녹색
  const PAL = [[0.26, 0x6f6a60, 0x938d80], [0.50, 0x7a5a30, 0xa67f48], [0.70, 0x55532f, 0x7a744a], [0.78, 0xa89a80, 0xc4b699], [0.85, 0x5a625f, 0x747b76], [0.93, 0x6e3a22, 0x8f5230], [1, 0x35372c, 0x4f4f40]].map(([k, a, b]) => [k, new THREE.Color(a), new THREE.Color(b)]);
  // 큰 돌부터 놓고 틈을 작은 돌로 메운다: [반지름, 폭, 던지는 횟수, 물가 쪽 치우침, 면 수]
  const SIZES = [[0.27, 0.17, 900, 1, 40, 24], [0.13, 0.10, low ? 1800 : 5000, 0.35, 26, 16], [0.066, 0.05, low ? 2600 : 26000, 0, 14, 9]];
  const L = G.lines.brook, rand = G.rng(2029), CELL = 0.5, cells = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Tq = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
  const taken = (x, z, q) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of cells.get(key(x + a * CELL, z + b * CELL)) ?? []) if ((o[0] - x) ** 2 + (o[1] - z) ** 2 < ((o[2] + q) * 0.84) ** 2) return true; return false; };
  const lists = SIZES.map(([base, span, tries, shore], size) => {
    const out = [[], [], []];
    for (let t = 0; t < tries; t++) {
      const idx = 2 + Math.floor(rand() * (L.length - 4)), [cx, cz] = L[idx]; if (cz < -14.95 || cz > 16) continue;
      const x = cx + (rand() - 0.5) * 3.6, z = cz + (rand() - 0.5) * 0.6, y = G.height(x, z), q = base + span * rand() ** 1.6;
      if (y > (size ? -0.36 : -0.44) || Math.hypot(x - SPOUT.x, z - SPOUT.zHit) < 0.3 + q) continue;
      if (rand() < shore * G.smooth(-0.62, -0.78, y)) continue; // 큰 돌은 물가에, 물고기가 다니는 가운데는 낮고 고르게
      if (bare(x, z) > 0.5 && rand() < 0.93) continue; // 군데군데 고운 모래가 드러난다
      nrm.set(...G.normal(x, z)); if (nrm.y < 0.72 || G.clearance(x, z) < q + 0.02 || (G.onBridge(x, z) && y > -0.46) || G.SLABS.some(o => Math.hypot(x - o.x, z - o.z) < o.r + q)) continue;
      if (taken(x, z, q)) continue; const k = key(x, z); cells.get(k)?.push([x, z, q]) ?? cells.set(k, [[x, z, q]]);
      const sy = q * (0.72 + 0.3 * rand()), top = size ? 1 : 1.15, deep = y < -0.7 ? Math.max(0, sy * 0.5 - 0.085) : 0;
      nrm.lerp(up, 0.45).normalize(); Q.setFromUnitVectors(up, nrm).multiply(Tq.setFromEuler(E.set((rand() - 0.5) * 0.3, rand() * 6.283, (rand() - 0.5) * 0.3)));
      M.compose(V.set(x, y + sy * 0.1 - deep, z), Q, S.set(q * (0.86 + 0.34 * rand()), sy * top, q * (0.84 + 0.36 * rand())));
      const pick = rand(), pal = PAL.find(p => pick <= p[0]); out[t % 3].push([M.clone(), new THREE.Color().lerpColors(pal[1], pal[2], rand()).multiplyScalar(0.82 + 0.3 * rand())]);
    }
    return out;
  });

  const mat = new THREE.MeshStandardMaterial({ map: plaster.map, roughness: 0.78, normalMap: plaster.normalMap, normalScale: new THREE.Vector2(0.45, 0.45) });
  mat.customProgramCacheKey = () => 'brook-pebbles';
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWet: U.uWet, uSnow: U.uSnow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW,vPN; varying float vPY;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPY=position.y;
        mat4 pm=modelMatrix;
        #ifdef USE_INSTANCING
        pm=modelMatrix*instanceMatrix;
        #endif
        vPW=(pm*vec4(position,1.)).xyz; vPN=normalize(mat3(pm)*normal);`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vNormalMapUv=vPW.xz*1.35+vPW.y*.7;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPW,vPN; varying float vPY; uniform float uWet,uSnow;
      float ph2(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+34.2); return fract(p.x*p.y); }
      float pvn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph2(i),ph2(i+vec2(1,0)),f.x),mix(ph2(i+vec2(0,1)),ph2(i+1.),f.x),f.y); }`)
      .replace('#include <map_fragment>', `vec3 texC=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb*=mix(.82,1.16,clamp(dot(texC,vec3(.333))*2.4,0.,1.2));
        vec2 sq=vPW.xz+vPW.yx*.6; float spk=pvn(sq*38.)*.45+pvn(sq*115.)*.3+pvn(sq*260.)*.25;
        float blotch=pvn(sq*4.3)*.55+pvn(sq*11.)*.45, film=smoothstep(.42,.72,pvn(sq*6.+9.)*.6+spk*.4)*smoothstep(-.1,.4,vPN.y); // 얼룩과 얇게 낀 물이끼
        float vein=smoothstep(.80,.94,1.-abs(pvn(vPW.xz*10.+vPW.y*8.)-.5)*4.);
        diffuseColor.rgb*=mix(.5,1.42,spk)*mix(.55,1.35,blotch); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.70,.38)+vec3(.012,.012,.002),film*.6);
        diffuseColor.rgb=mix(diffuseColor.rgb,min(vec3(.85),diffuseColor.rgb*1.25+.04),vein*.28);
        diffuseColor.rgb*=mix(.22,1.,smoothstep(-.3,.34,vPY)); // 모래에 묻힌 아랫부분 그늘
        float sub=smoothstep(${(G.WATER_Y + 0.04).toFixed(2)},${(G.WATER_Y - 0.04).toFixed(2)},vPW.y);
        float wet=max(sub,uWet*.85);
        diffuseColor.rgb*=mix(1.,.62,wet);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.72,.76),uSnow*.42*smoothstep(.45,.9,vPN.y)*(1.-sub));`)
      .replace('#include <roughnessmap_fragment>', `float subR=smoothstep(${(G.WATER_Y + 0.04).toFixed(2)},${(G.WATER_Y - 0.04).toFixed(2)},vPW.y);
        float roughnessFactor=mix(mix(.78,.2,uWet*.78),.62,subR); // 물속 돌은 번들거리지 않는다. 반짝임은 수면이 맡는다`);
  };

  const boulders = [];
  lists.forEach((kinds, size) => kinds.forEach((items, k) => {
    if (!items.length) return;
    const [, , , , nw, nh] = SIZES[size], im = new THREE.InstancedMesh(shape(k, LITE ? Math.ceil(nw * 0.6) : nw, LITE ? Math.ceil(nh * 0.6) : nh), mat, items.length);
    items.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c); });
    im.receiveShadow = true; im.castShadow = size < (LITE ? 0 : 2); scene.add(im); if (!size) boulders.push(im);
  }));
  return boulders;
}

/** 관 안쪽에서 흘러나와 수면으로 떨어지는 입체 물줄기와 물방울 (2번 층: 배경 굴절) */
export function createSpoutWater(scene, shared) {
  const { x: SX, y: SY, r: R, zLip, zHit } = SPOUT, slope = 0.024;
  // 관 안쪽 바닥에서 시작해 둥근 턱을 넘어 포물선으로 수면까지 이어지는 하나의 입체 물줄기
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(SX, SY - R + 0.064, -15.85),
    new THREE.Vector3(SX, SY - R + 0.044, -15.15),
    new THREE.Vector3(SX, SY - R + 0.034, zLip - 0.08),
    new THREE.Vector3(SX, SY - R + 0.012, zLip + 0.02),
    new THREE.Vector3(SX, -0.135, zLip + 0.135),
    new THREE.Vector3(SX, -0.305, zLip + 0.255),
    new THREE.Vector3(SX, G.WATER_Y, zHit),
    new THREE.Vector3(SX, G.WATER_Y - 0.06, zHit + 0.035),
  ]);

  const ns = LOW ? 36 : 76, nt = LOW ? 20 : 40, P = [], N = [], UV = [], I = [];
  const side = new THREE.Vector3(1, 0, 0), nrm = new THREE.Vector3(), pt = new THREE.Vector3(), tan = new THREE.Vector3();
  for (let i = 0; i <= ns; i++) {
    const s = i / ns; curve.getPoint(s, pt); curve.getTangent(s, tan);
    nrm.crossVectors(tan, side).normalize(); if (nrm.y < 0 && s < 0.55) nrm.negate();
    const inPipe = 1 - G.smooth(0.32, 0.52, s), fall = G.smooth(0.40, 1.0, s);
    const foot = G.smooth(0.84, 0.98, s); // 수면에 닿는 끝자락이 살짝 퍼지며 거품으로 녹아든다
    // 관 안에서는 원형 내벽을 따라 넓게 고였다가 주둥이를 넘으며 자연스럽게 오므라드는 물혀 모양
    const hw = 0.29 * inPipe + (1 - inPipe) * (0.205 - 0.052 * Math.sin(fall * Math.PI * 0.78) + 0.042 * foot);
    const ht = 0.042 * inPipe + (1 - inPipe) * (0.045 - 0.012 * fall + 0.012 * foot);
    const ycPipe = SY - (pt.z - zLip) * slope;

    for (let j = 0; j <= nt; j++) {
      const u = j / nt, a = u * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const dx = ca * hw;
      // 관 안에서는 양옆 가장자리가 원형 관 내벽 곡률(R - sqrt(R² - dx²))을 따라 위로 감싸 네모 귀가 절대 생기지 않는다
      const wallLift = (R - Math.sqrt(Math.max(0.02, R * R - dx * dx)));
      const pipeY = ycPipe - R + wallLift + (0.5 + 0.5 * sa) * Math.max(0.004, 0.088 - wallLift * 0.92);
      // 낙하 구간: 매끈한 둥근 타원 물혀 단면
      const arch = (1 - fall * 0.55) * (ca * ca) * 0.020;
      const freeY = pt.y + nrm.y * (sa * ht) + arch;
      const freeZ = pt.z + nrm.z * (sa * ht);

      const vx = pt.x + dx;
      const vy = pipeY * inPipe + freeY * (1 - inPipe);
      const vz = pt.z * inPipe + freeZ * (1 - inPipe);
      P.push(vx, vy, vz);

      const nx = ca * 0.85, ny = nrm.y * sa / Math.max(ht, 0.012) * 0.14, nz = nrm.z * sa / Math.max(ht, 0.012) * 0.14;
      const nl = Math.hypot(nx, ny, nz) || 1;
      N.push(nx / nl, ny / nl, nz / nl);
      UV.push(u, s);
    }
  }
  const stride = nt + 1;
  for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
    const p = i * stride + j, q = p + stride; I.push(p, q, p + 1, p + 1, q, q + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.setIndex(I);

  const streamMat = new THREE.ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false, side: THREE.FrontSide,
    vertexShader: `uniform float uTime,uRain; varying vec3 vW,vN; varying vec2 vUv; varying float vCord;
      void main(){
        vUv=uv; float s=uv.y, a=uv.x*6.283185, ca=cos(a);
        float fall=smoothstep(.40,1.,s), swell=1.+uRain*.22;
        float ph=s*7.5-uTime*10.5;
        vec3 p=position;
        p.x=(${SX.toFixed(2)})+(p.x-(${SX.toFixed(2)}))*swell*(1.+.09*fall*sin(ph*1.3+ca*1.4));
        // 위는 매끈하고 아래로 갈수록 흔들리며 3~4가닥 둥근 물줄기로 갈라진다
        float cord=.5+.5*cos(ca*8.8+.6*sin(ph*.8+ca*2.)+.3*sin(s*12.-uTime*14.));
        vCord=cord;
        float pinch=mix(1.,.46+.82*cord,smoothstep(.48,.96,s));
        vec3 n=normal;
        p+=vec3(0.,n.y,n.z)*.015*(pinch-1.)*smoothstep(.45,.96,s);
        p.x+=fall*fall*(.025*sin(ph)+.014*sin(ph*1.8+1.9));
        p.z+=fall*fall*(.018*cos(ph*1.2)+.009*sin(ph*2.2+.7))+.026*uRain*fall;
        vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz;
        vec3 wn=normalize(mat3(modelMatrix)*normalize(n+vec3(ca*(1.-cord)*.28*fall,0.,0.)));
        vN=wn; gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: NOISE + ENV + `uniform float uTime,uRain,uCold; varying vec3 vW,vN; varying vec2 vUv; varying float vCord;
      void main(){
        float s=vUv.y, a=vUv.x*6.283185, ca=cos(a), fall=smoothstep(.38,1.,s);
        // 아래쪽 골짜기만 세로로 자연스럽게 갈라지고 주 물줄기 가닥들은 끝까지 이어진다
        float rimKeep=smoothstep(.64,.88,abs(ca));
        float flowN=vn(vec2(ca*3.4,s*7.5-uTime*11.))*.65+vn(vec2(ca*7.5,s*15.-uTime*17.))*.35;
        float strand=max(vCord,rimKeep*.82)+flowN*.30-.14;
        float splitT=.32*smoothstep(.54,.96,s);
        float splitMask=smoothstep(splitT,splitT+.22,strand);
        // 관 안쪽에서는 수면 양옆 가장자리가 젖은 관 내벽으로 자연스럽게 스며들고, 낙하 구간도 둥글게 마감된다
        float meniscus=mix(smoothstep(1.,.46,abs(ca)),smoothstep(1.,.84,abs(ca)),smoothstep(.28,.54,s));
        splitMask*=meniscus;
        if(splitMask<.025) discard;

        // 세로로 길게 늘어난 매끈한 물결 법선
        float e=.08, n0=vn(vec2(ca*2.6,s*5.5-uTime*9.5)), nx=vn(vec2(ca*2.6+e,s*5.5-uTime*9.5)), ny=vn(vec2(ca*2.6,s*5.5+e-uTime*9.5));
        vec2 rip=vec2(n0-nx,n0-ny)*(.22+1.35*fall*fall);
        vec3 n=normalize(vN+vec3(rip.x,rip.y*.25,rip.y*.4));
        vec3 v=normalize(vW-cameraPosition);
        float ndv=max(dot(-v,n),0.), f=.02+.98*pow(1.-ndv,4.5);

        vec3 vnView=(viewMatrix*vec4(n,0.)).xyz;
        vec2 sc=gl_FragCoord.xy/res, refr=vnView.xy*vec2(res.y/res.x,1.)*(.013+.011*(1.-fall))*meniscus;
        vec3 under=texture2D(tBack,clamp(sc-refr,.002,.998)).rgb;
        float cav=smoothstep(-15.75,${(zLip - 0.01).toFixed(2)},vW.z);
        // 관 지붕 아래에서는 하늘 반사가 가려지고 주둥이 밖으로 나오며 하늘빛을 비춘다
        float skyVis=smoothstep(${(zLip - 0.11).toFixed(2)},${(zLip + 0.06).toFixed(2)},vW.z);
        under*=mix(vec3(.97,.99,1.),vec3(.88,.94,.96),fall);

        vec3 r=reflect(v,n); r.y=abs(r.y)*.85+.06;
        vec3 skyRef=env(normalize(r))*.75*skyVis;
        vec3 col=mix(under,skyRef,f*.46*skyVis);

        // 아래로 내려가며 포말이 섞이고 수면(WATER_Y) 위에서 거품 색으로 매끄럽게 녹아든다
        float fineStreak=vn(vec2(ca*11.,s*19.-uTime*18.));
        float foamStreak=smoothstep(.50,.90,flowN*.6+fineStreak*.4+.34*fall+.18*(1.-ndv))*smoothstep(.42,.95,s);
        float footFoam=smoothstep(${(G.WATER_Y + 0.085).toFixed(3)},${(G.WATER_Y + 0.005).toFixed(3)},vW.y);
        foamStreak=max(foamStreak*.70,footFoam*.90);
        float backLit=dot(under,vec3(.3,.6,.1));
        vec3 foamLit=(env(vec3(0.,1.,0.))*2.0+uSunColor*(.038+.055*smoothstep(.06,.48,backLit)))*cav;
        foamLit=min(foamLit,vec3(1.22));
        col=mix(col,foamLit,clamp(foamStreak*(.66+.18*uRain)*skyVis,0.,.90));

        col+=uSunColor*(pow(max(dot(r,uSunDir),0.),800.)*1.1+pow(max(dot(r,uSunDir),0.),45.)*.025)*(1.-uRain*.8)*skyVis;
        col=mix(col,vec3(.62,.70,.78)*envK*1.3,uCold*.10*skyVis);

        float plungeFade=smoothstep(${(G.WATER_Y - 0.004).toFixed(3)},${(G.WATER_Y + 0.055).toFixed(3)},vW.y);
        float deepFade=smoothstep(-15.75,-15.05,vW.z);
        float alpha=clamp(splitMask*(.78+.20*foamStreak)*plungeFade*deepFade,0.,1.);
        if(alpha<.02) discard;
        gl_FragColor=vec4(col,alpha);
      }`,
  });
  const stream = new THREE.Mesh(geo, streamMat);
  stream.layers.set(2); stream.renderOrder = 6; stream.frustumCulled = false;
  scene.add(stream);

  // 수면에 부딪히는 자리 둘레에서만 미세하게 튀어 오르는 작은 물방울 윤슬
  const dropCount = LOW ? 8 : 18, base = new THREE.SphereGeometry(1, LOW ? 6 : 8, LOW ? 5 : 6);
  const dg = new THREE.InstancedBufferGeometry();
  dg.index = base.index; Object.assign(dg.attributes, base.attributes);
  const seeds = new Float32Array(dropCount * 4), rnd = G.rng(917);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
  dg.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  dg.instanceCount = dropCount;
  const dropMat = new THREE.ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime,uRain; attribute vec4 seed; varying float vA; varying vec2 vQ;
      void main(){
        vQ=position.xy;
        float T=.28+.24*seed.z, ph=fract(uTime/T+seed.x);
        float ang=.6+seed.x*5.1+floor(uTime/T)*2.1, sp=(.24+.42*seed.y)*(1.+uRain*.25), up=(.52+.55*seed.z);
        float t=ph*T;
        vec3 c=vec3(${SX.toFixed(2)},${(G.WATER_Y + 0.008).toFixed(3)},${zHit.toFixed(2)})+vec3(cos(ang)*sp*t+(seed.y-.5)*.14,up*t-5.4*t*t,abs(sin(ang))*sp*t*.85+.02);
        float rad=(.0032+.0038*seed.z)*(1.-ph*.35);
        vA=smoothstep(0.,.10,ph)*(1.-smoothstep(.68,1.,ph))*step(${(G.WATER_Y + 0.004).toFixed(3)},c.y);
        if(vA<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec4 p=viewMatrix*vec4(c,1.); p.xy+=position.xy*vec2(rad,rad*1.45);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: ENV + `varying float vA; varying vec2 vQ;
      void main(){
        float r=length(vQ), core=smoothstep(1.,.15,r);
        vec3 col=min(env(vec3(0.,1.,0.))*2.4+uSunColor*.09,vec3(1.4));
        gl_FragColor=vec4(col,core*vA*.55);
      }`,
  });
  const drops = new THREE.Mesh(dg, dropMat);
  drops.layers.set(2); drops.renderOrder = 7; drops.frustumCulled = false;
  scene.add(drops);
}

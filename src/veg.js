import { plants } from './veg/plants.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, LOW, MIN, MID, LITE } from './shared.js';
import { height, stand, mossMask, noise, rng } from './ground.js';
import { stampMoss, settle, mow } from './surface.js';

function foliage(factor=1) {
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: .83 });
  mat.customProgramCacheKey = () => String(factor);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `
      uniform float uTime, uWind;
      uniform vec4 uTouch, uFrog;
      uniform vec3 uSnail[3];
      // 달팽이 배 밑이면 1, y에는 그 자리의 높이
      vec2 below(vec3 p, vec3 a, vec3 b) { vec3 d=b-a; float k=clamp(dot(p.xz-a.xz,d.xz)/max(1e-4,dot(d.xz,d.xz)),0.,1.); vec3 q=a+d*k; return vec2(1.-smoothstep(.27,.52,length(p.xz-q.xz)),q.y); }
      varying float tip;
      varying vec3 eye;
    ` + s.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position;
      vec3 p = (instanceMatrix * vec4(position,1.)).xyz;
      tip = clamp(position.y*${factor.toFixed(1)},0.,1.);
      vec2 b = p.xz-uTouch.xz;
      vec2 push = b*(1.-smoothstep(.0,1.3,length(b)))*uTouch.w;
      float under = (1.-smoothstep(uFrog.w*.62,uFrog.w*1.15,length(p.xz-uFrog.xz)))*step(-9.,uFrog.y); // 개구리 몸에 눌린 이끼
      transformed.y -= under*max(0.,p.y-uFrog.y-.05*tip)/length(instanceMatrix[1].xyz);
      if(uSnail[1].y>-9. && distance(p.xz,uSnail[1].xz)<2.6) {
        vec2 a=below(p,uSnail[0],uSnail[1]), c=below(p,uSnail[1],uSnail[2]); if(c.x>a.x) a=c;
        transformed.y -= a.x*max(0.,p.y-a.y-.05*tip)/length(instanceMatrix[1].xyz);
      }
      // 다발마다 따로, 어쩌다 한 번 잎끝만 파르르 떤다. 이웃과 이어져 물결로 보이면 어지럽다
      float seed = fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453)*6.2832;
      push += vec2(cos(seed),sin(seed))*.02*(.5+uWind)*smoothstep(.93,1.,sin(uTime*.31+seed*3.))*sin(uTime*5.+seed+position.x*9.)*tip*tip;
      transformed.xz += (push * mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))
                       * tip*tip / dot(instanceMatrix[0].xz,instanceMatrix[0].xz);
      eye = cameraPosition-p;
    `);
    s.fragmentShader = `
      uniform float uWet, uSnow;
      uniform vec3 uTint;
      uniform vec3 uSunDir, uSunColor;
      varying float tip;
      varying vec3 eye;
    ` + s.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float top = smoothstep(.55,1.,tip);
      diffuseColor.rgb *= (1.-.29*uWet)*uTint;
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.62,.67,.70),top*top*top*uSnow);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor -= .54*uWet*top;
    `).replace('#include <opaque_fragment>', `
      float through = max(0.,-dot(normalize(eye),uSunDir));
      outgoingLight += diffuseColor.rgb*vec3(1.18,1.,.43)*uSunColor*tip*
                       (.10+.36*pow(through,4.));
      outgoingLight *= .46+.54*smoothstep(.12,.87,tip);
      ${MIN ? 'outgoingLight *= vec3(.66,.7,.6)*(.3+.7*smoothstep(.25,1.,tip));' : ''} // 그림자를 뺀 만큼 밑동을 어둡게
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export async function create({ scene: garden, camera, season: climate }) {
  const scene = new T.Group();
  scene.name = '식생';
  const { scene: model } = await new GLTFLoader().loadAsync('mdl/moss.glb');
  // 멀어질수록 잎의 법선을 위아래로 모아 반짝임을 줄인다.
  model.traverse(m => {
    if (!m.isMesh) return;
    const lift = [0,.27,.52][Number(m.name.at(-1))];
    if (LOW && lift === 0) return;
    const n = m.geometry.attributes.normal, v = new T.Vector3();
    for (let i=0;i<n.count;i++) {
      v.fromBufferAttribute(n,i);
      v.y += Math.sign(v.y)*lift;
      v.normalize();
      n.setXYZ(i,v.x,v.y,v.z);
    }
  });
  const rand = rng(1387), dew = rng(737), dewSites = [], patches = new Map();
  const mat = foliage(), obj = new T.Object3D();
  const spacing = MIN ? .64 : LOW ? .52 : .405;
  for (let i = -18; i < 18; i += spacing) for (let j = -14.9; j < 15; j += spacing) {
    const x = i+spacing*rand(), z = j+spacing*rand(), mask = mossMask(x,z);
    if (mask < rand()) continue;
    const y = height(x,z);
    if (y < -.53 || stand(x,z) > y) continue;
    const clump = noise(x*.77,z*.77), tone = noise(x*.38+70,z*.38);
    const kind = Math.min(2, Math.floor(noise(x*.47+5,z*.47)*3));
    const margin = Math.min(mask,mossMask(x+.42,z),mossMask(x-.42,z),mossMask(x,z+.42),mossMask(x,z-.42));
    const h = (.32+.74*clump+.24*rand())*(.13+.36*mask+.51*margin)*[1,.74,.6][kind];
    const w = (1.03+.31*rand())*(.65+.35*mask)*(MIN ? 1.5 : LOW ? 1.23 : 1);
    obj.position.set(x,y-.088,z);
    obj.rotation.set((rand()-.5)*.56,rand()*6.283,(rand()-.5)*.56);
    obj.scale.set(w,h,w);
    obj.updateMatrix();
    stampMoss(x,z,.5*w,h*.74-.088);
    const key = [Math.floor(x/4),Math.floor(z/4),kind].join(',');
    if (!patches.has(key)) patches.set(key, { kind, items: [] });
    const tint = new T.Color(.055+.11*tone*tone,.112+.106*tone,.015+.01*tone).multiplyScalar(.78+.45*rand());
    patches.get(key).items.push([obj.matrix.clone(),tint,new T.Sphere(obj.position.clone().add(new T.Vector3(0,h*.47,0)),.48+h*.37)]);
    if (dew() < .087) {
      const pos = model.getObjectByName('moss'+kind+0).geometry.attributes.position;
      let id = Math.floor(dew()*pos.count);
      for (let k=0;k<80;k++) {
        const n = Math.floor(dew()*pos.count);
        if (pos.getY(n)>pos.getY(id)) id=n;
      }
      const p = new T.Vector3().fromBufferAttribute(pos,id).applyMatrix4(obj.matrix);
      const r = dew()<.025 ? .25 : .05+dew()**2*.11;
      dewSites.push({x:p.x,y:p.y+r*.6,z:p.z,r});
    }
  }
  settle();
  const {season,setSeason,cull} = await plants(scene,patches,foliage);
  setSeason(climate);
  // 구역별로 먼저 거르고 같은 종과 같은 해상도의 다발을 한 번에 그린다.
  const counts = [0,0,0];
  for (const patch of patches.values()) {
    patch.bounds = new T.Sphere();
    for (const item of patch.items) patch.bounds.union(item[2]);
    counts[patch.kind] += patch.items.length;
  }
  const batches = counts.map((count,kind)=>[0,1,2].map(level=>{
    if (LOW && level === 0) return null;
    const geo = model.getObjectByName('moss'+kind+level).geometry;
    const mesh = new T.InstancedMesh(geo,mat,count);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true; mesh.castShadow = !MIN;
    mesh.setColorAt(0,new T.Color());
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }));
  const meshes = batches.flat().filter(Boolean);
  const view = new T.Frustum(), vp = new T.Matrix4(), previous = new T.Matrix4(), at = new T.Vector3(), facing = new T.Quaternion();
  let nextCull = 0;
  garden.add(scene);
  /** 시설 터의 이끼를 걷는다 */
  function clear(x, z, r) { mow(x, z, r); for (const patch of patches.values()) patch.items = patch.items.filter(([m]) => Math.hypot(m.elements[12] - x, m.elements[14] - z) > r); previous.elements.fill(0); nextCull = 0; }
  return { dewSites, clear, setSeason(s) { setSeason(s); previous.elements.fill(0); nextCull = 0; }, update(dt,t) {
    season(t);
    if (LITE && t < nextCull && at.distanceToSquared(camera.position) < .16 && facing.angleTo(camera.quaternion) < .015) return;
    if (LITE) { nextCull = t+.12; at.copy(camera.position); facing.copy(camera.quaternion); }
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if (previous.equals(vp)) return;
    previous.copy(vp);
    view.setFromProjectionMatrix(vp);
    // 화면 밖에서도 그림자가 안쪽으로 들어오는 가장자리만 여유를 둔다.
    for (const plane of view.planes) plane.constant += 1.1;
    cull(view);
    for (const mesh of meshes) mesh.count = 0;
    for (const {bounds,kind,items} of patches.values()) {
      if (!view.intersectsSphere(bounds)) continue;
      for (const [matrix,tint,sphere] of items) {
        if (!view.intersectsSphere(sphere)) continue;
        const d = camera.position.distanceToSquared(sphere.center);
        const level = LOW ? (d < (MIN ? 16 : 49) ? 1 : 2) : MID ? (d < 25 ? 0 : d < 256 ? 1 : 2) : d < 81 ? 0 : d < 576 ? 1 : 2;
        const mesh = batches[kind][level];
        mesh.setMatrixAt(mesh.count,matrix);
        mesh.setColorAt(mesh.count++,tint);
      }
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count>0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }};
}


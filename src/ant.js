import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, stand, onBridge, BRIDGE, ROCKS, mossMask, smooth } from './ground.js';
import { U, LOW } from './shared.js';
import { route } from './walk.js';

const V = T.Vector3, up = new V(0,1,0), { sin, cos, PI } = Math;
const clamp = T.MathUtils.clamp;
const angle = a => Math.atan2(sin(a),cos(a));
const stones = ROCKS.map(o=>({...o,y:height(o.x,o.z)}));
function floor(x,z) {
  let y = stand(x,z);
  if (onBridge(x,z)) {
    // veg/plants.js의 나뭇가지 중심선을 따라 둥근 단면 위에 착지한다.
    const t=.5+(x-BRIDGE.x)/(2*BRIDGE.half);
    const side=z-BRIDGE.z-.029*sin(6*t);
    return Math.max(y,BRIDGE.y-BRIDGE.width+.022*sin(9*t)+Math.sqrt(Math.max(0,BRIDGE.width**2-side**2)));
  }
  for (const o of stones) {
    const d = o.s**2-(x-o.x)**2-(z-o.z)**2;
    if (d>0) y = Math.max(y,o.y+.7*Math.sqrt(d));
  }
  return y;
}

// 각 조각을 가장 가까운 관절 하나에 묶어 그림자까지 패스당 한 번에 그린다.
function skin(model) {
  const bones = [], chunks = [], nodes = {};
  model.updateMatrixWorld();
  function visit(o,parent) {
    if (!parent || /^(Head$|Gaster$|Antenna_|Funiculus0_|Coxa|Femur|Tibia|Tarsus|Pad)/.test(o.name)) {
      const b = new T.Bone();
      b.name = o.name; b.position.setFromMatrixPosition(o.matrixWorld);
      if (parent) { parent.worldToLocal(b.position); parent.add(b); }
      nodes[o.name] = parent = b; bones.push(b);
    }
    if (o.isMesh) {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld), m = o.material;
      const n = g.attributes.position.count;
      const colors = new Float32Array(n*3), ids = new Uint16Array(n*4), weights = new Float32Array(n*4);
      const id = bones.indexOf(parent);
      for (let i=0;i<n;i++) {
        m.color.toArray(colors,i*3); ids[i*4] = id; weights[i*4] = 1;
      }
      g.setAttribute('color',new T.BufferAttribute(colors,3));
      g.setAttribute('finish',new T.BufferAttribute(new Float32Array(n).fill(m.roughness),1));
      g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
      g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
      chunks.push(g);
    }
    for (const child of o.children) visit(child,parent);
  }
  visit(model);
  const mat = new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{uWet:U.uWet,uSunDir:U.uSunDir,uSunColor:U.uSunColor});
    shader.vertexShader = 'attribute float finish; varying float gloss; varying vec3 shellP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n gloss=finish; shellP=position;');
    shader.fragmentShader = 'uniform float uWet; uniform vec3 uSunDir,uSunColor; varying float gloss; varying vec3 shellP;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        float silk=step(.49,gloss)*step(.1,diffuseColor.r);
        float abdomen=smoothstep(.115,.14,shellP.z);
        float head=1.-smoothstep(-.21,-.17,shellP.z);
        float seam=abs(fract((shellP.z-.116)/.095+.5)-.5);
        float band=abdomen*(1.-smoothstep(.01,.064,seam));
        float roughnessFactor=gloss*(1.-.17*uWet)+.09*band;
        vec3 p=shellP*vec3(840.,840.,620.);
        vec3 grain=sin(p.yzx+sin(p.zxy*1.73))*cos(p.xyz*1.23);
        float fine=1.-smoothstep(1.,6.,length(fwidth(p)));
        float reticle=sin(p.x+.6*sin(p.y))*sin(p.y+p.z*.68)+.6*cos(p.z-p.x*.54);
        float thread=cos(atan(shellP.x,shellP.y-.2)*163.+sin(shellP.z*104.));
        float weave=abdomen*(1.-smoothstep(.0,.24,seam))*(.5+.5*thread);
        roughnessFactor=clamp(roughnessFactor+fine*(.065*grain.x+.06*head*reticle+.055*weave),.08,.8);
        diffuseColor.rgb*=vec3(1.05,.89,.73)*(1.-.54*band);
        diffuseColor.rgb+=vec3(.024,.017,.009)*weave*fine;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+grain*fine*(.11+.065*head)+vec3(reticle*.048*head*fine,0.,0.));
      `)
      .replace('#include <opaque_fragment>',`
        float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
        vec3 lightDir=mat3(viewMatrix)*uSunDir;
        float sunward=smoothstep(-.15,.8,dot(normal,lightDir));
        outgoingLight*=vec3(1.,.89,.73);
        outgoingLight+=uSunColor*vec3(.06,.045,.027)*sunward*(rim*(.48+.52*abdomen)+silk*.45);
        #include <opaque_fragment>
      `);
  };
  const mesh = new T.SkinnedMesh(mergeGeometries(chunks),mat);
  mesh.add(bones[0]); mesh.bind(new T.Skeleton(bones));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new T.Sphere(new V(0,.2,0),1.3);
  return {mesh,nodes};
}

// 2관절 해석해. 발끝은 월드에 고정하고 종아리 끝에서 발목을 한 번 더 꺾는다.
function solve(l,inverse) {
  const {c,f,t,a,p} = l;
  const tip = l.foot.clone().applyMatrix4(inverse);
  const offset = tip.clone().sub(l.home);
  c.rotation.y = clamp(-offset.z*l.side*1.6,-.45,.45);
  const hip = f.position.clone().applyQuaternion(c.quaternion).add(c.position);
  const ankle = tip.clone().sub(p.position);
  const axis = ankle.clone().sub(hip), d = Math.max(.001,axis.length());
  axis.divideScalar(d);
  const h = (l.upper**2-l.lower**2+d*d)/(2*d);
  const pole = up.clone().addScaledVector(axis,-axis.y).normalize();
  const knee = hip.clone().addScaledVector(axis,h).addScaledVector(pole,Math.sqrt(Math.max(.0002,l.upper**2-h*h)));
  const q = c.quaternion.clone();
  for (const [bone,next,dir] of [[f,t,knee.clone().sub(hip)],[t,a,ankle.sub(knee)],[a,p,p.position.clone()]]) {
    const rot = new T.Quaternion().setFromUnitVectors(next.position.clone().normalize(),dir.clone().normalize());
    bone.quaternion.copy(q.invert()).multiply(rot); q.copy(rot);
    next.position.setLength(dir.length());
  }
}

let smallModel;
export async function create({scene, nest, at}) {
  const loader = new GLTFLoader();
  const glb = nest || LOW ? (smallModel ??= loader.loadAsync('mdl/ant_small.glb')) : loader.loadAsync('mdl/ant.glb');
  const {mesh:body,nodes:b} = skin((await glb).scene);
  if (LOW && nest) body.castShadow = false;
  const group = new T.Group(), pos = group.position, mouth = new V(), inverse = new T.Matrix4();
  scene.add(group); group.add(body);
  const [x,z,facing=.98] = nest ?? at ?? [.6,3]; // at: 지난번에 있던 자리와 바라보던 쪽
  pos.set(x,floor(x,z),z);
  let path=[], arrive, target, held, phase=0, yaw=facing, speed=0, settling=0;
  const legs = [];
  function plant(l,lead) {
    const v = l.home.clone().applyAxisAngle(up,yaw+PI).add(pos);
    v.x += lead*sin(yaw); v.z += lead*cos(yaw);
    if (onBridge(pos.x,pos.z) || onBridge(v.x,v.z)) v.z = clamp(v.z,BRIDGE.z-.28,BRIDGE.z+.28);
    v.y = floor(v.x,v.z)+.007;
    return v;
  }
  for (const side of [-1,1]) for (let i=1;i<=3;i++) {
    const id = i+'_'+(side>0?'R':'L');
    const [c,f,t,a,p] = ['Coxa','Femur','Tibia','Tarsus','Pad'].map(k=>b[k+id]);
    const l = {side,c,f,t,a,p,upper:t.position.length(),lower:a.position.length(),
      home:p.getWorldPosition(new V()).sub(pos), parity:(i+(side>0?1:0))%2};
    l.foot = plant(l,0); legs.push(l);
  }
  const jaw = new T.Group(); jaw.position.set(0,-.064,-.264); b.Head.add(jaw);
  const api = {group,pos,mouth,onStep:null,busy:false,get yaw(){return yaw},get speed(){return speed},
    walkTo(x,z,cb) { path=route(pos.x,pos.z,x,z); arrive=cb; },
    stop() { path=[]; arrive=null; speed=0; },
    lookAt(v) { target=v; },
    hold(o) { held?.removeFromParent(); held=o; if(o){ jaw.add(o); o.position.set(0,0,0); } },
    update
  };
  function update(dt,time) {
    const oldYaw = yaw;
    speed=0;
    if (path.length) {
      const [x,z]=path[0], dx=x-pos.x, dz=z-pos.z, d=Math.hypot(dx,dz);
      const turn=angle(Math.atan2(dx,dz)-yaw);
      yaw+=clamp(turn,-dt*5,dt*5);
      if (Math.abs(turn)<.35 || d<.005) {
        const step=Math.min(d,dt*(api.busy?1.5:.9)*(onBridge(pos.x,pos.z)?1:1-.5*mossMask(pos.x,pos.z)));
        if (d>0) { pos.x+=dx*step/d; pos.z+=dz*step/d; }
        speed=step/Math.max(.00001,dt);
        pos.y=floor(pos.x,pos.z);
        if (d<=step) { path.shift(); if (!path.length) { const cb=arrive; arrive=null; cb?.(); } }
      }
    }
    if (!path.length && target && nest) {
      const turn=angle(Math.atan2(target.x-pos.x,target.z-pos.z)-yaw);
      yaw+=clamp(turn,-dt*5,dt*5);
    }
    const moving = speed>0 || oldYaw!==yaw;
    if (moving) settling=1.46;
    if (settling>0) {
      const inc=Math.max(dt*2.8, (speed*dt+.5*Math.abs(yaw-oldYaw))/.34);
      phase+=inc;
      if (!moving) settling-=inc;
    }
    let y=0, pitch=0, roll=0;
    const groom=moving||held||target?0:Math.max(0,1-Math.abs(time%13-8))*Math.max(0,sin(time*10));
    for (const l of legs) {
      const t=(phase+l.parity*.5)%1;
      if (t<.46 && settling>.46 && !l.from) {
        l.from=l.foot.clone(); l.to=plant(l,speed>0?.075:0);
      }
      if (l.from) {
        const k=settling<=0||t>=.46?1:t/.46;
        l.foot.lerpVectors(l.from,l.to,smooth(0,1,k)); l.foot.y+=.075*sin(k*PI);
        if (k===1) {
          l.from=null;
          const {x,z}=l.foot;
          api.onStep?.(l.foot.clone(),onBridge(x,z)?'wood':mossMask(x,z)>.45?'moss':'soil',.12+speed*.2);
        }
      }
      const h=(l.from?l.to.y:l.foot.y)-.007-pos.y;
      y+=h/6; pitch-=h*l.home.z; roll+=h*l.home.x/ .72;
    }
    group.rotation.y=yaw+PI;
    body.rotation.set(clamp(pitch,-.7,.7),0,clamp(roll,-.7,.7));
    const arch=onBridge(pos.x,pos.z) ? .085*smooth(0,.46,BRIDGE.half-Math.abs(pos.x-BRIDGE.x)) : 0;
    body.position.y=arch+clamp(y,-.28,.34)+.003*sin(time*3)+(moving?.008*sin(phase*4*PI):0);
    body.updateWorldMatrix(true,false);
    inverse.copy(body.matrixWorld).invert();
    const greeting = target && nest ? smooth(1.7,1.1,target.distanceTo(pos)) : 0;
    const look=target?clamp(angle(Math.atan2(target.x-pos.x,target.z-pos.z)-yaw),-.7,.7):.13*sin(time*1.75);
    b.Head.rotation.set(.09*sin(time*2.3)-.24*groom,look,.11*sin(time*1.3));
    b.Gaster.rotation.x=.04*sin(time*2.4);
    for (const s of [-1,1]) {
      const id=s>0?'R':'L';
      b['Antenna_'+id].rotation.set(-.32+.32*sin(time*3.4+s)-.4*groom+.19*greeting,s*(.28*sin(time*4+s)+groom*.45+.5*greeting),0);
      b['Funiculus0_'+id].rotation.x=-.55+.43*sin(time*4.7+s*2);
    }
    for (const l of legs) {
      const save=l.foot;
      if (groom && l===legs[0]) l.foot=save.clone().lerp(body.localToWorld(new V(-.14,.22,-.48)),groom);
      solve(l,inverse); l.foot=save;
    }
    jaw.getWorldPosition(mouth);
  }
  update(0,0);
  return api;
}

import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, stand, onBridge, BRIDGE, BOUND, WATER_Y, mossMask, clearance, reachable, stream, smooth } from './ground.js';
import { surface } from './surface.js';
import { U, LOW } from './shared.js';
import { route } from './walk.js';
import { ripple } from './water.js';
import { sidestep } from './meet.js';

const V = T.Vector3, up = new V(0,1,0), { sin, cos, PI } = Math;
const clamp = T.MathUtils.clamp;
const angle = a => Math.atan2(sin(a),cos(a));
const BELLY = [[-.42,0],[-.24,0],[.2,0],[.36,0],[0,.24],[0,-.24],[-.3,.17],[-.3,-.17]]; // 몸 밑에서 살필 자리(앞뒤, 좌우)
const wet = (x,z) => height(x,z)<WATER_Y-.1 && !onBridge(x,z);
function floor(x,z) {
  if (onBridge(x,z)) {
    // veg/plants.js의 나뭇가지 중심선을 따라 둥근 단면 위에 착지한다.
    const t=.5+(x-BRIDGE.x)/(2*BRIDGE.half);
    const side=z-BRIDGE.z-.029*sin(6*t);
    return Math.max(stand(x,z),BRIDGE.y-BRIDGE.width+.022*sin(9*t)+Math.sqrt(Math.max(0,BRIDGE.width**2-side**2)));
  }
  return Math.max(surface(x,z),WATER_Y-.035); // 물에는 배를 대고 뜬다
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
  let path=[], arrive, target, held, phase=0, yaw=facing, speed=0, settling=0, afloat=false, adrift=0, lap=0, hump=0;
  const front=new V(), side=new V(), tilt=new V(0,1,0), slope=new V(), basis=new T.Matrix4(), Q=group.quaternion;
  // 밟고 선 면의 기울기에 맞춰 몸을 눕힌다. 가파른 바위에서는 벽을 타듯 선다
  function pose(k) {
    const dx=sin(yaw), dz=cos(yaw), {x,z}=pos, e=.24, on=onBridge(x,z);
    const a=on||afloat?0:clamp((floor(x+dx*e,z+dz*e)-floor(x-dx*e,z-dz*e))/(2*e),-4,4);
    const b=on||afloat?0:clamp((floor(x+dz*e,z-dx*e)-floor(x-dz*e,z+dx*e))/(2*e),-4,4);
    slope.set(-a*dx-b*dz,1,-a*dz+b*dx).normalize();
    tilt.lerp(slope,k).normalize();
    front.set(dx,0,dz).addScaledVector(tilt,-dx*tilt.x-dz*tilt.z).normalize();
    side.crossVectors(front,tilt);
    Q.setFromRotationMatrix(basis.makeBasis(side,tilt,slope.copy(front).negate()));
    group.updateMatrixWorld();
  }
  pose(1);
  const legs = [];
  function plant(l,lead) {
    const v = l.home.clone().applyQuaternion(Q).add(pos).addScaledVector(front,lead);
    if (onBridge(pos.x,pos.z) || onBridge(v.x,v.z)) {
      if (onBridge(pos.x,pos.z)) v.z = clamp(v.z,BRIDGE.z-.28,BRIDGE.z+.28);
      v.y = floor(v.x,v.z)+.007;
      return v;
    }
    // 몸이 선 방향으로 발을 뻗어 처음 닿는 겉면을 짚는다
    let last=.5; v.addScaledVector(tilt,.5);
    for (let i=0;i<12;i++) {
      const gap=v.y-floor(v.x,v.z)-.007;
      if (gap<=0) { if (i) v.addScaledVector(tilt,.08*gap/(gap-last)); break; }
      last=gap; v.addScaledVector(tilt,-.08);
    }
    return v;
  }
  for (const s of [-1,1]) for (let i=1;i<=3;i++) {
    const id = i+'_'+(s>0?'R':'L');
    const [c,f,t,a,p] = ['Coxa','Femur','Tibia','Tarsus','Pad'].map(k=>b[k+id]);
    const l = {side:s,c,f,t,a,p,upper:t.position.length(),lower:a.position.length(),
      home:p.getWorldPosition(new V()), parity:(i+(s>0?1:0))%2};
    group.worldToLocal(l.home);
    l.foot = plant(l,0); legs.push(l);
  }
  const jaw = new T.Group(); jaw.position.set(0,-.064,-.264); b.Head.add(jaw);
  const api = {group,pos,mouth,onStep:null,busy:false,around:[],get gaze(){return target},get yaw(){return yaw},get speed(){return speed},get afloat(){return afloat},
    walkTo(x,z,cb) { path=route(pos.x,pos.z,x,z); arrive=cb; adrift=0; },
    stop() { path=[]; arrive=null; speed=0; },
    lookAt(v) { target=v; },
    hold(o) { held?.removeFromParent(); held=o; if(o){ jaw.add(o); o.position.set(0,0,0); } },
    update
  };
  function update(dt,time) {
    const oldYaw = yaw;
    speed=0;
    const was=afloat; afloat=wet(pos.x,pos.z);
    if (afloat!==was && dt) { ripple(pos.x,pos.z,1); api.onSplash?.(pos,afloat); }
    if (afloat) {
      // 물살에 실려 떠내려간다. 가만두면 한참 뒤 가까운 물가로 헤엄쳐 나온다
      const [mid,dx,dz]=stream(pos.z), k=pos.z<BOUND.z1-1.4?1:0, v=.34*dt;
      pos.x+=(dx*k+clamp(mid-pos.x,-1,1)*.12)*v; pos.z+=dz*k*v;
      if (!path.length) yaw+=dt*.32*sin(time*.23+pos.z*.4);
      if ((lap-=dt)<0) { lap=.75; ripple(pos.x,pos.z,path.length?.42:.24); }
      if (!path.length && (adrift+=dt)>9 || !k && !path.length) {
        adrift=0; const s=Math.random()<.5?-1:1, z=Math.min(pos.z+.8,BOUND.z1-1);
        out: for (const w of [s,-s]) for (let d=.6;d<4.5;d+=.15) { const x=stream(z)[0]+w*d; if (height(x,z)>WATER_Y+.16 && clearance(x,z)>.2 && reachable(x,z)) { path=route(pos.x,pos.z,x+w*.4,z); break out; } }
      }
    }
    if (path.length) {
      const [x,z]=path[0], dx=x-pos.x, dz=z-pos.z, d=Math.hypot(dx,dz);
      const turn=angle(Math.atan2(dx,dz)-yaw);
      yaw+=clamp(turn,-dt*(afloat?2.4:5),dt*(afloat?2.4:5));
      if (Math.abs(turn)<(afloat?.9:.35) || d<.005) {
        // 비탈에서는 겉면을 따라 잰 거리로 걷는다
        const rise=afloat||!d?0:(floor(pos.x+dx/d*.06,pos.z+dz/d*.06)-floor(pos.x,pos.z))/.06, climb=Math.max(.16,1/Math.hypot(1,rise));
        const pace=dt*(afloat?.62:(api.busy?1.5:.9)*(onBridge(pos.x,pos.z)?1:1-.3*mossMask(pos.x,pos.z))*(rise>0?1-.25*(1-climb):1));
        const step=Math.min(d,pace*climb);
        if (d>0) { pos.x+=dx*step/d; pos.z+=dz*step/d; }
        speed=d>step?pace/Math.max(.00001,dt):step/Math.max(.00001,dt);
        const met=!afloat && !onBridge(pos.x,pos.z) && sidestep(pos,api.around,.3,reachable); // 다른 생물은 뚫지 않고 돌아간다
        if (d<=step || met && Math.hypot(x-met.x,z-met.z)<met.r+.36) { path.shift(); if (!path.length) { const cb=arrive; arrive=null; cb?.(); } }
      }
    }
    if (!path.length && target && nest && !afloat) {
      const turn=angle(Math.atan2(target.x-pos.x,target.z-pos.z)-yaw);
      yaw+=clamp(turn,-dt*5,dt*5);
    }
    const level=floor(pos.x,pos.z)+(afloat?.012*sin(time*1.9)+.006*sin(time*3.1):0);
    pos.y=dt?pos.y+clamp(level-pos.y,-2.6*dt,1.9*dt):level;
    pose(1-Math.exp(-dt*9));
    const moving = speed>0 || oldYaw!==yaw;
    if (moving) settling=1.46;
    if (settling>0) {
      const inc=Math.max(dt*2.8, (speed*dt+.5*Math.abs(yaw-oldYaw))/.34);
      phase+=inc;
      if (!moving) settling-=inc;
    }
    let y=0, pitch=0, roll=0;
    const groom=moving||held||target?0:Math.max(0,1-Math.abs(time%13-8))*Math.max(0,sin(time*10));
    if (afloat) phase+=dt*(path.length?1.5:.35);
    for (const l of legs) {
      const t=(phase+l.parity*.5)%1;
      if (afloat) { // 다리를 벌리고 물을 젓는다
        const a=2*PI*t, reach=path.length?.13:.045; l.from=null; settling=1.46;
        l.foot.copy(l.home); l.foot.x*=1.12; l.foot.y+=.035+.03*Math.max(0,sin(a)); l.foot.z+=reach*cos(a);
        group.localToWorld(l.foot); continue;
      }
      if (!l.from && settling<=.46 && l.foot.distanceTo(slope.copy(l.home).applyMatrix4(group.matrixWorld))>.5) settling=1.46;
      if (t<.46 && settling>.46 && !l.from) {
        l.from=l.foot.clone(); l.to=plant(l,speed>0?.075:0);
      }
      if (l.from) {
        const k=settling<=0||t>=.46?1:t/.46;
        l.foot.lerpVectors(l.from,l.to,smooth(0,1,k)); l.foot.addScaledVector(tilt,.075*sin(k*PI));
        if (k===1) {
          l.from=null;
          const {x,z}=l.foot;
          api.onStep?.(l.foot.clone(),onBridge(x,z)?'wood':clearance(x,z)<0?'rock':mossMask(x,z)>.45?'moss':'soil',.12+speed*.2);
        }
      }
      const h=slope.copy(l.from?l.to:l.foot).applyMatrix4(inverse.copy(group.matrixWorld).invert()).y-.007;
      y+=h/6; pitch-=h*l.home.z; roll+=h*l.home.x/ .72;
    }
    body.rotation.set(clamp(pitch,-.7,.7),0,clamp(roll,-.7,.7));
    const arch=onBridge(pos.x,pos.z) ? .085*smooth(0,.46,BRIDGE.half-Math.abs(pos.x-BRIDGE.x)) : 0;
    body.position.y=arch+clamp(y,-.28,.34)+.003*sin(time*3)+(moving&&!afloat?.008*sin(phase*4*PI):0);
    // 모난 곳을 넘을 때 배와 머리가 파묻히지 않게 몸을 띄운다
    let over=0;
    if (!afloat && !onBridge(pos.x,pos.z)) for (const [s,w] of BELLY) over=Math.max(over,(floor(pos.x+front.x*s+side.x*w,pos.z+front.z*s+side.z*w)-pos.y-front.y*s-side.y*w)*tilt.y-body.position.y-.03);
    hump+=(Math.min(over,.4)-hump)*(dt?1-Math.exp(-dt*10):1); body.position.y+=hump;
    if (afloat) body.rotation.set(.035*sin(time*1.7),0,.05*sin(time*1.3));
    body.updateWorldMatrix(true,false);
    inverse.copy(body.matrixWorld).invert();
    const greeting = target && nest ? smooth(1.7,1.1,Math.hypot(target.x-pos.x,target.z-pos.z)) : 0;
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

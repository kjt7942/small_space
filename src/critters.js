import * as T from 'three';
import { frog } from './boong/frog.js';
import { snail as gardenSnail } from './boong/snail.js';
import { dragonflies } from './boong/dragonfly.js';
import { beeBody, beeWings } from './boong/bees.js';
import { BUTTERFLIES, wingSkin } from './boong/crafts.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, normal, smooth, PATH, TRAIL, rng } from './ground.js';
import { U } from './shared.js';
import { create as createAnt } from './ant.js';

const V=T.Vector3, {sin,cos,PI,sqrt}=Math, up=new V(0,1,0);
function draw(root,g,color,roughness=.43) {
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness}));
  m.castShadow=m.receiveShadow=true;
  root.add(m);
  return m;
}
function oval(x,y,z,a,b,c) {
  return new T.SphereGeometry(1,16,10).scale(a,b,c).translate(x,y,z);
}
function ground(root,x,z) {
  root.position.set(x,height(x,z),z);
  root.quaternion.setFromUnitVectors(up,new V(...normal(x,z)));
}

// PillShell 원본의 열한 등판을 두 자세로 표본화해 정점 단위로 말아 준다.
function pill(root) {
  ground(root,-.72,2.6);
  const cuts=[-1,-.89,-.78,-.65,-.47,-.28,-.08,.12,.32,.52,.72,1];
  const flat=[], curled=[], colors=[], indices=[], rand=rng(19);
  for(let i=0;i<11;i++) {
    const rows=[0,.055,.16,.42,.78,.94,1];
    rows.forEach((f,j)=>{
      const u=cuts[i]+(cuts[i+1]-cuts[i])*f, w=sqrt(Math.max(.001,1-Math.abs(u)**2.25));
      const q=[-.004,0,.003,.004,.002,0,-.004][j], r=.181+q;
      for(let k=0;k<=32;k++) {
        const h=(k/32-.5)*PI, id=flat.length/3;
        flat.push(sin(h)*(.198+q)*w,.052+(.184+q)*cos(h)*w,.3*u-.018*sin(h)**2*w);
        curled.push(sin(h)*r,.185+r*cos(h)*cos(PI*u),r*cos(h)*sin(PI*u));
        const tone=rand()<.046?0x796650:[0x322923,0x967d63,0x59483a,0x403632,0x392f2c,0x332a29,0x241c19][j];
        new T.Color(tone).multiplyScalar(.82+.32*rand()).toArray(colors,id*3);
        if(j&&k) indices.push(id-34,id-1,id,id-34,id,id-33);
      }
    });
  }
  function shell(data) {
    const g=new T.BufferGeometry().setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(data,3)); g.computeVertexNormals(); return g;
  }
  const g=shell(flat), ball=shell(curled);
  for(const name of ['position','normal']) g.morphAttributes[name]=[ball.attributes[name]];
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const plates=draw(root,g,0xffffff); plates.material.vertexColors=true;
  const parts=[oval(0,.059,0,.145,.05,.28)];
  for(const s of [-1,1]) {
    parts.push(oval(s*.069,.09,.255,.018,.018,.022));
    for(let i=-3;i<=3;i++) parts.push(oval(.132*s,.033,i*.062,.049,.031,.014));
  }
  const legs=draw(root,mergeGeometries(parts),0x231913);
  let timer=0;
  return {poke(){timer=4},update(dt){
    timer=Math.max(0,timer-dt);
    const k=plates.morphTargetInfluences[0]=T.MathUtils.damp(plates.morphTargetInfluences[0],timer>0?1:0,timer>0?12:3,dt);
    legs.scale.setScalar(1-k); legs.position.y=.17*k;
  }};
}

function lady(root,scene) {
  const sites=[[1.82,2.1],[-1.65,4.3],[2.3,5.8]].map(([x,z],i)=>{
    const leaf=new T.PlaneGeometry(.78,1.42,16,30).rotateX(-PI/2), p=leaf.attributes.position;
    for(let j=0;j<p.count;j++) {
      const u=p.getX(j),v=p.getZ(j);
      p.setXYZ(j,u*cos(v*2.18),.24+.32*v+.3*Math.abs(u)*cos(v*2.18)-.09*v*v,v);
    }
    leaf.computeVertexNormals();
    const rgb=[];
    for (let j=0;j<p.count;j++) {
      const x=Math.abs(p.getX(j)), z=p.getZ(j);
      const rib=Math.exp(-x*135)+.32*Math.exp(-45*sin((z-.61*x)*22)**2);
      new T.Color(0x364d22).multiplyScalar(.75+.45*z+.58*rib+.09*sin(213*z+103*x)).toArray(rgb,3*j);
    }
    leaf.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const m=draw(scene,leaf,0xffffff,.68); m.material.vertexColors=true; m.material.side=T.DoubleSide;
    m.rotation.y=i*2; m.position.set(x,height(x,z),z);
    const base=m.localToWorld(new V(0,0,-.69));
    const stem=new T.CatmullRomCurve3([new V(x,height(x,z)-.09,z),base.clone().add(new V(0,-.07,0)),base.clone().add(new V(0,.03,0))]);
    draw(scene,new T.TubeGeometry(stem,9,.016,6),0x485022);
    return m.position.clone().add(new V(0,.26,0));
  });
  root.position.copy(sites[0]);
  const dark=[oval(0,.077,0,.185,.066,.25),oval(0,.13,-.174,.153,.101,.128),oval(0,.084,-.275,.094,.068,.072)];
  const covers=[],wings=[],ivory=[];
  for(const s of [-1,1]) {
    for(let j=-1;j<=1;j++) dark.push(oval(.16*s,.047,j*.143,.072,.022,.019));
    ivory.push(oval(.102*s,.186,-.215,.035,.028,.04));
    const g=new T.SphereGeometry(1,48,32,s>0?PI/2:-PI/2,PI,0,PI/2);
    const p=g.attributes.position, colors=[];
    for(let i=0;i<p.count;i++) {
      const x=Math.abs(p.getX(i)),z=p.getZ(i);
      const spot=Math.min(Math.hypot(x,z+.66)-.21,Math.hypot(x-.67,z+.31)-.19,
        Math.hypot(x-.36,z-.34)-.2,Math.hypot(x-.79,z-.35)-.15);
      new T.Color(0x160e0c).lerp(new T.Color(0xb13212),smooth(-.035,.035,spot)*smooth(0,.032,x)).toArray(colors,3*i);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.scale(.216,.188,.242).translate(0,0,.196);
    const m=draw(root,g,0xffffff,.29); m.material.vertexColors=true; m.material.side=T.DoubleSide;
    m.position.set(s*.002,.087,-.163); covers.push(m);
    const wing=draw(root,oval(s*.05,0,.235,.085,.006,.236),0x806043);
    wing.position.set(s*.066,.098,-.12); wings.push(wing);
  }
  draw(root,mergeGeometries(dark),0x171311); draw(root,mergeGeometries(ivory),0xb5a27b);
  let index=0,t=0;
  return {poke(){if(!t)t=.001},update(dt,time){
    const open=smooth(0,.32,t)*smooth(3,2.6,t);
    if(t) {
      t+=dt;
      const a=sites[index],b=sites[(index+1)%sites.length],f=smooth(.3,2.7,t);
      root.position.lerpVectors(a,b,f); root.position.y+=1.35*sin(f*PI);
      root.rotation.y=T.MathUtils.lerp(index*2,Math.atan2(a.x-b.x,a.z-b.z),open);
      if(t>=3){t=0; index=(index+1)%sites.length;}
    } else root.rotation.y=index*2;
    root.rotation.x=-.31+.48*open;
    covers.forEach((m,i)=>{
      m.rotation.set(-.42*open,(2*i-1)*open*1.08,0);
      wings[i].visible=open>.45; wings[i].rotation.set(open*(-.3+.72*sin(65*time)),(2*i-1)*1.48*open,0);
    });
  }};
}

function snail(root) {
  const model=gardenSnail();
  root.add(model.g); model.g.scale.setScalar(2);
  ground(root,12,5); root.position.y-=.09; root.visible=U.uWet.value>.6;
  let elapsed=99;
  return {poke(){elapsed=0},update(dt,t){
    root.visible=U.uWet.value>.6;
    elapsed+=dt;
    if(root.visible)model.tick(t,0,null,true,elapsed);
  }};
}

function treeFrog(root) {
  const model=frog(false);
  root.add(model); ground(root,-9.15,5.5); root.quaternion.identity(); root.position.y-=.09;
  model.scale.setScalar(2.05); model.rotation.y=1.8;
  const [,sac,...eyes]=model.children;
  sac.material.transparent=false; sac.material.opacity=1;
  let blink=0;
  return {poke(){blink=.24},update(dt,t){
    model.userData.tick(t,.3);
    if(U.uWet.value<=.6)sac.scale.setScalar(.055);
    if(blink>0) {
      blink=Math.max(0,blink-dt);
      for(const eye of eyes)eye.scale.y=1-.92*sin(PI*blink/.24);
    }
  }};
}

function visitors(scene,list) {
  const air=new T.Group(); scene.add(air);
  const pond=new T.Group(); air.add(pond);
  pond.position.set(-6.8,1.45,2.8);
  const fly=dragonflies(pond,[{x:0,y:0,z:0,s:0,sit:false}],false);
  const matrix=new T.Matrix4(), loc=new V();
  let startled=0;
  list.push({name:'잠자리',pos:loc,get r(){return air.visible?1:0},poke(){startled=1}});
  const [dragon,membrane]=pond.children;
  function cutout(mat) { mat.transparent=false; mat.depthWrite=true; mat.alphaTest=.09; mat.color?.multiplyScalar(.55); }
  cutout(membrane.material);
  // 꽃의 같은 재질끼리 합쳐 그린다.
  const stems=[],petals=[],centers=[];
  const flowers=[[7,2],[9,-1],[8,-5],[11,-6]].map(([x,z],i)=>{
    const h=1.2+.26*i,y=height(x,z);
    stems.push(new T.CylinderGeometry(.022,.041,h,6).translate(x,y+h/2,z));
    for(const s of [-1,1])stems.push(oval(.22,0,0,.26,.025,.105).rotateZ(.55).rotateY(s*1.6+i).translate(x,y+h*(.5+.12*s),z));
    for(let k=0;k<9;k++)petals.push(oval(0,0,.18,.082,.035,.174).rotateX(-.22).rotateY(k*PI*2/9).translate(x,y+h,z));
    centers.push(oval(x,y+h+.045,z,.12,.088,.12));
    return new V(x,y+h+.14,z);
  });
  draw(scene,mergeGeometries(stems),0x405026); draw(scene,mergeGeometries(petals),0xd4ccb5);
  draw(scene,mergeGeometries(centers),0xb78126);
  const animals=[BUTTERFLIES[0],BUTTERFLIES[3],null].map((kind,i)=>{
    const root=new T.Group(); air.add(root);
    let flap;
    if(kind) {
      draw(root,mergeGeometries([oval(0,0,0,.041,.04,.32), ...[-1,1].flatMap(s=>[oval(0,0,-.11,.006,.006,.13).rotateY(s*.42).translate(0,.02,-.25),oval(s*.05,-.044,0,.008,.055,.009)])]),kind.body);
      const mat=new T.MeshStandardMaterial({map:wingSkin(kind),color:0xcfd5ce,alphaTest:.42,side:T.DoubleSide,roughness:.75});
      const pair=[-1,1].map(s=>{
        const m=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-PI/2).translate(.5,0,0),mat);
        m.scale.x=s; m.castShadow=true; root.add(m); return m;
      });
      root.scale.setScalar(1.4*kind.size);
      flap=(t,k)=>pair.forEach((m,j)=>m.rotation.z=(2*j-1)*(.85+.48*sin(t*kind.beat)*k-.54*k));
    } else {
      const body=draw(root,beeBody(false),0xffffff,.55); body.material.vertexColors=true;
      const [g,mat]=beeWings(); cutout(mat);
      const wings=new T.Mesh(g,mat); root.add(wings);
      root.scale.setScalar(2.4);
      flap=(t,k)=>{wings.scale.y=.5+k*(.75+1.14*sin(76*t))};
    }
    let phase=i+.15*i;
    list.push({name:kind?.name??'꿀벌',pos:root.position,get r(){return air.visible ? .66 : 0},poke(){phase=Math.max(phase,Math.floor(phase)+.36)}});
    return (dt,t)=>{
      phase+=dt/(kind?8:6);
      const j=Math.floor(phase), f=smooth(.33,1,phase-j), k=sin(PI*f);
      const a=flowers[j%flowers.length], b=flowers[(j+1)%flowers.length];
      root.position.lerpVectors(a,b,f); root.position.y+=.08+k*(1.16+.23*sin(4*t));
      root.position.x+=.34*k*sin(2*t+i);
      root.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)+(kind?PI:0);
      flap(t,smooth(0,.25,k));
    };
  });
  return (dt,t,season)=>{
    air.visible=season!=='winter' && U.uSnow.value<=.05 && U.uSunColor.value.r>.85;
    if(!air.visible)return;
    for(const tick of animals)tick(dt,t);
    fly(t,0); dragon.getMatrixAt(0,matrix);
    startled=Math.max(0,startled-dt);
    loc.setFromMatrixPosition(matrix); loc.x*=.27; loc.z*=.72;
    loc.y+=sin(startled*PI);
    matrix.scale(new V(2.35,2.35,2.35)).setPosition(loc);
    dragon.setMatrixAt(0,matrix); membrane.setMatrixAt(0,matrix); loc.add(pond.position);
  };
}

export async function create(ctx) {
  const list=[], updates=[];
  for(const [name,r,make] of [['공벌레',.35,pill],['칠성무당벌레',.38,lady],['달팽이',2.1,snail],["청개구리",1.15,treeFrog]]) {
    const group=new T.Group(); ctx.scene.add(group);
    const {poke,update}=await make(group,ctx.scene);
    list.push({name,get pos(){return group.position},get r(){return group.visible?r:0},poke});
    updates.push(update);
  }
  const friends=[];
  for(const road of [PATH.slice(1,-1),[...TRAIL.slice(1,-1).reverse(),[-1.05,2.45]],PATH.slice(2,6).reverse()]) {
    const ant=await createAnt({scene:ctx.scene,nest:road[0]});
    friends.push(ant);
    let index=0,dir=1,pause=0,cooldown=0;
    function next() {
      if(index+dir<0 || index+dir>=road.length)dir*=-1;
      index+=dir; ant.walkTo(...road[index],next);
    }
    function greet(other) {
      pause=1.35; cooldown=5; ant.stop(); ant.lookAt(other);
    }
    next();
    list.push({name:'동료 개미',pos:ant.pos,r:.51,poke:()=>greet(ctx.ant?.pos)});
    updates.push((dt,t)=>{
      cooldown-=dt;
      if(pause>0) {
        pause-=dt;
        if(pause<=0){ant.lookAt(null); ant.walkTo(...road[index],next);}
      } else if(cooldown<=0) {
        for(const other of [...friends,ctx.ant]) {
          if(other && other!==ant && other.pos.distanceTo(ant.pos)<1.28) { greet(other.pos); break; }
        }
      }
      ant.update(dt,t);
    });
  }
  const flight=visitors(ctx.scene,list);
  const api={get list(){return list.filter(o=>o.r>0)},season:'spring',update(dt,t){dt=Math.max(0,dt); for(const fn of updates)fn(dt,t); flight(dt,t,api.season)}};
  return api;
}

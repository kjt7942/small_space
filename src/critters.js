import * as T from 'three';
import { treeFrog, hopper } from './frog.js';
import { landSnail, spine } from './snail.js';
import { dragonflies } from './boong/dragonfly.js';
import { beeBody, beeWings } from './boong/bees.js';
import { daisy } from './boong/plants.js';
import { skin, instanced } from './boong/world.js';
import { butterfly, ladybird } from './insects.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brookFish } from './fish.js';
import { ripple } from './water.js';
import { height, smooth, PATH, TRAIL, BRIDGE, rng, walkable } from './ground.js';
import { surface } from './surface.js';
import { dragonFlight, ladyFlight, landingSites, landSnailWalk, pillWalk, visitorFlight } from './life.js';
import { meetings } from './meet.js';
import { U, LOW } from './shared.js';
import { create as createAnt } from './ant.js';

const V=T.Vector3, {sin,cos,PI,sqrt}=Math, up=new V(0,1,0);
export function draw(root,g,color,roughness=.43) {
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness}));
  m.castShadow=m.receiveShadow=true;
  root.add(m);
  return m;
}
function oval(x,y,z,a,b,c) {
  return new T.SphereGeometry(1,16,10).scale(a,b,c).translate(x,y,z);
}
const slope=new V(), tilt=new T.Quaternion(), turn=new T.Quaternion();
function pose(root,x,y,z,yaw,at=surface,level=0) {
  const e=.065;
  root.position.set(x,y,z);
  slope.set(at(x-e,z)-at(x+e,z),2*e,at(x,z-e)-at(x,z+e)).normalize().lerp(up,level).normalize();
  root.quaternion.copy(tilt.setFromUnitVectors(up,slope)).multiply(turn.setFromAxisAngle(up,yaw));
}
// PillShell 원본의 열한 등판을 두 자세로 표본화해 정점 단위로 말아 준다.
export function pill(root,walk=pillWalk(),size=1) {
  root.scale.setScalar(size);
  const randHold=rng(104);
  const cuts=[-1,-.89,-.78,-.65,-.47,-.28,-.08,.12,.32,.52,.72,1];
  const flat=[], curled=[], colors=[], indices=[], rand=rng(19);
  const sides=LOW?16:32, row=sides+1;
  for(let i=0;i<11;i++) {
    const rows=[0,.055,.16,.42,.78,.94,1];
    rows.forEach((f,j)=>{
      const u=cuts[i]+(cuts[i+1]-cuts[i])*f, w=sqrt(Math.max(.001,1-Math.abs(u)**2.25));
      const q=[-.004,0,.003,.004,.002,0,-.004][j], r=.181+q;
      for(let k=0;k<=sides;k++) {
        const h=(k/sides-.5)*PI, id=flat.length/3;
        flat.push(sin(h)*(.198+q)*w,.052+(.184+q)*cos(h)*w,.3*u-.018*sin(h)**2*w);
        curled.push(sin(h)*r,.185+r*cos(h)*cos(PI*u),r*cos(h)*sin(PI*u));
        const tone=rand()<.046?0x796650:[0x322923,0x967d63,0x59483a,0x403632,0x392f2c,0x332a29,0x241c19][j];
        new T.Color(tone).multiplyScalar(.82+.32*rand()).toArray(colors,id*3);
        if(j&&k) indices.push(id-row-1,id-1,id,id-row-1,id,id-row);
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
  const feelers=[];
  for(const s of [-1,1]) {
    parts.push(oval(s*.069,.09,.255,.018,.018,.022));
    for(let i=-3;i<=3;i++) parts.push(oval(.132*s,.033,i*.062,.049,.031,.014));
    const g=mergeGeometries([
      new T.CylinderGeometry(.008,.013,.085,LOW?4:7).rotateX(.92).rotateZ(-s*.36).translate(s*.016,.029,.032),
      new T.CylinderGeometry(.003,.008,.095,LOW?4:7).rotateX(1.41).rotateZ(-s*.32).translate(s*.044,.062,.104),
    ]);
    if(LOW) parts.push(g.translate(s*.062,.075,.251)); else feelers.push([g,s]);
  }
  const legs=draw(root,mergeGeometries(parts),0x231913);
  const antennae=feelers.map(([g,s])=>{
    const m=draw(legs,g,0x372820); m.position.set(s*.062,.075,.251); return [m,s];
  });
  let gait=0, activity=0;
  function update(dt,t=0) {
    const k=plates.morphTargetInfluences[0]=T.MathUtils.damp(plates.morphTargetInfluences[0],walk.held?1:0,walk.held?30:2.7,dt);
    walk.step(dt,false,k>.18);
    activity=T.MathUtils.damp(activity,walk.moving?1:0,8,dt);
    gait+=dt*18*activity;
    legs.scale.setScalar(1-k); legs.position.y=.17*k; legs.rotation.y=.12*activity*sin(gait);
    for(const [m,s] of antennae) m.rotation.y=s*.18*sin(t*2.4+s)+.19*sin(t*4.1);
    pose(root,walk.x,surface(walk.x,walk.z),walk.z,walk.yaw);
  }
  update(0);
  return {me:walk,poke(){walk.hide(20+20*randHold(),1)},update};
}
function lady(root,scene,flowers,perches,rides) {
  const sites=[[1.82,2.1],[-1.65,4.3],[2.3,5.8]].map(([x,z],i)=>{
    const leaf=new T.PlaneGeometry(.78,1.42,16,30).rotateX(-PI/2), p=leaf.attributes.position;
    for(let j=0;j<p.count;j++) {
      const u=p.getX(j),v=p.getZ(j);
      p.setXYZ(j,u*cos(v*2.18),.5+.32*v+.3*Math.abs(u)*cos(v*2.18)-.09*v*v,v);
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
    const at=(x,z)=>{
      const dx=x-m.position.x,dz=z-m.position.z;
      const v=sin(i*2)*dx+cos(i*2)*dz,u=cos(i*2)*dx-sin(i*2)*dz;
      return m.position.y+.505+.32*v+.3*Math.abs(u)-.09*v*v;
    };
    return {x,z,height:at,roam:.18};
  });
  const blooms=flowers.map(flower=>({x:flower.x,y:flower.y,z:flower.z,flower}));
  const me=ladyFlight(sites[0],[...sites,...blooms,...perches,rides.snail]);
  root.position.set(me.x,me.y,me.z);
  root.scale.setScalar(1.3);
  return {me,poke:me.poke,update:ladyOn(root,me,ladybird(root))};
}
/** 무당벌레의 걸음과 날갯짓. me는 flight, 나머지는 ladybird가 만든 부품 */
export function ladyOn(root,me,{covers,wings,legs,feelers}) {
  let gait=0, lively=0;
  return (dt,time,season)=>{
    const {x,z,yaw}=me, site=me.step(dt,season==='winter'||U.uSunColor.value.r<=.85), open=me.wings;
    const gone=me.flying||open?0:Math.hypot(me.x-x,me.z-z)+.12*Math.abs(me.yaw-yaw), pace=dt?Math.min(1,gone/dt/.03):0;
    lively=T.MathUtils.damp(lively,pace,8,dt); gait+=gone*34; // 디딘 발이 미끄러지지 않는 보폭
    legs.forEach((m,i)=>{const a=gait+i*PI; m.position.set(0,.02*lively*Math.max(0,cos(a)),-.035*lively*sin(a));});
    const twitch=Math.max(lively,.25+.75*smooth(.55,.9,sin(time*.7))); // 졸 때도 이따금 더듬이를 까딱인다
    feelers.rotation.set(.16*twitch*sin(time*5.3),.2*twitch*sin(time*3.7),0);
    pose(root,me.x,me.y,me.z,me.yaw+PI,site.height??(()=>site.y),smooth(.08,.8,open));
    covers.forEach((m,i)=>{
      m.rotation.set(-.42*open-.022*(1-open)*(1+sin(time*1.9)),(2*i-1)*open*1.08,0); // 숨쉬기
      wings[i].visible=open>.45; wings[i].rotation.set(open*(-.3+.72*sin(65*time)),(2*i-1)*1.48*open,0);
    });
  };
}

/** 유니티판의 달팽이. 스치면 더듬이와 머리만 움츠리고, 만지거나 땅이 마르면 껍데기 속으로 들어간다 */
async function landSnailOn(root,loading,seat) {
  const model=await loading, walk=landSnailWalk(), line=spine(walk), speed=.075, p=new V(); root.add(model.g);
  let hit=99, bump=99, shy=0, pull=0;
  walk.pos=model.g.position; walk.face={x:0,z:0}; walk.body=[-.55,.05,.6].map(at=>({at,x:0,z:0,r:.6})); seat.ride=()=>hit>1;
  walk.flinch=()=>{bump=0;walk.hide(3)};
  function draw(dt,t) {
    model.draw(walk,line,dt,t,speed,shy,pull);
    for(const o of walk.body){model.at(o.at,0,p); o.x=p.x; o.z=p.z;}
    [-.68,0,.66].forEach((z,i)=>model.at(z*(1-.75*shy),0,U.uSnail.value[i])); // 배 밑의 이끼가 눌린다
    model.at(.72,.05,p); walk.face.x=p.x; walk.face.z=p.z; model.at(-.12,.865-.09*smooth(.45,1,shy),p); seat.x=p.x; seat.y=p.y; seat.z=p.z;
  }
  draw(0,0);
  return {me:walk,model,poke(){hit=0;walk.hide(4.5)},update(dt,t){
    hit+=dt; bump+=dt;
    const dry=U.uWet.value<.42 && sin(t*.09+2.2)>.35, to=dry||hit<3?1:bump<1.8?.3:0;
    pull=T.MathUtils.damp(pull,to>0?1:0,to>0?9:.9,dt); shy=T.MathUtils.damp(shy,to,to>shy?(hit<3?6:bump<1.8?5:.8):.7,dt); // 더듬이가 먼저 들어가고, 나올 때는 몸이 먼저 나온다
    walk.step(dt,dry,shy>.08); draw(dt,t);
  }};
}
async function frogOn(root,ctx,loading,seat) {
  const model=await loading, me=hopper(), crown=new V(); root.add(model.g); me.r=.75;
  seat.ride=()=>me.mode==='sit'&&me.t>1.5&&me.wait-me.t>1; // 뛰려고 하면 머리에 앉은 나비가 먼저 떠난다
  return {me,poke(){model.blink(); me.go(true);},update(dt,t){
    me.avoid=ctx.ant?.pos; me.step(Math.min(dt,.05));
    root.position.set(me.x,me.y-.02,me.z); model.draw(me,dt,t,U.uWet.value>.6);
    crown.set(0,.17,.03).applyMatrix4(model.g.children[1].matrix).multiplyScalar(model.g.scale.x).applyAxisAngle(up,me.yaw).add(root.position); seat.x=crown.x; seat.y=crown.y; seat.z=crown.z; U.uFrog.value.set(me.x,me.y,me.z,1);
    if(me.landed)ctx.audio?.rustle(root.position,.2+.08*me.landed); // 이끼에 내려앉는 소리
  }};
}

function daisies(scene) {
  const bloom=skin('plants',.025); bloom.color.setScalar(.86); // 한낮에도 꽃잎 결이 하얗게 날아가지 않게
  const flowers=[[7,2],[9,-1],[8,-5],[11,-6]].map(([x,z],i)=>{
    const h=1.2+.26*i, at=new V(x,height(x,z),z), {geo,top}=daisy(211+i*37,.38/h);
    instanced(scene,geo,bloom,[new T.Matrix4().makeScale(h,h,h).setPosition(at)]);
    return top.multiplyScalar(h).add(at).add(new V(0,.1,0));
  });
  return flowers;
}

function* visitors(scene,list,flowers,perches,rides,world,was) {
  const air=new T.Group(); air.visible=false; scene.add(air);
  const pond=new T.Group(); air.add(pond);
  const render=dragonflies(pond,[{x:0,y:0,z:0,s:0,sit:false}],false);
  const stem={x:-3.57,z:-3.1};
  const tip=new V(stem.x-.25,surface(stem.x,stem.z)+1.16,stem.z-.16);
  const blade=new T.CatmullRomCurve3([new V(stem.x,surface(stem.x,stem.z),stem.z),new V(stem.x-.06,tip.y-.47,stem.z),tip]);
  draw(scene,new T.TubeGeometry(blade,LOW?5:11,.023,LOW?4:7),0x68763c,.72);
  const rush={x:tip.x,y:tip.y+.27,z:tip.z};
  const log={x:BRIDGE.x+BRIDGE.half-.22,y:BRIDGE.y+.27,z:BRIDGE.z-.16};
  const pool=[[-6,2.05,-3],[-5.8,1.65,-6.9],[-7.5,1.9,-1.8],[-6.7,2.45,-4.7],[-5.9,2.9,-8.3]].map(([x,y,z])=>({x,y,z,hover:true}));
  const dart=dragonFlight(pool[0],[...pool,rush,log]), back=(me,k)=>{const at=was(k,2); if(at) me.resume(...at);}; back(dart,'dragonfly');
  function cutout(mat) { mat.transparent=false; mat.depthWrite=true; mat.alphaTest=.09; mat.color?.multiplyScalar(.55); }
  cutout(pond.children[1].material); world.dragonfly=dart;
  list.push({name:'잠자리',pos:pond.position,get r(){return air.visible ? .92 : 0},poke:dart.poke});
  if(LOW) yield;
  const animals=[];
  for(const [i,name] of ['배추흰나비','호랑나비','남방부전나비',null].entries()) {
    const root=new T.Group(); air.add(root);
    let flap;
    if(name) {
      const model=butterfly(name), beat=[13,8.5,17][i]; root.add(model.g); root.scale.setScalar([1.2,1.75,.95][i]);
      flap=(t,k)=>{const rest=.95+.42*sin(t*.8+i*2),fly=.32+.95*sin(t*beat); model.flap(rest+(fly-rest)*k,rest*.93+(.25+.8*sin(t*beat-.45)-rest*.93)*k);};
    } else {
      const body=draw(root,beeBody(!LOW),0xffffff,.55); body.material.vertexColors=true;
      if(LOW) body.castShadow=false;
      const [g,mat]=beeWings(); cutout(mat);
      const wings=new T.Mesh(g,mat); root.add(wings);
      root.scale.setScalar(2.4);
      flap=t=>{wings.scale.y=.85+1.05*sin(76*t)};
    }
    const blooms=flowers.map((flower,j)=>{
      const {x,y,z}=flower;
      return name ? {x,y,z,flower} :
        {x:x+.52*cos(j*1.8),y:y+.11,z:z+.52*sin(j*1.8),hover:true,face:{x,z},flower};
    });
    const sites=name?[...blooms,...perches.slice(i*3,i*3+5),...perches.slice(-6),rides.snail,rides.frog]:blooms;
    const home=blooms[i].flower.claimed?sites.find(p=>!p.flower?.claimed):blooms[i];
    const me=visitorFlight(i,home??{...blooms[i],flower:null,y:blooms[i].y+.65},sites);
    if(name) world.butterflies.push(me); else world.bee=me; back(me,'air'+i);
    let wing=name?0:1;
    root.position.set(me.x,me.y,me.z);
    list.push({name:name??'꿀벌',pos:root.position,get r(){return air.visible ? .66 : 0},poke:me.poke});
    animals.push((dt,t,resting)=>{
      const site=me.step(dt,resting);
      wing=T.MathUtils.damp(wing,me.wings,12,dt);
      pose(root,me.x,me.y,me.z,me.yaw+(name?PI:0),site.height??(()=>site.y),wing);
      flap(t,wing);
    });
    if(LOW) yield;
  }
  return (dt,t,season)=>{
    const resting=season==='winter'||U.uSnow.value>.05||U.uSunColor.value.r<=.85;
    air.visible=!resting;
    for(const tick of animals)tick(dt,t,resting);
    dart.step(dt,resting);
    pond.position.set(dart.x,dart.y,dart.z);
    pond.rotation.y=dart.yaw;
    if(air.visible) render.pose(t,LOW?1.72:2.1,dart.wings);
  };
}
/** 지난번에 있던 자리. 저장값이 망가졌으면 없는 셈 친다 */
const recall=life=>(k,n)=>{const v=life?.[k]; return Array.isArray(v)&&v.length>=n&&v.every(Number.isFinite)?v:null;};
export async function create(ctx) {
  const list=[], updates=[], frogLoading=treeFrog(), snailLoading=landSnail(); let frog; // 청개구리는 받아 오는 동안 나머지를 먼저 짓는다
  const flowers=daisies(ctx.scene), perches=landingSites(173);
  const seat=()=>({x:0,y:0,z:0,flower:{},ride:()=>false}), rides={snail:seat(),frog:seat()}, world={ants:[],butterflies:[]}, was=recall(ctx.life);
  for(const [name,r,make] of [['공벌레',.35,root=>pill(root)],['칠성무당벌레',.38,root=>lady(root,ctx.scene,flowers,perches,rides)],['달팽이',1.45,root=>landSnailOn(root,snailLoading,rides.snail)],["청개구리",.85,async root=>frog=await frogOn(root,ctx,frogLoading,rides.frog)]]) {
    const group=new T.Group(); ctx.scene.add(group);
    const {me,poke,update}=await make(group); world[{공벌레:'pill',칠성무당벌레:'lady',달팽이:'snail',청개구리:'frog'}[name]]=me;
    list.push({name,pos:me.pos??group.position,get r(){return group.visible?r:0},poke});
    updates.push(update);
  }
  const friends=[]; let glancing=0, looked;
  // 내 개미는 멈춰 있을 때만 고개로 인사한다. 이미 무언가를 보고 있으면 그대로 둔다
  function glance(p,seconds) { const me=ctx.ant; if(me && !me.gaze) { me.lookAt(looked=p); glancing=seconds; } }
  if(ctx.ant) world.ants.push({ant:ctx.ant,pos:ctx.ant.pos,get speed(){return ctx.ant.speed},get afloat(){return ctx.ant.afloat},look:glance,startle:p=>glance(p,1.5)});
  updates.push(dt=>{ if(glancing>0 && ((glancing-=dt)<=0 || ctx.ant.gaze!==looked)) { if(ctx.ant.gaze===looked) ctx.ant.lookAt(null); glancing=0; } });
  for(const [i,[x,z]] of [PATH[1],TRAIL[1],PATH[5]].entries()) {
    const here=was('ant'+i,3), ant=await createAnt({scene:ctx.scene,nest:here&&walkable(here[0],here[1],.43)?here:[x,z]}), rand=rng(452+i*93);
    friends.push(ant);
    let pause=1+i*.74,cooldown=0,leader=null,follow=0,timeout=0,stuck=0,at=ant.pos.clone();
    function rest(t) { ant.stop(); ant.lookAt(null); pause=t; }
    function next() {
      if(leader && follow>0) { // 인사한 동료의 뒤를 줄지어 따라간다
        const p=leader.pos,x=p.x-1.25*sin(leader.yaw),z=p.z-1.25*cos(leader.yaw);
        if(walkable(x,z,.43)) { timeout=1.1; stuck=0; at.copy(ant.pos); if(Math.hypot(x-ant.pos.x,z-ant.pos.z)>.35) ant.walkTo(x,z,()=>rest(.15)); else rest(.4); return; }
      }
      leader=null;
      for(let k=0;k<15;k++) {
        const a=rand()*2*PI,d=1.5+rand()*5;
        const x=ant.pos.x+sin(a)*d,z=ant.pos.z+cos(a)*d;
        if(!walkable(x,z,.43)) continue;
        timeout=11+d*2; stuck=0; at.copy(ant.pos);
        ant.walkTo(x,z,()=>rest(1.5+rand()*3.5));
        return;
      }
      rest(.9+rand());
    }
    function greet(other,seconds=1.5+rand()) {
      rest(seconds); cooldown=9+rand()*6; ant.lookAt(other);
    }
    const self={ant,pos:ant.pos,get speed(){return ant.speed},get afloat(){return ant.afloat},look:(p,s)=>greet(p,s),startle:p=>greet(p,1.2+rand()),
      meet(other){ if(follow>0) return; seen.push('개미-개미'); cooldown=12+rand()*6; timeout=2.5; stuck=0; at.copy(ant.pos); // 더듬이가 닿을 만큼 다가간다
        const p=other.pos,k=.92/Math.max(.92,Math.hypot(ant.pos.x-p.x,ant.pos.z-p.z)); ant.walkTo(p.x+(ant.pos.x-p.x)*k,p.z+(ant.pos.z-p.z)*k,()=>greet(p,1.8+rand())); if(rand()<.5){leader=other;follow=9+rand()*5;} }};
    world.ants.push(self);
    list.push({name:'동료 개미',pos:ant.pos,r:.51,poke:()=>greet(ctx.ant?.pos)});
    updates.push((dt,t)=>{
      cooldown-=dt; follow-=dt;
      if(pause>0) {
        pause-=dt;
        if(pause<=0){ant.lookAt(null); next();}
      } else {
        if(cooldown<=0) {
          const other=friends.find(o=>o!==ant && o.pos.distanceToSquared(ant.pos)<1.34**2) ??
            (ctx.ant?.pos.distanceToSquared(ant.pos)<1.34**2?ctx.ant:null);
          if(other) { self.meet(other); if(other!==ctx.ant) world.ants.find(a=>a.ant===other)?.look(ant.pos,3.4); else if(!other.speed) glance(ant.pos,3); }
        }
        if(pause<=0) {
          if(at.distanceToSquared(ant.pos)>.04){at.copy(ant.pos); stuck=0;}
          stuck+=dt;
          if((timeout-=dt)<=0||stuck>3.2) rest(follow>0?.05:.55+rand());
        }
      }
      ant.update(dt,t+i*4.17);
    });
  }
  const fish=brookFish(ctx.scene,ripple,ctx.camera);
  updates.push((dt,t)=>fish.update(dt,t));
  world.fish=fish.school; fish.school.resume(was('fish',5));
  for(const k of ['pill','snail','frog','lady']) { const at=was(k,2); if(at) world[k].resume(...at); } // 무당벌레는 달팽이 등에 앉아 있었을 수도 있어 맨 나중
  const {pill:roly,snail:slow,frog:hop}=world, bodies=[Object.assign(roly,{r:.4}),hop,...slow.body], wide=(list,r)=>list.map(o=>({get x(){return o.x},get z(){return o.z},r}));
  const crowd=world.ants.map(({pos})=>({get x(){return pos.x},get z(){return pos.z},r:.46}));
  world.ants.forEach(({ant},i)=>{ant.around=[...bodies,...crowd.filter((_,j)=>j!==i)];});
  roly.around=[hop,...wide(slow.body,1)]; slow.around=wide([hop,roly],1.9);
  const seen=[], meet=meetings(world,{ripple,on:k=>{seen.push(k); if(seen.length>99) seen.shift();}});
  let visitorsTick, making;
  /** 다시 열 때 이어 갈 자리들. 겨울처럼 아직 오지 않은 손님은 지난 값을 둔다 */
  function where() {
    const {pill,snail,frog,lady,dragonfly,bee,butterflies}=world, o={pill,snail,frog,lady,dragonfly,air3:bee}, out={...(typeof ctx.life==='object'&&ctx.life)}, r=v=>+v.toFixed(2);
    butterflies.forEach((b,i)=>{o['air'+i]=b;}); friends.forEach((a,i)=>{o['ant'+i]={x:a.pos.x,z:a.pos.z,yaw:a.yaw};});
    for(const k in o) if(o[k]) out[k]=[o[k].x,o[k].z,o[k].yaw,...(k==='frog'?[frog.side]:[])].map(r);
    out.fish=fish.school.packs.map(p=>r(p.z)); return out;
  }
  const api={where,join(guest){list.push(...guest.list);updates.push(guest.update);},fish:fish.school,seen,world,frog:frog.me,get list(){return list.filter(o=>o.r>0)},season:ctx.season,update(dt,t){
    dt=Math.max(0,dt);
    for(const fn of updates)fn(dt,t,api.season);
    if(!visitorsTick && api.season!=='winter') {
      making??=visitors(ctx.scene,list,flowers,perches,rides,world,was);
      const result=making.next();
      if(result.done) { visitorsTick=result.value; making=null; }
    }
    visitorsTick?.(dt,t,api.season);
    if(dt) meet(dt);
  }};
  return api;
}

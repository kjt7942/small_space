import * as T from 'three';
import { U, LOW } from '../shared.js';
import { height, rng, clearance, mossMask, WATER_Y, WALL_Z, BROOK } from '../ground.js';
import { skin, instanced } from '../boong/world.js';
import { Builder, arc, frames, grassTufts, wildflowers, ferns, deadLeaves, twigs } from '../boong/plants.js';
import { fallenLeaves, mushrooms, silverGrass, trunks, leafFall } from '../boong/autumn.js';
import { fungi as marasmius } from './fungi.js';
import { ivy, ivySkin } from '../boong/ivy.js';
import { berries, bareTwigs } from '../boong/winter.js';
import { snowBush, greenMat } from '../boong/snowwood.js';
import { rimeShrubs, frostMat } from '../boong/rime.js';
import { openBurr, chestnut } from '../boong/rollers.js';
import { acorn } from '../boong/squirrel.js';
import { kakiSkin, kakiCalyx } from '../boong/kaki.js';
import { duckweed } from '../boong/rice.js';

// 원본은 높이 또는 반지름이 1인 모델도 있어 종류별로 정원 크기에 맞춘다.
export function garden(scene,tufts,caps,leaves,sticks) {
  let rand=rng(46121); const obj=new T.Object3D();
  function matrix([x,z,size,y=height(x,z),angle=rand()*6.283]) {
    obj.position.set(x,y,z);
    obj.rotation.set(0,angle,0);
    obj.scale.setScalar(size);
    obj.updateMatrix();
    return obj.matrix.clone();
  }
  function scatter(geos,mat,sites,cast=true,to=scene) {
    const transforms=sites.map(matrix);
    return geos.flatMap((g,i)=>{
      const batch=transforms.filter((_,k)=>k%geos.length===i);
      return batch.length?[instanced(to,g,mat,batch,{cast})]:[];
    });
  }
  const plain=skin(null), brush=skin(null,.019), atlas=skin('plants',.025);
  const clear=([x,z])=>clearance(x,z)>=.35;
  scatter(grassTufts(false),brush,tufts.filter((_,i)=>i%3===0),!LOW);
  scatter(silverGrass(false),brush,[[-13,-10,3],[15,-6,2.7],[1,-13,3.1]].filter(clear));
  scatter(twigs(!LOW),plain,sticks,!LOW);
  const fungi=skin(null,0);
  scatter(mushrooms(!LOW),fungi,caps,!LOW);
  const autumn=skin('autumn'), oak=fallenLeaves(true,true), maple=fallenLeaves(true,false,true);
  const cull=marasmius(scene,skin(null,.012),[oak[0],oak[1],oak[2]],skin('autumn'));
  scatter(deadLeaves(!LOW),skin('plants'),leaves.filter((_,i)=>i%2===0),!LOW);
  scatter([oak[1],oak[2],maple[3]],autumn,leaves.filter((_,i)=>i%2),!LOW);
  const trunk=trunks(true,12)[0];
  const bark=skin('bark');
  for (const t of [bark.map,bark.normalMap]) t.wrapS=t.wrapT=T.RepeatWrapping;
  scatter([trunk],bark,[[-14,-11,2.1,height(-14,-11),0]]);
  scatter(berries(false),brush,[[9,-6,1.7],[-9,7,1.8],[13,-11,2]]);
  scatter([bareTwigs(new Builder(),rand,4,1).build()],plain,[[-12,6,1.55],[7,-10,2.2]]);
  const shrub=snowBush(73,0), rime=rimeShrubs(0)[0];
  const base=[matrix([13,-9,2.1])], bush=[matrix([-10,-8,2.6])];
  instanced(scene,shrub.green,greenMat(),base);
  instanced(scene,rime.wood,plain,bush);
  const snow=instanced(scene,shrub.snow,new T.MeshStandardMaterial({color:0xc9d3d9}),base);
  let frost = LOW ? null : instanced(scene,rime.frost,frostMat(),bush);

  const nuts=openBurr();
  const lying=[[2,5,.28,height(2,5)+.18]], burr=[[9.9,-5,.7,height(9.9,-5)+.5,0]];
  scatter([nuts.nut],nuts.shell,lying); scatter([nuts.fuzz],nuts.dry,lying);
  scatter([nuts.burr],nuts.dry,burr); scatter([nuts.inner],nuts.shell,burr);
  for(const [model,site] of [[chestnut(),[-3.15,1.2,.83]],[acorn(),[.6,-1,.72,height(.6,-1)-.055,-.42]]]) {
    model.tick(0);
    model.g.applyMatrix4(matrix(site));
    if(site.length===5) model.g.rotateX(.29);
    model.g.traverse(m=>{
      if (m.isMesh) { m.material.roughness=Math.max(.68,m.material.roughness); m.material.clearcoat=Math.min(.25,m.material.clearcoat??0); }
    });
    scene.add(model.g);
  }
  const kaki=skin('crop'), kakiAt=[[12,6,1.42,height(12,6)+.9,.6]]; // 홍시와 감잎 무늬는 crop에 있다. kaki는 감나무 껍질이다
  const ripe=skin('crop'), shader=ripe.onBeforeCompile; ripe.customProgramCacheKey=()=>'ripe'; // 검은 얼룩은 상한 것처럼 보여 익은 빛깔로 덮는다
  ripe.onBeforeCompile=sh=>{ shader(sh); sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,max(diffuseColor.rgb,vec3(.70,.135,.006)),.88);'); };
  scatter([kakiSkin(36,64)],ripe,kakiAt); scatter([kakiCalyx(14,8)],kaki,kakiAt);
  scatter([duckweed(1),duckweed(2)],plain,BROOK.slice(1,-1).map(([x,z])=>[x+.36,z===3?z+2.1:z,1.05,WATER_Y+.012]),false);
  // 겨울이 아닌 계절의 것은 처음 필요할 때 심는다
  let warm, autumnal, spring, gust, petals, now;
  function grow() {
    rand=rng(9917); const r=rng(331); warm=new T.Group(); autumnal=new T.Group(); spring=new T.Group(); scene.add(warm,autumnal,spring);
    scatter(grassTufts(false),brush,tufts.filter((_,i)=>i%3!==0),!LOW,warm);
    scatter(wildflowers(!LOW),atlas,[[-8,-4,1.37],[7,-8,2.1],[-9,5,1.23],[10,3,2.9]].filter(clear),!LOW,warm);
    scatter(ferns(false),atlas,[[-4,-8,2.8],[8,5,2.6],[-13,1,3],[12,-7,3]].filter(clear),true,warm);
    const ivyMat=skin(null,.001,ivySkin());
    scatter([ivy(trunk,99,false)],ivyMat,[[-14,-11,2.1,height(-14,-11),0]],true,warm);
    // 담을 따라 덩굴의 깊이만 눌러 벽돌 면에 붙인다.
    const vine=ivy({at:()=>[0,0],rad:()=>1.5},47,!LOW).scale(1.4,1,.11);
    scatter([vine],ivyMat,[-10,-5,3,14].map(x=>[x,WALL_Z+.6,1.2,height(x,WALL_Z+.6),0]),!LOW,warm);
    const fall=(to,geos,mat,tint,n)=>{ const f=leafFall(to,geos,mat,tint,height,n); for(const m of to.children) m.layers.set(0); return f; };
    const spots=(n,lo,hi)=>Array.from({length:n},()=>[r()*32-16,r()*25-13.5,lo+(hi-lo)*r()]).filter(([x,z])=>height(x,z)>WATER_Y+.05 && clearance(x,z)>.1).map(([x,z,s])=>[x,z,s,height(x,z)+.02+mossMask(x,z)*.5]);
    const brown=()=>new T.Color(.71,.58,.45);
    // 가을: 바닥을 덮은 낙엽과 쏟아지는 잎
    scatter([oak[0],oak[1],oak[2],maple[1],maple[3]],autumn,spots(LOW?90:190,.38,.8),!LOW,autumnal);
    gust=fall(autumnal,[oak[0],maple[1],maple[3]],autumn,brown,LOW?20:46);
    // 봄: 벚꽃잎
    const petal=[0,1].map(k=>{ const b=new Builder(); b.sheet(frames(arc(new T.Vector3(),0,1.25,.35+.3*k,.42,6),new T.Vector3(0,1,.01)),6,(t,u)=>{ const w=.17*Math.sin(Math.PI*Math.min(1,.1+t*.86))**.7; return {x:u*w,z:.05*u*u-.04*t*(1-Math.abs(u))*(t>.85?1:0),slope:u*.5,u:0,v:0,c:[.62,.34+.10*t,.42+.06*t]}; },[0,0,.25,.6]); return b.build(); });
    scatter(petal,plain,spots(LOW?160:420,.45,.8),false,spring);
    petals=fall(spring,petal,plain,()=>new T.Color(1,1,1),LOW?24:70);
  }
  const TINT={spring:[1.12,1.2,.95],summer:[1,1,1],autumn:[1.75,1.02,.62],winter:[1,1,1]};
  return {
    cull,
    setSeason(s) {
      now=s; if(s!=='winter' && !warm) grow();
      if(s==='winter' && !frost) frost=instanced(scene,rime.frost,frostMat(),bush);
      if(warm) { warm.visible=s!=='winter'; autumnal.visible=s==='autumn'; spring.visible=s==='spring'; }
      U.uTint.value.set(...TINT[s]); brush.color.setRGB(...TINT[s]);
    },
    update(t) {
      if(now==='autumn') gust(t*.62,6,()=>0);
      if(now==='spring') petals(t*.5,6,()=>0);
      snow.visible=U.uSnow.value>.23;
      if(frost) frost.visible=snow.visible;
    }};
}

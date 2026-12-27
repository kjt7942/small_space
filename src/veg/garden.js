import * as T from 'three';
import { U, LOW } from '../shared.js';
import { height, rng, clearance, WATER_Y, WALL_Z, BROOK } from '../ground.js';
import { skin, instanced } from '../boong/world.js';
import { Builder, grassTufts, wildflowers, ferns, deadLeaves, twigs } from '../boong/plants.js';
import { fallenLeaves, mushrooms, silverGrass, trunks, leafFall } from '../boong/autumn.js';
import { ivy, ivySkin } from '../boong/ivy.js';
import { berries, bareTwigs } from '../boong/winter.js';
import { snowBush, greenMat } from '../boong/snowwood.js';
import { rimeShrubs, frostMat } from '../boong/rime.js';
import { fallenNuts, chestnut } from '../boong/rollers.js';
import { acorn } from '../boong/squirrel.js';
import { kakiSkin, kakiCalyx } from '../boong/kaki.js';
import { slab } from '../boong/crafts.js';
import { duckweed } from '../boong/rice.js';

// 원본은 높이 또는 반지름이 1인 모델도 있어 종류별로 정원 크기에 맞춘다.
export function garden(scene,tufts,caps,leaves,sticks,winter) {
  const rand=rng(46121), obj=new T.Object3D();
  function matrix([x,z,size,y=height(x,z),angle=rand()*6.283]) {
    obj.position.set(x,y,z);
    obj.rotation.set(0,angle,0);
    obj.scale.setScalar(size);
    obj.updateMatrix();
    return obj.matrix.clone();
  }
  function scatter(geos,mat,sites,cast=true) {
    const transforms=sites.map(matrix);
    return geos.flatMap((g,i)=>{
      const batch=transforms.filter((_,k)=>k%geos.length===i);
      return batch.length?[instanced(scene,g,mat,batch,{cast})]:[];
    });
  }
  const plain=skin(null), brush=skin(null,.019), atlas=skin('plants',.025);
  const clear=([x,z])=>clearance(x,z)>=.35;
  scatter(grassTufts(false),brush,winter?tufts.filter((_,i)=>i%3===0):tufts);
  if(!winter) {
    scatter(wildflowers(!LOW),atlas,[[-8,-4,1.37],[7,-8,2.1],[-9,5,1.23],[10,3,2.9]].filter(clear));
    scatter(ferns(false),atlas,[[-4,-8,2.8],[8,5,2.6],[-13,1,3],[12,-7,3]].filter(clear));
  }
  scatter(silverGrass(false),brush,[[-13,-10,3],[15,-6,2.7],[1,-13,3.1]].filter(clear));
  scatter(twigs(!LOW),plain,sticks);
  const fungi=skin(null,0);
  scatter(mushrooms(!LOW),fungi,caps);
  const autumn=skin('autumn'), oak=fallenLeaves(true,true), maple=fallenLeaves(true,false,true);
  scatter(deadLeaves(true),skin('plants'),leaves.filter((_,i)=>i%2===0));
  scatter([oak[1],oak[2],maple[3]],autumn,leaves.filter((_,i)=>i%2));
  const drifting=new T.Group();
  const fall=leafFall(drifting,[oak[0],maple[1]],autumn,()=>new T.Color(.71,.58,.45),height,4);
  for(const m of drifting.children) m.layers.set(0);
  if(!winter) scene.add(drifting);

  const trunk=trunks(true,12)[0];
  const bark=skin('bark');
  for (const t of [bark.map,bark.normalMap]) t.wrapS=t.wrapT=T.RepeatWrapping;
  scatter([trunk],bark,[[-14,-11,2.1,height(-14,-11),0]]);
  if(!winter) {
    const ivyMat=skin(null,.001,ivySkin());
    scatter([ivy(trunk,99,false)],ivyMat,[[-14,-11,2.1,height(-14,-11),0]]);
    // 담을 따라 덩굴의 깊이만 눌러 벽돌 면에 붙인다.
    const vine=ivy({at:()=>[0,0],rad:()=>1.5},47,!LOW).scale(1.4,1,.11);
    scatter([vine],ivyMat,[-10,-5,3,14].map(x=>[x,WALL_Z+.6,1.2,height(x,WALL_Z+.6),0]));
  }
  scatter(berries(false),brush,[[9,-6,1.7],[-9,7,1.8],[13,-11,2]]);
  scatter([bareTwigs(new Builder(),rand,4,1).build()],plain,[[-12,6,1.55],[7,-10,2.2]]);
  const shrub=snowBush(73,0), rime=rimeShrubs(0)[0];
  const base=[matrix([13,-9,2.1])], bush=[matrix([-10,-8,2.6])];
  instanced(scene,shrub.green,greenMat(),base);
  instanced(scene,rime.wood,plain,bush);
  const snow=instanced(scene,shrub.snow,new T.MeshStandardMaterial({color:0xc9d3d9}),base);
  const frost=instanced(scene,rime.frost,frostMat(),bush);

  const nuts=fallenNuts(false);
  scatter([nuts.nut],nuts.shell,[[2,5,.28,height(2,5)+.18]]);
  const burr=[[9.9,-5,.7,height(9.9,-5)+.5,0]];
  scatter([nuts.burr],nuts.dry,burr);
  scatter([nuts.inside],nuts.shell,burr);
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
  scatter([slab(77,true)],new T.MeshStandardMaterial({color:0x706254,roughness:.97}),
    [[-9.4,1.9,.56],[-10.45,2.15,.44]]);
  scatter([duckweed(1),duckweed(2)],plain,BROOK.slice(1,-1).map(([x,z])=>[x+.36,z,1.05,WATER_Y+.012]),false);
  return t=>{
    if(!winter) fall(t*.49,6,()=>0);
    snow.visible=frost.visible=U.uSnow.value>.23;
  };
}

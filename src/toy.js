import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, params, asset } from './shared.js';
import { TOY, height } from './ground.js';
import { CARS } from './book.js';

// 붕붕 원본의 차종별 캐빈 치수. 앞면, 기울기, 지붕, 반폭, 창턱 순서.
const styles = {
  trail: [-.523,.110,1.683,.655,1.055], prism: [-.855,.791,1.798,.695,1.086],
  bigboy: [-.608,.245,1.766,.685,1.130], hiker: [-.613,.185,1.789,.695,1.104],
  porter: [-1.338,.37,1.888,.72,1.055], six: [-.70,.36,1.745,.70,1.098],
  tractor: [-.47,.09,1.84,.60,1.01], monster: [-.66,.34,1.66,.69,1.098],
};
function openings(id) {
  if (!styles[id]) return `
    float wd, wy=p.y-1.31;
    if(abs(p.x)>.46) {
      float a=-.345+(p.y-1.05)*.37, b=.24;
      wd=rr(vec2((p.z-(a+b)*.5)/(b-a)*.56,wy),vec2(.28,.15),.05);
    } else wd=p.z<0.?rr(vec2(p.x,wy),vec2(.41-wy*.1,.15),.06):rr(vec2(p.x,wy),vec2(.32,.12),.05);
    if(wd<0.) discard;
    if(wd<.016) diffuseColor.rgb=vec3(.03);`;
  const [front,rake,crown,width,sill]=styles[id], porter=id==='porter';
  const rear=porter?-.334:.353, lift=porter ? .075 : 0, half=(crown-(porter ? .19 : .139)-sill)/2;
  return `
    float rise=clamp((p.y-${sill})/${crown-sill},0.,1.);
    float a=mix(${front+.125},${front+rake+.145},rise), b=${rear}, h=p.y-${sill+half};
    float wind=rr(vec2(p.x,h),vec2(${width-(porter ? .19 : .15)}-rise*.067,${half}),.077);
    float back=rr(vec2(p.x,h+.018),vec2(${width-.225},${half-.035}),.065);
    float side=rr(vec2(p.z-(a+b)*.5,h+(${.005-lift})),vec2((b-a)*.5,${half-.016-lift}),.065);
    float edge=mix(${width-.104},${width-.153},rise);
    float wd=p.z>${porter?-.21:.41}?back:abs(p.x)>edge?side:p.z<a?wind:1.;
    if(wd<0.) discard;
    if(wd<.014) diffuseColor.rgb*=.28;`;
}

function age(m,moss,cut) {
  m.roughness=Math.max(m.roughness??.5,.34);
  m.customProgramCacheKey=()=>cut;
  m.onBeforeCompile=s=>{
    s.uniforms.tDirt={value:moss.map};
    s.vertexShader='varying vec3 vDW,vDN,vLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLocal=position; vDW=(modelMatrix*vec4(position,1.)).xyz; vDN=normalize(mat3(modelMatrix)*normal);`);
    s.fragmentShader=`varying vec3 vDW,vDN,vLocal; uniform sampler2D tDirt;
      float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
      `+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 dm=texture2D(tDirt,vDW.xz*.35+vDW.y*.2).rgb;
      float dk=smoothstep(.2,1.,vDN.y+dm.g*1.6-.45)*.5+(1.-smoothstep(0.,1.1,vDW.y+dm.g*1.5-.3))*.55;
      diffuseColor.rgb=mix(diffuseColor.rgb,dm*vec3(.75,.78,.5),clamp(dk,0.,.8));
      {vec3 p=vLocal; ${cut}}`);
  };
}

export async function createToy(scene,moss) {
  const ids=Object.keys(CARS);
  const day=Math.floor((Date.now()/36e5+9)/24), pick=params.get('car');
  const id=ids.includes(pick)?pick:ids[day%ids.length];
  const car=(await new GLTFLoader().loadAsync(asset(`mdl/cars/${id}.glb`))).scene;
  // 원본 게임의 별도 짐 오브젝트는 차량 밑 원점에 겹쳐 있으므로 표시하지 않는다.
  for(const cargo of car.children.slice(1))cargo.visible=false;
  const toy=new THREE.Group(), box=new THREE.Box3().setFromObject(car.children[0],true);
  const size=box.getSize(new THREE.Vector3()), k=5/Math.max(size.x,size.z);
  car.scale.setScalar(k);
  car.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
  car.position.y=-box.min.y*k;
  toy.add(car); toy.rotation.y=TOY.yaw; toy.name='toy';
  toy.position.set(TOY.x,height(TOY.x,TOY.z),TOY.z); scene.add(toy);
  toy.updateMatrixWorld(true);
  // 원본 루트의 첫 자식은 차체, 나머지는 독립 바퀴다. 타이어 바닥만 살짝 묻는다.
  const [hull,...wheels]=car.children[0].children;
  for(const wheel of wheels) {
    const p=wheel.getWorldPosition(new THREE.Vector3());
    const bottom=new THREE.Box3().setFromObject(wheel,true).min.y;
    wheel.position.y+=(height(p.x,p.z)-.018-bottom)/(k*wheel.parent.scale.y);
  }
  const aged=new Set(), lamps=[];
  car.children[0].traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material, p=o.geometry.attributes.position, bounds=o.geometry.boundingBox;
    o.receiveShadow=true; o.castShadow=!m.transparent;
    if(m.transparent)return;
    // cub의 유리는 처음부터 별도 패널이다. 나머지 모델은 유리와 같은 분할 수의 바깥 껍질만 깎는다.
    const cabin=id!=='cub' && o.parent===hull && (o.geometry.userData.points??p.count)===(styles[id]?2664:4704) && bounds.min.y>.9 && bounds.max.y>1.5;
    if(cabin)o.castShadow=false;
    if(m.emissive?.g>.35 && m.emissive.r>.4 && bounds.min.z<-.5) {
      m.emissive.set(0xffd697); m.emissiveIntensity=0; lamps.push(o);
    } else if(m.emissiveIntensity && m.emissive?.getHex())m.emissiveIntensity=0;
    if(!aged.has(m)){age(m,moss,cabin?openings(id):'');aged.add(m);}
  });
  const pos=toy.position.clone(); pos.y+=size.y*k*.46;
  let start=-10;
  function poke(){if(U.uSunColor.value.r<.85)start=U.uTime.value;}
  function update(){
    const t=U.uTime.value-start;
    const glow=t>=0 && t<3.4?THREE.MathUtils.smoothstep(t,0,.55)*(1-THREE.MathUtils.smoothstep(t,1.5,3.4)):0;
    for(const lamp of lamps)lamp.material.emissiveIntensity=1.65*glow;
  }
  for(const lamp of lamps)lamp.onBeforeRender=update;
  return {update,pos,r:2.25,poke,name:'car:'+id};
}

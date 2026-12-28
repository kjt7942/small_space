import { skin } from '../boong/world.js';
import { garden } from './garden.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadTex, LOW, LITE } from '../shared.js';
import { rng, height, clearance, pathMask, BRIDGE, WELL, TOY, BUTTON, noise } from '../ground.js';

const V = (x,y,z)=>new T.Vector3(x,y,z), tau = Math.PI*2;
const radial = (a,r,y)=>V(Math.cos(a)*r,y,Math.sin(a)*r);

// 줄기와 갓, 잎맥은 한 포기 안에서 정점색을 공유한다.
function shape() {
  const points = [], colors = [], indices = [], uv = [];
  function grid(rows,cols,sample) {
    const first = points.length/3;
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const [p,c,k=1] = sample(i/rows,j/cols,i,j);
      points.push(p.x,p.y,p.z);
      uv.push(j/cols,i/rows);
      const col = new T.Color(c).multiplyScalar(k);
      colors.push(col.r,col.g,col.b);
      if(i && j) {
        const a = first+i*(cols+1)+j;
        indices.push(a-cols-2,a-1,a,a-cols-2,a,a-cols-1);
      }
    }
  }
  function stalk(rows,sides,axis,radius,color) {
    grid(rows,sides,(t,u,i,j)=>{
      const dir = axis(t+.001).sub(axis(t)).normalize();
      const side = dir.clone().cross(V(0,0,1)).normalize();
      const p = axis(t).addScaledVector(side,radius(t)*Math.cos(tau*u))
        .addScaledVector(side.cross(dir),radius(t)*Math.sin(tau*u));
      return [p,color(t),.84+.16*Math.cos(j*tau/sides*3)];
    });
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {grid,stalk,finish};
}

function spore() {
  const g=shape();
  g.stalk(5,4,t=>V(.14*t**3,t*1.39,.06*t*t),t=>.011-.005*t,t=>t>.6?0xb45d20:0x74361b);
  g.stalk(7,7,t=>V(.14+t*.158,1.39+.052*Math.sin(t*4)-t*.026,.06),
    t=>.003+.028*Math.sin(Math.PI*t)**.7,t=>t>.81?0x692713:0xac6327);
  return g.finish();
}

function liverwort() {
  const g=shape();
  for(let i=0;i<8;i++) {
    const a=i*2.4;
    g.grid(LOW?4:6,4,(t,u)=>[radial(a,t*(.43+.13*Math.sin(i))-.08*t**6*Math.cos(tau*(u-.5)),
      .05+t*.19+.028*Math.sin(15*t+i)*t+.072*Math.abs(u-.5))
      .add(radial(a+1.57,(u-.5)*(.05+.32*t),0)),0x689341,(.39+.64*t)*(u===.5?.62:1)]);
  }
  g.stalk(4,6,t=>V(.11*t*t,.76*t,0),()=>.017,()=>0x819544);
  g.grid(LOW?3:5,LOW?32:64,(t,u)=>{
    const groove=(.5-.5*Math.cos(8*tau*u))**2;
    return [radial(tau*u,t*(.215-.119*groove),.79-.12*t*t-.035*groove*t)
      .add(V(.11,0,0)),0x586b3d,.78-.32*groove];
  });
  return g.finish();
}

function wood(radius,length,detail) {
  const g=shape();
  const axis=t=>V((t-.5)*length,.022*Math.sin(t*9),.029*Math.sin(t*6));
  const bark = (t,u)=>1+.08*(noise(7*t,56*u)-.5)+.044*Math.sin(113*u+3*t)+.034*Math.sin(201*u+4*t)+.031*Math.sin(31*u+t);
  g.grid(detail,detail*2,(t,u)=>{
    const a=tau*u,r=radius*bark(t,u);
    return [axis(t).add(V(0,r*Math.sin(a),r*Math.cos(a))),detail>3?0xe2d3b8:0x624429,
      .29+.29*Math.cos(201*u+4*t)+.83*noise(t*13,u*71)+.37*noise(t*57,u*153)];
  });
  for(const end of [0,1]) g.grid(4,detail*2,(t,u)=>[axis(end)
    .add(V(0,t*radius*Math.sin(tau*u),t*radius*Math.cos(tau*u)).multiplyScalar(bark(end,u))),0x986638,.83+.17*Math.cos(16*t)]);
  return g.finish();
}

export async function plants(scene,patches,foliage) {
  const rand=rng(713), batches=new Map(), obj=new T.Object3D();
  const dry=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
  const green=foliage(), capsule=spore(), liver=liverwort();
  const needle=wood(.009,.81,3);
  const pebble=new T.IcosahedronGeometry(1,0);
  const stone=new T.MeshStandardMaterial({roughness:.94});
  const put=(g,mat,x,y,z,size,color=0xffffff,sy=size,sz=size,yaw=rand()*tau)=>{
    obj.position.set(x,y,z);
    obj.scale.set(size,sy,sz);
    obj.rotation.set(0,yaw,0);
    obj.updateMatrix();
    if(!batches.has(g)) batches.set(g,{mat,items:[]});
    batches.get(g).items.push([obj.matrix.clone(),new T.Color(color)]);
  };

  const lush=new Map();
  const scans=await new GLTFLoader().loadAsync('mdl/moss_scans.glb');
  for(const name of ['fern_02','celandine_01']) {
    const [map,normalMap]=await Promise.all(['Leaf','nor_gl'].map(s=>loadTex('tex/veg_'+name+'_'+s+'.webp',false)));

    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    const mat=foliage(name==='fern_02'?3:6);
    Object.assign(mat,{map,normalMap,vertexColors:false,alphaTest:.46,alphaToCoverage:true});
    mat.normalScale.setScalar(.6);
    const variants=scans.scene.children.filter(m=>m.name.startsWith(name));
    for(let i=0;i<99;i++) {
      const x=rand()*34-17,z=rand()*26-14.4;
      if(height(x,z)<-.3 || clearance(x,z)<.35 || pathMask(x,z)>.04) continue;
      const fern=name==='fern_02';
      if(fern && Math.abs(x)<9 && z>-7) continue;
      if(!fern && Math.abs(x)<5 && z>-5 && rand()<.85) continue;
      const size=(fern?4.3:6.1)*(.7+rand()*.76);
      // 뿌리가 밖에 있어도 긴 고사리 잎이 우물 안으로 뻗는 것을 막는다.
      const radius=size*(fern?.54:.17);
      if([WELL,TOY,BUTTON].some(o=>Math.hypot(x-o.x,z-o.z)<o.r+radius)) continue;
      // 셋 중 둘은 겨울에 진다. 따로 끌 수 있게 다른 묶음으로 둔다
      const base=variants[i%variants.length].geometry;
      if(i%3 && !lush.has(base)) lush.set(base,base.clone());
      put(i%3?lush.get(base):base,mat,x,height(x,z)-.04,z,size,0xd9ddb7);
    }
  }
  const lost=new Set(lush.values()); let bare=false;
  const tufts=[], caps=[], leaves=[], sticks=[];
  for(const {items} of patches.values()) for(const [matrix] of items) {
    const {x,y,z}=new T.Vector3().setFromMatrixPosition(matrix);
    const h=new T.Vector3().setFromMatrixScale(matrix).y;
    if(clearance(x,z)<.35) continue;
    if(noise(x*.69+31,z*.69)>.68 && rand()<.19)
      for(let k=0;k<3;k++) put(capsule,green,x+rand()*.18,y,z+rand()*.18,h*(.71+.62*rand()));
    if(rand()<.042) tufts.push([x,z,.85+rand()*(z<-6 || Math.abs(x)>8?1.78:1)]);
    if(rand()<.022 && h<.6) put(liver,green,x,y+.08,z,.69+.5*rand());
    if(rand()<.009 && h<.6 && clearance(x,z)>.48) caps.push([x,z,.16+.11*rand()]);
  }
  for(let i=0;i<3900;i++) {
    const x=rand()*34-17,z=rand()*26-14,y=height(x,z);
    if(y<-.39 || clearance(x,z)<0 || pathMask(x,z)<rand()*.68) continue;
    const r=rand();
    if(r<.06) leaves.push([x,z,.27+rand()*.52]);
    else if(r<.105) {
      const size=.53+.57*rand(), angle=rand()*tau;
      if([-1,-.5,0,.5,1].every(t=>pathMask(x+t*size*Math.cos(angle),z-t*size*Math.sin(angle))<.4))
        sticks.push([x,z,size,y,angle]);
    }
    else if(r<.23) put(needle,dry,x,y+.018,z,.32+rand()*.81);
    else {
      const s=.017+.098*rand()**3,seed=r<.33;
      put(pebble,stone,x,y+.1*s,z,s,seed?0x71401c:rand()<.5?0x655547:0x968574,s*.62,s*(seed?1.98:.9));
    }
  }
  const b=BRIDGE;
  const {map,normalMap}=skin('bark');
  const bark=new T.MeshStandardMaterial({map,normalMap,side:T.DoubleSide,vertexColors:true,roughness:.92});
  put(wood(b.width,b.half*2,LOW?32:64),bark,b.x,b.y-b.width,b.z,1,0xffffff,1,1,0);
  const culled=[];
  for(const [geometry,{mat,items}] of batches) {
    const mesh=new T.InstancedMesh(geometry,mat,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.castShadow=!LITE || mat===bark || geometry.attributes.position.count>1800;
    mesh.receiveShadow=true;
    scene.add(mesh);
    if(items.length<4) { if(lost.has(geometry)) culled.push(()=>{mesh.visible=!bare;}); continue; }
    geometry.computeBoundingSphere();
    mesh.frustumCulled=false;
    const spheres=items.map(([matrix])=>geometry.boundingSphere.clone().applyMatrix4(matrix));
    culled.push(view=>{
      mesh.count=0;
      if(bare && lost.has(geometry)) { mesh.visible=false; return; }
      items.forEach(([matrix,color],i)=>{
        if(!view.intersectsSphere(spheres[i])) return;
        mesh.setMatrixAt(mesh.count,matrix);
        mesh.setColorAt(mesh.count++,color);
      });
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    });
  }
  const beds=garden(scene,tufts,caps,leaves,sticks);
  return { season:beds.update, setSeason(s) { bare=s==='winter'; beds.setSeason(s); }, cull(view) { culled.forEach(fn=>fn(view)); if(LITE) beds.cull(view); } };
}

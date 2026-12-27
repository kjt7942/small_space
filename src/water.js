// 개울과 우물의 물, 이슬. 뒤 풍경은 바로 앞 프레임의 흐린 그림(post.behind)에서 읽어 거꾸로 맺힌 상과 굴절을 만든다.
import * as THREE from 'three';
import { U } from './shared.js';
import * as G from './ground.js';

const RIP = 12, rip = { value: Array.from({ length: RIP }, () => new THREE.Vector4(0, 0, -99, 0)) }; let ri = 0;
/** 물결 한 겹. (x, z, 세기) */
export const ripple = (x, z, k = 1) => rip.value[ri++ % RIP].set(x, z, U.uTime.value, k);
const NOISE = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }`;
const ENV = `uniform sampler2D tEnv,tBack; uniform float envK; uniform vec2 res; uniform vec3 uSunDir,uSunColor;
  vec3 env(vec3 d){ return texture2D(tEnv,vec2(atan(d.z,d.x)*.15915+.5,asin(clamp(d.y,-1.,1.))*.31831+.5)).rgb*envK; }`;

export function createWater({ scene, camera }, post, env, sky) {
  const shared = { tEnv: { value: env }, tBack: { value: post.behind.texture }, envK: { value: 0.5 }, res: { value: new THREE.Vector2() }, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uTime: U.uTime, uRain: { value: 0 }, rip, uCold: U.uSnow };
  const mat = new THREE.ShaderMaterial({ uniforms: shared, transparent: true, depthWrite: true, vertexShader: `attribute float depth; attribute vec2 flow; varying float vD; varying vec2 vF; varying vec3 vW; void main(){ vD=depth; vF=flow; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + ENV + `uniform float uTime,uRain; uniform vec4 rip[${RIP}]; varying float vD; varying vec2 vF; varying vec3 vW;
      float H(vec2 p){ float a=0.; vec2 f=vF; float t1=fract(uTime*.22),t2=fract(t1+.5); // 물살을 따라 흐르다 부드럽게 갈아탄다
        a+=(vn(p*3.1-f*t1*3.2)*.6+vn(p*7.3-f*t1*7.)*.22)*(1.-abs(t1*2.-1.)); a+=(vn(p*3.1-f*t2*3.2+7.)*.6+vn(p*7.3-f*t2*7.+3.)*.22)*(1.-abs(t2*2.-1.)); a*=length(f)*.055+.006;
        for(int i=0;i<${RIP};i++){ float t=uTime-rip[i].z; if(t<3.5){ float r=distance(p,rip[i].xy), w=r-t*1.15; a+=sin(w*17.)*exp(-w*w*14.)*exp(-t*1.4)*rip[i].w*.035; } }
        if(uRain>.02) for(int k=0;k<2;k++){ vec2 q=p*1.7+float(k)*3.7, c=floor(q); float s=h1(c+float(k)*9.), t=fract(uTime*(.8+s*.5)+s*7.); vec2 o=vec2(h1(c+floor(uTime*(.8+s*.5)+s*7.)),h1(c+5.3+floor(uTime*(.8+s*.5)+s*7.)))*.5+.25; float w=distance(fract(q),o)-t*.42; a+=sin(w*28.)*exp(-w*w*170.)*(1.-t)*.009*uRain; }
        return a; }
      float caustic(vec2 q){ q=mod(q*3.1,6.2832)-250.; vec2 i=q; float c=1., t=uTime*.55; for(int k=0;k<4;k++){ float s=t*(1.-3.5/float(k+1)); i=q+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x)); c+=1./length(vec2(q.x/(sin(i.x+s)/.005),q.y/(cos(i.y+s)/.005))); } c=1.17-pow(c/4.,1.4); return pow(abs(c),8.)*1.5; } // 물결이 모은 햇살 그물무늬
      void main(){ if(vD<=0.) discard; vec2 p=vW.xz; float e=.02, h=H(p); vec3 n=normalize(vec3(h-H(p+vec2(e,0.)),e,h-H(p+vec2(0.,e)))); vec3 v=normalize(vW-cameraPosition);
        float f=.05+.95*pow(1.-max(dot(-v,n),0.),4.); vec3 r=reflect(v,n); r.y=abs(r.y); vec2 s=gl_FragCoord.xy/res;
        vec3 under=texture2D(tBack,s+n.xz*vec2(.015,-.015)*min(vD*2.,1.)).rgb; float lit=dot(under,vec3(.3,.6,.1)); under*=1.+caustic(p*1.5+n.xz*.12)*smoothstep(.05,.35,lit)*min(uSunColor.r,1.)*smoothstep(.02,.25,vD)*(1.-uRain*.7); under*=exp(-vD*vec3(1.25,.92,1.08)); under+=vec3(.02,.04,.028)*envK*vD;
        vec3 c=mix(under,min(env(r),envK*.8)*.62,f); c+=uSunColor*pow(max(dot(r,uSunDir),0.),2600.)*2.6*(1.-uRain*.85)+uSunColor*pow(max(dot(r,uSunDir),0.),60.)*.02;
        gl_FragColor=vec4(c,smoothstep(0.,.07,vD)); }` });
  // 물길 띠: 가장자리가 땅에 잠기는 넓은 격자
  const nx = 150, nz = 420, pos = [], dep = [], flow = [], idx = [], L = G.lines.brook;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const z = -15.4 + j / nz * 32, near = L.reduce((a, b) => Math.abs(b[1] - z) < Math.abs(a[1] - z) ? b : a), x = near[0] - 3.6 + i / nx * 7.2, k = L.indexOf(near), q = L[Math.min(L.length - 1, k + 1)], o = L[Math.max(0, k - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]), d = G.WATER_Y - G.height(x, z), sp = Math.min(1, Math.max(0, d * 2.4)); pos.push(x, G.WATER_Y, z); dep.push(d); flow.push((q[0] - o[0]) / l * sp, (q[1] - o[1]) / l * sp); if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('depth', new THREE.Float32BufferAttribute(dep, 1)); geo.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2)); geo.setIndex(idx);
  const brook = new THREE.Mesh(geo, mat); brook.renderOrder = 5; brook.frustumCulled = false; scene.add(brook);
  const disc = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), dn = disc.attributes.position.count, dd = new Float32Array(dn); for (let i = 0; i < dn; i++) dd[i] = 0.02 + 0.55 * (1 - Math.hypot(disc.attributes.position.getX(i), disc.attributes.position.getZ(i))); disc.setAttribute('depth', new THREE.BufferAttribute(dd, 1)); disc.setAttribute('flow', new THREE.BufferAttribute(new Float32Array(dn * 2), 2));
  brook.layers.set(2); const pool = new THREE.Mesh(disc, mat); pool.layers.set(2); pool.renderOrder = 5; scene.add(pool);

  // 이슬: 살짝 눌린 물방울. 안쪽에는 뒤집힌 풍경, 해 반대편에는 모인 빛
  const dewMat = new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: `varying vec3 vN,vW; varying float vR; void main(){ mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
      m=modelMatrix*instanceMatrix;
      #endif
      vec4 w=m*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(m)*normal); vR=length(m[0].xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: ENV + `uniform float uCold; varying vec3 vN,vW; varying float vR; void main(){ vec3 n=normalize(vN), v=normalize(vW-cameraPosition); float c=max(dot(-v,n),0.), f=.02+.98*pow(1.-c,5.);
      vec3 q=normalize(refract(v,n,.75)); vec3 vn=(viewMatrix*vec4(n,0.)).xyz; vec2 s=gl_FragCoord.xy/res, o=vn.xy*vec2(res.y/res.x,1.)*(.034+vR*.13);
      vec3 inside; inside.r=texture2D(tBack,s-o*.992).r; inside.g=texture2D(tBack,s-o).g; inside.b=texture2D(tBack,s-o*1.008).b; inside=inside*(.7+.45*c)+env(normalize(q+vec3(0.,.35,0.)))*.05;
      inside*=mix(.09,.95,smoothstep(.08,.6,c))*mix(.55,1.25,smoothstep(.7,-.8,vn.y)); vec3 r=reflect(v,n); vec3 col=mix(inside,env(r)*.65,f*.65);
      col+=uSunColor*(smoothstep(.9965,.999,dot(r,uSunDir))*1.1+pow(max(dot(refract(v,n,.75),uSunDir),0.),10.)*.22*smoothstep(.15,.7,c)); // 겉의 반짝임과 속에 모인 빛
      col=mix(col,vec3(.6,.68,.75)*envK*1.4,uCold*.12); gl_FragColor=vec4(col,1.); }` });
  const ball = new THREE.SphereGeometry(1, 28, 20), dew = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), dewMat, 700); dew.count = 0; dew.frustumCulled = false; dew.castShadow = false; dew.layers.set(2); scene.add(dew);
  return {
    pool, dew, brook, newDrop: () => { const m = new THREE.Mesh(ball, dewMat); m.layers.set(2); scene.add(m); return m; }, shared,
    update(rain) { post.S && shared.res.value.set(post.behind.width, post.behind.height); shared.envK.value = Math.max(scene.environmentIntensity, 0.02) * 1.15; shared.uRain.value = rain; },
  };
}

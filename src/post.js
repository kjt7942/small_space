// 접촉 그림자와 빛줄기 -> 접사 렌즈(보케) -> 블룸 -> 톤 매핑. 사진 찍기는 렌즈 구멍 곳곳에서 본 그림을 쌓아 진짜 심도를 만든다.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { LOW, MIN } from './shared.js';
import { FIRES } from './firefly.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const HEAD = `varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 px,tanH; uniform float near,far,focus,aper,maxR;
  float dist(vec2 u){ float z=texture2D(tD,u).x*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
  float coc(float d){ float z=(d-focus)/d; return clamp(sign(z)*max(abs(z)-.27,0.)*aper,-1.,1.); } // 음수 = 초점보다 앞, 크기 1 = maxR. 초점 거리의 0.79~1.37배는 흐림 없음
  float ign(vec2 p){ return fract(52.9829*fract(dot(p,vec2(.06711,.00584)))); }`;
const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

export function createPost(renderer, { samples = 4, taps = 56, low = false } = {}) {
  const S = {
    tC: { value: null }, tD: { value: null }, tL: { value: null }, tB: { value: null }, tA: { value: null }, px: { value: new THREE.Vector2() }, tanH: { value: new THREE.Vector2() },
    near: { value: 0 }, far: { value: 0 }, focus: { value: 20 }, aper: { value: 1.2 }, maxR: { value: 0.006 }, asp: { value: 1 },
    tG: { value: null }, toGobo: { value: new THREE.Matrix4() }, toWorldY: { value: new THREE.Vector4() }, beam: { value: new THREE.Color() }, sunV: { value: new THREE.Vector3() },
    haze: { value: new THREE.Color() }, hazeK: { value: 0 }, time: { value: 0 }, sat: { value: 1.02 }, dark: { value: 0 }, grain: { value: 1 }, fires: { value: Array.from({ length: FIRES }, () => new THREE.Vector4()) }, warm: { value: new THREE.Color(1, 1, 1) },
  };
  const mat = (fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms: S, vertexShader: VERT, fragmentShader: HEAD + fragmentShader, defines, depthTest: false, depthWrite: false });
  const main = target({ depthBuffer: true, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const light = target({ format: THREE.RGFormat }), lit = target(), small = target(), wide = target(), fill = target(), back = target(), lens = target();

  const gather = mat(`uniform sampler2D tG; uniform mat4 toGobo; uniform vec4 toWorldY; uniform vec3 sunV; uniform float time;
    vec3 pos(vec2 u){ vec2 n=vec2(textureSize(tD,0)); u=(floor(u*n+.25)+.5)/n; float d=dist(u); return vec3((u*2.-1.)*tanH*d,-d); }
    void main(){
      vec3 p=pos(vUv), n=normalize(cross(dFdx(p),dFdy(p))); float ig=ign(gl_FragCoord.xy), occ=0., wideOcc=0.;
      for(int i=0;i<AO;i++){ float a=(float(i)+ig)*2.39996, r=(float(i)+.5+ig*.5)/float(AO); r*=r;
        vec2 o=clamp(vec2(cos(a),sin(a))*r*1.5/(-p.z*tanH),-.15,.15); vec3 q=pos(vUv+o*.5)-p; float l=length(q)+1e-4;
        occ+=max(0.,dot(q/l,n)-.1)*smoothstep(1.7,.1,l); }
      occ=clamp(occ/float(AO)*2.7,0.,1.);
      // 나뭇잎 틈으로 든 빛이 공기 속에서 보이는 만큼
      float len=min(length(p),60.), s=0.; vec3 dir=p/length(p);
      for(int i=0;i<RAY;i++){ float t=(float(i)+ig)/float(RAY)*len; vec3 w=dir*t; vec4 g=toGobo*vec4(w,1.); vec2 u=g.xy/g.w;
        float y=dot(toWorldY,vec4(w,1.)); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) { float k=texture2D(tG,u).r; s+=k*k*exp(-max(y,0.)*.09)*smoothstep(3.,9.,t); } }
      s*=len/float(RAY); float ph=dot(dir,sunV); ph=.25+1.5*pow(max(ph*.5+.5,0.),5.);
      gl_FragColor=vec4(occ,s*ph,0.,1.); }`, { AO: low ? 10 : 20, RAY: low ? 12 : 28 });
  const mix = mat(`uniform sampler2D tL; uniform vec3 beam,haze; uniform float hazeK; uniform vec4 fires[FIRES];
    void main(){ float d=dist(vUv),w=0.; vec2 s=vec2(0.);
      for(int y=-NEAR;y<NEAR;y++) for(int x=-NEAR;x<NEAR;x++){ vec2 u=vUv+(vec2(x,y)+.5)*px*SPAN; float k=exp(-abs(dist(u)-d)*4./(1.+d*.05))+1e-3; s+=texture2D(tL,u).rg*k; w+=k; }
      s/=w; vec3 c=min(texture2D(tC,vUv).rgb,vec3(12.));
      c*=mix(vec3(1.),vec3(.10,.085,.07),s.x); // 틈의 어둠은 흙빛이 돈다
      vec3 p=vec3((vUv*2.-1.)*tanH*d,-d), lamp=vec3(0.); for(int i=0;i<FIRES;i++){ vec3 v=fires[i].xyz-p; float q=dot(v,v); lamp+=fires[i].w*exp(-q*1.5)/(.35+q*3.); } // 반딧불이가 둘레의 이끼와 돌을 비춘다
      lamp=lamp/(1.+lamp*.35); c+=c*lamp*vec3(5.5,4.6,1.5)/(1.+4.*max(c.r,c.g));
      c=mix(c,haze,1.-exp(-hazeK*max(0.,d-18.))); c+=beam*s.y;
      gl_FragColor=vec4(c,1.); }`, { FIRES, NEAR: low ? 1 : 2, SPAN: low ? '3.' : '2.' });
  // 반 크기 색 + 부호 있는 흐림 크기. 밝은 한 점이 튀지 않게 어두운 쪽에 무게를 둔다
  const shrink = mat(`void main(){ vec4 s=vec4(0.); float w=0., m=1e9, big=0.;
      for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i&1,i>>1)-.5)*px; vec3 c=min(texture2D(tC,u).rgb,vec3(3.5)); float k=1./(1.+max(c.r,max(c.g,c.b))*.35), z=coc(dist(u)); s.rgb+=c*k; w+=k; big+=z; m=min(m,z); }
      gl_FragColor=vec4(s.rgb/w, m<-.02?m:big*.25); }`);
  // 원판 모으기. 표본의 흐림이 나까지 닿을 때만 받는다. 뒤쪽 표본은 내 흐림보다 크게 번지지 못해 또렷한 앞 사물이 지저분해지지 않는다
  const bokeh = mat(`uniform sampler2D tB; uniform float asp;
    void main(){ vec4 c0=texture2D(tB,vUv); float own=abs(c0.a); vec3 sum=c0.rgb; float tot=1., nearW=0.; float a0=ign(gl_FragCoord.xy)*6.2832;
      for(int i=1;i<=TAPS;i++){ float r=sqrt(float(i)/float(TAPS)), a=float(i)*2.39996+a0*.12; vec2 o=vec2(cos(a),sin(a)*asp)*r*maxR; vec4 q=texture2D(tB,vUv+o);
        float z=abs(q.a); if(q.a>c0.a) z=min(z,own*2.); // 뒤쪽
        float m=smoothstep(r-.12,r+.06,z); float edge=1.+.35*smoothstep(.5,1.,r/max(z,.05)); // 테두리가 살짝 밝은 렌즈
        sum+=mix(sum/tot,q.rgb,m)*mix(1.,edge,m); tot+=mix(1.,edge,m); if(q.a<-.04) nearW+=m; }
      gl_FragColor=vec4(sum/tot, clamp(nearW/float(TAPS)*2.2,0.,1.)); }`, { TAPS: taps });
  const soften = mat(`uniform sampler2D tA; void main(){ vec4 s=vec4(0.); for(int i=0;i<4;i++) s+=texture2D(tA,vUv+(vec2(i&1,i>>1)*2.-1.)*px*1.1); gl_FragColor=s*.25; }`);
  const join = mat(`uniform sampler2D tB; void main(){ vec3 c=texture2D(tC,vUv).rgb; vec4 b=texture2D(tB,vUv); float z=abs(coc(dist(vUv)))*maxR/px.x;
      gl_FragColor=vec4(mix(c,b.rgb,max(smoothstep(.6,2.2,z),b.a)),1.); }`);
  const FIN = `uniform float sat,time,dark,grain,asp; uniform vec3 warm;
    #ifdef MIST
    uniform vec3 haze; uniform float hazeK;
    vec3 T(vec2 u){ return sqrt(toneMapping(max(mix(texture2D(tC,u).rgb,haze,1.-exp(-hazeK*max(0.,dist(u)-18.)))*warm,0.))); }
    #else
    vec3 T(vec2 u){ return sqrt(toneMapping(max(texture2D(tC,u).rgb*warm,0.))); }
    #endif
    void main(){ vec2 q=vUv-.5; vec3 c=T(vUv);
      #ifdef SHARP
      vec3 n=T(vUv+vec2(0.,px.y)),s=T(vUv-vec2(0.,px.y)),e=T(vUv+vec2(px.x,0.)),w=T(vUv-vec2(px.x,0.));
      vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w))); vec3 k=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.))*-.13; c=clamp((c+(n+s+e+w)*k)/(1.+4.*k),0.,1.);
      #endif
      c=mix(c,c*c*(3.-2.*c),.18); float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,sat);
      c*=1.-.24*smoothstep(.35,.95,length(q*vec2(1.15,1.)));
      c+=(ign(gl_FragCoord.xy+fract(time*7.)*61.)-.5)*.018*grain*(1.-g); // 필름 입자
      c=clamp(c,0.,1.)*(1.-dark); gl_FragColor=vec4(c*c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(ign(gl_FragCoord.xy)-.5)/255.; }`;
  const finish = mat(FIN, { SHARP: 1 }); finish.toneMapped = true; const quick = mat(FIN, { MIST: 1 }); quick.toneMapped = true; // 가벼운 화질은 먼 안개와 마무리만 한 번에 한다
  const copy = mat('void main(){ gl_FragColor=vec4(min(texture2D(tC,vUv).rgb,vec3(6.)),1.); }');
  const add = new THREE.ShaderMaterial({ uniforms: { tC: S.tC, k: { value: 1 } }, vertexShader: VERT, fragmentShader: 'varying vec2 vUv; uniform sampler2D tC; uniform float k; void main(){ gl_FragColor=vec4(min(texture2D(tC,vUv).rgb,vec3(12.))*k,1.); }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.08, 0.42, 1.4), quad = new FullScreenQuad();
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); quad.render(renderer); };
  let W = 0, H = 0; const size = new THREE.Vector2(1, 1);
  function resize(w, h) {
    if (w === W && h === H) return; W = w; H = h; size.set(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2);
    for (const t of [main, lit, lens]) t.setSize(w, h); for (const t of [light, small, wide, fill]) t.setSize(a, b); if (low) { back.setSize(a, b); bloom.setSize(a, b); } else { back.setSize(w, h); bloom.setSize(w, h); }
  }
  const inv = new THREE.Matrix4();
  function feed(camera, sun) {
    const t = Math.tan(camera.fov * Math.PI / 360); S.px.value.set(1 / W, 1 / H); S.tanH.value.set(t * camera.aspect, t); S.near.value = camera.near; S.far.value = camera.far; S.asp.value = camera.aspect;
    S.toGobo.value.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld); const e = camera.matrixWorld.elements; S.toWorldY.value.set(e[1], e[5], e[9], e[13]);
    S.sunV.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(inv.copy(camera.matrixWorldInverse));
  }
  // 물과 이슬까지 그린다. 결과는 main
  function draw(scene, camera, sun) {
    camera.layers.set(0); renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera); feed(camera, sun);
    // 물과 이슬(2번 층)은 그것들이 없는 그림을 굴절시켜 보여 준다. 자기 자신이 비치면 매 프레임 밝아진다
    S.tC.value = main.texture; pass(copy, back); const auto = renderer.autoClear, bg = scene.background; renderer.autoClear = false; scene.background = null; camera.layers.set(2);
    renderer.setRenderTarget(main); renderer.render(scene, camera); renderer.autoClear = auto; scene.background = bg; camera.layers.set(0);
    S.tD.value = main.depthTexture; S.tC.value = main.texture;
  }
  // 심도 앞까지. 결과는 lit
  function base(scene, camera, sun) {
    draw(scene, camera, sun); pass(gather, light); S.tL.value = light.texture; pass(mix, lit);
  }
  function focusBlur() {
    S.tC.value = lit.texture; pass(shrink, small); S.tB.value = small.texture; pass(bokeh, wide); S.tA.value = wide.texture; pass(soften, fill); S.tB.value = fill.texture; pass(join, lens);
  }
  function render(scene, camera, sun) {
    if (MIN) { draw(scene, camera, sun); return pass(quick, null); }
    base(scene, camera, sun); focusBlur(); bloom.render(renderer, null, lens, 0, false); S.tC.value = lens.texture; pass(finish, null);
  }
  /** 멈춘 장면을 w x h로 n번 쌓아 찍는다. 렌즈 구멍의 여러 자리에서 보므로 보케, 부드러운 그림자, 계단 없는 테두리가 한꺼번에 나온다 */
  async function photo(scene, camera, sun, w, h, n = 160, tick = () => {}) {
    const keep = [W, H], cam = camera.clone(), sum = target({ type: LOW ? THREE.HalfFloatType : THREE.FloatType }), sunAt = sun.position.clone(); resize(w, h); sum.setSize(w, h);
    cam.aspect = w / h; cam.updateProjectionMatrix(); const f = S.focus.value, t = Math.tan(cam.fov * Math.PI / 360), R = 0.6 * S.aper.value * S.maxR.value * 2 * f * t * cam.aspect; // 진짜 렌즈에는 또렷한 구간이 없어 구멍을 줄여 화면과 비슷하게 맞춘다
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), at = camera.position.clone(), P8 = cam.projectionMatrix.elements[8], P9 = cam.projectionMatrix.elements[9]; camera.matrixWorld.extractBasis(X, Y, Z);
    render(scene, camera, sun); renderer.setRenderTarget(sum); renderer.clear(); const aper = S.aper.value; S.aper.value *= 1.4 / Math.sqrt(n); // 표본 사이의 틈은 작은 보케로 메운다
    const auto = renderer.autoClear; renderer.autoClear = false;
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt((i + 0.5) / n) * R, a = i * 2.39996, dx = Math.cos(a) * r, dy = Math.sin(a) * r, j = [(i * 0.7549) % 1 - 0.5, (i * 0.5698) % 1 - 0.5];
      cam.position.copy(at).addScaledVector(X, dx).addScaledVector(Y, dy);
      cam.projectionMatrix.elements[8] = P8 - dx / (f * t * cam.aspect) + j[0] * 2 / w; cam.projectionMatrix.elements[9] = P9 - dy / (f * t) + j[1] * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      sun.position.copy(sunAt).add(Z.set(Math.cos(a * 1.7) * r / R, Math.sin(a * 1.7) * r / R, Math.sin(a * 2.9) * r / R).multiplyScalar(0.9)); renderer.shadowMap.needsUpdate = true;
      base(scene, cam, sun); focusBlur(); S.tC.value = lens.texture; add.uniforms.k.value = 1 / n; pass(add, sum);
      if (i % 4 === 3) { tick(i / n); await new Promise(requestAnimationFrame); renderer.autoClear = false; }
    }
    renderer.autoClear = auto; S.aper.value = aper; sun.position.copy(sunAt); bloom.render(renderer, null, sum, 0, false);
    S.tC.value = sum.texture;
    // 톤 매핑은 화면에 바로 그릴 때만 걸리므로 캔버스를 잠깐 키워 찍는다
    const old = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); pass(finish, null);
    const blob = await new Promise(r => renderer.domElement.toBlob(r, 'image/png')); renderer.setPixelRatio(pr); renderer.setSize(old.x, old.y, false); sum.dispose(); resize(...keep); renderer.shadowMap.needsUpdate = true;
    return blob;
  }
  // 두 층을 그릴 때와 같은 조건으로 따로 맡긴다
  function shaders(scene, camera, how) {
    const jobs = [], bg = scene.background;
    for (const l of [0, 2]) { camera.layers.set(l); scene.background = l ? null : bg; renderer.setRenderTarget(main); jobs.push(renderer.compileAsync({ traverseVisible() {}, traverse: f => scene[how](o => o.layers.test(camera.layers) && f(o)) }, camera, scene)); }
    camera.layers.set(0); scene.background = bg; return jobs;
  }
  // 그림자용 재질은 three가 그릴 때 만든다. 같은 설정의 재질을 먼저 맡겨 두면 그 셰이더를 이어 쓴다(WebGLShadowMap의 getDepthMaterial과 같은 규칙)
  const SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
  function shadows(scene, camera) {
    renderer.setRenderTarget(main);
    return renderer.compileAsync({ traverseVisible() {}, traverse: f => scene.traverseVisible(o => {
      const m = o.material; if (!o.isMesh || !o.castShadow || !o.layers.mask || Array.isArray(m)) return;
      f(Object.create(o, { material: { value: o.customDepthMaterial ?? new THREE.MeshDepthMaterial({ side: m.shadowSide ?? SIDE[m.side], map: m.map ?? null, alphaMap: m.alphaMap ?? null, alphaTest: m.alphaToCoverage ? 0.5 : m.alphaTest }) } }));
    }) }, camera);
  }
  /** 첫 프레임 전에 보이는 것의 셰이더를 한꺼번에 맡겨 두고 기다린다. 그리면서 하나씩 만들면 몇 초씩 멈춘다 */
  function warm(scene, camera, pictures = []) {
    const jobs = [...shaders(scene, camera, 'traverseVisible'), shadows(scene, camera)], q = new THREE.PlaneGeometry(2, 2);
    for (const m of MIN ? [copy, quick] : [gather, mix, shrink, bokeh, soften, join, copy, finish, bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial]) { renderer.setRenderTarget(m === finish || m === quick ? null : lit); jobs.push(renderer.compileAsync(new THREE.Mesh(q, m), camera)); }
    // 셰이더를 만드는 동안 그림을 그래픽 카드에 올려 둔다
    const up = new Set(pictures); scene.traverseVisible(o => { if (o.layers.mask) for (const m of [o.material].flat()) if (m) for (const k in m) if (m[k]?.isTexture && m[k].image) up.add(m[k]); }); for (const t of up) if (!t.isRenderTargetTexture && t.mapping === THREE.UVMapping) renderer.initTexture(t);
    return Promise.all(jobs);
  }
  /** 아직 안 보이는 것(비, 눈 따위)은 첫 화면이 뜬 뒤에 뒤에서 준비한다 */
  const warmRest = (scene, camera) => { shaders(scene, camera, 'traverse'); };
  return { S, bloom, render, resize, photo, warm, warmRest, behind: back, size };
}

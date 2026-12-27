import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { U, params } from './shared.js';
import * as G from './ground.js';

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.info.autoReset = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x26301f);
const camera = new THREE.PerspectiveCamera(21.5, 1, 0.5, 90);
const sun = new THREE.DirectionalLight(0xffe2b0, 4.5); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 1, far: 90 }); sun.shadow.normalBias = 0.03;
sun.position.copy(U.uSunDir.value).multiplyScalar(45); scene.add(sun);
scene.environment = await new HDRLoader().loadAsync('tex/env.hdr'); scene.environment.mapping = THREE.EquirectangularReflectionMapping; scene.environmentIntensity = 0.55;

const geo = new THREE.PlaneGeometry(44, 40, 440, 400).rotateX(-Math.PI / 2), P = geo.attributes.position;
for (let i = 0; i < P.count; i++) P.setY(i, G.height(P.getX(i), P.getZ(i)));
geo.computeVertexNormals();
const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.9 })); land.receiveShadow = true; scene.add(land);
for (const o of G.ROCKS) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(o.s, 4), new THREE.MeshStandardMaterial({ color: 0x77736a })); m.position.set(o.x, G.height(o.x, o.z), o.z); m.scale.y = 0.7; m.castShadow = m.receiveShadow = true; scene.add(m); }

const ctx = { scene, camera, renderer }, parts = [];
const files = import.meta.glob(['./veg.js', './ant.js', './critters.js']), only = params.get('only')?.split(',');
for (const [f, load] of Object.entries(files)) { if (only && !only.some(o => f.includes(o))) continue; const m = await load(); const p = await m.create(ctx); ctx[f.slice(2, -3)] = p; parts.push(p); }

const cam = (params.get('cam') || '0,2,22,26,0').split(',').map(Number);
function aim() { const [x, z, d, a, y] = cam, r = Math.PI / 180, t = new THREE.Vector3(x, G.height(x, z) + 0.4, z); camera.position.set(x + d * Math.cos(a * r) * Math.sin(y * r), t.y + d * Math.sin(a * r), z + d * Math.cos(a * r) * Math.cos(y * r)); camera.lookAt(t); }
const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit();
let last = performance.now(), n = 0, t = 0, ms = 16;
renderer.setAnimationLoop(now => { const dt = Math.min(0.05, (now - last) / 1000); ms += ((now - last) - ms) * 0.05; last = now; t += dt; U.uTime.value = t; aim(); for (const p of parts) p.update?.(dt, t); renderer.info.reset(); renderer.render(scene, camera); n++; });
window.__garden = { ready: true, ctx, U, G, stats: () => ({ ms: +ms.toFixed(1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };

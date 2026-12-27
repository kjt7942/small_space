// 폰용 가벼운 모델을 public/m/mdl에 만든다: 삼각형을 줄이고 안 쓰는 점을 버린다. node tools/light_mdl.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
await S.ready; const root = new URL('../public/', import.meta.url), TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function light(name, keep, err) {
  const d = readFileSync(new URL('mdl/' + name, root)), jl = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + jl)), bin = d.subarray(28 + jl), parts = []; let at = 0, was = 0, now = 0;
  const put = (a, target) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(b); const v = { buffer: 0, byteOffset: at, byteLength: b.length, ...(target ? { target } : {}) }; at += b.length; const pad = (4 - at % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; } return views.push(v) - 1; };
  const read = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = TYPE[a.componentType], n = SIZE[a.type], w = v.byteStride ?? n * T.BYTES_PER_ELEMENT, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), r = new T(a.count * n); for (let k = 0; k < a.count; k++) { const s = bin.subarray(o + k * w, o + k * w + n * T.BYTES_PER_ELEMENT); r.set(new T(s.buffer.slice(s.byteOffset, s.byteOffset + s.length)), k * n); } return { r, n, a }; };
  const views = [], acc = [], old = j.bufferViews; for (const i of j.images ?? []) { const v = old[i.bufferView]; i.bufferView = put(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)); }
  if (j.animations || j.skins) throw new Error('뼈대가 있는 모델은 다루지 않는다');
  const done = new Map();
  for (const m of j.meshes) for (const p of m.primitives) {
    const key = JSON.stringify([p.attributes, p.indices]); if (done.has(key)) { Object.assign(p, structuredClone(done.get(key))); continue; }
    const P = read(p.attributes.POSITION), idx = p.indices == null ? Uint32Array.from({ length: P.a.count }, (_, i) => i) : Uint32Array.from(read(p.indices).r), goal = Math.max(36, Math.floor(idx.length * keep / 3) * 3);
    const cut = idx.length > 600 ? S.simplify(idx, P.r, 3, goal, err)[0] : idx, map = new Map(), use = []; const out = cut.map(i => { if (!map.has(i)) { map.set(i, use.length); use.push(i); } return map.get(i); }); was += idx.length / 3; now += cut.length / 3;
    const attributes = {}; for (const [k, i] of Object.entries(p.attributes)) { const { r, n, a } = read(i); let q = new r.constructor(use.length * n); use.forEach((u, t) => { for (let c = 0; c < n; c++) q[t * n + c] = r[u * n + c]; }); const o = { ...a, count: use.length };
      if (k === 'NORMAL' && a.componentType === 5126) { const s = new Int8Array(use.length * 4); use.forEach((_, t) => { for (let c = 0; c < 3; c++) s[t * 4 + c] = Math.round(q[t * 3 + c] * 127); }); q = s; Object.assign(o, { componentType: 5120, normalized: true }); delete o.min; delete o.max; }
      o.bufferView = put(q, 34962); if (k === 'NORMAL' && o.componentType === 5120) views[o.bufferView].byteStride = 4; o.byteOffset = 0; attributes[k] = acc.push(o) - 1; }
    const I = use.length < 65536 ? Uint16Array.from(out) : Uint32Array.from(out), indices = acc.push({ bufferView: put(I, 34963), componentType: I.BYTES_PER_ELEMENT === 2 ? 5123 : 5125, count: I.length, type: 'SCALAR' }) - 1, r = { attributes, indices, extras: { points: P.a.count } }; Object.assign(p, r); done.set(key, r);
  }
  j.accessors = acc; j.bufferViews = views; j.extensionsUsed = [...new Set([...(j.extensionsUsed ?? []), 'KHR_mesh_quantization'])]; j.extensionsRequired = [...new Set([...(j.extensionsRequired ?? []), 'KHR_mesh_quantization'])]; j.buffers = [{ byteLength: at }];
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]); const head = Buffer.alloc(20), h2 = Buffer.alloc(8); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + t.length + at, 8); head.writeUInt32LE(t.length, 12); head.write('JSON', 16); h2.writeUInt32LE(at, 0); h2.write('BIN\0', 4);
  const file = Buffer.concat([head, t, h2, ...parts]), to = new URL('m/mdl/' + name, root); mkdirSync(new URL('.', to), { recursive: true }); writeFileSync(to, file); console.log(name, '삼각형', was, '->', now, (d.length / 1024 | 0) + ' -> ' + (file.length / 1024 | 0) + 'KB');
}
for (const f of readdirSync(new URL('mdl/cars/', root))) light('cars/' + f, 0.22, 0.012);
light('rocks.glb', 0.35, 0.006);
light('snail.glb', 0.22, 0.004);

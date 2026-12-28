// 이슬로 짓는 시설 네 곳과 그곳에 찾아오는 손님. 규칙과 자리는 book.js
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, rng, smooth } from './ground.js';
import { surface, stampMesh } from './surface.js';
import { crawl, clear, flight, landingSites } from './life.js';
import { fallenLeaves } from './boong/autumn.js';
import { lanternGeometry, lanternMat, lanternHalo, LAMP_AT } from './boong/lantern.js';
import { skin, instanced } from './boong/world.js';
import { ladybird } from './insects.js';
import { pill, ladyOn, draw } from './critters.js';
import { U, LITE } from './shared.js';
import { SITES } from './book.js';

const { sin, cos, PI, hypot, max, min } = Math, V = T.Vector3;
const ball = (x, y, z, a, b, c, n = LITE ? 10 : 18) => new T.SphereGeometry(1, n, n * .7 | 0).scale(a, b, c).translate(x, y, z);
const rod = (points, r, n = LITE ? 4 : 7) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new V(...p))), LITE ? 5 : 10, r, n);
const place = (x, y, z, s, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new V(...s) : new V(s, s, s));

/** 개울의 강돌을 가져다 쌓는다. list: [x, 바닥 높이, z, 반너비, 반높이, 돌린 각] */
function pebbles(to, land, list, seed) {
  const r = rng(seed), src = land.boulders[seed % land.boulders.length], b = src.geometry.boundingBox ?? (src.geometry.computeBoundingBox(), src.geometry.boundingBox), size = b.getSize(new V()).multiplyScalar(.5), mid = b.getCenter(new V());
  const m = new T.InstancedMesh(src.geometry, src.material, list.length), tone = new T.Color();
  list.forEach(([x, y, z, w, h, yaw], i) => { const s = [w / size.x, h / size.y, w * (.8 + .25 * r()) / size.z]; m.setMatrixAt(i, place(x, y + h, z, s, 0, yaw ?? r() * 6.28).multiply(new T.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z))); m.setColorAt(i, tone.set([0x8d8677, 0x6f7468, 0x9a8468, 0x77706a][i % 4]).multiplyScalar(.75 + .4 * r())); });
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); to.add(m); return m;
}

const BUILD = [
  /** 낙엽 쉼터: 잔가지 기둥에 큰 잎 두 장을 기대 세운 지붕 */
  (to, { x, z }) => {
    const y = height(x, z), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = .5; to.add(g);
    const wood = [rod([[0, -.1, -.8], [.02, .5, -.78], [0, .98, -.74]], .035), rod([[0, -.1, .72], [-.03, .5, .7], [.01, .94, .68]], .035), rod([[0, .96, -1], [.02, .99, 0], [0, .9, .98]], .03)];
    draw(g, mergeGeometries(wood), 0x4a3220, .9);
    const leaf = fallenLeaves(!LITE, true), mat = skin('autumn');
    [[-1, 0], [1, 2]].forEach(([s, k]) => { const q = leaf[k], b = (q.computeBoundingBox(), q.boundingBox), k0 = 2.3 / (b.max.z - b.min.z), k1 = 1.4 / (b.max.x - b.min.x); instanced(g, q, mat, [place(s * .42, .5, 0, [k1, min(k0, k1), k0], 0, 0, -s * .98)]); });
    const bed = leaf[1]; instanced(g, bed, mat, [place(.1, .03, .1, .5, 0, 1.2), place(-.25, .05, -.3, .42, 0, 2.7)]);
    return {};
  },
  /** 청사초롱: 붕붕의 등불을 개미 키에 맞춰 줄였다 */
  (to, { x, z }) => {
    const s = .62, y = height(x, z), g = new T.Group(), light = LAMP_AT.clone().multiplyScalar(s), yaw = 2.7; g.position.set(x, y, z); to.add(g);
    const m = instanced(g, lanternGeometry(!LITE), lanternMat(U.uTime), [place(0, 0, 0, s, 0, yaw)]), at = light.applyAxisAngle(new V(0, 1, 0), yaw).add(g.position), halo = lanternHalo([[at.x, at.y, at.z]], U.uTime); to.add(halo);
    m.material.emissiveIntensity = 1; return { update() { halo.visible = U.uSunColor.value.r < 2.5; }, at };
  },
  /** 이슬 샘: 강돌을 두른 작은 웅덩이 */
  (to, { x, z }, { land, water }) => {
    const y = max(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => height(x + .8 * cos(i * PI / 4), z + .8 * sin(i * PI / 4)))), ring = [];
    for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI, w = .2 + .06 * sin(i * 5.3); ring.push([x + .88 * cos(a), y - .1, z + .88 * sin(a), w, .13 + .03 * sin(i * 3.1)]); }
    const stones = pebbles(to, land, ring, 31);
    const bed = draw(to, new T.CircleGeometry(.92, 40).rotateX(-PI / 2), 0x3a3324, .95); bed.position.set(x, y + .015, z); bed.castShadow = false;
    const pool = new T.Mesh(water.pool.geometry, water.pool.material), b = (pool.geometry.computeBoundingSphere(), pool.geometry.boundingSphere.radius); pool.scale.set(.86 / b, 1, .86 / b); pool.position.set(x, y + .09, z); pool.layers.set(2); pool.renderOrder = 5; to.add(pool);
    return { solid: stones, y: y + .09 };
  },
  /** 돌탑: 누군가 빌고 간 소원 */
  (to, { x, z }, { land }) => {
    let y = height(x, z) - .1; const list = [[.62, .26], [.5, .21], [.41, .2], [.3, .16], [.2, .13], [.115, .1]].map(([w, h], i) => { const o = [x + .05 * sin(i * 2.4), y, z + .05 * cos(i * 1.9), w, h, i * 1.3]; y += h * 1.84; return o; });
    return { solid: pebbles(to, land, list, 58), top: y + .01 };
  },
];

const GUEST = [
  /** 아기 공벌레 둘: 쉼터 둘레만 맴돈다 */
  (to, { x, z }) => {
    const babies = [0, 1].map(i => { const root = new T.Group(); to.add(root); const p = pill(root, crawl(x + .5 - i, z + 1.15, { seed: 40 + i * 9, speed: .13, safe: (X, Z) => clear(X, Z, .25) && hypot(X - x, Z - z) < 1.9, forward: .14 }), .5 - i * .06); return { root, ...p }; });
    return { list: babies.map(b => ({ name: '아기 공벌레', pos: b.root.position, r: .3, poke: b.poke })), update(dt, t) { for (const b of babies) b.update(dt, t); } };
  },
  /** 톡토기 다섯: 가만히 있다가 톡 튀고, 하나를 건드리면 모두 튄다 */
  (to, { x, z }) => {
    const r = rng(77), body = mergeGeometries([ball(0, .1, -.02, .085, .085, .105), ball(0, .11, .105, .05, .048, .05)]), dark = mergeGeometries([ball(.032, .135, .135, .014, .016, .014, 8), ball(-.032, .135, .135, .014, .016, .014, 8), ...[-1, 1].flatMap(s => [rod([[s * .02, .14, .14], [s * .06, .2, .2], [s * .075, .19, .27]], .006, 4), ...[-.03, .03, .08].map(k => rod([[s * .05, .07, k], [s * .1, .06, k * 1.4], [s * .115, 0, k * 1.6]], .008, 4))])]);
    const all = [0xc9a24a, 0x9b6fa8, 0xd98a5a, 0x7f93b8, 0xc9b27a].map((c, i) => { const g = new T.Group(); draw(g, body, c, .5); draw(g, dark, 0x2a1d22, .6); to.add(g); const a = i * 1.257; const o = { g, x: x + .75 * cos(a), z: z + .75 * sin(a), yaw: r() * 6, wait: 1 + r() * 5, k: 1 }; return o; });
    const hop = o => { let X, Z, n = 0; do { const a = r() * 6.283, d = .35 + r() * .8; X = o.x + cos(a) * d; Z = o.z + sin(a) * d; } while (++n < 12 && !(hypot(X - x, Z - z) < 1.7 && hypot(X - x, Z - z) > .25 && clear(X, Z, .1))); if (n > 11) { X = o.x; Z = o.z; } Object.assign(o, { fx: o.x, fz: o.z, tx: X, tz: Z, k: 0, up: .35 + r() * .45, yaw: hypot(X - o.x, Z - o.z) > .01 ? Math.atan2(X - o.x, Z - o.z) : o.yaw }); };
    return { list: all.map(o => ({ name: '톡토기', pos: o.g.position, r: .24, poke() { all.forEach((q, i) => { if (q.k === 1) q.wait = q === o ? 0 : .08 + i * .07; }); } })), update(dt, t) {
      for (const o of all) {
        if (o.k < 1) { o.k = min(1, o.k + dt / .42); o.x = o.fx + (o.tx - o.fx) * o.k; o.z = o.fz + (o.tz - o.fz) * o.k; if (o.k === 1) o.wait = 1.5 + r() * 7; } else if ((o.wait -= dt) <= 0) hop(o);
        const y0 = o.k < 1 ? surface(o.fx, o.fz) * (1 - o.k) + surface(o.tx, o.tz) * o.k : surface(o.x, o.z); o.g.position.set(o.x, y0 + (o.k < 1 ? 4 * o.up * o.k * (1 - o.k) : 0), o.z); o.g.rotation.set(o.k < 1 ? -6.283 * o.k : 0, o.yaw, 0, 'YXZ'); // 진짜처럼 공중제비를 돈다
      }
    } };
  },
  /** 소금쟁이: 톡 밀고 미끄러진다 */
  (to, { x, z }, _, site) => {
    const r = rng(91), g = new T.Group(); to.add(g);
    draw(g, mergeGeometries([ball(0, .06, 0, .03, .026, .16), ball(0, .066, .16, .026, .024, .035)]), 0x2b241c, .4);
    const legs = [-1, 1].map(s => { const m = draw(g, mergeGeometries([[.1, .15, .1], [.02, .34, .16], [-.03, .3, -.3]].map(([a, w, b]) => rod([[s * .02, .06, a], [s * w * .5, .13, (a + b) / 2], [s * w, .004, b]], .0065, 4))), 0x1c1712, .5); m.castShadow = false; return m; });
    const o = { x, z, vx: 0, vz: 0, yaw: 0, wait: 1, stroke: 0 }, push = k => { const home = Math.atan2(x - o.x, z - o.z), a = hypot(x - o.x, z - o.z) > .3 ? home + (r() - .5) * 1.4 : r() * 6.283; o.yaw = a; o.vx = sin(a) * k; o.vz = cos(a) * k; o.stroke = 1; o.wait = 1 + r() * 4; };
    return { list: [{ name: '소금쟁이', pos: g.position, r: .32, poke: () => push(1.1) }], update(dt) {
      if ((o.wait -= dt) <= 0) push(.55); const f = Math.exp(-dt * 1.9); o.vx *= f; o.vz *= f; o.x += o.vx * dt; o.z += o.vz * dt; const d = hypot(o.x - x, o.z - z); if (d > .52) { o.x = x + (o.x - x) / d * .52; o.z = z + (o.z - z) / d * .52; o.vx *= .2; o.vz *= .2; }
      o.stroke = max(0, o.stroke - dt * 2.5); g.position.set(o.x, site.y + .004, o.z); g.rotation.y += Math.atan2(sin(o.yaw - g.rotation.y), cos(o.yaw - g.rotation.y)) * min(1, dt * 9); legs.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * .35 * sin(o.stroke * PI); });
    } };
  },
  /** 노랑무당벌레: 돌탑 꼭대기를 좋아한다 */
  (to, { x, z }, { season }, site) => {
    const root = new T.Group(), top = { x: x + .05 * sin(12), y: site.top, z: z + .05 * cos(9.5) }; to.add(root); root.scale.setScalar(1.05);
    const near = landingSites(412).filter(p => hypot(p.x - x, p.z - z) < 9), me = flight(top, [top, ...near], { seed: 233, speed: 5.2, rest: [9, 24], lift: 1.3, weave: .4, prepare: .32, settle: .34, roam: .2, near: 12 });
    const fly = ladyOn(root, me, ladybird(root, [0xd8a812, 0xa87406, 0xeccb45], true));
    return { list: [{ name: '노랑무당벌레', pos: root.position, r: .36, poke: me.poke }], update(dt, t) { fly(dt, t, season()); } };
  },
];

/** i번째 시설과 손님을 to에 짓는다. 다 준비된 뒤 settle로 걷는 높이에 반영한다 */
export function build(i, to, env) {
  const s = SITES[i], site = BUILD[i](to, s, env), guest = GUEST[i](to, s, env, site); guest.update(0, 0); site.update?.();
  return { ...s, list: guest.list, update(dt, t) { site.update?.(); guest.update(dt, t); }, settle() { if (site.solid) stampMesh(site.solid); } };
}

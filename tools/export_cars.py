"""delivery_boong의 차 11대를 GLB로 뽑는다. 그 게임의 개발 서버가 5211에 떠 있어야 한다: python tools/export_cars.py [차 이름 ...]"""
import base64, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path(__file__).parent.parent / 'public/mdl/cars'; OUT.mkdir(parents=True, exist_ok=True)
JS = """async id => {
  const [{ buildPickup }, G, { GLTFExporter }, THREE] = await Promise.all([import('/src/pickup.js'), import('/src/garage.js'), import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js'), import('three').catch(() => import('/node_modules/.vite/deps/three.js'))]);
  if (!id) return Object.keys(G.CARS);
  const s = new THREE.Scene(); buildPickup(s, G.lookOf({ ...G.newSave(), car: id, cars: [id] }), 1, false, false); s.updateMatrixWorld(true);
  const drop = []; s.traverse(o => { if (!o.visible || o.isLight || o.isSprite || o.isPoints) drop.push(o); }); drop.forEach(o => o.removeFromParent());
  s.traverse(o => { if (o.isInstancedMesh) { const M = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const m = new THREE.Mesh(o.geometry, o.material); m.applyMatrix4(M); (o.userData.kids ??= []).push(m); } } });
  const inst = []; s.traverse(o => o.isInstancedMesh && inst.push(o)); for (const o of inst) { const g = new THREE.Group(); g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale); g.add(...o.userData.kids); o.userData = {}; o.parent.add(g); o.removeFromParent(); }
  s.traverse(o => { o.userData = {}; });
  const buf = await new GLTFExporter().parseAsync(s, { binary: true, maxTextureSize: 1024 }); const b = new Uint8Array(buf); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(t);
}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True); g = b.new_page(); g.on('pageerror', lambda e: print('err', str(e)[:300]))
    g.goto('http://localhost:5211/'); g.wait_for_timeout(6000)
    for i in sys.argv[1:] or g.evaluate(JS, None):
        try: d = base64.b64decode(g.evaluate(JS, i)); (OUT / f'{i}.glb').write_bytes(d); print(i, len(d) // 1024, 'KB')
        except Exception as e: print(i, 'fail', str(e)[:300])
    b.close()

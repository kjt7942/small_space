"""실제 조작 점검: 땅 누르기, 이슬 나르기, 쓰다듬기, 사진. python tools/play.py [walk|dew|photo ...] (서버 5212)"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
jobs = sys.argv[1:] or ['walk', 'dew', 'photo']; out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1280, 'height': 720}); g.set_default_timeout(45000)
    g.on('pageerror', lambda e: print('pageerror', str(e)[:500])); g.goto('http://localhost:5212/?go&dpr=1&season=summer&time=9&weather=clear'); g.wait_for_function('window.__garden?.ready'); g.wait_for_timeout(1500)
    at = 'const V=new (__garden.ctx.camera.position.constructor)(), S=v=>{V.copy(v).project(__garden.ctx.camera);return [(V.x+1)/2*innerWidth,(1-V.y)/2*innerHeight]};'
    if 'walk' in jobs:
        a = g.evaluate('__garden.ctx.ant.pos.toArray()'); x, y = g.evaluate('()=>{' + at + 'return S(V.set(1,__garden.G.height(1,6),6).clone())}'); g.mouse.click(x, y); g.wait_for_timeout(100); g.evaluate('__garden.skip(5)'); c = g.evaluate('__garden.ctx.ant.pos.toArray()')
        d = lambda q: ((q[0] - 1) ** 2 + (q[2] - 6) ** 2) ** .5; assert d(c) < d(a) - 1, ('안 걸음', a, c); print('걷기 ok', round(d(a), 2), '->', round(d(c), 2))
        k = g.evaluate('__garden.water.dew.count'); g.mouse.move(700, 200)
        for i in range(30): g.mouse.move(500 + i * 9, 300 + (i % 5) * 12)
        print('쓰다듬기 세기', round(g.evaluate('__garden.U.uTouch.value.w'), 2), '이슬', k); assert g.evaluate('__garden.U.uTouch.value.w') > 0.03
    if 'dew' in jobs:
        n = g.evaluate('__garden.save.well+__garden.save.full*12'); x, y = g.evaluate('()=>{' + at + 'const q=__garden.pearls.map(p=>({p,d:p.m.position.distanceTo(__garden.ctx.ant.pos)})).sort((a,b)=>a.d-b.d)[0].p;return S(q.m.position)}'); g.mouse.click(x, y); g.wait_for_timeout(100); g.evaluate('__garden.skip(12)'); g.wait_for_timeout(1500); g.evaluate('__garden.skip(1)'); g.screenshot(path=str(out / 'play_carry.png'))
        g.evaluate('__garden.skip(22)'); assert g.evaluate('__garden.save.well+__garden.save.full*12') > n, '우물에 안 담김'; print('이슬 나르기 ok'); g.wait_for_timeout(500); g.screenshot(path=str(out / 'play_well.png'))
    if 'photo' in jobs:
        g.evaluate("__garden.set(9,[1.2,4,9,16,12],0)"); g.wait_for_timeout(800); g.evaluate("()=>{window.__shot=async b=>{const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));window.__png=btoa(s)};__garden.photo()}")
        g.wait_for_function('window.__png', timeout=50000); import base64; f = out / 'photo.png'; f.write_bytes(base64.b64decode(g.evaluate('window.__png'))); print('사진', f.stat().st_size // 1024, 'KB')
    b.close()

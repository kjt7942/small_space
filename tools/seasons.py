"""조작줄의 계절 목록에서 하나씩 골라 네 계절을 찍고, 나비와 무당벌레를 가까이서 찍는다. 서버: STILL=1 npx vite --port 5212 --strictPort"""
import math, time
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1600, 'height': 900}); g.set_default_timeout(30000)
    g.on('pageerror', lambda e: print('pageerror', str(e)[:300])); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and print(m.text[:300]))
    g.goto('http://localhost:5212/?go&dpr=1&time=12.5&cam=0.6,3,19,25,-8&season=winter'); g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')")
    look = lambda c: g.evaluate('c=>window.__garden.set(12.5,c,0)', c)
    for want in ['auto', 'spring', 'summer', 'autumn', 'winter', 'auto', 'spring', 'summer']:
        g.mouse.move(800, 880); t = time.time(); g.click('[data-act="season"]'); g.click(f'.ss-opt[data-id="{want}"]'); g.wait_for_timeout(550)
        g.wait_for_function("getComputedStyle(document.querySelector('.ss-fade')).opacity==='0'"); label = g.inner_text('[data-act="season"]').strip(); s = g.evaluate('window.__garden.ctx.season')
        print(want, label, s, round(time.time() - t, 2), '초', 'cpu', g.evaluate('window.__garden.stats().cpu')); assert want == 'auto' or s == want
        g.wait_for_timeout(300); g.screenshot(path=str(out / f'S_{want}.png'))
    near = "n=>{const G=window.__garden,c=G.ctx.critters.list.find(c=>c.name===n);return [c.pos.x,c.pos.z,c.pos.y]}"
    for i, n in enumerate(['배추흰나비', '호랑나비', '남방부전나비', '칠성무당벌레', '꿀벌']):
        if i != 3: g.wait_for_function("n=>{const p=window.__garden.ctx.critters.list.find(c=>c.name===n).pos,k=p.x+p.y*9+p.z*99,o=window.__k;window.__k=k;return o!==undefined&&Math.abs(o-k)<1e-6}", arg=n) # 꽃에 앉을 때까지
        x, z, y = g.evaluate(near, n); a, yaw = math.radians(38), math.radians(25); h = max(0, y - g.evaluate('([x,z])=>window.__garden.G.height(x,z)', [x, z]) - 0.4); r = h / math.tan(a)
        look([x - math.sin(yaw) * r, z - math.cos(yaw) * r, 4.6 + h / math.sin(a), 38, 25]); g.evaluate("()=>Object.defineProperty(window.__garden.post.S.focus,'value',{configurable:true,get:()=>4.6,set(){}})"); g.wait_for_timeout(200); g.screenshot(path=str(out / f'S_near{i}.png'))
    b.close()

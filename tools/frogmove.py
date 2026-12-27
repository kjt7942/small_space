"""청개구리의 연속 동작을 옆과 위에서 한 장에 늘어놓는다(풀 없이): python tools/frogmove.py"""
import io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 480, 'height': 340}); g.set_default_timeout(45000); g.on('pageerror', lambda e: print('pageerror', e))
    g.goto('http://localhost:5212/?go&only=critters&dpr=1&cam=0,2,22,26,0&time=12.5&weather=clear&season=summer'); g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')")
    g.evaluate("()=>{const G=__garden,me=G.ctx.critters.frog,s=me.step;window.on=0;me.step=()=>{for(;on>0;on--)s(1/60)};window.until=f=>{me.step=()=>{};for(let i=0;i<60000&&!f(me);i++)s(1/60);me.step=()=>{for(;on>0;on--)s(1/60)};window.home=[me.x,me.z,me.yaw]}}")
    for name, cond, gap in [('hop', "m=>m.mode=='ready'&&m.t>.2", 4), ('walk', "m=>m.mode=='walk'&&m.t>.1", 5), ('turn', "m=>m.mode=='turn'&&m.t>.05&&m.feet[0].off>.1", 6)]:
        g.evaluate(f'()=>until({cond})'); sheet = Image.new('RGB', (480 * 4, 340 * 4))
        for i in range(8):
            for row, (a, d) in enumerate([(8, 8 if name == 'hop' else 5), (62, 8 if name == 'hop' else 5)]):
                g.evaluate("([a,d])=>{const G=__garden,m=G.ctx.critters.frog;G.set(12.5,[m.x,m.z,d,a,(home[2]+1.35)*57.3],0)}", [a, d]); g.wait_for_timeout(130)
                sheet.paste(Image.open(io.BytesIO(g.screenshot())), (i % 4 * 480, (i // 4 * 2 + row) * 340))
            g.evaluate('n=>{on=n}', gap); g.wait_for_timeout(60)
        sheet.save(out / f'move_{name}.jpg', quality=88)
    b.close()

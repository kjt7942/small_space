"""청개구리 자세를 가까이서 찍는다: python tools/frog.py [앞이름] [계절]"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
name, season = (sys.argv[1:] + ['frog', 'summer'][len(sys.argv) - 1:])[:2]; out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1000, 'height': 700}); g.set_default_timeout(45000); seen = set()
    def log(k, m):
        if m[:200] not in seen: seen.add(m[:200]); print(k, m[:1500], flush=True)
    g.on('console', lambda m: m.type in ('error', 'warning') and log(m.type, m.text)); g.on('pageerror', lambda e: log('pageerror', str(e)))
    g.goto(f'http://localhost:5212/?go&dpr=1.5&cam=0,2,22,26,0&time=12.5&weather=clear&season={season}'); g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')")
    # 원하는 순간까지 걸음을 흘려보내고 거기서 멈춘다
    g.evaluate("()=>{const me=__garden.ctx.critters.frog,s=me.step;window.until=(f)=>{for(let i=0;i<60000;i++){s(1/60);if(f(me))break}me.step=()=>{};return [me.mode,+me.u.toFixed(2),+me.x.toFixed(2),+me.z.toFixed(2),me.yaw]}}")
    for n, cond, turn, a, d in [('sit', 'm=>m.mode=="sit"&&m.t>2', 1.1, 14, 5), ('front', 'm=>1', 0.25, 12, 4.6), ('top', 'm=>1', 0.6, 65, 5), ('walk', 'm=>m.mode=="walk"&&m.t>.8', 1.0, 48, 5), ('walk2', 'm=>m.mode=="walk"&&m.t>1.0', 1.0, 48, 5), ('ready', 'm=>m.mode=="ready"&&m.t>.25', 1.4, 12, 5), ('launch', 'm=>m.mode=="hop"&&m.u>.16', 1.4, 12, 6), ('fly', 'm=>m.mode=="hop"&&m.u>.42', 1.4, 12, 6), ('fall', 'm=>m.mode=="hop"&&m.u>.8', 1.4, 12, 6), ('land', 'm=>m.mode=="sit"&&m.t>.05', 1.4, 12, 5)]:
        r = g.evaluate(f'()=>until({cond})'); yaw = (r[4] + turn) * 180 / 3.14159265
        g.evaluate("([y,a,d])=>{const G=__garden,m=G.ctx.critters.frog;G.set(12.5,[m.x,m.z,d,a,y],0)}", [yaw, a, d]); g.wait_for_timeout(350)
        g.screenshot(path=str(out / f'{name}_{n}.png')); print(n, r[:4], flush=True)
    # 놀 때 보이는 거리, 그리고 비 오는 날 우는 모습
    g.evaluate("()=>{const G=__garden,m=G.ctx.critters.frog;G.set(12.5,[m.x,m.z,14,32,m.yaw*57.3+50],0)}"); g.wait_for_timeout(350); g.screenshot(path=str(out / f'{name}_game.png'))
    g.evaluate("()=>{const G=__garden,m=G.ctx.critters.frog;G.set(12.5,[m.x,m.z,4.6,12,m.yaw*57.3+45],1)}"); g.wait_for_function('__garden.U.uTime.value*.16%1>.15&&__garden.U.uTime.value*.16%1<.28'); g.screenshot(path=str(out / f'{name}_sing.png'))
    print(g.evaluate('__garden.stats()')); b.close()

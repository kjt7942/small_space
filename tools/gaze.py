"""물멍: 다리 위와 개울가에서 5분을 두어도 개미와 시점이 그대로인지, 개울에서 멀면 여전히 산책하는지"""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 960, 'height': 540}); g.set_default_timeout(25000); g.on('pageerror', lambda e: print('pageerror', e))
    g.goto('http://localhost:5212/?go&dpr=1&time=12.5&weather=clear&season=summer'); g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')")
    at = lambda: g.evaluate("()=>{const G=__garden,a=G.ctx.ant.pos;return [a.x,a.z,G.view.x,G.view.z,G.view.d,G.view.a]}")
    def far(x, z, sec=300): # 손을 댄 뒤 걸어가 서고, 그대로 둔다
        g.mouse.move(480, 200); g.mouse.wheel(0, 1); g.wait_for_timeout(60); g.evaluate('([x,z])=>{__garden.ctx.ant.walkTo(x,z);__garden.skip(20)}', [x, z]); o = at(); m = 0
        for _ in range(sec // 20): g.evaluate('()=>__garden.skip(20)'); n = at(); m = max(m, *(abs(q - w) for q, w in zip(o, n)))
        return round(m, 2)
    r = far(-6.75, 1.25); print('다리 위 5분 움직임', r); assert r < 0.3
    g.mouse.wheel(0, 40); g.wait_for_timeout(60); r = far(-6.75, 1.25); print('손으로 시점을 바꾼 뒤 5분', r); assert r < 0.3
    r = far(-4.6, 2.2); print('개울가 5분', r); assert r < 0.3
    r = far(3, -2, 120); print('먼 곳 2분(산책해야 함)', r); assert r > 1; b.close()

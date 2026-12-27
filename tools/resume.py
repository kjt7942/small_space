"""새로고침해도 개미가 있던 자리에서 시작하는지, 저장값이 망가졌으면 처음 자리로 가는지"""
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 960, 'height': 540}); g.set_default_timeout(25000); bad = []
    g.on('pageerror', lambda e: bad.append(str(e)))
    at = lambda: g.evaluate("()=>{const a=__garden.ctx.ant;return [a.pos.x,a.pos.z,a.yaw]}")
    def go(first=False):
        g.goto('http://localhost:5212/?go&dpr=1&season=summer&weather=clear') if first else g.reload(); g.wait_for_function('window.__garden?.ready'); return at()
    o = go(True); print('첫 방문', o); assert abs(o[0] - .6) < .05 and abs(o[1] - 3) < .05
    for x, z in [(6, -3), (-6.75, 1.25)]: # 길 위, 다리 위
        g.evaluate('([x,z])=>{__garden.ctx.ant.walkTo(x,z);__garden.skip(20)}', [x, z]); was = at(); now = go(); print('떠날 때', was, '다시 열면', now); assert max(abs(q - w) for q, w in zip(was, now)) < .05
    for v in ['[-7,4,0]', '["a",null,1]', '5']: # 물속, 엉뚱한 값
        g.add_init_script("if(!sessionStorage.x%d){sessionStorage.x%d=1;localStorage.small_space='{\"well\":3,\"full\":1,\"at\":%s}'}" % (abs(hash(v)) % 999, abs(hash(v)) % 999, v)); n = go(); print('망가진 값', v, n, g.evaluate('__garden.save.well')); assert abs(n[0] - .6) < .05 and g.evaluate('__garden.save.well') == 3
    assert not bad, bad; print('ok'); b.close()

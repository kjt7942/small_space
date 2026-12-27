"""다리 위에서 송사리가 보이는지: 개미를 실제로 다리로 걸려 보내고 저절로 내려다보는 화면, 물을 눌러 흩어지는 화면을 찍는다. python tools/fish.py [철]"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
s = sys.argv[1] if len(sys.argv) > 1 else 'summer'; out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1600, 'height': 900}); g.set_default_timeout(20000); bad = []
    g.on('pageerror', lambda e: (print('pageerror', e), bad.append(e))); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and print(m.text[:600]))
    g.goto(f'http://localhost:5212/?go&dpr=1&time=12.5&weather=clear&season={s}')
    for _ in range(80):
        g.wait_for_timeout(250)
        if bad: sys.exit(1)
        if g.evaluate("!!window.__garden?.ready && !document.getElementById('wait')"): break
    else: sys.exit('안 열림')
    st = '()=>{const G=__garden,a=G.ctx.ant.pos;return {ant:[a.x,a.z].map(v=>+v.toFixed(2)),on:G.G.onBridge(a.x,a.z),view:[G.view.d,G.view.a,G.view.y].map(v=>+v.toFixed(1)),want:[G.want.d,G.want.a,G.want.y].map(v=>+v.toFixed(1)),stats:G.stats()}}'
    g.evaluate('()=>{__garden.ctx.ant.walkTo(-6.75,1.25);__garden.skip(22)}'); g.wait_for_timeout(700); print('다리', json.dumps(g.evaluate(st)))
    for i in range(3): g.screenshot(path=str(out / f'F_{s}{i}.png')); g.wait_for_timeout(500)
    g.mouse.click(800, 640); g.wait_for_timeout(280); g.screenshot(path=str(out / f'F_{s}3.png')); print('누름', json.dumps(g.evaluate('()=>({fear:__garden.ctx.critters.fish.fish.filter(f=>f.fear>0).length,on:__garden.G.onBridge(__garden.ctx.ant.pos.x,__garden.ctx.ant.pos.z)})')))
    g.evaluate('()=>{__garden.ctx.ant.walkTo(-1,3);__garden.skip(25)}'); print('떠남', json.dumps(g.evaluate(st))); b.close()

"""개미가 다리에서 계속 들여다보는 동안 물고기가 개울 어디에 있는지 20초마다 적고, 세 때를 찍는다"""
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1600, 'height': 900}); g.set_default_timeout(25000); g.on('pageerror', lambda e: print('pageerror', e, flush=True))
    g.goto('http://localhost:5212/?go&dpr=1&time=12.5&weather=clear&season=summer'); g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')"); g.evaluate('()=>{__garden.ctx.ant.walkTo(-6.75,1.25);__garden.skip(22)}')
    for i in range(9):
        print(i * 20, '초', g.evaluate("()=>{const c=[0,0,0];for(const f of __garden.ctx.critters.fish.fish)c[f.z<1.4?0:f.z<4.4?1:2]++;return {상류:c[0],다리밑:c[1],하류:c[2],개미:__garden.G.onBridge(__garden.ctx.ant.pos.x,__garden.ctx.ant.pos.z)}}"), flush=True)
        if i % 3 == 0: g.wait_for_timeout(500); g.screenshot(path=str(out / f'R{i // 3}.png'))
        g.evaluate('()=>__garden.skip(20)')
    g.evaluate("()=>__garden.set(12.5,[-6.2,0,21,38,0],0)"); g.wait_for_timeout(700); g.screenshot(path=str(out / 'R3.png')); b.close()

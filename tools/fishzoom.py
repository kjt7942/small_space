"""송사리 한 마리를 물 밖에 크게 띄워 옆, 위, 앞, 밤 모습을 찍는다"""
import sys; from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1200, 'height': 700}); bad = []
    g.on('pageerror', lambda e: (print('pageerror', e), bad.append(e))); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and print(m.text[:900]))
    g.goto('http://localhost:5212/?go&dpr=1&season=summer&cam=1,4,4.6,20,0&aper=0&weather=clear&time=11')
    for _ in range(80):
        g.wait_for_timeout(250)
        if bad: sys.exit(1)
        if g.evaluate("!!window.__garden?.ready && !document.getElementById('wait')"): break
    else: sys.exit('안 열림')
    g.wait_for_timeout(500); sheet = Image.new('RGB', (1800, 1050))
    for i, (yaw, a) in enumerate([(1.57, 8), (1.2, 62), (0.45, 14), (-2.5, 30)]):
        g.evaluate("""([yaw,a])=>{const G=__garden,s=G.ctx.critters.fish; s.step=()=>{}; s.fish.forEach(f=>{f.size=0}); Object.assign(s.fish[0],{x:1,z:4,y:G.G.height(1,4)+.35,size:1.25,yaw,climb:0,turn:.25,amp:.7}); G.want.a=G.view.a=a;}""", [yaw, a]); g.wait_for_timeout(500)
        g.screenshot(path=str(out / 'z.png')); sheet.paste(Image.open(out / 'z.png').convert('RGB').resize((900, 525)), (i % 2 * 900, i // 2 * 525))
    sheet.save(out / 'Z.jpg', quality=93); b.close()

"""아홉 품종을 물 밖에 크게 띄워 옆과 비스듬한 위에서 찍는다"""
import sys; from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
out = Path(__file__).parent.parent / 'shots'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1200, 'height': 700}); bad = []
    g.on('pageerror', lambda e: (print('pageerror', e), bad.append(e))); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and print(m.text[:900]))
    g.goto('http://localhost:5212/?go&dpr=1&season=summer&cam=.9,4,6.4,20,0&aper=0&weather=clear&time=11')
    for _ in range(80):
        g.wait_for_timeout(250)
        if bad: sys.exit(1)
        if g.evaluate("!!window.__garden?.ready && !document.getElementById('wait')"): break
    else: sys.exit('안 열림')
    g.wait_for_timeout(500); sheet = Image.new('RGB', (1200, 3500))
    for i, (yaw, a) in enumerate([(1.57, 6), (1.9, 50), (-1.57, 7), (-1.57, 8), (-1.57, 9)]):
        g.evaluate("""([yaw,a])=>{const G=__garden,s=G.ctx.critters.fish; s.step=()=>{}; s.fish.forEach((f,i)=>{if(i%3)return f.size=0;const k=i/3;Object.assign(f,a<30?{x:.55+(k%3-1)*1.02,z:4.3,y:G.G.height(1,4)+1.22-(k/3|0)*.5}:{x:.55+(k%3-1)*1.02,z:4.3+((k/3|0)-1)*.62,y:G.G.height(1,4)+.6},{size:.98,yaw,climb:0,turn:.12,amp:.5,way:0})}); if(a===7)s.fish.forEach((f,i)=>{f.size=0;if(i===0||i===9)Object.assign(f,{x:1,y:G.G.height(0,4)+(i?.32:1.0),z:i?5.9:4.9,size:2.1,amp:.15,turn:0})}); if(a>7&&a<10)s.fish.forEach((f,i)=>{f.size=0;const n=(a===8?[1,2,4,5]:[6,7,8]).indexOf(i/3);if(n>=0)Object.assign(f,{x:.25+(n%2)*1.62,y:G.G.height(1,4)+(n<2?1.12:.36),z:5.2,size:1.55,amp:.2,turn:.05})}); G.want.a=G.view.a=a;}""", [yaw, a]); g.wait_for_timeout(500)
        g.screenshot(path=str(out / 'z.png')); sheet.paste(Image.open(out / 'z.png').convert('RGB'), (0, i * 700))
    sheet.save(out / 'Z.jpg', quality=93); b.close()

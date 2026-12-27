"""장면 촬영. 개발 서버를 켠 채로: python tools/shot.py 이름 "time=noon&cam=0,2,17,24,0" [너비 높이 기다릴초]
cam = 볼 곳 x, z, 거리, 내려다보는 각(도), 좌우 각(도). 결과는 shots/이름.png, 오류와 통계는 화면에 찍는다."""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
name, query = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ''
w, h, wait = (list(map(int, sys.argv[3:6])) + [1600, 900, 3][len(sys.argv[3:6]):])
port = next((a[7:] for a in sys.argv if a.startswith('--port=')), '5210')
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
    g = b.new_page(viewport={'width': w, 'height': h})
    g.on('console', lambda m: m.type in ('error', 'warning') and print(m.type, m.text[:1500]))
    g.on('pageerror', lambda e: print('pageerror', str(e)[:1500]))
    g.goto(f'http://localhost:{port}/?go&{query}')
    g.wait_for_function('window.__garden?.ready', timeout=120000)
    g.wait_for_timeout(wait * 1000)
    out = Path(__file__).parent.parent / 'shots' / f'{name}.png'; out.parent.mkdir(exist_ok=True)
    g.screenshot(path=str(out)); print(out, json.dumps(g.evaluate('window.__garden.stats()')))
    b.close()

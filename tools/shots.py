"""한 번 연 페이지에서 여러 장면을 찍는다(빠름). 서버: STILL=1 npx vite --port 5212 --strictPort
python tools/shots.py 앞이름 "season=summer" 장면... [--size=1600x900] [--bench]
장면 = 이름:시각:x,z,거리,내려다보는각,좌우각[:rain]"""
import sys, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright
a = [x for x in sys.argv[1:] if not x.startswith('--')]; o = dict(x[2:].split('=') if '=' in x else (x[2:], '1') for x in sys.argv[1:] if x.startswith('--'))
w, h = map(int, o.get('size', '1600x900').split('x')); out = Path(__file__).parent.parent / 'shots'; t0 = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': w, 'height': h}); g.set_default_timeout(45000); seen = set()
    def log(k, m):
        if m[:200] not in seen: seen.add(m[:200]); print(k, m[:900], flush=True)
    g.on('console', lambda m: m.type in ('error', 'warning') and log(m.type, m.text)); g.on('pageerror', lambda e: log('pageerror', str(e)))
    g.goto(f'http://localhost:{o.get("port", "5212")}/?go&dpr=1&cam=0,2,22,26,0&time=12.5&{a[1]}')
    try: g.wait_for_function('window.__garden?.ready')
    except Exception as e: print('안 열림', str(e)[:200]); b.close(); sys.exit(1)
    g.wait_for_function("!document.getElementById('wait')")
    print('열림', round(time.time() - t0, 1), '초', flush=True)
    for s in a[2:]:
        n, hour, cam, *r = s.split(':'); g.evaluate("([h,c,r])=>window.__garden.set(h,c,r)", [float(hour), list(map(float, cam.split(','))), 1 if r else 0]); g.wait_for_timeout(700)
        g.screenshot(path=str(out / f'{a[0]}_{n}.png')); print(n, json.dumps(g.evaluate('window.__garden.stats()')), 'bench ms', g.evaluate('window.__garden.bench(10)') if 'bench' in o else '-', flush=True)
    b.close()

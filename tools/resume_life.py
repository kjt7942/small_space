"""새로고침해도 생물들이 있던 곳 가까이에서 시작하는지, 저장값이 망가졌으면 처음 자리로 가는지. python tools/resume_life.py (서버 5212)"""
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 640, 'height': 400}); g.set_default_timeout(40000); bad = []
    g.on('pageerror', lambda e: bad.append(str(e))); g.on('console', lambda m: m.type == 'error' and 'favicon' not in m.location.get('url', '') and bad.append(m.text))
    url = 'http://localhost:5212/?go&dpr=1&season=%s&time=12&weather=rain'
    where = lambda: g.evaluate('__garden.ctx.critters.where()'); gone = lambda a, b: {k: round(((a[k][0] - b[k][0]) ** 2 + (a[k][1] - b[k][1]) ** 2) ** .5, 2) if k != 'fish' else round(max(abs(x - y) for x, y in zip(a[k], b[k])), 2) for k in a if k in b}
    def go(season='summer', visitors=True):
        g.goto(url % season); g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')" + (" && __garden.ctx.critters.world.bee" if visitors else '')); return where()
    first = go(); g.evaluate('()=>{for(let i=0;i<45;i++)__garden.skip(4)}'); left = where(); print('3분 동안 옮겨 간 거리', gone(first, left))
    back = go(); d = gone(left, back); print('다시 열었을 때 차이   ', d)
    assert len(left) == 13, sorted(left)
    for k, far in dict(pill=1, snail=.6, ant0=1.5, ant1=1.5, ant2=1.5, fish=2, frog=3.5).items(): assert d[k] < far, (k, d[k], left[k], back[k])
    for k in ('lady', 'air0', 'air1', 'air2', 'air3', 'dragonfly'): assert d[k] < 9, (k, d[k]) # 날던 중이면 가장 가까운 쉴 곳에서
    # 겨울에 들러도 오지 않은 손님의 자리는 남는다
    kept = go('winter', False); assert all(kept[k] == back[k] or gone(back, kept)[k] < 9 for k in ('air0', 'air3', 'dragonfly')); print('겨울에도 손님 자리 남음')
    for life in (5, None, {'snail': ['a', None], 'pill': [999, 999, 0], 'frog': [0, 0, 0, 7], 'fish': [1, 2], 'ant0': 'x', 'lady': [None, 1], 'air0': {}}, {'fish': [99, 0, 0, 0, 0], 'snail': [-6, -5, 0]}):
        g.goto('about:blank'); g.goto('http://localhost:5212/package.json'); g.evaluate("v=>localStorage.small_space=JSON.stringify({well:3,full:1,life:v})", life); now = go()
        assert g.evaluate('__garden.save.well') == 3 and gone(first, now)['snail'] < .6 and gone(first, now)['pill'] < 1, (life, now); print('망가진 값', json.dumps(life)[:60], 'ok')
    assert not bad, bad; print('ok'); b.close()

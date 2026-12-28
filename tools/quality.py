"""화질 목록 점검: 높은 화질로 시작, 목록에서 중간, 가벼운, 다시 높은 화질. 고른 적이 없으면 벅찰 때 스스로 한 단계씩 낮추고, 고른 화질은 건드리지 않는다. 서버는 5212. python tools/quality.py"""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
    g = b.new_page(viewport={'width': 1920, 'height': 1080}); g.set_default_timeout(60000); bad = []; g.on('pageerror', lambda e: bad.append(str(e)[:300]))
    # 프레임 시각을 마음대로 주는 rAF: gap(ms)마다 한 장(tools/phone_safe.py와 같다)
    g.add_init_script("(()=>{const real=requestAnimationFrame.bind(window);let t=0,was=0;window.gap=0;window.requestAnimationFrame=f=>real(n=>{if(!gap)return f(t=n);if(n!==was){was=n;t+=gap}f(t)})})()")
    opened = lambda: (g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')"), g.wait_for_timeout(1500))
    st = lambda: g.evaluate('__garden.stats()'); label = lambda: g.locator('[data-act=quality]').inner_text()
    def press(id): g.evaluate('window.__old=1'); g.mouse.move(960, 1060); g.locator('[data-act=quality]').click(); g.locator(f'.ss-opt[data-id={id}]').click(); g.wait_for_function('!window.__old'); opened()
    g.goto('http://localhost:5212/?go&time=12.5&weather=clear&season=summer&q=high'); opened(); a = st(); print(label(), a); assert label() == '높은 화질'
    g.evaluate("()=>{__garden.ctx.ant.walkTo(3,-2);__garden.skip(20)}"); at = '()=>[__garden.ctx.ant.pos.x,__garden.ctx.ant.pos.z]'; was = g.evaluate(at)
    press('mid'); m = st(); now = g.evaluate(at); print(label(), m, g.url, was, now); assert label() == '중간 화질' and m['tris'] < a['tris'] * .7 and 'q=' not in g.url and max(abs(x - y) for x, y in zip(was, now)) < 1
    g.mouse.move(960, 1060); g.wait_for_timeout(700); g.screenshot(path='shots/quality_bar.png')
    g.evaluate('gap=45'); g.wait_for_timeout(5000); s = st(); print('벅찰 때', s['ratio'], s['buf']); assert .59 <= s['ratio'] < 1
    g.evaluate('gap=70'); g.wait_for_timeout(4000); assert label() == '중간 화질', '고른 화질을 바꿨다'
    press('min'); l = st(); print(label(), l); assert label() == '가벼운 화질' and l['tris'] < m['tris']; g.screenshot(path='shots/quality_min.png')
    press('high'); h = st(); print(label(), h); assert label() == '높은 화질' and h['ratio'] == 1
    # 고른 적이 없는 PC: 높은 -> 중간 -> 가벼운, 거기서 멈춘다
    g.evaluate('localStorage.clear()'); g.goto('http://localhost:5212/?go&time=12.5&weather=clear&season=summer'); opened(); assert label() == '높은 화질'
    for want in ('중간 화질', '가벼운 화질'): g.evaluate('window.__old=1;gap=70'); g.wait_for_function('!window.__old'); opened(); print('스스로', label()); assert label() == want
    g.evaluate('window.__old=1;gap=70'); g.wait_for_timeout(5000); assert g.evaluate('window.__old') == 1, '되풀이해서 다시 연다'
    assert not bad, bad; print('ok'); b.close()

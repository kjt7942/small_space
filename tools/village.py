"""가꾸기와 도감 점검: 이슬을 모으면 시설과 손님이 생기고, 눌러 만나면 도감에 적히고, 다시 열어도 남는다. 서버는 5212. python tools/village.py [q=min]"""
import sys
from playwright.sync_api import sync_playwright
q = next((x[2:] for x in sys.argv[1:] if x.startswith('q=')), 'high')
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1280, 'height': 720}); g.set_default_timeout(60000)
    bad = []; g.on('pageerror', lambda e: bad.append(str(e)[:300])); g.on('console', lambda m: m.type == 'error' and bad.append(m.text[:300]))
    url = f'http://localhost:5212/?go&time=12.5&weather=clear&season=winter&cam=0,2,19,25,-8&q={q}'
    def opened(): g.goto(url); g.wait_for_function("window.__garden?.ready && !document.getElementById('wait')")
    placed = lambda: g.evaluate('[...__garden.placed]'); names = lambda: g.evaluate('[...new Set(__garden.ctx.critters.list.map(c=>c.name))]'); hint = lambda: g.locator('.ss-hint').inner_text()
    opened(); assert placed() == []
    for _ in range(5): g.evaluate('__garden.filled()')
    print(hint()); assert hint() == '낙엽 쉼터까지 이슬 1방울'
    guests = ['아기 공벌레', '톡토기', '소금쟁이', '노랑무당벌레']
    for i, n in enumerate([1, 12, 18, 24]):
        for _ in range(n): g.evaluate('__garden.filled()')
        g.wait_for_function('n=>__garden.ctx.critters.list.some(c=>c.name===n)', arg=guests[i]); g.wait_for_timeout(100); print(placed(), hint()); assert placed() == list(range(i + 1)) and guests[i] in hint()
    # 손님을 화면에서 눌러 만난다. 움직이므로 누르는 순간의 자리를 다시 읽는다
    for n in guests:
        for _ in range(12):
            x, y = g.evaluate("""n=>{const G=__garden,c=G.ctx.critters.list.find(c=>c.name===n);G.set(12.5,[c.pos.x,c.pos.z,12,30,0],0);G.skip(.04);const v=c.pos.clone().project(G.ctx.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}""", n)
            g.mouse.click(x, y)
            if n in g.evaluate('__garden.book'): break
            g.wait_for_timeout(250)
        assert n in g.evaluate('__garden.book'), n + '를 누를 수 없다'
    g.evaluate("()=>{const t=__garden.land.toyPoke;__garden.set(12.5,[t.pos.x,t.pos.z,14,25,0],0)}"); g.wait_for_timeout(200)
    x, y = g.evaluate("()=>{const v=__garden.land.toyPoke.pos.clone().project(__garden.ctx.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}"); g.mouse.click(x, y); g.wait_for_timeout(100); print(hint()); assert any(n.startswith('car:') for n in g.evaluate('__garden.book'))
    met = g.evaluate('__garden.book'); g.mouse.move(640, 700); g.locator('[data-act=book]').click(); t = g.locator('.ss-book').inner_text(); assert '모두 지었어요' in t and '장난감 차 1 / 11' in t and all(n in t for n in guests); g.keyboard.press('Escape'); assert not g.locator('.ss-book').is_visible()
    opened(); print('다시 열면', placed(), names()); assert placed() == [0, 1, 2, 3] and g.evaluate('__garden.book') == met and all(n in names() for n in guests)
    # 한참 두어도 손님은 제자리를 벗어나지 않는다
    far = g.evaluate("""async()=>{const {SITES}=await import('/src/book.js'),G=__garden,o={};for(let i=0;i<60;i++){G.skip(3);for(const c of G.ctx.critters.list){const s=SITES.slice(0,3).find(s=>s.guest===c.name);if(!s)continue;if(!Number.isFinite(c.pos.x+c.pos.y+c.pos.z))throw Error(c.name);o[c.name]=Math.max(o[c.name]??0,Math.hypot(c.pos.x-s.x,c.pos.z-s.z))}}return o}"""); print('3분 동안 가장 멀리', far); assert far['소금쟁이'] < .6 and far['톡토기'] < 1.9 and .5 < far['아기 공벌레'] < 2
    assert not bad, bad; print('ok'); b.close()

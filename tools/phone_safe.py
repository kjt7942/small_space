"""폰 전용 안전장치 점검: 벅차면 해상도를 낮추고 30장으로 고르게, 120Hz에서 60장으로, 그래픽이 끊기면 다시 열기, 소리. python tools/phone_safe.py"""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': 412, 'height': 892}, device_scale_factor=2.625, is_mobile=True, has_touch=True); g = c.new_page(); g.set_default_timeout(60000); bad = []; g.on('pageerror', lambda e: bad.append(str(e)[:300]))
    # 프레임 시각을 마음대로 주는 rAF: gap(ms)마다 한 장. 실제 시간은 기다리지 않는다
    c.add_init_script("(()=>{const real=requestAnimationFrame.bind(window);let t=0,was=0;window.gap=0;window.requestAnimationFrame=f=>real(n=>{if(!gap)return f(t=n);if(n!==was){was=n;t+=gap}f(t)})})()")
    url = 'http://localhost:5212/?go&time=12.5&weather=clear&season=summer'; ready = "window.__garden?.ready && !document.getElementById('wait')"
    g.goto(url); g.wait_for_function(ready); g.wait_for_timeout(1500); st = lambda: g.evaluate('__garden.stats()'); a = st(); print('처음', a['ratio'], a['buf'])
    rate = lambda gap: g.evaluate("gap=>new Promise(ok=>{window.gap=gap;const i=__garden.ctx.renderer.info.render,s=i.frame;let k=0;const f=()=>++k<120?requestAnimationFrame(f):ok((__garden.ctx.renderer.info.render.frame-s)/120);requestAnimationFrame(f)})", gap)
    n60, n120 = rate(16.7), rate(8.33); print('한 번 부를 때 그리는 패스: 60Hz', round(n60, 1), '120Hz', round(n120, 1)); assert n120 < n60 * .65, '120Hz에서 두 배로 그린다'
    g.evaluate('gap=30'); g.wait_for_timeout(6000); s = st(); f = g.evaluate('__garden.save.fit'); print('벅찰 때(30ms)', s['ratio'], s['buf'], '기억', f); assert s['ratio'] < a['ratio'] and s['ratio'] >= .69
    g.evaluate('gap=16.7'); g.wait_for_timeout(500); assert not bad, bad
    # 그래픽이 끊기면 같은 자리에서 다시 연다
    g.evaluate("()=>{gap=0;window.__old=1;__garden.ctx.ant.walkTo(3,-2);__garden.skip(20)}"); was = g.evaluate('()=>[__garden.ctx.ant.pos.x,__garden.ctx.ant.pos.z]')
    g.evaluate("()=>__garden.ctx.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()"); g.wait_for_function('!window.__old'); g.wait_for_function(ready); now = g.evaluate('()=>[__garden.ctx.ant.pos.x,__garden.ctx.ant.pos.z]'); print('끊긴 뒤 다시 열림', was, now); assert max(abs(x - y) for x, y in zip(was, now)) < .1
    r = g.evaluate("()=>{const A=window.AudioContext;window.__ac=[];window.AudioContext=class extends A{constructor(o){super(o);__ac.push(this)}};__garden.ctx.audio.start();return 1}"); g.wait_for_timeout(4000); print('소리', g.evaluate('__ac.map(a=>[a.sampleRate,a.state])')); assert g.evaluate('__ac[0].sampleRate') == 24000
    # 그래도 초당 25장이 안 되면 가벼운 화질로 스스로 다시 연다
    g.evaluate('window.__old=1;gap=70'); g.wait_for_function('!window.__old'); g.wait_for_function(ready); print('스스로 낮춤', g.evaluate("localStorage.getItem('small_space_auto')"), st()); assert g.evaluate("localStorage.getItem('small_space_auto')") == 'min'; g.screenshot(path='shots/phone_min.png')
    assert not bad, bad; print('ok'); b.close()

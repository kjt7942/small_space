"""폰 흉내로 잰다(터치, 세로 화면, CPU 4배 느리게): python tools/phone.py [이름] [--port=5212] [--season=summer] [--land] [--cpu=4] [--shots]
내려받은 양, 여는 시간, 그래픽 메모리 추정, 삼각형, CPU 시간, GPU까지 끝난 한 프레임 시간(이 PC 기준이라 앞뒤 비교용이다)"""
import sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright
o = dict(x[2:].split('=') if '=' in x else (x[2:], '1') for x in sys.argv[1:] if x.startswith('--')); name = next((x for x in sys.argv[1:] if not x.startswith('--')), 'phone')
out = Path(__file__).parent.parent / 'shots'; w, h = (892, 412) if 'land' in o else (412, 892)
GPU = """(()=>{const P=WebGL2RenderingContext.prototype,B={34842:8,34836:16,35898:4,33321:1,33323:2,33325:2,33327:4,33326:4,33328:8,32856:4,35907:4,33189:2,33190:4,36012:4,35056:4,34041:4,35905:3,32849:3,34843:6,35901:4},m=window.__gpu={tex:new Map(),rb:new Map(),buf:new Map(),kind:{}};let T={},R,BF={};
const wrap=(n,f)=>{const g=P[n];P[n]=function(...a){f.call(this,a);return g.apply(this,a)}};
wrap('bindTexture',a=>{T[a[0]]=a[1]});wrap('bindRenderbuffer',a=>{R=a[1]});wrap('bindBuffer',a=>{BF[a[0]]=a[1]});
wrap('texStorage2D',a=>{const t=T[a[0]];if(!t)return;let s=0,x=a[3],y=a[4];for(let i=0;i<a[1];i++){s+=x*y*(B[a[2]]??4);x=Math.max(1,x>>1);y=Math.max(1,y>>1)}m.tex.set(t,[s*(a[0]===34067?6:1),a[3]+'x'+a[4]+' '+a[2]+' mip'+a[1]])});
wrap('texImage2D',a=>{const t=T[a[0]];if(!t||a.length<9||a[1])return;m.tex.set(t,[a[3]*a[4]*(B[a[2]]??4),a[3]+'x'+a[4]+' '+a[2]])});
wrap('renderbufferStorageMultisample',a=>{R&&m.rb.set(R,[a[1]*a[3]*a[4]*(B[a[2]]??4),a[3]+'x'+a[4]+' '+a[2]+' x'+a[1]])});wrap('renderbufferStorage',a=>{R&&m.rb.set(R,[a[2]*a[3]*(B[a[1]]??4),a[2]+'x'+a[3]+' '+a[1]])});
wrap('bufferData',a=>{const b=BF[a[0]];b&&m.buf.set(b,[typeof a[1]==='number'?a[1]:a[1]?.byteLength??0,''])});
wrap('deleteTexture',a=>m.tex.delete(a[0]));wrap('deleteRenderbuffer',a=>m.rb.delete(a[0]));wrap('deleteBuffer',a=>m.buf.delete(a[0]));
m.sum=()=>Object.fromEntries(['tex','rb','buf'].map(k=>[k,Math.round([...m[k].values()].reduce((s,v)=>s+v[0],0)/1e6)]));m.top=()=>[...m.tex.values(),...m.rb.values()].sort((a,b)=>b[0]-a[0]).slice(0,14).map(v=>Math.round(v[0]/1e6)+'MB '+v[1])})()"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info'])
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2.625, is_mobile=True, has_touch=True); c.add_init_script(GPU); g = c.new_page(); g.set_default_timeout(90000); s = c.new_cdp_session(g)
    s.send('Network.enable'); s.send('Emulation.setCPUThrottlingRate', {'rate': float(o.get('cpu', 4))}); got = [0]; s.on('Network.loadingFinished', lambda e: got.__setitem__(0, got[0] + e['encodedDataLength']))
    g.on('pageerror', lambda e: print('pageerror', str(e)[:300])); g.on('console', lambda m: m.type == 'error' and print('error', m.text[:300]))
    t = time.time(); g.goto(f"http://localhost:{o.get('port', '5212')}/?go&time=12.5&weather=clear&season={o.get('season', 'summer')}{'&' + o['q'].replace(':', '=') if 'q' in o else ''}", wait_until='commit'); g.wait_for_function("performance.getEntriesByName('open').length"); r = {'여는 시간(초)': round(time.time() - t, 1)}; g.wait_for_function('window.__garden?.ready')
    g.wait_for_timeout(5000); r['내려받음MB'] = round(got[0] / 1e6, 1); r['상태'] = g.evaluate('__garden.stats()'); r['GPU메모리MB'] = g.evaluate('__gpu.sum()'); r['JS힙MB'] = g.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)')
    s.send('Emulation.setCPUThrottlingRate', {'rate': 1}); r['GPU포함ms'] = [g.evaluate('__garden.bench(40)') for _ in range(3)]
    print(json.dumps(r, ensure_ascii=False)); print(g.evaluate('__gpu.top()'))
    if 'shots' in o:
        for n, v in {'a': [0.6, 3, 26, 25, -8], 'b': [-1.5, -0.6, 9, 25, 0], 'c': [-7, 2, 12, 40, 0]}.items(): g.evaluate('v=>__garden.set(12.5,v,0)', v); g.wait_for_timeout(700); g.screenshot(path=str(out / f'{name}_{n}.png'))
    b.close()

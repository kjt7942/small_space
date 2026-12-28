"""첫 화면까지 걸린 시간을 잰다. python tools/load.py [포트] [--prof]"""
import sys, json, time, collections
from playwright.sync_api import sync_playwright
port = next((x for x in sys.argv[1:] if x.isdigit()), '5212')
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': 1600, 'height': 900}); g.set_default_timeout(60000)
    g.on('pageerror', lambda e: print('pageerror', str(e)[:300]))
    c = g.context.new_cdp_session(g)
    if '--prof' in sys.argv: c.send('Profiler.enable'); c.send('Profiler.setSamplingInterval', {'interval': 1000}); c.send('Profiler.start')
    t = time.time(); g.goto(f'http://localhost:{port}/', wait_until='commit')
    g.wait_for_function("performance.getEntriesByName('open').length"); r = time.time() - t
    g.wait_for_function('window.__garden?.ready'); print('첫 화면', round(r, 1), '이웃까지', round(time.time() - t, 1), '초')
    n = g.evaluate("performance.getEntriesByType('resource').map(e=>[e.name.split('/').slice(3).join('/').split('?')[0],Math.round(e.startTime),Math.round(e.responseEnd),e.decodedBodySize])")
    print('파일', len(n), '개', round(sum(x[3] for x in n) / 1e6, 1), 'MB, 마지막 도착', max(x[2] for x in n), 'ms'); print(sorted(n, key=lambda x: -x[2])[:6])
    print('표시', g.evaluate("performance.getEntriesByType('mark').map(e=>e.name+' '+Math.round(e.startTime))"))
    if '--prof' in sys.argv:
        q = c.send('Profiler.stop')['profile']; node = {x['id']: x for x in q['nodes']}; par = {k: x['id'] for x in q['nodes'] for k in x.get('children', [])}; own = collections.Counter(); inc = collections.Counter()
        for i, d in zip(q['samples'], q['timeDeltas']):
            f = lambda i: f"{node[i]['callFrame']['functionName'] or '?'} {node[i]['callFrame']['url'].split('/')[-1].split('?')[0]}:{node[i]['callFrame']['lineNumber'] + 1}"
            own[f(i)] += d; seen = set()
            while i: seen.add(f(i)); i = par.get(i)
            for s in seen: inc[s] += d
        for t, k in (('자기', own), ('포함', inc)): print(t); [print('  ', round(v / 1000), 'ms', n) for n, v in k.most_common(34)]
    b.close()

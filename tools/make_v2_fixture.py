"""Generate a real v2 save from the current (v6.3.0) build: load v1 fixture, let it migrate & resave as v2.
usage: make_v2_fixture.py URL V1_JSON OUT_JSON"""
import sys, json
from playwright.sync_api import sync_playwright
url, v1p, outp = sys.argv[1:4]
V1 = open(v1p).read()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css')
    pg.evaluate('localStorage.clear()')
    pg.evaluate(f"localStorage.setItem('xianxia-q','0');localStorage.setItem('xianxia-floating-sect-v1',{json.dumps(V1)})")
    pg.goto(url); pg.wait_for_function('window.__ready', timeout=120000); pg.wait_for_timeout(1000)
    pg.evaluate("window.__game.back();window.__game.S.res.stone=4321;window.__game.save()")
    raw = pg.evaluate("localStorage.getItem('xianxia-floating-sect-v1')")
    d = json.loads(raw); assert d['v'] == 2, d['v']
    open(outp, 'w').write(raw); print('v', d['v'], 'app', d.get('app'), 'b', len(d['buildings']), 'd', len(d['disciples']))
    b.close()

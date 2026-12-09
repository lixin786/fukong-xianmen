"""Debug helper: boot fresh, run each JS arg (pg.evaluate) and print results. usage: dbg.py URL js1 [js2 ...]"""
import sys, json
from playwright.sync_api import sync_playwright
url = sys.argv[1]; logs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.set_default_timeout(120000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text[:300]}'))
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:400]}'))
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear();localStorage.setItem('xianxia-q','0')")
    pg.goto(url); pg.wait_for_function('window.__ready && window.__XW && window.__XW.W'); pg.wait_for_timeout(500)
    pg.evaluate("window.__game.back();window.__XW.W.nextEv=1e9")
    for js in sys.argv[2:]:
        try: print('>>', json.dumps(pg.evaluate(js), ensure_ascii=False)[:1500])
        except Exception as e: print('!!', str(e)[:500])
    print('LOGS', json.dumps([l for l in logs if 'error' in l or 'warn' in l][:20], ensure_ascii=False))
    b.close()

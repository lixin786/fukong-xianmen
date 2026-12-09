"""Quick smoke: boot, enter world map, screenshot, dump console errors. usage: world_smoke.py URL OUTDIR [w h]"""
import sys, json
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
W, H = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (390, 844)
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.set_default_timeout(120000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text[:300]}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:400]}'))
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear();localStorage.setItem('xianxia-q','0')")
    pg.goto(url); pg.wait_for_function('window.__ready'); pg.wait_for_timeout(800)
    G = pg.evaluate
    G("window.__game.back()")
    print('xw', G("!!window.__XW && !!window.__XW.W"), 'bWorld', G("!!document.getElementById('bWorld')"))
    G("document.getElementById('bWorld').click()"); pg.wait_for_timeout(2500)
    print('active', G("window.__XW.active"))
    pg.screenshot(path=f'{out}/w_map.png')
    G("window.__XW.ui.factions()"); pg.wait_for_timeout(600); pg.screenshot(path=f'{out}/w_fac.png')
    print('LOGS', json.dumps(logs[:20], ensure_ascii=False))
    b.close()

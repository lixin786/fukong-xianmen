"""Screenshots for review: portrait (main/info/menu) + landscape (main/info/menu), with a mid-game save.
usage: screens.py URL OUTDIR SAVE_JSON
"""
import sys, json
from playwright.sync_api import sync_playwright
url, out, sv = sys.argv[1], sys.argv[2], open(sys.argv[3]).read()
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for mode, (W, H) in (('portrait', (390, 844)), ('landscape', (844, 390))):
        ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = ctx.new_page(); pg.set_default_timeout(120000)
        pg.on('console', lambda m: logs.append(f'[{mode}][{m.type}] {m.text[:200]}') if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: logs.append(f'[{mode}][pageerror] {str(e)[:300]}'))
        pg.goto(url.rsplit('/',1)[0] + '/css/game.css'); pg.evaluate('localStorage.clear()')
        pg.evaluate("(s)=>{localStorage.setItem('xianxia-q','0');localStorage.setItem('xianxia-floating-sect-v1',s);localStorage.setItem('xianxia-ver','6.3.0');localStorage.setItem('xianxia-onboard-v63','1')}", sv)
        pg.goto(url); pg.wait_for_function('window.__ready'); pg.wait_for_timeout(1500)
        pg.evaluate("()=>{const c=window.__game.cam;c.tx=0;c.tz=1;c.dist=46;c.pitch=1.05;c.yaw=0.65;window.__game.stopCam();window.__game.setWx('clear',0,true)}")
        pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{out}/{mode}_main.png', timeout=120000)
        pg.evaluate("()=>{const g=window.__game;g.select(g.S.buildings.find(b=>b.type==='field').id)}"); pg.wait_for_timeout(800)
        pg.screenshot(path=f'{out}/{mode}_info.png', timeout=120000)
        pg.evaluate("window.__game.back()")
        pg.evaluate("document.getElementById('bMenu').click()"); pg.wait_for_timeout(600)
        pg.screenshot(path=f'{out}/{mode}_menu.png', timeout=120000)
        pg.evaluate("window.__game.back()")
        r = pg.evaluate("""()=>{const r=id=>{const e=document.getElementById(id);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom),getComputedStyle(e).display]};
          return {actions:r('actions'),goal:r('goal'),bar:r('bar'),islands:r('islands'),top:r('top'),menu:r('bMenu'),W:innerWidth,H:innerHeight}}""")
        print(mode, json.dumps(r))
        ctx.close()
    print('LOGS', json.dumps(logs[:20], ensure_ascii=False))
    b.close()

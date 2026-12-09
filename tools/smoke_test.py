"""Smoke test the web build in a mobile viewport.
usage: smoke_test.py URL OUTDIR [portrait|landscape] [fresh|keep]
Prints metrics + console errors, saves screenshots to OUTDIR.
"""
import sys, time, json
from playwright.sync_api import sync_playwright

url, out = sys.argv[1], sys.argv[2]
mode = sys.argv[3] if len(sys.argv) > 3 else 'portrait'
fresh = (sys.argv[4] if len(sys.argv) > 4 else 'fresh') == 'fresh'
W, H = (390, 844) if mode == 'portrait' else (844, 390)
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0 Mobile Safari/537.36')
    pg = ctx.new_page()
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text[:240]}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:300]}'))
    pg.on('requestfailed', lambda r: logs.append(f'[reqfail] {r.url[:120]}'))
    if fresh:
        pg.goto(url); pg.evaluate('localStorage.clear()')
    pg.evaluate("localStorage.setItem('xianxia-q','0')")  # 测试机为软件渲染，用流畅档截图
    t = time.time()
    pg.goto(url, wait_until='load')
    pg.wait_for_function('window.__ready', timeout=90000)
    ready_ms = pg.evaluate('window.__ready')
    print('ready_ms(page clock)', round(ready_ms), 'wall', round(time.time() - t, 1), 'glb_ms', pg.evaluate('window.__bootGlbMs'))
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f'{out}/{mode}_1_start.png', timeout=120000)
    info = pg.evaluate("""()=>{const r=window.__game.renderer;return {calls:r.info.render.calls,tris:r.info.render.triangles,tex:r.info.memory.textures,
      pr:r.getPixelRatio(),shadow:r.shadowMap.enabled,QL:window.__game.QL,mob:document.body.className,ver:window.__game.version,
      modal:document.getElementById('modal').style.display}}""")
    print('info', json.dumps(info, ensure_ascii=False))
    print('LOGS', json.dumps(logs[:30], ensure_ascii=False, indent=0))
    b.close()

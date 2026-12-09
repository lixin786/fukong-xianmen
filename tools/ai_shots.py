"""v6.5 AI 界面截图（竖屏 + 横屏）。usage: ai_shots.py URL OUTDIR MOCKBASE"""
import sys, json, os
from playwright.sync_api import sync_playwright
url, out, mock = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
SETUP = """(m)=>{const A=window.__AI;A.setCfg({enabled:true,preset:'deepseek',base:m,model:'mock-ok',timeout:8});A.setKey('sk-demo-a1b2c3d4e5f6');}"""
def boot(pg):
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear()")
    pg.goto(url); pg.wait_for_function('window.__ready && window.__XW && window.__XW.W && window.__AI'); pg.wait_for_timeout(600)
    pg.evaluate("window.__game.back();window.__XW.W.nextEv=1e9")
    pg.evaluate(SETUP, mock)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    logs = []
    for land in (False, True):
        vp = {'width': 844, 'height': 390} if land else {'width': 390, 'height': 844}
        pg = b.new_page(viewport=vp, device_scale_factor=2, has_touch=True, is_mobile=True); pg.set_default_timeout(120000)
        pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text[:200]}') if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        boot(pg)
        if not land:
            pg.evaluate("window.__AIUI.openSettings()"); pg.wait_for_timeout(400)
            pg.screenshot(path=f'{out}/a1_settings.png')
            pg.evaluate("document.getElementById('aiB').scrollTop=9999"); pg.wait_for_timeout(200)
            pg.screenshot(path=f'{out}/a1b_settings_bottom.png')
            pg.evaluate("window.__AIUI.close()")
            pg.evaluate("window.__AI.runTiandao(true)"); pg.wait_for_timeout(800)
            pg.evaluate("window.__AI.runShiguan(true)"); pg.wait_for_timeout(800)
            pg.evaluate("window.__AIUI.reports()"); pg.wait_for_timeout(400)
            pg.screenshot(path=f'{out}/a3_reports.png')
            pg.evaluate("window.__AIUI.annals()"); pg.wait_for_timeout(400)
            pg.screenshot(path=f'{out}/a4_annals.png')
            pg.evaluate("window.__AIUI.close()")
            pg.evaluate("window.__XW.enter(true)"); pg.wait_for_timeout(900)
            pg.evaluate("window.__XW.ui.fac(0,'n')"); pg.wait_for_timeout(400)
            pg.screenshot(path=f'{out}/a2a_fac.png')
            pg.evaluate("window.__AIUI.talk('f0')"); pg.wait_for_timeout(300)
            pg.evaluate("window.__AIUI.send('久闻贵派大名，今日特来拜会，愿两派世代交好。')"); pg.wait_for_timeout(900)
            pg.evaluate("window.__AIUI.close();window.__AIUI.talk('merchant')"); pg.wait_for_timeout(300)
            pg.evaluate("window.__AIUI.send('三娘，这批货能不能再便宜些？')"); pg.wait_for_timeout(900)
            pg.screenshot(path=f'{out}/a2_talk.png')
        else:
            pg.evaluate("window.__AIUI.talk('elder')"); pg.wait_for_timeout(300)
            pg.evaluate("window.__AIUI.send('长老，弟子们修行遇到瓶颈，可否指点一二？')"); pg.wait_for_timeout(900)
            pg.screenshot(path=f'{out}/a5_land_talk.png')
            pg.evaluate("window.__kbNative=170;window.dispatchEvent(new Event('kbchange'));document.getElementById('aIn').focus()"); pg.wait_for_timeout(400)
            pg.screenshot(path=f'{out}/a6_land_kb.png')
        pg.close()
    print(json.dumps(logs, ensure_ascii=False)[:2000])
    b.close()

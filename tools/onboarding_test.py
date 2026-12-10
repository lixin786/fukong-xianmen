"""First-30-minutes scripted audit (portrait 390x844): onboarding, first paid build, first recruit, guide progress,
first event, world-map entry, AI settings entry, back-button layering, no soft-lock.
usage: onboarding_test.py URL OUTDIR
"""
import sys, json
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
R = {}
def ok(n, c, d=''):
    R[n] = bool(c); print(('PASS ' if c else 'FAIL ') + n, str(d)[:240])
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pg.set_default_timeout(180000)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    G = lambda js: pg.evaluate(js)
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); G("localStorage.clear();localStorage.setItem('xianxia-q','0')")
    pg.goto(url); pg.wait_for_function('window.__ready && window.__release', timeout=180000); pg.wait_for_timeout(800)
    ok('welcome_modal', '欢迎' in G("document.querySelector('#mbox h2').textContent"))
    G("document.querySelector('#mrow .btn').click()"); pg.wait_for_timeout(600)
    goal0 = G("document.getElementById('goalText').textContent")
    cards = G("[...document.querySelectorAll('#bar .card')].filter(c=>c.getBoundingClientRect().width>0).length")
    ok('build_cards_visible', cards >= 4, cards)
    # 第一次付费建造：找第一张买得起的卡片对应建筑
    r = G("""(()=>{const g=window.__game,S=g.S;const t0=S.buildings.length,st=S.res.stone;for(const k of ['field','wood','mine']){for(const t of g.tiles.values()){if(t.b||!S.owned[t.isl])continue;if(g.place(k,t.x,t.z)){g.refresh();return {k,paid:st-S.res.stone,n:S.buildings.length-t0}}}}return null})()""")
    ok('first_paid_build', r and r['n'] == 1 and r['paid'] > 0, r)
    n0 = G("window.__game.S.disciples.length"); G("document.getElementById('bRecruit').click()")
    ok('first_recruit', G("window.__game.S.disciples.length") == n0 + 1)
    # 模拟 30 分钟（1× 速度）：1800 宗门跳 + 20 世界日，期间自动处理事件
    seen, soft = set(), 0
    for m in range(30):
        r = G("""(()=>{const g=window.__game,X=window.__XWI;for(let i=0;i<60;i++)g.simTick();window.__XW.advance(60/90);const ids=X.W().evq.map(e=>e.id);let soft=0;
          for(const ev of X.W().evq.slice()){const i=X.evBody(ev).ch.findIndex(c=>X.canChoose(c));if(i<0){soft++;continue}X.resolveEvent(ev.uid,i)}g.closeModal();return {ids,soft}})()""")
        seen.update(r['ids']); soft += r['soft']
    ok('first_event_within_30min', len(seen) >= 1, sorted(seen))
    ok('no_event_softlock', soft == 0, soft)
    goal1 = G("document.getElementById('goalText').textContent")
    ok('guide_progressed', goal1 != goal0, [goal0, goal1])
    ok('world_button', G("!!document.getElementById('bWorld')"))
    G("document.getElementById('bWorld').click()"); pg.wait_for_timeout(2500)
    ok('world_entered', G("window.__XW.active"))
    pg.screenshot(path=f'{out}/onb_world.png')
    pg.wait_for_timeout(1200)
    ok('map_guide_first_entry', G("(()=>{const e=document.getElementById('wGuide');return !!e&&e.getBoundingClientRect().height>40})()"))
    G("window.__game.back()"); pg.wait_for_timeout(1500)
    ok('back_leaves_world', not G("window.__XW.active"))
    G("window.__XW.enter(true)"); pg.wait_for_timeout(2500)
    ok('map_guide_only_once', G("window.__XW.active") and not G("!!document.getElementById('wGuide')"), G("JSON.stringify(window.__XWI.W().tut||null)"))
    G("window.__game.back()"); pg.wait_for_timeout(1500)
    G("window.__AIUI.openSettings()"); pg.wait_for_timeout(300)
    ok('ai_settings_opens', G("!!document.querySelector('#aiov') && getComputedStyle(document.querySelector('#aiov')).display!=='none'"))
    G("window.__game.back()"); pg.wait_for_timeout(300)
    ok('back_closes_ai', G("!document.querySelector('#aiov') || getComputedStyle(document.querySelector('#aiov')).display==='none'"))
    pg.screenshot(path=f'{out}/onb_after30.png')
    ok('no_page_errors', not errs, errs[:3])
    b.close()
n = sum(R.values()); print(f'\n{n}/{len(R)} passed'); json.dump(R, open(f'{out}/onboarding.json', 'w'), ensure_ascii=False, indent=1)
sys.exit(0 if n == len(R) else 1)

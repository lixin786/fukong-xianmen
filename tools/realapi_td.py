import sys, json
from playwright.sync_api import sync_playwright
url, RELAY = sys.argv[1:3]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.set_default_timeout(240000)
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear()"); pg.goto(url); pg.wait_for_function('window.__ready && window.__AI')
    G = pg.evaluate
    G(f"""(()=>{{const A=window.__AI;A.setCfg({{enabled:true,preset:'custom',base:'{RELAY}/v1',model:'deepseek-v4.1-flash',extra:'{{"reasoning_effort":"none"}}',timeout:60,dailyCalls:200,dailyTokens:400000}});A.setKey('sk-relay-dummy-0000');}})()""")
    for i, low in enumerate([0, 0, 0, 1, 1]):
        r = G("(async(low)=>{const A=window.__AI;A.setCfg({lowCost:!!low});await A.runTiandao(true);const rep=window.__XWI.W().ai.reports.slice(-1)[0];return {low,src:rep.src,acts:rep.acts.length,rej:rep.rej,tok:rep.tok,sc:window.__XWI.EXT.script().id}})(%d)" % low)
        print(json.dumps(r, ensure_ascii=False)); sys.stdout.flush()
    b.close()

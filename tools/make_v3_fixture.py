"""用 v6.4.0（第一期）真实生成一份带世界数据的 v3 存档：读 v2 存档 → 进入九州、派弟子、推进 6 天、签契约 → 保存。
usage: make_v3_fixture.py URL(v6.4.0) V2_JSON OUT_JSON"""
import sys, json
from playwright.sync_api import sync_playwright
url, v2p, outp = sys.argv[1:4]
V2 = open(v2p).read()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.set_default_timeout(120000)
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate('localStorage.clear()')
    pg.evaluate(f"localStorage.setItem('xianxia-q','0');localStorage.setItem('xianxia-floating-sect-v1',{json.dumps(V2)})")
    pg.goto(url); pg.wait_for_function('window.__ready && window.__XW && window.__XW.W'); pg.wait_for_timeout(800)
    info = pg.evaluate("""(()=>{const g=window.__game,X=window.__XW;g.back();g.back();X.W.nextEv=1e9;
      const d=g.S.disciples.find(x=>!x.away);const r=X.dispatch('train',2,{seed:d.seed});X.advance(6);
      X.signContract(X.contractOffer(6));X.act('faction.relation',{a:0,b:'P',delta:22},'player');g.S.res.stone=4321;g.save();
      return {app:g.APP_VER,missions:X.W.missions.length,chron:X.W.chron.length,contracts:X.W.contracts.length,rel0:X.W.fac[0].rel.P}})()""")
    raw = pg.evaluate("localStorage.getItem('xianxia-floating-sect-v1')")
    d = json.loads(raw); assert d['v'] == 3 and d.get('world'), d['v']
    assert 'ai' not in d['world'], 'v3 存档不应已有 ai 字段'
    open(outp, 'w').write(raw); print(json.dumps({'v': d['v'], 'app': d.get('app'), **info}, ensure_ascii=False))
    b.close()

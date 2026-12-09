"""Renderer budget test: draw calls / triangles / geometries / textures + frame timings, portrait & landscape,
sect & world views, fresh sect and a developed sect (12 upgraded buildings, 4 regions, branch, war armies).
usage: perf_test.py URL OUTDIR   (also runs against older builds without world-ext, for before/after comparison)
SwiftShader frame times are only a relative signal; the hard gates are device-independent renderer counts.
"""
import sys, json
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
import os
# 红线（任务 1）：每个场景的 draw call 不超过 v6.5.0 同场景实测值 × 1.3。基线来自 tools/perf-v650-baseline.json（同脚本、SwiftShader）。
# 三角形数不设红线，只记录（v6.9 新增地标与建筑细节）；另设一个宽松上限防止失控。
RATIO = 1.3
BASE = {(r['orient'], r['view'], r['developed']): r for r in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'perf-v650-baseline.json')))['results']}
TRI_CAP = {'sect': 450000, 'world': 60000}
BUDGET = {'%s/%s/%s' % (k[0], k[1], 'dev' if k[2] else 'new'): {'calls': int(v['calls'] * RATIO), 'base': v['calls']} for k, v in BASE.items()}
DEVELOP = r"""()=>{const g=window.__game,S=g.S,X=window.__XWI,E=X.EXT;S.res.stone=99999;S.res.wood=99999;S.res.herb=2000;g.setLevel?g.setLevel(5):0;S.level=5;
  window.__SC&&window.__SC._t&&window.__SC._t.own();const types=['field','wood','mine','dorm','alchemy','forge','library','train','array','market','shield','beast'];let n=0;
  for(const t of g.tiles.values()){if(n>=types.length)break;if(t.b||!S.owned[t.isl])continue;if(g.place(types[n],t.x,t.z,true))n++}
  S.buildings.forEach(b=>{for(let i=b.lvl;i<5;i++)g.upgrade(b)});
  [1,8,6].forEach(r=>{X.W().regions[r].own='P'});if(E)E.ensure().br[8]={lvl:3,since:1,earn:0};X.act('faction.declare_war',{a:2,b:0},'rules');X.act('faction.declare_war',{a:4,b:1},'rules');
  g.refresh();return {b:S.buildings.length,lv:S.buildings.map(b=>b.lvl).join('')}}"""
STATS = r"""async()=>{const r=window.__game.renderer;const a=[];for(let i=0;i<90;i++){const t=performance.now();await new Promise(f=>requestAnimationFrame(()=>f()));a.push(performance.now()-t)}
  a.sort((x,y)=>x-y);return {calls:r.info.render.calls,triangles:r.info.render.triangles,geometries:r.info.memory.geometries,textures:r.info.memory.textures,avg:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1),p95:+a[Math.floor(a.length*.95)].toFixed(1)}}"""
res, fails = [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for orient, vp in (('portrait', (390, 844)), ('landscape', (844, 390))):
        for dev in (False, True):
            c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, device_scale_factor=2, is_mobile=True, has_touch=True)
            pg = c.new_page(); pg.set_default_timeout(180000)
            pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear();localStorage.setItem('xianxia-q','0');localStorage.setItem('fk-consent','{\"v\":1}')")
            pg.goto(url); pg.wait_for_function('window.__ready && window.__XWI && window.__XWI.W()', timeout=180000); pg.wait_for_timeout(1500); pg.wait_for_timeout(800)
            pg.evaluate('window.__game.closeModal()')
            info = pg.evaluate(DEVELOP) if dev else None
            pg.wait_for_timeout(1200)
            for view in ('sect', 'world'):
                if view == 'world': pg.evaluate('window.__XW.enter(true)'); pg.wait_for_timeout(2500)
                s = pg.evaluate(STATS); s.update({'orient': orient, 'view': view, 'developed': dev, 'setup': info}); res.append(s)
                pg.screenshot(path=f"{out}/perf_{orient}_{view}_{'dev' if dev else 'new'}.png")
                bk = BASE[(orient, view, dev)]; lim = int(bk['calls'] * RATIO); s['base_calls'] = bk['calls']; s['limit'] = lim; s['delta_pct'] = round((s['calls'] / bk['calls'] - 1) * 100, 1)
                if s['calls'] > lim or s['triangles'] > TRI_CAP[view]: fails.append(s)
                print(f"{orient:9s} {view:5s} {'developed' if dev else 'new':9s} calls {s['calls']:4d} (v6.5 {bk['calls']:4d}, {s['delta_pct']:+.0f}%, limit {lim}) tris {s['triangles']:7d} geo {s['geometries']:4d} tex {s['textures']:3d} avg {s['avg']}ms p95 {s['p95']}ms")
            c.close()
    b.close()
json.dump({'budget': BUDGET, 'results': res, 'fails': fails}, open(f'{out}/perf.json', 'w'), ensure_ascii=False, indent=1)
print('BUDGET', 'OK' if not fails else 'FAIL'); sys.exit(0 if not fails else 1)

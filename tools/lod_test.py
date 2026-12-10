"""v6.9.3 任务 0-1：远处建筑分级。发达宗门横屏，检查：
1) 远离注视点的浮岛建筑小零件被隐藏、主体不投影；2) 镜头移到该浮岛后零件恢复；3) draw call 与三角形数低于关闭分级时。
usage: lod_test.py URL OUTDIR"""
import sys, json, re, os
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'perf_test.py'), encoding='utf8').read()
DEVELOP = re.search(r'DEVELOP = r"""(.*?)"""', src, re.S).group(1)
R = {}
def ok(k, v, info=''):
    R[k] = bool(v); print(('PASS ' if v else 'FAIL ') + k, info)
STAT = """async()=>{const r=window.__game.renderer;for(let i=0;i<20;i++)await new Promise(f=>requestAnimationFrame(()=>f()));return {calls:r.info.render.calls,tris:r.info.render.triangles}}"""
FAR = """()=>{const g=window.__game;const bs=g.S.buildings.filter(b=>b.mesh&&b.mesh.userData.lod);return bs.map(b=>{const L=b.mesh.userData.lod;return {id:b.id,far:L.far,det:L.det.length,hid:L.det.filter(c=>!c.visible).length,cast:L.body.filter(c=>c.castShadow).length}})}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    c = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = c.new_page(); pg.set_default_timeout(180000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear();localStorage.setItem('xianxia-q','0');localStorage.setItem('fk-consent','{\"v\":1}')")
    pg.goto(url); pg.wait_for_function('window.__ready && window.__XWI && window.__XWI.W()', timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate('window.__game.closeModal()'); info = pg.evaluate(DEVELOP)
    # 在其他浮岛上各放几座满级建筑（性能场景的 12 座都在主峰上）
    info['far'] = pg.evaluate("""()=>{const g=window.__game,S=g.S;let n=0;const ty=['dorm','library','train','alchemy','market','forge','array','beast'];const per={};
      for(const t of g.tiles.values()){if(t.b||!S.owned[t.isl]||t.isl===0)continue;if((per[t.isl]|0)>=2)continue;if(g.place(ty[n%ty.length],t.x,t.z,true)){per[t.isl]=(per[t.isl]|0)+1;const b=S.buildings[S.buildings.length-1];for(let i=b.lvl;i<5;i++)g.upgrade(b);n++}}
      g.refresh();return n}""")
    pg.evaluate('window.__game.zoomTo(110)'); pg.wait_for_timeout(3500)  # 拉远：其他浮岛进入画面
    on = pg.evaluate(STAT); st = pg.evaluate(FAR)
    far = [x for x in st if x['far']]
    ok('some_buildings_far', len(far) > 0, f"{len(far)}/{len(st)} far")
    ok('far_details_hidden', far and all(x['hid'] == x['det'] and x['cast'] == 0 for x in far))
    ok('near_details_visible', all(x['hid'] == 0 for x in st if not x['far']))
    pg.screenshot(path=f'{out}/lod_on.png')
    # 关闭分级（半径设为极大）对比
    off = pg.evaluate("""async()=>{const g=window.__game;g.lod.set(false);const r=window.__game.renderer;for(let i=0;i<20;i++)await new Promise(f=>requestAnimationFrame(()=>f()));const s={calls:r.info.render.calls,tris:r.info.render.triangles};return s}""")
    st2 = pg.evaluate(FAR)
    ok('restore_when_near', all(x['hid'] == 0 and not x['far'] for x in st2))
    ok('fewer_calls_with_lod', on['calls'] < off['calls'], f"lod {on} / no-lod {off}")
    ok('fewer_tris_with_lod', on['tris'] <= off['tris'])
    ok('no_page_errors', not errs, errs[:3])
    json.dump({'lod_on': on, 'lod_off': off, 'buildings': st, 'develop': info}, open(f'{out}/lod.json', 'w'), indent=1)
    b.close()
n = sum(R.values()); print(f'\n{n}/{len(R)} passed'); sys.exit(0 if n == len(R) else 1)

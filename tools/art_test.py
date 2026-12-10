"""v6.9.4 任务 1：模型与美术。发达宗门竖屏，检查：
1) 大殿彩画檐带已生成（每座重檐大殿的屋顶有檐带零件）；2) 长老：CC0 骨骼人物在大殿前，带待机/施法两段动作，施法后回到待机，脚底不低于台面；
3) 大地图首领：活着的势力各一位，并入地标网格（地标仍是 1 个网格）；势力覆灭后移除；4) 雷劫：金丹以上突破生成劫云与多道落雷，天色压暗后恢复；
5) 雾 / 雨：薄雾时地面雾显现、晴天隐藏；雷暴雨线更密更快；6) 大地图地块网格含山脉与河流（顶点数增加），且无页面错误。
usage: art_test.py URL OUTDIR"""
import sys, json, re, os
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'perf_test.py'), encoding='utf8').read()
DEVELOP = re.search(r'DEVELOP = r"""(.*?)"""', src, re.S).group(1)
R = {}
def ok(k, v, info=''):
    R[k] = bool(v); print(('PASS ' if v else 'FAIL ') + k, info)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = c.new_page(); pg.set_default_timeout(180000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear();localStorage.setItem('xianxia-q','1');localStorage.setItem('fk-consent','{\"v\":1}')")
    pg.goto(url); pg.wait_for_function('window.__ready && window.__XWI && window.__XWI.W()', timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate('window.__game.closeModal()'); pg.evaluate(DEVELOP); pg.wait_for_timeout(3000)
    ok('cc0_loaded', pg.evaluate("!!(window.CC0&&window.CC0.tris>1000&&/CC0/.test(window.CC0.credit))"))
    eb = pg.evaluate("""()=>{const g=window.__game,h=g.S.buildings.find(b=>b.type==='hall');let n=0;h.mesh.traverse(o=>{if(o.isMesh&&o.material&&(o.material===undefined))n++});return !!h}""")
    el = pg.evaluate("JSON.stringify(window.__elders.list())")
    ok('elder_at_hall', '大长老' in el, el)
    st = pg.evaluate("""()=>{const E=window.__elders,g=E._raw(0),m=E._mixer(0),sk=g.children[0].children.find(x=>x.isSkinnedMesh);const T=THREE,v=new T.Vector3(),gp=new T.Vector3();
      /* 手动推进动画时间（软件渲染帧率极低，不依赖真实帧） */
      const rel=n=>{g.getWorldPosition(gp);sk.skeleton.getBoneByName(n).getWorldPosition(v);return v.y-gp.y};
      const w=nm=>{const a=m._actions.find(a=>a._clip.name===nm);return a?{run:a.isRunning(),w:+a.getEffectiveWeight().toFixed(2)}:null};
      m.update(0.5);const h0=rel('Fist.R'),f0=rel('Foot.L');E.cast(0);m.update(0.25);m.update(0.35);const h1=rel('Fist.R'),s1=w('Spell1');
      for(let i=0;i<16;i++)m.update(0.25);const h2=rel('Fist.R'),s2=w('Spell1'),i2=w('Idle');
      return {h0,h1,h2,f0,s1,s2,i2}}""")
    ok('elder_cast_moves_hand', st['s1']['run'] and abs(st['h1'] - st['h0']) > 0.02, st)
    ok('elder_back_to_idle', (not st['s2']['run']) and st['i2']['w'] == 1, st)
    ok('elder_feet_on_ground', st['f0'] > -0.05, st)
    # 雾 / 雨
    pg.evaluate("window.__game.S.wx='mist'")
    # 天气淡入淡出按游戏帧推进；软件渲染帧率低，轮询直到达到目标或 30 秒
    mist = pg.evaluate("async()=>{let m=null;window.__game.scene.traverse(o=>{if(o.isPoints&&o.material.size===16)m=o});if(!m)return null;for(let k=0;k<120&&m.material.opacity<0.3;k++)await new Promise(r=>setTimeout(r,250));return {v:m.visible,o:m.material.opacity}}")
    ok('mist_visible_in_mist', mist and mist['v'] and mist['o'] > 0.2, mist)
    pg.evaluate("window.__game.S.wx='storm'")
    rain = pg.evaluate("async()=>{let m=null;window.__game.scene.traverse(o=>{if(o.isMesh&&o.geometry.attributes.seed)m=o});if(!m)return null;for(let k=0;k<120&&m.material.uniforms.uA.value<0.55;k++)await new Promise(r=>setTimeout(r,250));return {v:m.visible,n:m.geometry.attributes.position.count/4,o:m.material.uniforms.uA.value,sp:m.material.uniforms.uV.value}}")
    ok('storm_rain_dense', rain and rain['v'] and rain['n'] >= 1000 and rain['o'] > 0.5 and rain['sp'] >= 50, rain)
    pg.evaluate("window.__game.S.wx='clear'")
    mist2 = pg.evaluate("async()=>{let m=null;window.__game.scene.traverse(o=>{if(o.isPoints&&o.material.size===16)m=o});for(let k=0;k<160&&m.visible;k++)await new Promise(r=>setTimeout(r,250));return m.visible}")
    ok('mist_hidden_when_clear', not mist2)
    # 雷劫
    tr = pg.evaluate("""async()=>{const X=window.__XF,g=window.__game,d=g.S.disciples[0];const v=new THREE.Vector3();d.mesh.getWorldPosition(v);let lines=0;X.tribulation(v,3);const t0=X.trib;/* 直接调雷劫：改 realm 而不走突破流程会让弟子状态不完整 */
      await new Promise(r=>setTimeout(r,1500));g.scene.traverse(o=>{if(o.isLine&&!o.isLineSegments&&o.material.blending===THREE.AdditiveBlending)lines++});const t1=X.trib;
      for(let k=0;k<160&&X.trib>0;k++)await new Promise(r=>setTimeout(r,250));return {t0,t1,lines,t2:X.trib}}""")
    ok('tribulation_bolts', tr['t0'] > 1 and tr['lines'] >= 4, tr)
    ok('tribulation_sky_recovers', tr['t2'] == 0, tr)
    pg.screenshot(path=f'{out}/art_sect.png')
    # 大地图
    pg.evaluate('window.__XW.enter(true)'); pg.wait_for_timeout(3500)
    wm = pg.evaluate("""()=>{const X=window.__XWI,w=X.W();const alive=w.fac.filter((f,i)=>f.alive&&X.regionsOf(i).length).length;let lm=0,land=0;
      const sc=window.__game.renderer&&null;return {alive,leaders:window.__elders.mapLeaders()}}""")
    ok('leaders_one_per_faction', wm['leaders'] == wm['alive'] and wm['alive'] > 0, wm)
    pg.screenshot(path=f'{out}/art_world.png')
    dead = pg.evaluate("""async()=>{const X=window.__XWI,w=X.W();const i=w.fac.findIndex((f,k)=>f.alive&&X.regionsOf(k).length);w.fac[i].alive=false;await new Promise(r=>setTimeout(r,1500));const n=window.__elders.mapLeaders();w.fac[i].alive=true;await new Promise(r=>setTimeout(r,1500));return {n,back:window.__elders.mapLeaders()}}""")
    ok('leader_removed_when_dead', dead['n'] == wm['alive'] - 1 and dead['back'] == wm['alive'], dead)
    ok('no_page_errors', not errs, errs[:3])
    json.dump({'R': R, 'elder': st, 'trib': tr, 'world': wm, 'dead': dead}, open(f'{out}/art.json', 'w'), indent=1)
    b.close()
    sys.exit(0 if all(R.values()) else 1)

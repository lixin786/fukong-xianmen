"""Functional test of v6.3 web build with touch input (portrait 390x844).
usage: func_test.py URL OUTDIR V1_SAVE_JSON
Covers: onboarding, toast placement, touch build + undo, long-press move vs pan, pinch threshold,
back() layering, export/import, v1 save migration, backup slots, corrupt save handling.
"""
import sys, json, math
from playwright.sync_api import sync_playwright

url, out, v1path = sys.argv[1], sys.argv[2], sys.argv[3]
V1 = open(v1path).read()
logs = []
R = {}
def ok(name, cond, detail=''):
    R[name] = bool(cond); print(('PASS ' if cond else 'FAIL ') + name, detail)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.set_default_timeout(120000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text[:240]}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:300]}'))
    cdp = ctx.new_cdp_session(pg)
    def touch(frames, hold_ms=0, step_ms=16):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(frames[0])]})
        if hold_ms: pg.wait_for_timeout(hold_ms)
        for fr in frames[1:]:
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(fr)]})
            pg.wait_for_timeout(step_ms)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        pg.wait_for_timeout(120)
    def lerp(a, bb, n):
        return [[(pa[0] + (pb[0] - pa[0]) * t / n, pa[1] + (pb[1] - pa[1]) * t / n) for pa, pb in zip(a, bb)] for t in range(n + 1)]
    def shot(n): pg.screenshot(path=f'{out}/{n}.png', timeout=120000)
    def boot(clear=True, pre=None):
        # 先离开游戏页：在同源的非游戏页（404 页）上清存档，避免游戏页 beforeunload 自动存档把刚清掉的存档写回
        pg.goto(url.rsplit('/',1)[0] + '/css/game.css')  # 同源非游戏页
        if clear: pg.evaluate('localStorage.clear()')
        pg.evaluate("localStorage.setItem('xianxia-q','0')")
        if pre: pg.evaluate(pre)
        pg.goto(url); pg.wait_for_function('window.__ready', timeout=120000); pg.wait_for_timeout(800)
    G = lambda js: pg.evaluate(js)

    # 1 首次启动：只出现一个精简引导
    boot()
    t = G("document.querySelector('#mbox h2').textContent")
    ok('onboarding_single', '欢迎' in t, t)
    G("document.querySelector('#mrow .btn').click()")
    pg.wait_for_timeout(1500)
    ok('no_second_popup', G("document.getElementById('modal').style.display") != 'flex')
    # 2 天象提示不遮挡指引卡和按钮
    G("window.__game.setWx('rain')"); pg.wait_for_timeout(500)
    rects = G("""()=>{const r=id=>{const e=document.getElementById(id).getBoundingClientRect();return [e.left,e.top,e.right,e.bottom]};return {toast:r('toast'),goal:r('goal'),actions:r('actions'),bar:r('bar'),op:getComputedStyle(document.getElementById('toast')).opacity}}""")
    def inter(a, c): return not (a[2] <= c[0] or c[2] <= a[0] or a[3] <= c[1] or c[3] <= a[1])
    ok('toast_no_overlap', not inter(rects['toast'], rects['goal']) and not inter(rects['toast'], rects['actions']) and not inter(rects['toast'], rects['bar']), json.dumps(rects))
    ok('goal_actions_no_overlap', not inter(rects['goal'], rects['actions']))
    shot('p1_main_rain')
    # 按钮触控尺寸
    small = G("""()=>[...document.querySelectorAll('#actions .btn,#bar .card,#islands .btn')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.height<40||r.width<40)}).map(e=>e.id||e.textContent.slice(0,6))""")
    ok('tap_targets>=40px', not small, str(small))
    # 3 触屏建造 + 撤销
    n0 = G("window.__game.S.buildings.length")
    G("[...document.querySelectorAll('#bar .card')].find(c=>c.textContent.includes('灵田')).click()")
    pg.wait_for_timeout(300)
    G("()=>{const c=window.__game.cam;c.tx=0;c.tz=2;c.dist=40;c.pitch=1.1;window.__game.stopCam()}"); pg.wait_for_timeout(600)
    spot = None
    for y in range(330, 700, 40):
        for x in range(60, 330, 40):
            h = G(f"()=>{{const h=window.__game.pick({x},{y});return h&&h.tile?{{b:h.tile.b,isl:h.tile.isl}}:null}}")
            if h and h['b'] is None and h['isl'] == 0:
                spot = (x, y); break
        if spot: break
    pg.touchscreen.tap(*spot)
    # 用条件等待代替固定 400ms：负载高时（并行跑两套浏览器）预览栏出现会晚于 400ms
    try: pg.wait_for_function("getComputedStyle(document.getElementById('pbar')).display==='flex'", timeout=5000)
    except Exception: pass
    ok('preview_bar_shown', G("getComputedStyle(document.getElementById('pbar')).display") == 'flex')
    shot('p2_preview')
    G("document.getElementById('pOK').click()")
    try: pg.wait_for_function("!!document.querySelector('#toast .tact')", timeout=5000)
    except Exception: pass
    n1 = G("window.__game.S.buildings.length")
    has_undo = G("!!document.querySelector('#toast .tact')")
    ok('placed_with_undo_toast', n1 == n0 + 1 and has_undo, f'{n0}->{n1} undo={has_undo}')
    shot('p3_undo_toast')
    G("document.querySelector('#toast .tact').click()"); pg.wait_for_timeout(300)
    ok('undo_works', G("window.__game.S.buildings.length") == n0)
    ok('back_exits_build_mode', G("window.__game.back()") is True and G("document.querySelector('#bar .card.sel').textContent").find('选择') >= 0)
    # 4 长按建筑才搬迁；直接拖动是平移
    hall = G("""()=>{const g=window.__game,S=g.S,b=S.buildings.find(b=>b.type==='hall');const v=b.mesh.getWorldPosition(new window.THREE.Vector3());v.y+=0.6;v.project(g.camera);return {id:b.id,x:b.x,z:b.z,sx:(v.x+1)/2*innerWidth,sy:(1-v.y)/2*innerHeight}}""")
    cam0 = G("[window.__game.cam.tx,window.__game.cam.tz]")
    # 软件渲染下每个 CDP 触摸事件要等一帧（约 1 秒），无法模拟“快速拖动”，这里在页面内同步派发一串 PointerEvent（等同真机 60fps 的快速拖动）
    G(f"""()=>{{const c=document.getElementById('c'),o={{pointerId:7,pointerType:'touch',isPrimary:true,bubbles:true,button:0,buttons:1}};
      c.dispatchEvent(new PointerEvent('pointerdown',Object.assign({{clientX:{hall['sx']},clientY:{hall['sy']}}},o)));
      for(let i=1;i<=10;i++)c.dispatchEvent(new PointerEvent('pointermove',Object.assign({{clientX:{hall['sx']}+8*i,clientY:{hall['sy']}+6*i}},o)));
      c.dispatchEvent(new PointerEvent('pointerup',Object.assign({{clientX:{hall['sx']}+80,clientY:{hall['sy']}+60}},o,{{buttons:0}})));}}""")
    pg.wait_for_timeout(300)
    hb = G(f"(()=>{{const b=window.__game.S.buildings.find(b=>b.id==={hall['id']});return [b.x,b.z]}})()")
    cam1 = G("[window.__game.cam.tx,window.__game.cam.tz]")
    ok('quick_drag_on_building_pans', hb == [hall['x'], hall['z']] and (abs(cam1[0] - cam0[0]) + abs(cam1[1] - cam0[1])) > 0.5, f'b={hb} cam {cam0}->{cam1}')
    G("()=>{const c=window.__game.cam;c.tx=0;c.tz=2;c.dist=40;c.pitch=1.1;window.__game.stopCam()}")
    # 等镜头真正停稳（软件渲染约 1fps，镜头是逐帧缓动的），否则下面按旧镜头矩阵算出的屏幕坐标会偏
    G("""()=>new Promise(r=>{const cam=window.__game.camera;let last=null,n=0;(function f(){const p=cam.position.clone();if((last&&p.distanceTo(last)<0.01)||n++>25)return r(n);last=p;requestAnimationFrame(f)})()})""")
    G("window.__game.back()")
    hall = G("""()=>{const g=window.__game,S=g.S,b=S.buildings.find(b=>b.type==='hall');const v=b.mesh.getWorldPosition(new window.THREE.Vector3());v.y+=0.6;v.project(g.camera);return {id:b.id,x:b.x,z:b.z,sx:(v.x+1)/2*innerWidth,sy:(1-v.y)/2*innerHeight}}""")
    # find a free target where a 3x3 hall would fit
    tgt = None
    for dy in range(-200, 260, 30):
        for dx in range(-150, 160, 30):
            x, y = hall['sx'] + dx, hall['sy'] + dy
            if not (20 < x < 370 and 200 < y < 700): continue
            okk = G(f"""()=>{{const g=window.__game,h=g.pick({x},{y});if(!h||!h.tile)return false;const t=h.tile,s=g.B.hall.s;if(t.x===({hall['x']})&&t.z===({hall['z']}))return false;
              for(let i=0;i<s;i++)for(let j=0;j<s;j++){{const q=g.tiles.get((t.x+i)+','+(t.z+j));if(!q||q.isl!==0||(q.b!==null&&q.b!=={hall['id']}))return false}}return true}}""")
            if okk: tgt = (x, y); break
        if tgt: break
    touch(lerp([(hall['sx'], hall['sy'])], [tgt], 12), hold_ms=650)
    pg.wait_for_timeout(400)
    hb2 = G(f"(()=>{{const b=window.__game.S.buildings.find(b=>b.id==={hall['id']});return [b.x,b.z]}})()")
    ok('longpress_moves_building', hb2 != [hall['x'], hall['z']], f"{[hall['x'], hall['z']]} -> {hb2} tgt={tgt}")
    shot('p4_after_move')
    G("window.__game.back()")
    # 5 双指：小幅扭转不旋转、捏合缩放；大幅扭转才旋转
    yaw0 = G("window.__game.cam.yaw"); d0 = G("window.__game.cam.dist")
    fr = []
    for k in range(11):
        a = k / 10 * 0.08; s = 70 + k * 4
        fr.append([(195 - s * math.cos(a), 450 - s * math.sin(a)), (195 + s * math.cos(a), 450 + s * math.sin(a))])
    touch(fr)
    yaw1 = G("window.__game.cam.yaw"); d1 = G("window.__game.cam.dist")
    ok('pinch_zoom_no_accidental_rotate', abs(yaw1 - yaw0) < 1e-6 and d1 < d0 * 0.9, f'yaw {yaw0:.3f}->{yaw1:.3f} dist {d0:.1f}->{d1:.1f}')
    fr = []
    for k in range(11):
        a = k / 10 * 0.7
        fr.append([(195 - 80 * math.cos(a), 450 - 80 * math.sin(a)), (195 + 80 * math.cos(a), 450 + 80 * math.sin(a))])
    touch(fr)
    yaw2 = G("window.__game.cam.yaw")
    ok('twist_rotates', abs(yaw2 - yaw1) > 0.4, f'{yaw1:.3f}->{yaw2:.3f}')
    # 6 back() 分层
    seq = []
    G("document.getElementById('bMenu').click()"); seq.append(('menu', G("window.__game.back()"), G("document.getElementById('side').classList.contains('open')")))
    G("window.__game.select(window.__game.S.buildings[0].id)"); seq.append(('info', G("window.__game.back()"), G("getComputedStyle(document.getElementById('info')).display")))
    G("window.__game.help ? 0 : document.getElementById('bHelp2').click()"); seq.append(('modal', G("window.__game.back()"), G("document.getElementById('modal').style.display")))
    G("window.__game.setView('orbit',true)"); seq.append(('orbit', G("window.__game.back()"), G("window.__game.view")))
    seq.append(('nothing', G("window.__game.back()"), None))
    good = seq[0][1] and not seq[0][2] and seq[1][1] and seq[1][2] == 'none' and seq[2][1] and seq[2][2] != 'flex' and seq[3][1] and seq[3][2] == 'god' and seq[4][1] is False
    ok('back_layers', good, str(seq))
    # 7 导出 / 导入
    code = G("window.__saveIO.exportCode()")
    r = G(f"(()=>{{const r=window.__saveIO.parseImport({json.dumps(code)});return r.err||('ok:'+r.d.buildings.length)}})()")
    ok('export_roundtrip_parses', r.startswith('ok:'), r)
    bad = G("window.__saveIO.parseImport('FKXM1:@@@').err")
    ok('import_rejects_garbage', bool(bad), bad)
    G("document.getElementById('bMenu').click()"); G("document.getElementById('bIO').click()"); pg.wait_for_timeout(500)
    shot('p5_saveio')
    G("window.__game.back()")
    # 8 旧版 v1 存档迁移（6.2.1 实际生成）
    boot(clear=True, pre=f"localStorage.setItem('xianxia-floating-sect-v1',{json.dumps(V1)})")
    v1 = json.loads(V1)
    st = G("(()=>{const S=window.__game.S;return {b:S.buildings.length,d:S.disciples.length,lvl:S.level,day:S.day,stone:Math.round(S.res.stone)}})()")
    ok('v1_migration_lossless', st['b'] == len(v1['buildings']) and st['d'] == len(v1['disciples']) and st['lvl'] == v1['level'] and st['day'] == v1['day'], f"{st} vs b={len(v1['buildings'])} d={len(v1['disciples'])} lvl={v1['level']} day={v1['day']}")
    title = G("document.getElementById('modal').style.display==='flex'?document.querySelector('#mbox h2').textContent:''")
    ok('whats_new_for_existing_player', ('v' + G('window.__game.version')) in title, title)
    G("window.__game.back()")
    sv = json.loads(G("localStorage.getItem('xianxia-floating-sect-v1')"))
    ok('resaved_as_v4', sv.get('v') == 4 and G("!!localStorage.getItem('xianxia-floating-sect-v1.bak1')"), f"v={sv.get('v')}")
    # 9 导入旧版原始 JSON
    G("document.getElementById('bMenu').click()"); G("document.getElementById('bIO').click()"); pg.wait_for_timeout(300)
    r = G(f"(()=>{{const r=window.__saveIO.parseImport({json.dumps(V1)});return r.err||('ok:'+r.d.buildings.length)}})()")
    ok('import_accepts_raw_v1_json', r.startswith('ok:'), r)
    G("window.__game.back()")
    # 10 主存档损坏 → 从备份恢复，原数据另存
    pg.goto(url.rsplit('/',1)[0]+'/css/game.css')  # 同源但不运行游戏，避免卸载时自动存档覆盖
    pg.evaluate("localStorage.setItem('xianxia-floating-sect-v1','{broken')")
    pg.goto(url); pg.wait_for_function('window.__ready', timeout=120000); pg.wait_for_timeout(1500)
    st2 = G("(()=>({b:window.__game.S.buildings.length,broken:Object.keys(localStorage).filter(k=>k.includes('.broken')).length}))()")
    ok('corrupt_save_recovers_from_backup', st2['b'] == len(v1['buildings']) and st2['broken'] >= 1, str(st2))
    G("window.__game.back()")
    shot('p6_migrated')
    print('LOGS', json.dumps(logs[:30], ensure_ascii=False))
    print('SUMMARY', sum(R.values()), '/', len(R))
    b.close()

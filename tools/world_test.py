"""v6.4 大世界功能测试（竖屏 390x844 触屏 + 横屏截图）
usage: world_test.py URL OUTDIR V2_SAVE_JSON
"""
import sys, json, math
from playwright.sync_api import sync_playwright

url, out, v2path = sys.argv[1], sys.argv[2], sys.argv[3]
V2 = open(v2path).read()
logs, R = [], {}
def ok(name, cond, detail=''):
    R[name] = bool(cond); print(('PASS ' if cond else 'FAIL ') + name, detail, flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.set_default_timeout(120000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text[:240]}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {str(e)[:300]}'))
    G = lambda js: pg.evaluate(js)
    def shot(n): pg.screenshot(path=f'{out}/{n}.png', timeout=120000)
    def boot(pre=None, quiet=True):
        pg.goto(url.rsplit('/', 1)[0] + '/css/game.css')
        pg.evaluate('localStorage.clear()'); pg.evaluate("localStorage.setItem('xianxia-q','0')")
        if pre: pg.evaluate(pre)
        pg.goto(url); pg.wait_for_function('window.__ready && window.__XW && window.__XW.W'); pg.wait_for_timeout(600)
        if quiet:
            G("window.__game.back()")  # 关掉引导/更新说明
            G("window.__XW.W.nextEv=1e9")  # 测试期间不让叙事者随机插事件
            # v6.9 的定期事件（贵客来访 / 宗门大比 / 天道剧本）同样推迟，由 release_test.py 单独覆盖
            G("(()=>{const E=window.__XWI.EXT;if(E){const x=E.ensure();x.visit.next=x.tour.next=x.sc.next=1e9}})()")
    def frames(n=3): pg.wait_for_timeout(400 * n)

    # 1 进出大地图
    boot()
    G("document.getElementById('bWorld').click()"); frames(4)
    ok('enter_world_button', G("window.__XW.active && document.body.classList.contains('world')"))
    vis = G("""()=>['bar','islands','actions'].map(id=>getComputedStyle(document.getElementById(id)).display)""")
    ok('sect_hud_hidden_in_world', all(v == 'none' for v in vis), str(vis))
    small = G("""()=>[...document.querySelectorAll('#whud .wb')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.height<44||r.width<44)}).map(e=>e.id)""")
    ok('world_tap_targets>=44px', not small, str(small))
    shot('w1_map')
    s = G("window.__XW.scr({x:0,y:12,z:0})")
    G(f"window.__XW.tapAt({s['x']},{s['y']})"); frames(3)
    ok('tap_sect_returns', not G("window.__XW.active") and G("window.__game.view") == 'god')
    # 模拟双指拉到最远：与真机捏合一样清除镜头缓动目标，距离停在上限
    G("window.__game.zoomTo(null);window.__game.cam.dist=150")
    try: pg.wait_for_function("window.__XW.active", timeout=15000); za = True
    except Exception: za = False
    ok('zoom_out_enters_world', za)
    G("window.__XW.exit(true)")

    # 2 跑商赚差价（真实派遣 + 时间推进）
    G("window.__game.S.res.stone=6000")
    best = G("""()=>{const X=window.__XW,W=X.W;let best=null;for(let r=0;r<9;r++){if(r===4)continue;for(const g of ['iron','core','silk','tea','talis']){const e=X.tradeEst(r,g,6);if(!best||e.profit>best.p)best={r,g,p:e.profit,c:e.cost}}}return best}""")
    free0 = G("window.__game.S.disciples.filter(d=>!d.away).length")
    st0 = G("window.__game.S.res.stone")
    r = G(f"(()=>{{const r=window.__XW.dispatch('trade',{best['r']},{{good:'{best['g']}',qty:6}});return r.err||r.m.id}})()")
    free1 = G("window.__game.S.disciples.filter(d=>!d.away).length")
    ok('dispatch_takes_disciple_away', isinstance(r, int) and free1 == free0 - 1, f'id={r} free {free0}->{free1} route={best}')
    G("window.__XW.enter(true)"); G("window.__XW.advance(0.3)"); frames(3)
    tok = G(f"(()=>{{const m=window.__XW.W.missions.find(m=>m.id==={r});return m?[m.ph,+m.p.toFixed(2)]:null}})()")
    shot('w2_map_trading')
    ok('disciple_moves_on_map', tok and tok[0] == 'go' and tok[1] > 0, str(tok))
    G("window.__XW.advance(6)")
    res = G(f"(()=>({{left:window.__XW.W.missions.filter(m=>m.id==={r}).length,profit:window.__XW.W.stats.profit,stone:window.__game.S.res.stone,free:window.__game.S.disciples.filter(d=>!d.away).length,trades:window.__XW.W.stats.trades}}))()")
    ok('trade_profit_earned', res['left'] == 0 and res['trades'] == 1 and res['profit'] > 0 and abs((res['stone'] - st0) - res['profit']) < 1 and res['free'] == free0,
       f"{res} stone delta={res['stone'] - st0}")
    G("window.__XW.W.evq.length=0")

    # 3 势力 tick 改变局势
    snap = G("JSON.stringify({p:window.__XW.W.fac.map(f=>Math.round(f.pow)),o:window.__XW.W.regions.map(r=>r.own),w:window.__XW.W.wars.length,t:window.__XW.W.treaties.length})")
    G("window.__XW.advance(30)")
    snap2 = G("JSON.stringify({p:window.__XW.W.fac.map(f=>Math.round(f.pow)),o:window.__XW.W.regions.map(r=>r.own),w:window.__XW.W.wars.length,t:window.__XW.W.treaties.length})")
    alog = G("window.__XW.W.alog.filter(a=>a.src==='rules').map(a=>a.a)")
    big = [a for a in alog if a in ('faction.declare_war', 'faction.make_peace', 'faction.ally', 'region.transfer')]
    chron = G("window.__XW.W.chron.length")
    ok('faction_tick_changes_world', snap != snap2 and len(alog) > 0, f'big moves={big[:6]} chron={chron}\n   before={snap}\n   after ={snap2}')
    # 推进 30 天时拍卖会可能恰好在最后 1.5 天内开场，弹窗会先于事件出现（v6.5 同样复现）；本步只测事件，先收起拍卖
    G("window.__XW.W.evq.length=0;window.__XW.W.chain.length=0;if(window.__XW.W.auc.cur){window.__XW.W.auc.cur=null;window.__XW.W.auc.next=window.__XWI.day()+8;window.__game.closeModal()}")

    # 4 事件选择生效（界面点选）
    s0 = G("window.__game.S.res.stone")
    G("window.__XW.queueEvent('relic')"); pg.wait_for_function("document.getElementById('modal').style.display==='flex'", timeout=20000)
    t = G("document.getElementById('modal').style.display==='flex'?document.querySelector('#mbox h2').textContent:''")
    shot('w3_event')
    G("document.querySelector('#mrow .btn').click()"); frames(1)
    s1 = G("window.__game.S.res.stone")
    ok('event_modal_and_choice', '遗宝' in t and s1 > s0 + 200 and G("window.__XW.W.evq.length") == 0 and '遗宝' in G("window.__XW.W.chron.slice(-1)[0].t"), f'{t} stone {s0}->{s1}')
    k0 = G("window.__XW.W.karma"); r0 = G("window.__XW.W.fac[6].rel.P")
    ev = G("window.__XW.queueEvent('caravan').uid")
    rr = G(f"window.__XW.resolveEvent({ev},1)")
    ok('event_choice_karma_and_relation', rr['ok'] and G("window.__XW.W.karma") == k0 - 15 and G("window.__XW.W.fac[6].rel.P") < r0, f"karma {k0}->{G('window.__XW.W.karma')} rel {r0}->{G('window.__XW.W.fac[6].rel.P')}")
    G("window.__XW.W.chain.length=0;window.__XW.W.evq.length=0;window.__game.isOpen('modal')&&window.__game.back()")

    # 5 拍卖（界面出价）
    G("window.__game.S.res.stone=30000"); G("window.__XW.auctionOpen()"); pg.wait_for_function("document.getElementById('modal').style.display==='flex'", timeout=20000)
    at = G("document.getElementById('modal').style.display==='flex'?document.querySelector('#mbox h2').textContent:''")
    shot('w4_auction')
    for i in range(25):
        lead = G("window.__XW.W.auc.cur && window.__XW.W.auc.cur.lead")
        if lead == 'P' or lead is None: break
        G("document.querySelector('#mrow .btn').click()"); pg.wait_for_timeout(120)
    G("window.__game.isOpen('modal') && document.querySelectorAll('#mrow .btn')[1].click()"); frames(1)
    ok('auction_bid_and_win', '拍卖' in at and G("window.__XW.W.stats.auctions") == 1 and G("window.__XW.W.auc.cur") is None and G("window.__game.S.res.stone") < 30000, f"title={at} stone={G('window.__game.S.res.stone')}")
    G("window.__game.isOpen('modal')&&window.__game.back()")

    # 6 外交（面板按钮）
    G("window.__XW.ui.fac(0,'n')"); frames(1)
    rel0 = G("window.__XW.W.fac[0].rel.P")
    G("[...document.querySelectorAll('#wsB .wbtn')].find(b=>b.textContent.includes('赠礼')).click()")
    rel1 = G("window.__XW.W.fac[0].rel.P")
    G("window.__XW.W.fac[0].rel.P=80;Math.__r=Math.random;Math.random=()=>0.01;window.__XW.ui.fac(0,'r')")
    G("[...document.querySelectorAll('#wsB .wbtn')].find(b=>b.textContent.includes('结盟')).click()")
    G("Math.random=Math.__r")
    ally = G("window.__XW.W.treaties.some(t=>t.t==='ally'&&(t.a==='P'||t.b==='P')&&(t.a===0||t.b===0))")
    shot('w5_diplomacy')
    G("window.__XW.ui.fac(2,'n')"); G("[...document.querySelectorAll('#wsB .wbtn')].find(b=>b.textContent.includes('宣战')).click()"); frames(1)
    G("document.querySelector('#mrow .btn').click()")
    war = G("window.__XW.W.wars.some(w=>(w.a==='P'&&w.b===2)||(w.a===2&&w.b==='P'))")
    G("window.__XW.W.fac[2].weary=10;window.__XW.ui.fac(2,'r')"); G("[...document.querySelectorAll('#wsB .wbtn')].find(b=>b.textContent.includes('议和')).click()")
    truce = G("window.__XW.W.treaties.some(t=>t.t==='truce'&&(t.a===2||t.b===2))") and not G("window.__XW.W.wars.some(w=>w.a==='P'||w.b==='P')")
    ok('diplomacy_gift_ally_war_peace', rel1 > rel0 and ally and war and truce, f'gift {rel0}->{rel1} ally={ally} war={war} truce={truce}')
    wl = G("""()=>{const X=window.__XW;return [X.act('faction.relation',{a:0,b:0,delta:5}).ok, X.act('no.such',{}).ok, X.act('region.transfer',{r:4,to:2}).ok, (()=>{const s=window.__game.S.res.stone;X.act('player.res',{res:'stone',amt:1e9},'llm');return window.__game.S.res.stone-s})()]}""")
    ok('whitelist_rejects_and_clamps', wl[0] is False and wl[1] is False and wl[2] is False and 0 < wl[3] <= 5000, str(wl))
    G("window.__XW.ui.market('n')"); frames(1); shot('w6_market')
    sm = G("window.__XW.summary()")
    ok('summary_json', sm['schema'] == 'fukong.world.summary/1' and len(sm['factions']) == 8 and len(sm['regions']) == 9 and len(json.dumps(sm, ensure_ascii=False)) < 12000, f"{len(json.dumps(sm, ensure_ascii=False))} chars")
    # 第二期：llm provider 始终注册为可用，未配置/失败时由其内部退回规则版
    ok('provider_interface', G("window.__XW.Providers.rules.available() && window.__XW.Providers.llm.available()===true && typeof window.__XW.Providers.llm.decide==='function' && Object.keys(window.__XW.schema()).length>=20"))

    # 7 back() 覆盖新面板
    G("window.__XW.ui.factions('n')"); G("window.__XW.ui.fac(3)")
    seq = [G("window.__game.back()"), G("document.getElementById('wsT').textContent"), G("window.__game.back()"), G("window.__XW.ui.isOpen()"), G("window.__game.back()")]
    frames(2); seq.append(G("window.__XW.active")); seq.append(G("window.__game.back()"))
    ok('back_layers_world', seq[0] is True and '势力' in seq[1] and seq[2] is True and seq[3] is False and seq[4] is True and seq[5] is False and seq[6] is False, str(seq))

    # 8 任务与世界数据随存档持久化；导出码包含世界
    G("window.__XW.dispatch('train',0,{})"); G("window.__game.save()")
    pre = G("JSON.stringify({m:window.__XW.W.missions.length,c:window.__XW.W.chron.length,d:+window.__XW.W.d.toFixed(2)})")
    code = G("window.__saveIO.exportCode()")
    pi = G(f"(()=>{{const r=window.__saveIO.parseImport({json.dumps(code)});return r.err||('ok:'+(r.d.world?r.d.world.chron.length:-1))}})()")
    pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.goto(url); pg.wait_for_function('window.__ready && window.__XW && window.__XW.W'); frames(2)
    post = G("JSON.stringify({m:window.__XW.W.missions.length,c:window.__XW.W.chron.length,d:+window.__XW.W.d.toFixed(2)})")
    away = G("window.__game.S.disciples.filter(d=>d.away).length")
    ok('world_persists_reload', json.loads(pre)['m'] == json.loads(post)['m'] == 1 and json.loads(post)['c'] >= json.loads(pre)['c'] and away == 1, f'{pre} -> {post} away={away}')
    ok('export_includes_world', pi.startswith('ok:') and pi != 'ok:-1', pi)

    # 9 v2 → v3 存档迁移
    boot(pre=f"localStorage.setItem('xianxia-floating-sect-v1',{json.dumps(V2)})", quiet=False)
    v2 = json.loads(V2); frames(2)
    title = G("document.getElementById('modal').style.display==='flex'?document.querySelector('#mbox h2').textContent:''")
    G("window.__game.back()")
    st = G("(()=>{const S=window.__game.S;return {b:S.buildings.length,d:S.disciples.length,lvl:S.level,stone:Math.round(S.res.stone)}})()")
    sv = json.loads(G("localStorage.getItem('xianxia-floating-sect-v1')"))
    G("window.__game.save()"); sv2 = json.loads(G("localStorage.getItem('xianxia-floating-sect-v1')"))
    ok('v2_to_v4_migration', st['b'] == len(v2['buildings']) and st['d'] == len(v2['disciples']) and st['lvl'] == v2['level'] and sv['v'] == 4 and isinstance(sv2.get('world'), dict) and len(sv2['world']['fac']) == 8,
       f"{st} saved v={sv['v']} world={'world' in sv2}")
    ok('whats_new_after_update', ('v' + G('window.__game.version')) in title and '天道' in G("document.getElementById('mbox').textContent"), title)
    # 横屏截图：大地图 + 面板
    pg.set_viewport_size({'width': 844, 'height': 390}); frames(1)
    G("window.__XW.W.nextEv=1e9;window.__XW.enter(true)"); G("window.__game.S.res.stone=3000;window.__XW.dispatch('trade',5,{good:'iron',qty:3});window.__XW.advance(0.4)"); frames(3)
    G("window.__XW.ui.region(5,'n')"); frames(2)
    shot('w7_landscape')
    print('LOGS', json.dumps(logs[:30], ensure_ascii=False))
    ok('no_console_errors', not [l for l in logs if l.startswith('[error]') or l.startswith('[pageerror]')])
    print('SUMMARY', sum(R.values()), '/', len(R))
    b.close()

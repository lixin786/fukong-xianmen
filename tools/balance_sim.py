"""200-day strategy simulation on the real game rules (real costs, unlocks, upgrades, recruitment, world ticks, events).
usage: balance_sim.py URL OUTDIR [DAYS] [SEED...]
Each day: 90 sect ticks (1 day at 1x) + 1 world day; the strategy builds / upgrades / recruits / levels up only
through the normal paid game functions, and resolves queued events by choosing the first affordable option.
Invariants: no NaN, no negative resources, event queue never soft-locks (every queued event has an affordable
option), the run never throws. Writes OUTDIR/balance.json with curves every 10 days.
"""
import sys, json
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
DAYS = int(sys.argv[3]) if len(sys.argv) > 3 else 200
SEEDS = [int(x) for x in sys.argv[4:]] or [1, 2]
PLAN = {'farm': ['field', 'wood', 'field', 'alchemy', 'dorm', 'market', 'field', 'train', 'library', 'pond', 'wood'],
        'commerce': ['field', 'mine', 'wood', 'alchemy', 'market', 'dorm', 'mine', 'tele', 'train', 'market'],
        'military': ['field', 'mine', 'wood', 'alchemy', 'train', 'market', 'array', 'dorm', 'shield', 'beast', 'train']}
DAY_JS = r"""([strategy,plan,day])=>{const g=window.__game,S=g.S,XW=window.__XW,X=window.__XWI,E=X.EXT;let err='';
  try{
    for(let i=0;i<90;i++)g.simTick();XW.advance(1);
    /* 招募：留足 3 倍余量，且不超过容量 */
    const rb=document.getElementById('bRecruit');if(S.disciples.length<g.capOf()&&S.res.stone>(20+5*S.disciples.length)*3&&rb)rb.click();
    /* 建造：按策略顺序，取第一种已解锁、未达目标数量且买得起的建筑，找空地 */
    const owned=S.buildings.map(b=>b.type),ready=t=>{const B=g.B[t];return B&&(!B.lvl||B.lvl<=S.level)&&Object.keys(B.cost||{}).every(k=>S.res[k]>=B.cost[k]*1.2)};
    const target=t=>Math.ceil(plan.filter(x=>x===t).length*(1+S.level/3));
    /* 像真实玩家一样补短板：灵木见底且净产出不足时先建伐木 */
    let want=(S.res.wood<150&&((S.rates||{}).woodNet||0)<1)?'wood':null;
    if(!want)want=plan.find(t=>owned.filter(x=>x===t).length<target(t)&&ready(t));
    if(want&&ready(want)){for(const t of g.tiles.values()){if(t.b||!S.owned[t.isl])continue;if(g.place(want,t.x,t.z))break}}
    /* 升级：每天尝试升级一座等级最低的生产建筑（升级函数自己检查费用） */
    const bs=S.buildings.filter(b=>(g.B[b.type].prod||g.B[b.type].trade)&&b.type!=='tree'&&b.lvl<5).sort((x,y)=>x.lvl-y.lvl);if(bs.length&&S.res.stone>1500)g.upgrade(bs[0]);
    g.levelUp();
    /* 策略专属：经商派商队；武力在交战时发起攻势、可占领时占领 */
    if(strategy==='commerce'&&day%4===0){for(let r=0;r<9;r++){if(r===4)continue;try{const e=XW.tradeEst(r,'tea',4);if(e&&e.profit>0&&!XW.dispatch('trade',r,{good:'tea',qty:4}).err)break}catch(e){}}}
    if(strategy==='military'){if(day===60){E.declare(7)}const rs=E.regions();rs.forEach(r=>{if(r.canOccupy)E.occupy(r.r);else if(r.canSiege&&day%3===0&&S.res.stone>400)E.siege(r.r);if(r.canBuild&&S.res.stone>2000)E.buildBranch(r.r)})}
    /* 事件：选第一个买得起的选项；全都买不起记为软锁 */
    let soft=0;const W=X.W();window.__evc=window.__evc||{};for(const ev of W.evq){if(!ev.__c){ev.__c=1;window.__evc[ev.id]=(window.__evc[ev.id]|0)+1}}for(const ev of W.evq.slice()){const bd=X.evBody(ev);const i=bd.ch.findIndex(c=>X.canChoose(c));if(i<0){soft++;continue}X.resolveEvent(ev.uid,i)}
    if(E.expState())E.expChoose('retreat');
    window.__soft=(window.__soft|0)+soft;
  }catch(e){err=String(e&&e.message||e)}
  const res={};let bad=[];for(const k in S.res){res[k]=Math.round(S.res[k]);if(!isFinite(S.res[k]))bad.push(k+':NaN');else if(S.res[k]<-0.001)bad.push(k+':neg')}
  if(!isFinite(S.rep))bad.push('rep:NaN');
  return {day,err,bad,res,rep:Math.round(S.rep),level:S.level,dis:S.disciples.length,bld:S.buildings.length,regions:X.regionsOf('P').length,evq:X.W().evq.length,soft:window.__soft|0,
    alive:X.W().fac.filter(f=>f.alive).length,facPow:X.W().fac.map(f=>f.alive?Math.round(f.pow):0),sold:Math.round(S.stats.sold||0),wars:X.W().wars.filter(w=>w.a==='P'||w.b==='P').length,herbCap:g.herbCap(),types:S.buildings.map(b=>b.type+b.lvl).join(' '),pillRate:+(((S.rates||{}).pill)||0).toFixed(3),eff:+(S.eff||0).toFixed(2)}}"""
rows = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    pg = c.new_page(); pg.set_default_timeout(180000)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    for seed in SEEDS:
        for strategy, plan in PLAN.items():
            pg.goto(url.rsplit('/', 1)[0] + '/css/game.css'); pg.evaluate("localStorage.clear();localStorage.setItem('xianxia-q','0')")
            # 固定随机种子：流程可复现；渲染动画同样消耗随机数，两次运行仍会有少量差异
            pg.add_init_script("(()=>{let s=%d;Math.random=function(){s=(s*1103515245+12345)%%2147483648;return s/2147483648}})()" % (seed * 7919))
            pg.goto(url); pg.wait_for_function('window.__ready && window.__XWI && window.__XWI.W() && window.__release', timeout=180000)
            pg.evaluate("window.__game.closeModal();window.__game.setSpeed(0)")
            curve, issues = [], []
            for d in range(1, DAYS + 1):
                r = pg.evaluate(DAY_JS, [strategy, plan, d])
                if r['err'] or r['bad']: issues.append(r)
                if d % 10 == 0: curve.append(r)
            last = curve[-1]
            last['events'] = pg.evaluate('window.__evc||{}')
            rows.append({'seed': seed, 'strategy': strategy, 'curve': curve, 'issues': issues[:5], 'final': last})
            print(f"seed {seed} {strategy:9s} alive {last['alive']}/8 events {sum(last['events'].values())} kinds {len(last['events'])} sold {last['sold']} lvcurve {[c['level'] for c in curve[::4]]}")
            print(f"seed {seed} {strategy:9s} lv{last['level']} rep {last['rep']:6d} stone {last['res']['stone']:7d} herb {last['res']['herb']:5d}/{last['herbCap']} pill {last['res']['pill']:4d} dis {last['dis']:2d} bld {last['bld']:2d} reg {last['regions']} soft {last['soft']} issues {len(issues)}")
            c.clear_cookies()
            pg.close(); pg = c.new_page(); pg.set_default_timeout(180000); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    b.close()
fail = [r for r in rows if r['issues'] or r['final']['soft'] > 0]
# v6.9.2 验收（任务 0-3）：三种流派 200 天内都至少升到 4 级；资源不无限膨胀（不超过仓储上限的 1.5 倍，事件奖励可略超）
lowlv = [(r['seed'], r['strategy'], r['final']['level']) for r in rows if DAYS >= 200 and r['final']['level'] < 4]
print('LEVEL>=4', 'OK' if not lowlv else 'FAIL ' + str(lowlv))
fail += [r for r in rows if (r['seed'], r['strategy'], r['final']['level']) in lowlv]
json.dump({'days': DAYS, 'seeds': SEEDS, 'rows': rows, 'pageerrors': errs[:10]}, open(f'{out}/balance.json', 'w'), ensure_ascii=False, indent=1)
print('pageerrors:', len(errs)); print('INVARIANTS', 'OK' if not fail and not errs else 'FAIL')
sys.exit(0 if not fail and not errs else 1)

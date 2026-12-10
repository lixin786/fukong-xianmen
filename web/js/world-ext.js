/* 浮空仙门 v6.9 · 九州霸业：领地扩张 / 分舵 / 附庸 / 宗门大比与天骄榜 / 多层秘境 / NPC 来访 / 天道剧本 / 弟子档案 / 成就
   原则不变：一切世界修改只经 act() 白名单。本模块新增的动作不在云端天道的策略白名单（ai.js TD_POLICY）里，模型无法调用。
   状态存于 W.x，随大世界数据写入宗门存档与导出码；旧存档缺失时自动补齐。 */
(function(){
'use strict';
var X=window.__XWI;if(!X||!X.ACTIONS){console.error('[九州霸业] 大世界模块未载入');return}
var G=function(){return window.__game};
function S(){return G().S}function W(){return X.W()}
var REG=X.REG,FAC=X.FAC,clamp=X.clamp,ri=X.ri,pickOne=X.pickOne,ACTIONS=X.ACTIONS,EVENTS=X.EVENTS;
function rnd(){return Math.random()}
function day(){return X.day()}
/* 确定性随机：同一种子结果相同，便于测试与复盘 */
function srand(seed){var s=(Math.abs(Math.floor(seed))%233279)+1;return function(){s=(s*9301+49297)%233280;return s/233280}}
function toast(t){try{X.toast&&X.toast(t)}catch(e){}}

/* ================= 状态 ================= */
function newX(d0){d0=Math.floor(d0);return {v:1,br:{},vas:{},protect:true,hard:false,tour:{next:d0+24,n:0,rank:[],champ:0,open:false,last:''},visit:{next:d0+9,n:0,log:{}},
  sc:{id:'',stage:0,next:d0+40,done:[],flags:{}},exp:null,expBest:0,expN:0,prof:{},ach:{},seen:{},lastDay:d0}}
function ensure(){var w=W();if(!w)return null;var n=newX(w.d),x=w.x;
  if(!x||typeof x!=='object'||Array.isArray(x)){w.x=n;return n}
  for(var k in n)if(x[k]===undefined||(x[k]===null&&k!=='exp'))x[k]=n[k];
  ['br','vas','prof','ach','seen'].forEach(function(k){if(!x[k]||typeof x[k]!=='object'||Array.isArray(x[k]))x[k]={}});
  if(!x.tour||typeof x.tour!=='object')x.tour=n.tour;if(!Array.isArray(x.tour.rank))x.tour.rank=[];
  if(!x.visit||typeof x.visit!=='object')x.visit=n.visit;if(!x.visit.log||typeof x.visit.log!=='object')x.visit.log={};
  if(!x.sc||typeof x.sc!=='object')x.sc=n.sc;if(!Array.isArray(x.sc.done))x.sc.done=[];if(!x.sc.flags||typeof x.sc.flags!=='object')x.sc.flags={};
  Object.keys(x.br).forEach(function(r){var b=x.br[r];if(!b||!(r>=0&&r<=8)||w.regions[r].own!=='P')delete x.br[r];else b.lvl=clamp(b.lvl|0,1,3)});
  Object.keys(x.vas).forEach(function(f){if(!FAC[f])delete x.vas[f]});
  x.protect=x.protect!==false;x.hard=!!x.hard;
  if(x.exp&&(typeof x.exp!=='object'||!Array.isArray(x.exp.party)||!x.exp.party.length))x.exp=null;
  return x}
X.ext=ensure;

/* ================= 工具 ================= */
function dKey(d){return 'd'+Math.round(d.seed*1e6)}
function dBySeed(s){var a=S().disciples;for(var i=0;i<a.length;i++)if(Math.abs(a[i].seed-s)<1e-9)return a[i];return null}
function freeDisciples(){return S().disciples.filter(function(d){return !d.away&&!(d.secl>0)})}
function dPow(d){var need=G().XP_NEED[d.realm]||1;return (d.realm+1)*12*(1+0.3*Math.min(1,d.xp/need))}
function pScore(w){return w.a==='P'?w.score:-w.score}
function homeOf(f){if(f==='P')return 4;var rs=X.regionsOf(f);return rs.length?rs[0].id:FAC[f].home}
function addHist(d,t){var p=profile(d);p.h.push(day()+'日 '+t);if(p.h.length>8)p.h.splice(0,p.h.length-8)}
function chance(pp,diff){return clamp(pp/(pp+diff)*1.25,0.08,0.92)}

/* ================= 新增白名单动作（只供规则引擎 / 玩家操作 / 事件使用） ================= */
var RID={t:'int',min:0,max:8},FID={t:'fac'},SEED={t:'num',min:0,max:10};
var BR_COST=[0,800,1600,3200];
ACTIONS['region.occupy']={d:'玩家占领区域（无主，或与原主交战且战局占优 ≥6）',p:{r:RID},
  ok:function(p){var R=W().regions[p.r];if(REG[p.r].home||R.own==='P')return false;if(R.own===-1)return true;var w=X.warOf('P',R.own);return !!w&&pScore(w)>=6},
  run:function(p){var R=W().regions[p.r],o=R.own,w=o===-1?null:X.warOf('P',o);R.own='P';R.pros=Math.max(20,R.pros-10);if(w)w.score=0;
    X.chron('🏯 浮空仙门占领'+REG[p.r].name+(o===-1?'':'，'+X.fname(o)+'败退')+'。','war');return '占领'+REG[p.r].name}};
ACTIONS['war.siege']={d:'玩家对交战势力的领地发起攻势（胜负由实力与随机决定）',p:{r:RID},
  ok:function(p){var R=W().regions[p.r];return R.own!=='P'&&R.own!==-1&&!!X.warOf('P',R.own)&&!REG[p.r].home},
  run:function(p){var R=W().regions[p.r],f=R.own,w=X.warOf('P',f),pp=X.playerPower(),c=chance(pp,W().fac[f].pow*0.45),win=rnd()<c;
    w.score+=(w.a==='P'?1:-1)*(win?3:-2);R.war=1;R.pros=Math.max(5,R.pros-4);
    if(win){W().fac[f].pow=Math.max(5,W().fac[f].pow*0.95);X.chron('⚔️ 浮空仙门兵临'+REG[p.r].name+'，'+X.fname(f)+'守军溃退。','war')}
    else X.chron('⚔️ 浮空仙门攻打'+REG[p.r].name+'受挫。','war');
    ensure().lastSiege={r:p.r,win:win,c:Math.round(c*100),d:day()};
    return win?'攻势得手，战局 +3':'攻势受挫，战局 -2'}};
ACTIONS['branch.build']={d:'在己方领地修建分舵（消耗灵石）',p:{r:RID},
  ok:function(p){var x=ensure();return W().regions[p.r].own==='P'&&!REG[p.r].home&&!x.br[p.r]&&S().res.stone>=BR_COST[1]},
  run:function(p){S().res.stone-=BR_COST[1];ensure().br[p.r]={lvl:1,since:day(),earn:0};X.chron('🏮 浮空仙门在'+REG[p.r].name+'开设分舵。','w');return REG[p.r].name+'分舵落成'}};
ACTIONS['branch.upgrade']={d:'扩建分舵（最高 3 级）',p:{r:RID},
  ok:function(p){var b=ensure().br[p.r];return !!b&&b.lvl<3&&W().regions[p.r].own==='P'&&S().res.stone>=BR_COST[b.lvl+1]},
  run:function(p){var b=ensure().br[p.r];S().res.stone-=BR_COST[b.lvl+1];b.lvl++;return REG[p.r].name+'分舵扩建至 '+b.lvl+' 级'}};
ACTIONS['faction.vassal']={d:'迫使交战中的弱势势力称臣：停战并按期朝贡',p:{f:FID},
  ok:function(p){var f=W().fac[p.f],w=X.warOf('P',p.f);return f.alive&&!!w&&(f.pow<X.playerPower()*0.6||pScore(w)>=8)&&!ensure().vas[p.f]},
  run:function(p){var w=X.warOf('P',p.f);W().wars.splice(W().wars.indexOf(w),1);var amt=Math.round(clamp(40+W().fac[p.f].pow*0.5,40,200));
    W().treaties.push({t:'truce',a:'P',b:p.f,until:W().d+60});W().treaties.push({t:'tribute',a:p.f,b:'P',from:p.f,to:'P',amt:amt,next:W().d+3,until:W().d+60});
    W().fac[p.f].rel.P=Math.max(W().fac[p.f].rel.P,-10);ensure().vas[p.f]={since:day(),amt:amt};
    X.chron('🙇 '+X.fname(p.f)+'向浮空仙门称臣，每三日纳贡灵石 '+amt+'。','ally');return X.fname(p.f)+'成为附庸'}};
ACTIONS['region.lose']={d:'玩家失去非本部领地（仅在关闭「领地保护」时由战争触发）',p:{r:RID,to:FID},
  ok:function(p){var R=W().regions[p.r];return R.own==='P'&&!REG[p.r].home&&!ensure().protect&&!!X.warOf('P',p.to)},
  run:function(p){var R=W().regions[p.r],x=ensure();R.own=p.to;delete x.br[p.r];X.chron('🏴 浮空仙门失守'+REG[p.r].name+'，'+X.fname(p.to)+'入主。','war');return '失守'+REG[p.r].name}};
ACTIONS['disciple.wound']={d:'指定弟子负伤闭关（秘境/大比专用）',p:{s:SEED,days:{t:'num',min:1,max:6}},
  ok:function(p){return !!dBySeed(p.s)},run:function(p){var d=dBySeed(p.s);d.secl=Math.max(d.secl|0,Math.round(p.days*90));d.job='secl';addHist(d,'负伤闭关 '+Math.round(p.days)+' 日');return d.name+'负伤闭关'}};
ACTIONS['disciple.fall']={d:'弟子陨落（仅「困难」模式的秘境）',p:{s:SEED},
  ok:function(p){return ensure().hard&&!!dBySeed(p.s)&&S().disciples.length>1},
  run:function(p){var s=S(),d=dBySeed(p.s),pf=ensure().prof[dKey(d)];if(d.mesh&&d.mesh.parent)d.mesh.parent.remove(d.mesh);s.disciples.splice(s.disciples.indexOf(d),1);
    if(pf)pf.fallen=day();X.chron('🕯️ '+d.name+'陨落于秘境，宗门上下缟素三日。','ev');return d.name+'陨落'}};
ACTIONS['sect.tourney']={d:'举行九州宗门大比（仅在大比开幕时）',p:{},ok:function(){return !!ensure().tour.open},run:function(){return tourneyRun()}};

/* ================= 分舵、附庸、领地战 ================= */
function branchDaily(){var x=ensure();Object.keys(x.br).forEach(function(r){var b=x.br[r],R=W().regions[r];if(R.own!=='P'){delete x.br[r];return}
  var k=b.lvl*(0.5+R.pros/100)*(R.war?0.5:1),st=Math.round(30*k),hb=Math.round(10*k);
  var cap=function(r,v){var c=G().resCap?G().resCap(r):Infinity;return Math.max(0,Math.min(v,c-(S().res[r]||0)))};st=cap('stone',st);hb=cap('herb',hb);/* 分舵是常规产出，与建筑一样受仓储上限约束 */
  if(st)X.act('player.res',{res:'stone',amt:st},'rules');if(hb)X.act('player.res',{res:'herb',amt:hb},'rules');if(b.lvl>=2)X.act('player.res',{res:'rep',amt:b.lvl},'rules');b.earn=(b.earn||0)+st});
  Object.keys(x.vas).forEach(function(f){if(!X.treaty('tribute',+f,'P')){delete x.vas[f];X.chron('⌛ '+X.fname(+f)+'的称臣之期已满。','w')}});
  /* 关闭领地保护后：战局大败会丢失非本部领地 */
  if(!x.protect)W().wars.forEach(function(w){if((w.a==='P'||w.b==='P')&&pScore(w)<=-8){var o=w.a==='P'?w.b:w.a;var lr=W().regions.filter(function(R){return R.own==='P'&&!REG[R.id].home})[0];
    if(lr&&rnd()<0.5){X.act('region.lose',{r:lr.id,to:o},'rules');w.score=0}}})}
function regionInfo(r){var R=W().regions[r],x=ensure(),o=R.own,w=o!=='P'&&o!==-1?X.warOf('P',o):null;
  return {r:r,name:REG[r].name,own:o,ownName:o===-1?'无主':X.fname(o),pros:Math.round(R.pros),war:!!R.war,home:!!REG[r].home,branch:x.br[r]||null,
    atWar:!!w,score:w?pScore(w):0,canOccupy:ACTIONS['region.occupy'].ok({r:r}),canSiege:ACTIONS['war.siege'].ok({r:r}),
    canBuild:o==='P'&&!REG[r].home&&!x.br[r],buildCost:BR_COST[1],upCost:x.br[r]&&x.br[r].lvl<3?BR_COST[x.br[r].lvl+1]:0}}

/* ================= 弟子档案 ================= */
var PERS=['沉静','执着','豪爽','谨慎','孤傲','温厚','机敏','痴剑'],ORIG=['云州孤儿','世家旁支','山野灵童','游历散修','落魄王孙','药农之子','渔家少年','前朝遗孤'],
  ASP=['登临大道','守护宗门','重振家声','寻回故人','炼出九转金丹','剑问九州','游遍名山','报血海深仇'];
function profile(d){var x=ensure(),k=dKey(d),p=x.prof[k];
  if(!p||typeof p!=='object'){var r=srand(d.seed*1e5);p=x.prof[k]={p:PERS[Math.floor(r()*PERS.length)],o:ORIG[Math.floor(r()*ORIG.length)],a:ASP[Math.floor(r()*ASP.length)],m:'',b:{},h:[],n:d.name}}
  if(!Array.isArray(p.h))p.h=[];if(!p.b||typeof p.b!=='object')p.b={};p.n=d.name;return p}
var BOND={zhiji:'知己',daolv:'道侣',suidi:'宿敌',shitu:'师徒'};
function bondsDaily(){var s=S(),ds=s.disciples.filter(function(d){return !d.away}),x=ensure();if(ds.length<2)return;
  ds.forEach(profile);
  /* 师承：炼气弟子拜境界最高者为师 */
  var top=ds.slice().sort(function(a,b){return b.realm-a.realm})[0];
  if(top.realm>=2)ds.forEach(function(d){var p=profile(d);if(d!==top&&d.realm===0&&!p.m){p.m=dKey(top);var pt=profile(top);if(Object.keys(pt.b).length<6)pt.b[dKey(d)]={k:'shitu',v:30};addHist(d,'拜'+top.name+'为师')}});
  if(rnd()<0.12){var a=pickOne(ds),b=pickOne(ds);if(a!==b){var pa=profile(a),pb=profile(b),kb=dKey(b),ka=dKey(a);
    if(!pa.b[kb]&&Object.keys(pa.b).length<4&&Object.keys(pb.b).length<4){var clash=pa.p==='孤傲'||pb.p==='孤傲'||(pa.p===pb.p&&pa.p==='豪爽');
      var k=clash?'suidi':rnd()<0.15?'daolv':'zhiji';pa.b[kb]={k:k,v:20};pb.b[ka]={k:k,v:20};addHist(a,'与'+b.name+'结为'+BOND[k]);addHist(b,'与'+a.name+'结为'+BOND[k])}}}
  /* 知己 / 道侣同修，修为小进；宿敌相争，也略有进益 */
  ds.forEach(function(d){var p=profile(d);Object.keys(p.b).forEach(function(k){var o=null;for(var i=0;i<ds.length;i++)if(dKey(ds[i])===k)o=ds[i];
    if(!o){if(!s.disciples.some(function(q){return dKey(q)===k}))delete p.b[k];return}
    var need=G().XP_NEED[d.realm]||1,m=p.b[k].k==='daolv'?0.012:p.b[k].k==='suidi'?0.006:0.008;d.xp=Math.min(need,d.xp+need*m);p.b[k].v=Math.min(100,p.b[k].v+1)})});
  /* 清理已不在宗门的档案（陨落者保留 30 天） */
  Object.keys(x.prof).forEach(function(k){var p=x.prof[k];if(p.fallen||p.left){if(day()-(p.fallen||p.left.d)>30)delete x.prof[k];return}if(!s.disciples.some(function(q){return dKey(q)===k}))delete x.prof[k]})}
function profileView(d){var p=profile(d),s=S(),bs=Object.keys(p.b).map(function(k){var o=s.disciples.filter(function(q){return dKey(q)===k})[0];return o?{name:o.name,k:BOND[p.b[k].k],v:p.b[k].v,g:p.b[k].k==='suidi'?Math.round(p.b[k].g||0):null}:null}).filter(Boolean);
  var m=p.m?s.disciples.filter(function(q){return dKey(q)===p.m})[0]:null;
  return {name:d.name,realm:G().REALMS[d.realm],pers:p.p,orig:p.o,asp:p.a,mentor:m?m.name:'',bonds:bs,hist:p.h.slice(),pow:Math.round(dPow(d)),away:!!d.away,secl:d.secl>0}}

/* ================= 宗门大比与天骄榜 ================= */
var TALENT=[['剑痴·萧寒衣','冰魄剑胎·凌雪'],['玄女·云裳','月华仙子·苏璃'],['血手·厉无咎','血河少主·屠骁'],['九尾·涂山晴','狐仙·白霓'],
  ['狼王子·苍烈','金翅妖·鹏九'],['镇国小侯·姬珏','禁军统领·岳崇'],['金算盘·钱多宝','万宝少主·金不换'],['游侠·燕孤鸿','散修奇才·陆青崖']];
function tourneyRun(){var x=ensure(),w=W(),d=day(),r=srand(d*131+x.tour.n*17),list=[];x.tour.open=false;x.tour.n++;
  w.fac.forEach(function(f,i){if(!f.alive)return;TALENT[i].forEach(function(n,k){list.push({n:n,f:i,p:Math.round(f.pow*(0.32-k*0.07)*(0.8+r()*0.4))})})});
  var mine=freeDisciples().sort(function(a,b){return dPow(b)-dPow(a)}).slice(0,3);
  mine.forEach(function(dd){list.push({n:dd.name,f:'P',p:Math.round(dPow(dd)*(0.8+r()*0.4)),s:dd.seed})});
  list.sort(function(a,b){return b.p-a.p});x.tour.rank=list.slice(0,10).map(function(e,i){return {i:i+1,n:e.n,f:e.f,p:e.p}});
  var best=99;list.forEach(function(e,i){if(e.f==='P'){best=Math.min(best,i+1);var dd=dBySeed(e.s);if(dd)addHist(dd,'宗门大比列第 '+(i+1)+' 名')}});
  var out;
  if(best===1){x.tour.champ++;X.act('player.res',{res:'rep',amt:200},'event');X.act('player.res',{res:'pill',amt:10},'event');X.act('player.buff',{k:'cult',amt:8,days:10},'event');out='浮空仙门弟子夺得魁首！声望 +200、灵丹 +10、修炼 +8%（10 日）'}
  else if(best<=3){X.act('player.res',{res:'rep',amt:100},'event');X.act('player.res',{res:'pill',amt:4},'event');out='浮空仙门弟子位列第 '+best+'，声望 +100、灵丹 +4'}
  else if(best<=10){X.act('player.res',{res:'rep',amt:40},'event');out='浮空仙门最好名次第 '+best+'，声望 +40'}
  else{X.act('player.res',{res:'rep',amt:10},'event');out=mine.length?'浮空仙门弟子未入前十，声望 +10':'无人出战'}
  if(list.length)X.chron('🏆 第 '+x.tour.n+' 届九州宗门大比落幕，魁首：'+list[0].n+'（'+(list[0].f==='P'?'浮空仙门':FAC[list[0].f].name)+'）。','ev');
  x.tour.last=out;return out}
EVENTS.x_tourney={k:'zhong',t:'🏆 九州宗门大比',sys:true,w:function(){return 0},
  b:function(d){var n=freeDisciples().length;return {txt:'每三十日一届的九州宗门大比开幕，各派天骄齐聚雍州论剑台。本宗将派出修为最高的在宗弟子（当前可出战 '+Math.min(3,n)+' 人）。',data:d,ch:[
    {l:'派出精英参赛',f:function(){return [['sect.tourney',{}]]}},
    {l:'闭门不出（声望 -10）',f:function(){ensure().tour.open=false;return [['player.res',{res:'rep',amt:-10}]]}}]}}};
function tourneyDaily(){var x=ensure();if(day()>=x.tour.next&&!x.tour.open){x.tour.open=true;x.tour.next=day()+30;X.queueEvent('x_tourney',{})}}

/* ================= NPC 来访（v6.9.6：求援 / 挑衅 / 求亲 / 交易 / 拜会五种诉求；启用云端 AI 时可当面对话处理） ================= */
var VKIND={aid:{n:'求援',ic:'📯'},provoke:{n:'挑衅',ic:'😠'},marry:{n:'求亲',ic:'💞'},trade:{n:'交易',ic:'📦'},greet:{n:'拜会',ic:'🏛️'}};
X.VKIND=VKIND;
function visitText(f){var log=ensure().visit.log[f]||[];return log.length?'（上次来访：'+log[log.length-1]+'）':''}
function visitMem(f,t){var x=ensure(),a=x.visit.log[f]=x.visit.log[f]||[];a.push(day()+'日'+t);if(a.length>4)a.splice(0,a.length-4);
  try{window.__AI&&window.__AI.remember&&window.__AI.remember('f'+f,'第'+day()+'日来访：'+t)}catch(e){}}
function visitFoe(f){var ws=W().wars.filter(function(w){return (w.a===f||w.b===f)&&w.a!=='P'&&w.b!=='P'});return ws.length?(ws[0].a===f?ws[0].b:ws[0].a):null}
/* 诉求类型由局势决定：好感差 → 挑衅；与他派交战且关系尚可 → 求援；交情深未结盟 → 求亲；商贾或中立 → 交易；其余拜会 */
function visitKind(f){var rel=X.rel(f,'P'),al=X.treaty('ally',f,'P'),foe=visitFoe(f);
  if(rel<=-25)return 'provoke';if(foe!==null&&rel>=10)return 'aid';if(rel>=50&&!al)return 'marry';if(FAC[f].camp==='shang'||(rel<30&&rnd()<0.5))return 'trade';return 'greet'}
X.visitKind=visitKind;
function visitTalk(f,k,e){return {l:'💬 当面交谈（云端 AI）',f:function(){visitMem(f,'与宗主当面议'+VKIND[k].n+'之事');try{var A=window.__AI;A.visitStart('f'+f,{k:k,e:e});setTimeout(function(){window.__AIUI&&window.__AIUI.talk('f'+f)},60)}catch(er){}return []},res:function(){return '请'+FAC[f].leader+'入殿详谈'}}}
EVENTS.x_visit={k:'zhong',t:'🏛️ 贵客来访',sys:true,w:function(){return 0},
  b:function(d){var f=d.f,F=FAC[f],rel=X.rel(f,'P'),al=X.treaty('ally',f,'P'),war=X.warOf('P',f);var ch=[];
    var k=d.k&&VKIND[d.k]?d.k:(rel<=-25?'provoke':'greet');d.k=k;if(k==='aid'&&d.e==null){var fe=visitFoe(f);if(fe===null)k=d.k='greet';else d.e=fe}
    if(k==='provoke'){ch.push({l:'献上 300 灵石平息怒气（好感 +15）',need:{stone:300},f:function(){visitMem(f,'收下赔礼');return [['player.res',{res:'stone',amt:-300}],['faction.relation',{a:f,b:'P',delta:15}]]}},
      {l:'严词拒绝（好感 -10，天道张力 +10）',f:function(){visitMem(f,'被严词拒绝');return [['faction.relation',{a:f,b:'P',delta:-10}],['world.tension',{delta:10}]]}})}
    else if(k==='aid'){var E=FAC[d.e];ch.push({l:'出兵相助：向'+E.name+'宣战（好感 +15）',f:function(){visitMem(f,'宗主答应出兵讨伐'+E.name);return [['faction.declare_war',{a:'P',b:d.e}],['faction.relation',{a:f,b:'P',delta:15}]]}},
      {l:'送去军资（-250 灵石，好感 +8，对方实力 +4%）',need:{stone:250},f:function(){visitMem(f,'收到军资援助');return [['player.res',{res:'stone',amt:-250}],['faction.relation',{a:f,b:'P',delta:8}],['faction.power',{f:f,pct:0.04}]]}})}
    else if(k==='marry'){ch.push({l:'应允联姻（结为同盟，好感 +10）',f:function(){visitMem(f,'两派约为秦晋之好');var ds=S().disciples.filter(function(q){return !q.away});if(ds.length)addHist(ds[ds.length-1],'奉宗主之命与'+F.name+'联姻');return [['faction.ally',{a:'P',b:f}],['faction.relation',{a:f,b:'P',delta:10}]]}},
      {l:'婉言谢绝（好感 -5）',f:function(){visitMem(f,'求亲被婉拒');return [['faction.relation',{a:f,b:'P',delta:-5}]]}})}
    else if(k==='trade'){var of=X.contractOffer(f);d.of=d.of||of;ch.push({l:'签订供货契约（每 '+d.of.every+' 日交 '+X.GOODS[d.of.good].n+'×'+d.of.qty+' → '+d.of.pay+' 灵石）',f:function(){visitMem(f,'与宗主签下供货契约');X.signContract(d.of);return []}},
      {l:'高价收购本宗灵药（-40 灵药，+'+Math.round(X.price(4,'herb')*40*1.3)+' 灵石）',need:{herb:40},f:function(){visitMem(f,'从本宗收走一批灵药');return [['player.res',{res:'herb',amt:-40}],['player.res',{res:'stone',amt:Math.round(X.price(4,'herb')*40*1.3)}],['faction.relation',{a:f,b:'P',delta:3}]]}})}
    else{ch.push({l:'设宴款待（-150 灵石，好感 +12）',need:{stone:150},f:function(){visitMem(f,'受到盛情款待');return [['player.res',{res:'stone',amt:-150}],['faction.relation',{a:f,b:'P',delta:12}]]}},
      {l:'论道切磋（2 名弟子修为精进，好感 +4）',f:function(){visitMem(f,'与本宗弟子论道');return [['disciple.xp',{n:2,pct:0.15}],['faction.relation',{a:f,b:'P',delta:4}]]}});
      if(rel>=45&&!al&&!war)ch.push({l:'缔结盟约',f:function(){visitMem(f,'歃血为盟');return [['faction.ally',{a:'P',b:f}]]}})}
    var A=window.__AI;if(A&&A.can&&A.can('npc'))ch.push(visitTalk(f,k,d.e));
    ch.push({l:'闭门谢客（好感 -6）',f:function(){visitMem(f,'吃了闭门羹');return [['faction.relation',{a:f,b:'P',delta:-6}]]}});
    var mood={provoke:'面色不善，带着一队'+(F.camp==='mo'?'魔修':'护卫')+'兴师问罪而来',aid:'风尘仆仆，为与'+(d.e!=null?FAC[d.e].name:'强敌')+'之战前来求援',marry:'携厚礼而来，欲与浮空仙门结为秦晋之好',
      trade:'带着账房先生前来，想谈一笔买卖',greet:rel>=45?'携礼而来，言辞亲厚':'亲临山门，似有所图'}[k];
    return {txt:F.title+F.leader+'（'+F.name+'，好感 '+rel+'）'+mood+'。'+visitText(f),data:d,ch:ch}}};
function visitDaily(force,kind,fid){var x=ensure();if(!force&&(day()<x.visit.next||W().evq.length>=3))return;x.visit.next=day()+ri(9,15);x.visit.n++;
  var c=W().fac.map(function(f,i){return i}).filter(function(i){return W().fac[i].alive&&!X.warOf('P',i)});if(!c.length)return;var f=fid!=null&&c.indexOf(fid)>=0?fid:pickOne(c);
  var k=kind&&VKIND[kind]?kind:visitKind(f),d={f:f,k:k};if(k==='aid'){d.e=visitFoe(f);if(d.e===null)d.k='greet'}X.queueEvent('x_visit',d)}

/* ================= 天道剧本（模板库：结构与奖惩由规则定义；云端天道可以选模板、换主角势力 / 地点、改写各幕文案，参数先经 scriptPropose 校验） =================
   文案里的 {F}{V}{R} 与动作参数里的 '$F'/'$V'/'$R' 在开幕时替换为本次的主角势力、对手势力与地点。 */
function powCheck(diff,bonus){var pp=X.playerPower()*(1+(bonus||0)),c=chance(pp,diff);return {ok:rnd()<c,ch:c}}
var SCRIPTS={
 blood:{n:'血煞魔劫',roles:{F:{camp:['mo'],d:2},V:{camp:['zheng'],d:0},R:{d:3}},stages:[
  {t:'🩸 血月当空',txt:'{R}上空血月三夜不落，{F}各地分坛齐齐闭门，似在酝酿大事。',ch:[
    {l:'联络{V}共御（{V}好感 +12）',fl:'ally',a:[['faction.relation',{a:'$V',b:'P',delta:12}]]},
    {l:'暗中备战（-200 灵石，守御 +10，20 日）',fl:'prep',need:{stone:200},a:[['player.res',{res:'stone',amt:-200}],['player.buff',{k:'def',amt:10,days:20}]]},
    {l:'静观其变',fl:'wait',a:[]}]},
  {t:'🔥 魔劫爆发',txt:'{F}倾巢而出，血河大阵笼罩{R}，{V}告急。',pre:[['faction.power',{f:'$F',pct:0.2}],['faction.declare_war',{a:'$F',b:'$V'}]],ch:[
    {l:'出兵援助{V}（向{F}宣战）',fl:'fight',a:[['faction.declare_war',{a:'P',b:'$F'}],['faction.relation',{a:'$V',b:'P',delta:12}]]},
    {l:'庇护逃难百姓（-80 灵药，善缘）',fl:'mercy',need:{herb:80},a:[['player.res',{res:'herb',amt:-80}],['player.karma',{delta:10}]]},
    {l:'趁乱扩张声势（声望 +40，恶业）',fl:'greed',a:[['player.res',{res:'rep',amt:40}],['player.karma',{delta:-8}]]}]},
  {t:'⚡ 血河决战',txt:'{F}首领亲率精锐，与{V}决战于{R}。',final:true,diff:function(c){return W().fac[c.F].pow*0.4},bonus:function(f){return (f.ally?0.15:0)+(f.prep?0.15:0)+(f.fight?0.2:0)},
   win:[['player.res',{res:'rep',amt:300}],['faction.power',{f:'$F',pct:-0.25}],['player.karma',{delta:6}]],lose:[['player.res',{res:'stone',amt:-400}],['disciple.injure',{n:2,days:3}]],
   wt:'血河大阵崩碎，魔劫平息，浮空仙门名动九州',lt:'{V}惨胜，浮空仙门元气受损'}]},
 star:{n:'天外陨星',roles:{F:{d:7},V:{d:3},R:{d:8}},stages:[
  {t:'☄️ 星落{R}',txt:'一颗赤红陨星坠入{R}荒原，星火三月不熄，传闻内藏上古星核。',ch:[
    {l:'派弟子抢先勘察（2 名弟子修为精进）',fl:'scout',a:[['disciple.xp',{n:2,pct:0.12}]]},
    {l:'向万宝商会买下消息（-250 灵石）',fl:'buy',need:{stone:250},a:[['player.res',{res:'stone',amt:-250}],['faction.relation',{a:6,b:'P',delta:6}]]},
    {l:'不予理会',fl:'skip',a:[]}]},
  {t:'⚔️ 群雄争宝',txt:'各派高手云集陨坑，{F}与{V}已大打出手。',pre:[['region.prosperity',{r:'$R',delta:-8}],['faction.relation',{a:'$F',b:'$V',delta:-15}]],ch:[
    {l:'调停双方，共分星砂（善缘，{F} +8）',fl:'peace',a:[['player.karma',{delta:6}],['faction.relation',{a:'$F',b:'P',delta:8}]]},
    {l:'坐收渔利（声望 +30）',fl:'opp',a:[['player.res',{res:'rep',amt:30}]]}]},
  {t:'🌟 星核认主',txt:'陨坑深处星核苏醒，择有缘者而栖。',final:true,diff:function(){return 60+S().level*15},bonus:function(f){return (f.scout?0.2:0)+(f.buy?0.15:0)+(f.peace?0.1:0)},
   win:[['player.buff',{k:'cult',amt:6,days:0}],['player.res',{res:'qi',amt:400}]],lose:[['player.res',{res:'qi',amt:150}]],
   wt:'星核认主浮空仙门，全宗修炼永久 +6%',lt:'星核遁入虚空，仅余星砂若干'}]},
 dynasty:{n:'大周国运',roles:{F:{camp:['fan'],d:5},V:{camp:['shang','san'],d:6},R:{d:1}},stages:[
  {t:'👑 天子病危',txt:'{F}之主卧病不起，太子年幼，宗室与权臣暗流涌动。',ch:[
    {l:'赠丹续命（-6 灵丹，{F} +15）',fl:'heal',need:{pill:6},a:[['player.res',{res:'pill',amt:-6}],['faction.relation',{a:'$F',b:'P',delta:15}]]},
    {l:'结交权臣（+200 灵石，恶业）',fl:'minister',a:[['player.res',{res:'stone',amt:200}],['player.karma',{delta:-6}]]},
    {l:'修士不问凡尘',fl:'none',a:[]}]},
  {t:'🗡️ 诸侯争立',txt:'天子驾崩，诸侯拥兵争立，{R}战火将起。',pre:[['region.prosperity',{r:'$R',delta:-12}],['region.price_shock',{r:'$R',good:'*',mul:1.4,days:8}]],ch:[
    {l:'扶持太子（{F} +12，{V} -6）',fl:'prince',a:[['faction.relation',{a:'$F',b:'P',delta:12}],['faction.relation',{a:'$V',b:'P',delta:-6}]]},
    {l:'支持{V}拥立的宗室（{V} +12，{F} -8）',fl:'merchant',a:[['faction.relation',{a:'$V',b:'P',delta:12}],['faction.relation',{a:'$F',b:'P',delta:-8}]]}]},
  {t:'🏯 新君登基',txt:'{R}尘埃落定，新君论功行赏。',final:true,diff:function(){return 40},bonus:function(f){return (f.heal?0.2:0)+(f.prince?0.2:0)+(f.merchant?0.1:0)},
   win:[['faction.tribute',{from:'$F',to:'P',amt:80,days:30}],['player.res',{res:'rep',amt:120}]],lose:[['faction.relation',{a:'$F',b:'P',delta:-10}]],
   wt:'新君感念扶立之功，{F}向浮空仙门岁贡灵石',lt:'新君猜忌修士，{F}与本宗疏远'}]},
 plague:{n:'瘟神过境',roles:{F:{camp:['zheng','fan','san','shang'],d:1},V:{d:7},R:{d:7}},stages:[
  {t:'🦠 疫起{R}',txt:'{R}突发瘟疫，村落十室九空，{F}的医修已束手无策。',pre:[['region.disaster',{r:'$R',kind:'plague'}]],ch:[
    {l:'送去灵药（-60 灵药，善缘，{F} +6）',fl:'med',need:{herb:60},a:[['player.res',{res:'herb',amt:-60}],['player.karma',{delta:6}],['faction.relation',{a:'$F',b:'P',delta:6}]]},
    {l:'封锁山门（守御 +5，10 日）',fl:'seal',a:[['player.buff',{k:'def',amt:5,days:10}]]},
    {l:'静观其变',fl:'wait',a:[]}]},
  {t:'☠️ 疫势蔓延',txt:'瘟气顺着商路蔓延，{V}也开始有人病倒。',ch:[
    {l:'派弟子随{F}医修救治（1 名弟子负伤，善缘）',fl:'help',a:[['disciple.injure',{n:1,days:2}],['player.karma',{delta:8}]]},
    {l:'高价售药（+300 灵石，恶业）',fl:'profit',a:[['player.res',{res:'stone',amt:300}],['player.karma',{delta:-8}]]}]},
  {t:'👹 瘟神现形',txt:'疫源处瘟神现出法身，唯有大修士方能将其驱散。',final:true,diff:function(){return 50+S().level*10},bonus:function(f){return (f.med?0.2:0)+(f.help?0.2:0)+(f.seal?0.1:0)},
   win:[['player.res',{res:'rep',amt:150}],['player.karma',{delta:6}],['region.prosperity',{r:'$R',delta:10}]],lose:[['disciple.injure',{n:2,days:3}]],
   wt:'瘟神伏诛，{R}百姓为浮空仙门立生祠',lt:'瘟神遁去，{R}元气大伤'}]},
 beast:{n:'万妖朝宗',roles:{F:{camp:['yao'],d:4},V:{camp:['zheng','fan','san','shang'],d:1},R:{d:7}},stages:[
  {t:'🌕 妖星临世',txt:'妖星现于南天，{F}群妖躁动，似要朝拜新主。',ch:[
    {l:'加固护山大阵（-200 灵气，守御 +12，20 日）',fl:'guard',need:{qi:200},a:[['player.res',{res:'qi',amt:-200}],['player.buff',{k:'def',amt:12,days:20}]]},
    {l:'遣使安抚{F}（-150 灵石，{F} +10）',fl:'calm',need:{stone:150},a:[['player.res',{res:'stone',amt:-150}],['faction.relation',{a:'$F',b:'P',delta:10}]]},
    {l:'静观其变',fl:'wait',a:[]}]},
  {t:'🐺 兽潮南下',txt:'{F}驱万兽南下，{R}首当其冲，{V}遣使求援。',pre:[['faction.power',{f:'$F',pct:0.15}],['region.disaster',{r:'$R',kind:'beast'}]],ch:[
    {l:'驰援{R}（-100 灵药，善缘，{V} +8）',fl:'aid',need:{herb:100},a:[['player.res',{res:'herb',amt:-100}],['player.karma',{delta:6}],['faction.relation',{a:'$V',b:'P',delta:8}]]},
    {l:'趁机收服妖兽（声望 +30）',fl:'tame',a:[['player.res',{res:'rep',amt:30}]]}]},
  {t:'🐲 妖皇亲征',txt:'{F}之主亲临阵前，万妖齐啸。',final:true,diff:function(c){return W().fac[c.F].pow*0.4},bonus:function(f){return (f.guard?0.2:0)+(f.calm?0.15:0)+(f.aid?0.15:0)},
   win:[['player.res',{res:'rep',amt:250}],['faction.power',{f:'$F',pct:-0.2}]],lose:[['player.res',{res:'stone',amt:-350}],['disciple.injure',{n:2,days:3}]],
   wt:'妖皇败走，浮空仙门威震南疆',lt:'兽潮退去，浮空仙门损失惨重'}]}};
X.SCRIPTS=SCRIPTS;
function scCast(id){var x=ensure(),R=SCRIPTS[id].roles,c=x.sc.cast&&x.sc.id===id?x.sc.cast:null;return {F:c?c.F:R.F.d,V:c?c.V:R.V.d,R:c?c.R:R.R.d}}
function fillT(s,c){return String(s||'').replace(/\{F\}/g,FAC[c.F].name).replace(/\{V\}/g,FAC[c.V].name).replace(/\{R\}/g,REG[c.R].name)}
function fillA(list,c){return (list||[]).map(function(a){var p={};for(var k in a[1]){var v=a[1][k];p[k]=v==='$F'?c.F:v==='$V'?c.V:v==='$R'?c.R:v}return [a[0],p]})}
function stTxt(id,i,c){var x=ensure(),t=x.sc.id===id&&x.sc.txt&&x.sc.txt[i];return t?t:fillT(SCRIPTS[id].stages[i].txt,c)}
EVENTS.x_script={k:'zhong',t:'📜 天道剧本',sys:true,w:function(){return 0},
  b:function(d){var sc=SCRIPTS[d.id],st=sc&&sc.stages[d.stage];if(!st)return {txt:'天机已散。',data:d,ch:[{l:'知道了',a:[]}]};var x=ensure(),c=scCast(d.id);
    if(st.final){var cc=powCheck(st.diff(c),st.bonus(x.sc.flags));return {txt:'【'+sc.n+'·终章】'+stTxt(d.id,d.stage,c),data:d,ch:[
      {l:'倾全宗之力（胜算约 '+Math.round(cc.ch*100)+'%）',f:function(){scriptEnd(d.id,cc.ok);return fillA(cc.ok?st.win:st.lose,c)},res:function(){return fillT(cc.ok?st.wt:st.lt,c)}},
      {l:'避其锋芒（不战，剧本落幕）',f:function(){scriptEnd(d.id,false);return []},res:function(){return '浮空仙门置身事外'}}]}}
    return {txt:'【'+sc.n+'·第 '+(d.stage+1)+' 幕】'+stTxt(d.id,d.stage,c),data:d,ch:st.ch.map(function(o){return {l:fillT(o.l,c),need:o.need||null,f:function(){x.sc.flags[o.fl]=1;scriptNext();return fillA(o.a,c)}}})}}};
function scriptNext(){var x=ensure();x.sc.stage++;x.sc.next=day()+ri(18,28)}
function scriptEnd(id,win){var x=ensure(),c=scCast(id);x.sc.done.push(id);x.sc.id='';x.sc.stage=0;x.sc.flags={};x.sc.cast=null;x.sc.txt=null;x.sc.src='';x.sc.next=day()+ri(35,50);if(win)x.ach['sc_'+id]=day();
  X.chron('📜 天道剧本「'+SCRIPTS[id].n+'」落幕'+(win?'，浮空仙门得偿所愿':'')+'。','tiandao')}
function scriptStart(id,cast,txt,src){var x=ensure();x.sc.id=id;x.sc.stage=0;x.sc.flags={};x.sc.cast=cast;x.sc.txt=txt||null;x.sc.src=src||'rules';
  X.chron('📜 天机示警：「'+SCRIPTS[id].n+'」将起'+(src==='llm'?'（'+FAC[cast.F].name+'为主角）':'')+'。','tiandao')}
function scriptDaily(){var x=ensure();if(day()<x.sc.next||W().evq.some(function(e){return e.id==='x_script'}))return;
  if(!x.sc.id){var left=Object.keys(SCRIPTS).filter(function(k){return x.sc.done.indexOf(k)<0});if(!left.length){x.sc.done=[];left=Object.keys(SCRIPTS)}
    var id=pickOne(left);scriptStart(id,scCast(id),null,'rules')}
  var sc=SCRIPTS[x.sc.id];if(!sc){x.sc.id='';return}var st=sc.stages[x.sc.stage];if(!st){scriptEnd(x.sc.id,false);return}var c=scCast(x.sc.id);
  if(st.pre)X.runActs(fillA(st.pre,c),'rules');x.sc.next=day()+999;/* 等玩家做出选择后再排下一幕 */
  X.queueEvent('x_script',{id:x.sc.id,stage:x.sc.stage});scriptOmen(sc.n,fillT(st.t,c))}
/* 云端天道的剧本提案：只接受模板编号、角色与地点、各幕改写文案；结构、胜算与奖惩一律由模板决定。任一参数越界则整份提案拒绝 */
var SC_TXT_MAX=60;
function roleOk(rule,f){return typeof f==='number'&&f===Math.floor(f)&&!!FAC[f]&&W().fac[f].alive&&(!rule.camp||rule.camp.indexOf(FAC[f].camp)>=0)}
function scriptPropose(p,src){var x=ensure();if(!p||typeof p!=='object'||Array.isArray(p))return {err:'剧本提案格式无效'};
  if(x.sc.id)return {err:'已有剧本「'+SCRIPTS[x.sc.id].n+'」在演，不接受新剧本'};
  var id=String(p.id||'');if(!SCRIPTS.hasOwnProperty(id))return {err:'剧本模板不存在：'+id.slice(0,20)};var T=SCRIPTS[id],R=T.roles;
  var c={F:p.F!=null?p.F:R.F.d,V:p.V!=null?p.V:R.V.d,R:p.R!=null?p.R:R.R.d};
  if(!roleOk(R.F,c.F))return {err:'主角势力不合模板：'+String(p.F).slice(0,10)};if(!roleOk(R.V,c.V)||c.V===c.F)return {err:'对手势力不合模板：'+String(p.V).slice(0,10)};
  if(typeof c.R!=='number'||c.R!==Math.floor(c.R)||c.R<0||c.R>8||REG[c.R].home)return {err:'剧本地点无效（不能是本宗所在）'};
  var txt=null;if(p.txt!=null){if(!Array.isArray(p.txt)||p.txt.length>T.stages.length)return {err:'改写文案条数不对'};
    var A=window.__AI;for(var i=0;i<p.txt.length;i++){var s=p.txt[i];if(s==null||s==='')continue;if(typeof s!=='string')return {err:'改写文案必须是文字'};
      if(s.length>SC_TXT_MAX)return {err:'第 '+(i+1)+' 幕文案超过 '+SC_TXT_MAX+' 字'};if(/[\[\]{}<>]/.test(s)||(A&&A.isInjection&&A.isInjection(s)))return {err:'第 '+(i+1)+' 幕文案夹带格式或指令'}}
    txt=p.txt.map(function(s){return typeof s==='string'&&s.trim()?s.trim():null})}
  scriptStart(id,c,txt,src||'llm');x.sc.next=Math.min(x.sc.next,day()+1);return {ok:true,txt:'天道择定剧本「'+T.n+'」：'+FAC[c.F].name+'为主角，'+FAC[c.V].name+'为对手，起于'+REG[c.R].name}}
/* 给云端天道看的模板库（只读说明） */
function scriptCatalog(){return Object.keys(SCRIPTS).map(function(k){var R=SCRIPTS[k].roles,cp=function(r){return r.camp?r.camp.map(function(c){return X.CAMP[c]}).join('/'):'任意'};
  return k+'「'+SCRIPTS[k].n+'」'+SCRIPTS[k].stages.length+'幕，F='+cp(R.F)+'（默认'+R.F.d+'），V='+cp(R.V)+'（默认'+R.V.d+'），R 默认'+R.R.d}).join('\n')}
/* 云端天道（若已启用）为剧本添一句谶语：只写编年史，经 chronicle.write 白名单（≤60 字、去尖括号） */
function scriptOmen(n,t){var A=window.__AI;if(!A||!A.can||!A.can('td'))return;
  A.chat([{role:'system',content:'#task=omen\n你是修仙游戏的天道史官。为剧情幕「'+n+'·'+t.replace(/^\S+\s/,'')+'」写一句不超过24字的半文半白谶语。只输出谶语本身，不要解释、引号或格式。'},{role:'user',content:'写谶语'}],{maxTokens:60,temp:0.9})
    .then(function(r){var s=String(r.text||'').replace(/[\r\n"“”]/g,'').trim().slice(0,30);if(s&&!/[\[\]{}<>]/.test(s)&&!(A.isInjection&&A.isInjection(s)))X.act('chronicle.write',{text:'天机：'+s},'llm')},function(){})}

/* ================= 多层秘境远征（回合制：每层一次遭遇，力战 / 智取 / 绕行 / 撤退） ================= */
var ENC={beast:{n:'妖兽巢穴',ic:'🐺',fight:1,wit:-0.05,loot:{herb:14,stone:40}},array:{n:'上古阵法',ic:'🔯',fight:0.9,wit:0.15,loot:{qi:60,stone:30}},
  vault:{n:'前人宝库',ic:'💰',fight:1,wit:0.15,loot:{stone:90,pill:1}},rival:{n:'他派探子',ic:'🥷',fight:1,wit:0,loot:{stone:60,rep:6}},spring:{n:'灵泉洞天',ic:'⛲',fight:1.2,wit:0.1,loot:{qi:80,herb:10}}};
var BOSS={n:'秘境守护者',ic:'🐉',fight:1,wit:0,loot:{stone:260,pill:4,qi:150,rep:30}};
var EXP_MAX=5;
function expDiff(f){return 12+f*14}
function expParty(){var e=ensure().exp;return e?e.party.map(dBySeed).filter(Boolean):[]}
function expPow(){return expParty().reduce(function(a,d){return a+dPow(d)},0)}
function expEnc(){var e=ensure().exp,r=srand(e.seed+e.floor*31),ks=Object.keys(ENC);return e.floor===EXP_MAX?'boss':ks[Math.floor(r()*ks.length)]}
function expStart(seeds){var x=ensure();if(x.exp)return {err:'已有远征队在秘境中'};
  var ds=(seeds||[]).map(dBySeed).filter(function(d){return d&&!d.away&&!(d.secl>0)}).slice(0,3);if(!ds.length)return {err:'请至少选择一名在宗、未闭关的弟子'};
  if(S().res.stone<60)return {err:'需要 60 灵石作为路资'};X.act('player.res',{res:'stone',amt:-60},'player');
  ds.forEach(function(d){d.away=true;d.job='away';if(d.mesh)d.mesh.visible=false});
  x.exp={party:ds.map(function(d){return d.seed}),floor:1,hp:100,loot:{stone:0,herb:0,pill:0,qi:0,rep:0},log:[],seed:day()*7+x.expN*13+1,start:day()};x.expN++;
  return {ok:true}}
function expState(){var e=ensure().exp;if(!e)return null;var k=expEnc(),E=k==='boss'?BOSS:ENC[k],pp=expPow(),df=expDiff(e.floor)*(k==='boss'?1.4:1);
  return {floor:e.floor,max:EXP_MAX,hp:e.hp,loot:Object.assign({},e.loot),log:e.log.slice(-6),enc:{k:k,n:E.n,ic:E.ic},party:expParty().map(function(d){return d.name}),
    pFight:Math.round(chance(pp*E.fight,df)*100),pWit:Math.round(clamp(chance(pp,df)+E.wit,0.05,0.95)*100),hard:ensure().hard}}
function expChoose(mode){var x=ensure(),e=x.exp;if(!e)return {err:'没有进行中的远征'};
  if(mode==='retreat')return expReturn(false);
  var st=expState(),E=st.enc.k==='boss'?BOSS:ENC[st.enc.k],txt;
  if(mode==='skip'&&st.enc.k!=='boss'){e.hp=Math.max(0,e.hp-5);txt='第 '+e.floor+' 层绕开'+st.enc.n+'（体力 -5）'}
  else{var wit=mode==='wit',p=(wit?st.pWit:st.pFight)/100,win=rnd()<p,mul=(wit?0.7:1)*(1+e.floor*0.25);
    if(win){for(var r in E.loot)e.loot[r]=(e.loot[r]||0)+Math.round(E.loot[r]*mul);txt='第 '+e.floor+' 层'+(wit?'智取':'力战')+st.enc.n+'得手'}
    else{var dmg=18+e.floor*6;e.hp=Math.max(0,e.hp-dmg);txt='第 '+e.floor+' 层'+st.enc.n+'失利（体力 -'+dmg+'）'}
    if(st.enc.k==='boss'&&win){e.log.push(txt);return expReturn(false,true)}}
  e.log.push(txt);if(e.log.length>12)e.log.shift();
  if(e.hp<=0)return expReturn(true);
  if(e.floor<EXP_MAX)e.floor++;
  return {ok:true,txt:txt}}
function expReturn(defeated,cleared){var x=ensure(),e=x.exp;if(!e)return {err:'没有进行中的远征'};var party=expParty(),out=[],fell='';
  if(defeated){for(var r in e.loot)e.loot[r]=Math.floor(e.loot[r]/2);
    party.forEach(function(d){X.act('disciple.wound',{s:d.seed,days:2},'event')});
    if(x.hard&&e.floor>=3&&party.length&&rnd()<0.35){var v=pickOne(party);if(X.act('disciple.fall',{s:v.seed},'event').ok)fell=v.name}}
  party.forEach(function(d){if(S().disciples.indexOf(d)<0)return;d.away=false;if(!(d.secl>0))d.job='idle';if(d.mesh)d.mesh.visible=true;
    var need=G().XP_NEED[d.realm]||1;d.xp=Math.min(need,d.xp+need*0.05*e.floor);addHist(d,'秘境远征至第 '+e.floor+' 层'+(cleared?'，斩杀守护者':defeated?'，负伤而归':''))});
  ['stone','herb','pill','qi','rep'].forEach(function(r){if(e.loot[r]>0){var q=X.act('player.res',{res:r,amt:e.loot[r]},'event');if(q.ok)out.push(q.txt)}});
  x.expBest=Math.max(x.expBest,cleared?EXP_MAX+1:e.floor);
  X.chron('🌀 秘境远征队'+(cleared?'斩杀秘境守护者，满载而归':defeated?'力竭败退于第 '+e.floor+' 层':'自第 '+e.floor+' 层撤回')+(fell?'，'+fell+'不幸陨落':'')+'。','ev');
  x.exp=null;return {ok:true,done:true,cleared:!!cleared,txt:(cleared?'🐉 斩杀守护者！':defeated?'💥 远征队力竭败退。':'🏃 远征队撤回。')+(out.length?' 收获：'+out.join('，'):' 一无所获')+(fell?'；'+fell+'陨落':'')}}
/* 读档后恢复远征队的离宗状态；队员已不在宗门则剔除 */
function expKeep(){var x=ensure(),e=x.exp;if(!e)return;e.party=e.party.filter(function(s){return !!dBySeed(s)});if(!e.party.length){x.exp=null;return}
  expParty().forEach(function(d){if(!d.away){d.away=true;d.job='away';if(d.mesh)d.mesh.visible=false}})}

/* ================= 成就 ================= */
function nAlly(){return W().treaties.filter(function(t){return t.t==='ally'&&(t.a==='P'||t.b==='P')}).length}
function hasDaolv(){var p=ensure().prof;return Object.keys(p).some(function(k){var b=p[k].b||{};return Object.keys(b).some(function(q){return b[q].k==='daolv'})})}
var ACH=[
 ['d100','百日立派','宗门存续 100 天',function(){return day()>=100}],['d365','一岁春秋','宗门存续 365 天',function(){return day()>=365}],
 ['lv3','宗门三阶','宗门升至 3 级',function(){return S().level>=3}],['lv5','仙门鼎盛','宗门升至 5 级',function(){return S().level>=5}],
 ['d10','人丁兴旺','门下弟子达到 10 人',function(){return S().disciples.length>=10}],['jindan','金丹真人','有弟子修成金丹',function(){return S().disciples.some(function(d){return d.realm>=2})}],
 ['land2','开疆拓土','拥有 2 块领地',function(){return X.regionsOf('P').length>=2}],['land4','雄踞一方','拥有 4 块领地',function(){return X.regionsOf('P').length>=4}],
 ['branch','分舵初立','开设第一座分舵',function(){return Object.keys(ensure().br).length>=1}],['vassal','万邦来朝','收服一个附庸势力',function(){return Object.keys(ensure().vas).length>=1}],
 ['champ','论剑魁首','宗门大比夺魁',function(){return ensure().tour.champ>=1}],['exp3','秘境探幽','远征抵达第 3 层',function(){return ensure().expBest>=3}],
 ['exp_clear','斩龙而归','斩杀秘境守护者',function(){return ensure().expBest>EXP_MAX}],['good','善名远播','善缘达到 50',function(){return W().karma>=50}],
 ['evil','魔名在外','恶业达到 50',function(){return W().karma<=-50}],['ally2','合纵连横','同时拥有 2 个盟友',function(){return nAlly()>=2}],
 ['script','天命所归','赢得一部天道剧本',function(){return Object.keys(ensure().ach).some(function(k){return k.indexOf('sc_')===0})}],
 ['bond','道侣同心','弟子之间结为道侣',hasDaolv]];
function achDaily(){var x=ensure();ACH.forEach(function(a){if(x.ach[a[0]])return;var ok=false;try{ok=a[3]()}catch(e){}
  if(ok){x.ach[a[0]]=day();X.act('player.res',{res:'rep',amt:15},'rules');toast('🎖️ 成就达成：'+a[1]+'（声望 +15）');X.chron('🎖️ 成就「'+a[1]+'」。','w')}})}
function achList(){var x=ensure();return ACH.map(function(a){return {id:a[0],n:a[1],d:a[2],at:x.ach[a[0]]||0}})}

/* ================= 主循环挂钩 ================= */
var _wt=X.worldTick;
X.worldTick=function(){_wt();var x=ensure();if(!x)return;expKeep();var d=day();if(d===x.lastDay)return;x.lastDay=d;
  [branchDaily,bondsDaily,tourneyDaily,visitDaily,scriptDaily,achDaily].forEach(function(f){try{f()}catch(e){console.warn('[九州霸业]',e&&e.message)}})};
/* 事件图鉴：记录见过的事件 */
var _re=X.resolveEvent;X.resolveEvent=function(uid,ci){var ev=W().evq.filter(function(e){return e.uid===uid})[0],r=_re(uid,ci);if(r&&r.ok&&ev){var x=ensure();x.seen[ev.id]=(x.seen[ev.id]|0)+1}return r};
if(window.__XW)window.__XW.resolveEvent=X.resolveEvent;

/* ================= 大地图：行军、围城、分舵、附庸旗、地标与灵脉 ================= */
var MAP={armies:{},siege:{},branch:{},flags:{}};
function geoMerge(parts){/* 合并为单个带顶点色的几何体：parts=[[geometry,color,matrix]]，整组 1 次绘制 */
  var P=[],C=[];parts.forEach(function(q){var g=q[0].index?q[0].toNonIndexed():q[0].clone();if(q[2])g.applyMatrix4(q[2]);var a=g.attributes.position,c=new THREE.Color(q[1]);
    for(var i=0;i<a.count;i++){P.push(a.getX(i),a.getY(i),a.getZ(i));C.push(c.r,c.g,c.b)}g.dispose();q[0].dispose()});
  var out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(P,3));out.setAttribute('color',new THREE.Float32BufferAttribute(C,3));out.computeVertexNormals();return out}
function M4(x,y,z,s,ry,rx,rz){var m=new THREE.Matrix4();m.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new THREE.Vector3(s,s,s));return m}
function landmarks(scene){var L=[],B=THREE,i,p;
  function at(r,dx,dz){return {x:REG[r].x+dx,z:REG[r].z+dz}}
  p=at(0,-8,-6);/* 雍州 剑峰 */L.push([new B.ConeGeometry(2.2,22,5),0xb9c4cc,M4(p.x,13,p.z,1)],[new B.BoxGeometry(7,0.8,0.8),0xd9c27a,M4(p.x,20,p.z,1)],[new B.CylinderGeometry(0.5,0.5,5,6),0x6b4a2a,M4(p.x,24,p.z,1)]);
  p=at(1,-7,6);/* 冀州 皇城 */for(i=0;i<3;i++)L.push([new B.BoxGeometry(9-i*2.6,2,7-i*2),0xc2463a,M4(p.x,3+i*2.6,p.z,1)],[new B.ConeGeometry((9-i*2.6)*0.78,1.6,4),0xe0b84a,M4(p.x,4.8+i*2.6,p.z,1,Math.PI/4)]);
  p=at(2,7,-6);/* 青州 九尾灵树 */L.push([new B.CylinderGeometry(0.9,1.4,10,7),0x6b4a32,M4(p.x,7,p.z,1)]);for(i=0;i<9;i++){var a=i/9*6.28;L.push([new B.SphereGeometry(2.4,7,5),i%2?0xffb35c:0xff8f3a,M4(p.x+Math.cos(a)*3,12+Math.sin(i)*1.2,p.z+Math.sin(a)*3,1)])}
  p=at(3,6,7);/* 梁州 血祭坛 */L.push([new B.CylinderGeometry(5,6,2,8),0x3a2226,M4(p.x,3,p.z,1)],[new B.CylinderGeometry(3,4,2,8),0x5a2a2e,M4(p.x,5,p.z,1)],[new B.OctahedronGeometry(2),0xe0554b,M4(p.x,9,p.z,1)]);
  p=at(5,-7,-6);/* 徐州 金塔 */for(i=0;i<5;i++)L.push([new B.CylinderGeometry(3-i*0.45,3.2-i*0.45,2.2,8),0xe8c36a,M4(p.x,3+i*2.6,p.z,1)],[new B.ConeGeometry(3.6-i*0.45,0.9,8),0x8a3b2a,M4(p.x,4.4+i*2.6,p.z,1)]);
  p=at(6,7,-5);/* 荆州 兽骨山 */L.push([new B.ConeGeometry(5,12,6),0x6a5a48,M4(p.x,8,p.z,1)]);[-1,1].forEach(function(s){L.push([new B.ConeGeometry(0.8,9,5),0xeae2cf,M4(p.x+s*4,10,p.z,1,0,0,s*0.6)])});
  p=at(7,-6,-7);/* 扬州 莲池 */L.push([new B.CylinderGeometry(6,6,0.6,16),0x5fb0c8,M4(p.x,2.4,p.z,1)]);for(i=0;i<6;i++){var b=i/6*6.28;L.push([new B.ConeGeometry(1.2,1.6,6),0xf6a6d0,M4(p.x+Math.cos(b)*3.6,3.4,p.z+Math.sin(b)*3.6,1)])}
  p=at(8,-6,7);/* 兖州 陨星坑 */L.push([new B.TorusGeometry(4.5,1.2,6,14),0x5a4a40,M4(p.x,2.6,p.z,1,0,Math.PI/2)],[new B.DodecahedronGeometry(2),0xff6a3a,M4(p.x,4,p.z,1)]);
  var mesh=new THREE.Mesh(geoMerge(L),new THREE.MeshLambertMaterial({vertexColors:true}));mesh.name='landmarks';scene.add(mesh);
  /* 灵脉：连接相邻州的发光弧线（1 次绘制） */
  var V=[],pairs=[[0,1],[1,2],[0,3],[3,4],[4,5],[2,5],[3,6],[4,7],[5,8],[6,7],[7,8],[1,4]];
  pairs.forEach(function(q){var A=REG[q[0]],Bq=REG[q[1]];function pt(t){return [A.x+(Bq.x-A.x)*t,2.6+Math.sin(t*Math.PI)*7,A.z+(Bq.z-A.z)*t]}
    for(var s=0;s<12;s++){var u=pt(s/12),v=pt((s+1)/12);V.push(u[0],u[1],u[2],v[0],v[1],v[2])}});
  var lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(V,3));
  MAP.ley=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0x8ff0ff,transparent:true,opacity:0.45}));MAP.ley.name='leylines';scene.add(MAP.ley);
  /* 高空薄云层：与原有云海形成上下两层 */
  var cc=document.createElement('canvas');cc.width=cc.height=128;var g=cc.getContext('2d');
  for(var c=0;c<40;c++){var x=Math.random()*128,y=Math.random()*128,r=6+Math.random()*18,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
  var ct=new THREE.CanvasTexture(cc);ct.wrapS=ct.wrapT=THREE.RepeatWrapping;ct.repeat.set(3,3);
  MAP.hi=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshBasicMaterial({map:ct,transparent:true,opacity:0.35,depthWrite:false}));MAP.hi.rotation.x=-Math.PI/2;MAP.hi.position.y=46;MAP.hi.renderOrder=2;scene.add(MAP.hi)}
/* 行军与附庸旗：所有军队与旗帜共用 3 个 InstancedMesh（士兵、旗杆、旗面，按实例上色），围城环共用 1 个，分舵合并为 1 个网格。
   v6.9.0 每支军队 5 次绘制、每个分舵 2~7 次；v6.9.1 起这部分固定最多 5 次。 */
var ARMY_CAP=24,UNITS=[],INST=null,_m=new THREE.Matrix4(),_m2=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
var LOC_BODY=[0,1,2].map(function(i){return new THREE.Matrix4().makeTranslation((i-1)*1.8,1.3,(i%2)*1.2)}),LOC_POLE=new THREE.Matrix4().makeTranslation(0,3,-1);
function inst(scene){if(INST)return INST;
  function im(geo,mat,n){var m=new THREE.InstancedMesh(geo,mat,n);m.count=0;m.visible=false;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0,_c.set(0xffffff));m.instanceColor.setUsage(THREE.DynamicDrawUsage);scene.add(m);return m}
  INST={body:im(new THREE.ConeGeometry(0.9,2.6,5),new THREE.MeshLambertMaterial({color:0xffffff}),ARMY_CAP*3),
    pole:im(new THREE.CylinderGeometry(0.15,0.15,6,4),new THREE.MeshLambertMaterial({color:0xffffff}),ARMY_CAP),
    flag:im(new THREE.PlaneGeometry(2.6,1.6),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}),ARMY_CAP),
    ring:im(new THREE.TorusGeometry(25,0.7,6,48),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.7,depthWrite:false}),12),
    branch:null};
  INST.body.name='armies';INST.ring.name='siegeRings';return INST}
/* 一个逻辑单位：位置、朝向、缩放、旗面摆动角。MAP.armies / MAP.flags 里存的就是它（保留 .g 以兼容旧接口：.g.position/.g.rotation/.g.scale） */
function armyMesh(col){var u={col:col,g:{position:new THREE.Vector3(),rotation:{y:0},scale:new THREE.Vector3(1,1,1),userData:{flag:{rotation:{y:0}}}}};UNITS.push(u);return u}
function dropUnit(u){var i=UNITS.indexOf(u);if(i>=0)UNITS.splice(i,1)}
function writeUnits(){if(!INST)return;var n=Math.min(UNITS.length,ARMY_CAP),bi=0;
  for(var i=0;i<n;i++){var u=UNITS[i],g=u.g;_m.compose(g.position,_q.setFromEuler(_e.set(0,g.rotation.y,0)),g.scale);_c.set(u.col);
    for(var k=0;k<3;k++){INST.body.setMatrixAt(bi,_m2.multiplyMatrices(_m,LOC_BODY[k]));INST.body.setColorAt(bi,_c);bi++}
    INST.pole.setMatrixAt(i,_m2.multiplyMatrices(_m,LOC_POLE));INST.pole.setColorAt(i,_c.set(0x5a3a22));
    _m2.compose(_v.set(1.3,5.2,-1),_q.setFromEuler(_e.set(0,g.userData.flag.rotation.y,0)),_s.set(1,1,1));INST.flag.setMatrixAt(i,_m2.premultiply(_m));INST.flag.setColorAt(i,_c.set(u.col))}
  [['body',bi],['pole',n],['flag',n]].forEach(function(p){var m=INST[p[0]];m.count=p[1];m.visible=p[1]>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true})}
function facCol(f){return f==='P'?0xffd86b:new THREE.Color(FAC[f].col).getHex()}
function branchGeo(){var x=ensure(),L=[];Object.keys(x.br).forEach(function(r){var b=x.br[r],ox=REG[r].x+9,oz=REG[r].z+9;
    for(var k=0;k<b.lvl;k++){var s=1-k*0.25;L.push([new THREE.BoxGeometry(5*s,2.2,4*s),0xf3efe4,M4(ox,3+k*3,oz,1)],[new THREE.ConeGeometry(4.4*s,1.8,4),0x2f5a5a,M4(ox,5+k*3,oz,1,Math.PI/4)])}
    L.push([new THREE.SphereGeometry(0.7,8,6),0xffd86b,M4(ox,6.4+(b.lvl-1)*3,oz,1)])});return L.length?geoMerge(L):null}
function mapSync(scene){var w=W(),x=ensure();if(!w||!x)return;var seen={},I=inst(scene);
  /* 行军：每场战争一支军队，从进攻方领地开向防守方的前线领地 */
  w.wars.forEach(function(wr){var key=wr.a+'|'+wr.b;seen[key]=1;if(MAP.armies[key])return;
    var tgt=wr.b==='P'?4:(X.regionsOf(wr.b).filter(function(r){return !REG[r.id].home})[0]||{id:homeOf(wr.b)}).id;
    var A=armyMesh(facCol(wr.a));A.from=homeOf(wr.a);A.to=tgt;A.ph=Math.random()*6;MAP.armies[key]=A});
  Object.keys(MAP.armies).forEach(function(k){if(!seen[k]){dropUnit(MAP.armies[k]);delete MAP.armies[k]}});
  /* 围城环：交战中的区域（共用一个实例化网格） */
  var rc=0;w.regions.forEach(function(R,i){if(R.war&&!REG[i].home&&rc<12){MAP.siege[i]=1;I.ring.setMatrixAt(rc,M4(REG[i].x,3.2,REG[i].z,1,0,Math.PI/2));I.ring.setColorAt(rc,_c.set(0xff4433));rc++}else delete MAP.siege[i]});
  I.ring.count=rc;I.ring.visible=rc>0;I.ring.instanceMatrix.needsUpdate=true;I.ring.instanceColor.needsUpdate=true;
  /* 分舵：己方领地上的楼阁，等级越高层数越多；全部分舵合成一个网格，等级或数量变化时重建 */
  var sig=Object.keys(x.br).sort().map(function(r){return r+':'+x.br[r].lvl}).join(',');
  if(sig!==MAP.brSig){MAP.brSig=sig;if(I.branch){scene.remove(I.branch);I.branch.geometry.dispose()}I.branch=null;
    var bg=branchGeo();if(bg){I.branch=new THREE.Mesh(bg,new THREE.MeshLambertMaterial({vertexColors:true}));I.branch.name='branches';scene.add(I.branch)}
    Object.keys(MAP.branch).forEach(function(r){if(!x.br[r])delete MAP.branch[r]});Object.keys(x.br).forEach(function(r){MAP.branch[r]={userData:{lvl:x.br[r].lvl}}})}
  /* 附庸旗：金色军旗插在附庸势力的本部 */
  Object.keys(MAP.flags).forEach(function(f){if(!x.vas[f]){dropUnit(MAP.flags[f]);delete MAP.flags[f]}});
  Object.keys(x.vas).forEach(function(f){if(MAP.flags[f])return;var u=armyMesh(0xffd86b),r=homeOf(+f);u.g.scale.set(1.3,1.3,1.3);u.g.position.set(REG[r].x-9,2,REG[r].z+8);u.flagOnly=1;MAP.flags[f]=u});
  writeUnits()}
function mapAnim(dt,time){Object.keys(MAP.armies).forEach(function(k){var A=MAP.armies[k],a=REG[A.from],b=REG[A.to],t=0.35+0.3*(0.5+0.5*Math.sin(time*0.35+A.ph));
    A.g.position.set(a.x+(b.x-a.x)*t,3+Math.abs(Math.sin(time*3+A.ph))*0.4,a.z+(b.z-a.z)*t);A.g.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);A.g.userData.flag.rotation.y=Math.sin(time*4+A.ph)*0.3});
  Object.keys(MAP.flags).forEach(function(f){MAP.flags[f].g.userData.flag.rotation.y=Math.sin(time*3)*0.3});
  if(INST&&INST.ring.visible){var k=1+Math.sin(time*3)*0.04;INST.ring.material.opacity=0.45+Math.sin(time*3)*0.25;INST.ring.scale.set(1,1,1)}
  if(MAP.ley)MAP.ley.material.opacity=0.3+Math.sin(time*1.5)*0.15;if(MAP.hi)MAP.hi.material.map.offset.y=(time*0.006)%1;
  if(UNITS.length)writeUnits()}
if(X.mapHooks){X.mapHooks.build.push(landmarks);X.mapHooks.sync.push(mapSync);X.mapHooks.anim.push(mapAnim)}

/* ================= 对外接口（UI 与测试） ================= */
var SIEGE_COST=80;
X.EXT={ensure:ensure,regionInfo:regionInfo,regions:function(){return REG.map(function(R,i){return regionInfo(i)})},
  occupy:function(r){return X.act('region.occupy',{r:r},'player')},
  siege:function(r){if(S().res.stone<SIEGE_COST)return {ok:false,err:'攻势需要 '+SIEGE_COST+' 灵石军资'};var q=X.act('war.siege',{r:r},'player');if(q.ok)X.act('player.res',{res:'stone',amt:-SIEGE_COST},'player');return q},
  declare:function(f){return X.act('faction.declare_war',{a:'P',b:f},'player')},
  buildBranch:function(r){return X.act('branch.build',{r:r},'player')},upBranch:function(r){return X.act('branch.upgrade',{r:r},'player')},
  vassal:function(f){return X.act('faction.vassal',{f:f},'player')},canVassal:function(f){return !!W().fac[f]&&ACTIONS['faction.vassal'].ok({f:f})},
  setProtect:function(on){ensure().protect=!!on},setHard:function(on){ensure().hard=!!on},
  profile:profileView,achList:achList,
  tour:function(){var x=ensure();return {next:x.tour.next,n:x.tour.n,rank:x.tour.rank.slice(),champ:x.tour.champ,last:x.tour.last,open:x.tour.open}},
  tourNow:function(){ensure().tour.next=day();tourneyDaily()},visitNow:function(k,f){ensure().visit.next=day();visitDaily(true,k,f)},scriptPropose:scriptPropose,scriptCatalog:scriptCatalog,scriptIdle:function(){return !ensure().sc.id},scriptNow:function(){ensure().sc.next=day();scriptDaily()},
  script:function(){var x=ensure();return {id:x.sc.id,name:x.sc.id?SCRIPTS[x.sc.id].n:'',stage:x.sc.stage,next:x.sc.next,done:x.sc.done.slice(),cast:x.sc.id?scCast(x.sc.id):null,txt:x.sc.txt||null,src:x.sc.src||''}},
  expStart:expStart,expState:expState,expChoose:expChoose,expRetreat:function(){return expReturn(false)},
  seen:function(){return Object.assign({},ensure().seen)},_p:{profile:profile,addHist:addHist,dKey:dKey,dBySeed:dBySeed,pScore:pScore,dPow:dPow,BOND:BOND,chance:chance,homeOf:homeOf},daily:function(){ensure().lastDay=-1;X.worldTick()},map:MAP,BR_COST:BR_COST,SIEGE_COST:SIEGE_COST};
})();

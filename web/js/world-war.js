/* 浮空仙门 v6.9.5 · 任务 2 大世界玩法：弟子恩怨与叛离 / 任务经历写入小传 / 战报 / 派弟子支援盟友 / 规则天道对玩家发起攻势
   原则不变：一切世界修改只经 act() 白名单；本模块新增的动作不在云端天道策略白名单（ai.js TD_POLICY）里，模型无法调用。
   状态存于 W.x.ww（随大世界数据进存档与导出码），旧存档缺失时自动补齐。 */
(function(){
'use strict';
var X=window.__XWI;if(!X||!X.EXT||!X.EXT._p){console.error('[战事] 依赖模块未载入');return}
var E=X.EXT,P=E._p,G=function(){return window.__game};
function S(){return G().S}function W(){return X.W()}
var REG=X.REG,FAC=X.FAC,ACTIONS=X.ACTIONS,EVENTS=X.EVENTS,clamp=X.clamp,pickOne=X.pickOne;
function rnd(){return Math.random()}
function day(){return X.day()}
var SEED={t:'num',min:0,max:10},FID={t:'fac'},RID={t:'int',min:0,max:8};
/* 叛离上限：每 20 日至多 1 人、每 60 日至多 2 人；在宗弟子不足 4 人时不会叛离；宗门最强弟子不会叛离 */
var DF_GAP=20,DF_WIN=60,DF_MAX=2,DF_MIN_SECT=4,RIFT_AT=80;

function st(){var x=E.ensure();if(!x)return null;var s=x.ww;
  if(!s||typeof s!=='object'||Array.isArray(s))s=x.ww={};
  if(!Array.isArray(s.wr))s.wr=[];if(!Array.isArray(s.dfl))s.dfl=[];if(!s.left||typeof s.left!=='object'||Array.isArray(s.left))s.left={};
  s.dfl=s.dfl.filter(function(d){return typeof d==='number'&&isFinite(d)});
  return s}
function inSect(){return S().disciples.filter(function(d){return !d.away})}
function dk(d){return P.dKey(d)}
function bondOf(a,b){var pa=P.profile(a);return pa.b[dk(b)]||null}
function pScoreOf(w,f){return w.a===f?w.score:-w.score}

/* ================= 2-1 恩怨 ================= */
function strongest(){var ds=S().disciples.slice().sort(function(a,b){return b.realm-a.realm||P.dPow(b)-P.dPow(a)});return ds[0]||null}
function defectBlock(d){var s=st(),t=day();if(!d)return '弟子不存在';if(d.away)return '弟子外出中';
  if(S().disciples.length<DF_MIN_SECT)return '宗门弟子过少';if(strongest()===d)return '宗门最强弟子不会叛离';
  var last=s.dfl.length?Math.max.apply(null,s.dfl):-1e9;if(t-last<DF_GAP)return '近期已有弟子离去';
  if(s.dfl.filter(function(x){return t-x<DF_WIN}).length>=DF_MAX)return '叛离已达上限';return ''}
function hostileFac(){var best=null,bv=-20;W().fac.forEach(function(f,i){if(f.alive&&f.rel.P<bv){bv=f.rel.P;best=i}});return best}
ACTIONS['disciple.grudge']={d:'两名弟子之间的恩怨增减（正为结怨，负为化解；宿敌怨气 0-100）',p:{a:SEED,b:SEED,delta:{t:'num',min:-50,max:40}},
  ok:function(p){var a=P.dBySeed(p.a),b=P.dBySeed(p.b);return !!a&&!!b&&a!==b},
  run:function(p){var a=P.dBySeed(p.a),b=P.dBySeed(p.b),pa=P.profile(a),pb=P.profile(b),ka=dk(a),kb=dk(b),ba=pa.b[kb],bb=pb.b[ka],dl=Math.round(p.delta);
    if(!ba||!bb){if(dl<=0)return a.name+'与'+b.name+'本无恩怨';
      if(Object.keys(pa.b).length>=4||Object.keys(pb.b).length>=4){return a.name+'与'+b.name+'心生嫌隙'}
      pa.b[kb]={k:'suidi',v:20,g:dl};pb.b[ka]={k:'suidi',v:20,g:dl};P.addHist(a,'与'+b.name+'结怨');P.addHist(b,'与'+a.name+'结怨');return a.name+'与'+b.name+'结下梁子'}
    if(ba.k!=='suidi'){if(dl<=0){ba.v=Math.min(100,ba.v-dl);bb.v=ba.v;return a.name+'与'+b.name+'情谊更深'}
      ba.v-=dl;bb.v=ba.v;if(ba.v>0)return a.name+'与'+b.name+'生了芥蒂';
      ba.k=bb.k='suidi';ba.v=bb.v=20;ba.g=bb.g=Math.min(100,dl);P.addHist(a,'与'+b.name+'反目成仇');P.addHist(b,'与'+a.name+'反目成仇');return a.name+'与'+b.name+'反目成仇'}
    var g=clamp((ba.g||0)+dl,0,100);ba.g=bb.g=g;
    if(dl<0&&g===0&&ba.v>=20){/* 怨气散尽，宿敌也可能惺惺相惜 */ba.k=bb.k='zhiji';ba.v=bb.v=20;delete ba.g;delete bb.g;P.addHist(a,'与'+b.name+'化敌为友');P.addHist(b,'与'+a.name+'化敌为友');return a.name+'与'+b.name+'化敌为友'}
    return a.name+'与'+b.name+'怨气'+(dl>=0?' +':' ')+dl}};
ACTIONS['disciple.defect']={d:'弟子因宿怨出走或投奔敌对势力（有冷却与上限，宗门最强弟子不会离开）',p:{s:SEED,mode:{t:'enum',v:['leave','enemy']}},
  ok:function(p){return !defectBlock(P.dBySeed(p.s))},
  run:function(p){var s=S(),d=P.dBySeed(p.s),w=st(),pf=P.profile(d),to=p.mode==='enemy'?hostileFac():null,t=day();
    if(d.mesh&&d.mesh.parent)d.mesh.parent.remove(d.mesh);s.disciples.splice(s.disciples.indexOf(d),1);w.dfl.push(t);w.dfl=w.dfl.slice(-6);
    if(to!==null){var F=W().fac[to],gain=Math.min(0.05,0.01*(d.realm+1));F.pow=F.pow*(1+gain);X.act('faction.relation',{a:to,b:'P',delta:-5},'rules');
      P.addHist(d,'叛出师门，投奔'+FAC[to].name);pf.left={d:t,to:to};X.chron('🗡️ '+d.name+'叛出浮空仙门，投奔'+FAC[to].name+'。','war');w.left[dk(d)]={n:d.name,d:t,to:to};return d.name+'投奔'+FAC[to].name}
    P.addHist(d,'负气出走，下山而去');pf.left={d:t,to:-1};X.chron('🍂 '+d.name+'与同门积怨难解，负气出走。','ev');w.left[dk(d)]={n:d.name,d:t,to:-1};return d.name+'出走'}};

function pairs(){var ds=inSect(),out=[],seen={};ds.forEach(function(a){var pa=P.profile(a);Object.keys(pa.b).forEach(function(k){if(pa.b[k].k!=='suidi')return;
  var b=null;for(var i=0;i<ds.length;i++)if(dk(ds[i])===k)b=ds[i];if(!b)return;var key=[dk(a),k].sort().join('|');if(seen[key])return;seen[key]=1;out.push([a,b,pa.b[k]])})});return out}
function grudgeDaily(){var ps=pairs();
  ps.forEach(function(q){var a=q[0],b=q[1],bd=q[2];if(bd.g==null)bd.g=0;
    if(rnd()<0.15){X.act('disciple.grudge',{a:a.seed,b:b.seed,delta:6},'rules');P.addHist(a,'与'+b.name+'斗法，不欢而散');P.addHist(b,'与'+a.name+'斗法，不欢而散')}
    else X.act('disciple.grudge',{a:a.seed,b:b.seed,delta:1},'rules')});
  /* 怨气积满：境界较低（或同境界里较弱）的一方想要下山，交由玩家处理 */
  if(W().evq.some(function(e){return e.id==='d_rift'}))return;
  for(var i=0;i<ps.length;i++){var q=ps[i],g=(bondOf(q[0],q[1])||{}).g||0;if(g<RIFT_AT)continue;
    var lo=q[0].realm<q[1].realm||(q[0].realm===q[1].realm&&P.dPow(q[0])<=P.dPow(q[1]))?q[0]:q[1],hi=lo===q[0]?q[1]:q[0];
    if(defectBlock(lo))continue;if(rnd()<0.35){X.queueEvent('d_rift',{s:lo.seed,o:hi.seed});return}}}
EVENTS.d_rift={k:'zhong',t:'🍂 同门反目',sys:true,w:function(){return 0},
  b:function(d){var a=P.dBySeed(d.s),b=P.dBySeed(d.o);if(d.mode==null){var hf=hostileFac();d.mode=hf!==null&&rnd()<0.5?'enemy':'leave';d.hf=hf}
    var an=a?a.name:'弟子',bn=b?b.name:'宿敌',g=a&&b?Math.round((bondOf(a,b)||{}).g||0):0;
    return {txt:an+'与宿敌'+bn+'积怨已深（怨气 '+g+'），扬言「有他无我」，已收拾行囊准备下山。',data:d,ch:[
      {l:'设宴调解（-200 灵石，怨气 -40）',need:{stone:200},a:[['player.res',{res:'stone',amt:-200}],['disciple.grudge',{a:d.s,b:d.o,delta:-40}]]},
      {l:'赐丹安抚（-6 灵丹，怨气 -25）',need:{pill:6},a:[['player.res',{res:'pill',amt:-6}],['disciple.grudge',{a:d.s,b:d.o,delta:-25}]]},
      {l:'任其离去'+(d.mode==='enemy'&&d.hf!=null?'（恐将投奔'+FAC[d.hf].name+'）':''),a:[['disciple.defect',{s:d.s,mode:d.mode}]]}]}}};
EVENTS.d_quarrel={k:'zhong',t:'🥊 同门争功',w:function(){return S().disciples.filter(function(d){return !d.away}).length>=3?0.5:0},
  b:function(d){if(d.a==null){var ds=inSect();var a=pickOne(ds),b=pickOne(ds.filter(function(x){return x!==a}));d.a=a?a.seed:0;d.b=b?b.seed:0}
    var A=P.dBySeed(d.a),B=P.dBySeed(d.b),an=A?A.name:'弟子甲',bn=B?B.name:'弟子乙';
    return {txt:an+'与'+bn+'为一份宗门功劳争执不下，在演武场当众动起手来。',data:d,ch:[
      {l:'判'+an+'有理（'+bn+'怀恨在心）',a:[['disciple.grudge',{a:d.b,b:d.a,delta:30}],['player.res',{res:'rep',amt:5}]]},
      {l:'各打五十大板（两人都有怨气，门规严明，声望 +10）',a:[['disciple.grudge',{a:d.a,b:d.b,delta:12}],['player.res',{res:'rep',amt:10}]]},
      {l:'设宴化解（-150 灵石，怨气 -15）',need:{stone:150},a:[['player.res',{res:'stone',amt:-150}],['disciple.grudge',{a:d.a,b:d.b,delta:-15}]]}]}}};

/* ================= 2-1 任务经历写入小传 ================= */
function regName(r){return REG[r]?REG[r].name:'远方'}
X.onMissionHome=function(m,d){var t,R=regName(m.r);
  if(m.recalled&&m.k!=='garrison'&&m.k!=='support')t=X.MKIND[m.k].n+'途中被召回（'+R+'）';
  else if(m.k==='trade')t='跑商至'+R+'，'+((m.earn||0)>=0?'获利 ':'亏损 ')+Math.abs(Math.round(m.earn||0))+' 灵石';
  else if(m.k==='train')t='历练于'+R+(m.hurt?'，负伤而归':'，修为大进');
  else if(m.k==='explore')t='探'+R+'秘境'+(m.out?'，得'+m.out:'')+(m.hurt&&!/负伤/.test(m.out||'')?'，负伤':'');
  else if(m.k==='garrison')t='驻守'+R+'灵脉，产出灵石 '+Math.round(m.earn||0);
  else if(m.k==='envoy')t='出使'+X.fname(m.f)+(m.dl?'，好感 +'+m.dl:'');
  else if(m.k==='hostage')t='入'+X.fname(m.f)+'为质'+(m.recalled?'，提前归来':'期满归来');
  else if(m.k==='support')t='援'+X.fname(m.f)+'战'+X.fname(m.e)+'：'+(m.wins|0)+' 胜 '+(m.losses|0)+' 负'+(m.took?'，助其夺下'+m.took:'');
  if(t)P.addHist(d,t)};

/* ================= 2-3 战报 ================= */
var LG_MAX=30,TR_MAX=40,WR_MAX=8;
function wName(w){return X.fname(w.a)+' ⚔ '+X.fname(w.b)}
function wInit(w){if(!w.id)w.id=W().nid++;if(!Array.isArray(w.lg))w.lg=[];if(!Array.isArray(w.tr))w.tr=[];if(w.since==null)w.since=W().d}
function wLog(w,t){wInit(w);w.lg.push({d:day(),t:String(t).slice(0,80)});if(w.lg.length>LG_MAX)w.lg.splice(0,w.lg.length-LG_MAX)}
X.warLog=function(a,b,t){var w=X.warOf(a,b);if(w)wLog(w,t)};
var known={},chCur=null,chW=null;
function scanChron(){var c=W().chron;if(chW!==W()){chW=W();chCur=c[c.length-1]||null;return}var i=chCur?c.lastIndexOf(chCur):-1;var nw=i<0&&chCur?[]:c.slice(i+1);if(c.length)chCur=c[c.length-1];
  nw.forEach(function(e){if(['war','ev','peace','ally'].indexOf(e.k)<0)return;W().wars.forEach(function(w){var na=X.fname(w.a),nb=X.fname(w.b),ha=e.t.indexOf(na)>=0,hb=e.t.indexOf(nb)>=0;
    if(ha&&hb||((ha||hb)&&e.k==='war'&&/易主|兵临|攻打|进犯|失守|占领|助阵/.test(e.t)))wLog(w,e.t.replace(/^\S+\s/,''))})})}
function archive(w,why){var s=st();s.wr.push({id:w.id,a:w.a,b:w.b,since:Math.floor(w.since||0),end:day(),score:w.score,why:why,lg:(w.lg||[]).slice(-12),tr:(w.tr||[]).slice()});if(s.wr.length>WR_MAX)s.wr.splice(0,s.wr.length-WR_MAX)}
var knownW=null;
function trackWars(){if(knownW!==W()){knownW=W();known={}}var cur={};W().wars.forEach(function(w){wInit(w);cur[w.id]=w;if(!known[w.id]){known[w.id]=w;if(!w.lg.length)wLog(w,X.fname(w.a)+'向'+X.fname(w.b)+'宣战')}});
  Object.keys(known).forEach(function(id){if(cur[id])return;var w=known[id];delete known[id];
    var why=X.treaty('tribute',w.a,w.b)&&(E.ensure().vas[w.a]||E.ensure().vas[w.b])?'称臣':X.treaty('truce',w.a,w.b)?'停战':(w.a!=='P'&&!W().fac[w.a].alive)?X.fname(w.a)+'覆灭':(w.b!=='P'&&!W().fac[w.b].alive)?X.fname(w.b)+'覆灭':'罢兵';
    wLog(w,'战事结束：'+why);archive(w,why)});
  scanChron()}
function trendDaily(){W().wars.forEach(function(w){wInit(w);w.tr.push(w.score);if(w.tr.length>TR_MAX)w.tr.splice(0,w.tr.length-TR_MAX)})}
function report(){trackWars();var me=function(w){return w.a==='P'||w.b==='P'?0:(X.treaty('ally','P',w.a)||X.treaty('ally','P',w.b))?1:2};
  var view=function(w,end){return {id:w.id,a:w.a,b:w.b,an:X.fname(w.a),bn:X.fname(w.b),since:Math.floor(w.since||0),end:end||null,score:w.score,lead:w.score>0?X.fname(w.a):w.score<0?X.fname(w.b):'',
    tr:(w.tr||[]).slice(),lg:(w.lg||[]).slice(),mine:me(w),why:w.why||''}};
  var act=W().wars.slice().sort(function(a,b){return me(a)-me(b)}).map(function(w){return view(w)});
  return {active:act,past:st().wr.slice().reverse().map(function(w){return view(w,w.end)})}}

/* ================= 2-3 派弟子支援盟友 ================= */
function allyWar(f){if(typeof f!=='number'||!W().fac[f]||!W().fac[f].alive||!X.treaty('ally','P',f))return null;
  var ws=W().wars.filter(function(w){return (w.a===f||w.b===f)&&w.a!=='P'&&w.b!=='P'});return ws[0]||null}
X.canSupport=function(r){var R=W().regions[r],f=R.own;if(typeof f!=='number'||f<0)return '此地没有可支援的势力';if(!W().fac[f].alive)return '该势力已名存实亡';
  if(!X.treaty('ally','P',f))return '只能支援盟友';if(!allyWar(f))return FAC[f].name+'眼下没有战事';
  if(W().missions.some(function(m){return m.k==='support'&&m.f===f&&m.ph!=='back'}))return '已有弟子在此助阵';return ''};
X.onSupportDispatch=function(m){var f=W().regions[m.r].own,w=allyWar(f);if(!w)return '盟友眼下没有战事';m.f=f;m.e=w.a===f?w.b:w.a;m.st=3;m.acc=0;m.wins=0;m.losses=0;return ''};
function frontOf(e){var rs=X.regionsOf(e).filter(function(R){return !REG[R.id].home});return rs[0]||null}
ACTIONS['war.support']={d:'外出支援的弟子助盟友作战一次（胜负影响盟友战局，战局 ≥8 时盟友夺下敌方领地）',p:{f:FID,e:FID,s:SEED},
  ok:function(p){var d=P.dBySeed(p.s);return !!d&&!!d.away&&!!X.treaty('ally','P',p.f)&&!!X.warOf(p.f,p.e)&&W().fac[p.f].alive},
  run:function(p){var d=P.dBySeed(p.s),w=X.warOf(p.f,p.e),ef=W().fac[p.e],pw=P.dPow(d)*2+X.playerPower()*0.2,c=P.chance(pw,ef.pow*0.3),win=rnd()<c,sg=w.a===p.f?1:-1,txt;
    var m=W().missions.filter(function(q){return q.k==='support'&&Math.abs(q.seed-p.s)<1e-9})[0];
    if(win){w.score+=sg*3;ef.pow=Math.max(5,ef.pow*0.96);X.act('faction.relation',{a:p.f,b:'P',delta:3},'player');if(m)m.wins=(m.wins|0)+1;
      txt='浮空仙门弟子'+d.name+'助阵'+X.fname(p.f)+'，击溃'+X.fname(p.e)+'前锋（盟友战局 +3）'}
    else{w.score-=sg*1;if(m){m.losses=(m.losses|0)+1;m.hurt=1}txt='浮空仙门弟子'+d.name+'助阵'+X.fname(p.f)+'受挫负伤（盟友战局 -1）'}
    wLog(w,txt);var fr=frontOf(p.e);if(fr)fr.war=1;
    if(pScoreOf(w,p.f)>=8&&fr){var q=X.act('region.transfer',{r:fr.id,to:p.f},'rules');if(q.ok){w.score=0;if(m)m.took=REG[fr.id].name;txt+='，'+X.fname(p.f)+'乘势夺下'+REG[fr.id].name}}
    return txt}};
function supportTick(dt){W().missions.forEach(function(m){if(m.k!=='support'||m.ph!=='stay')return;
  if(!X.warOf(m.f,m.e)){m.st=0;return}m.acc=(m.acc||0)+dt;if(m.acc>=1){m.acc-=1;supportStep(m)}})}
function supportStep(m){var q=X.act('war.support',{f:m.f,e:m.e,s:m.seed},'player');if(q.ok&&X.toast)X.toast('🛡️ '+q.txt);return q}

/* ================= 2-* 规则天道对玩家使用战争动作 ================= */
function targetFor(f){var x=E.ensure(),own=W().regions.filter(function(R){return R.own==='P'&&!REG[R.id].home});
  var br=own.filter(function(R){return x.br[R.id]});return (br[0]||own[0]||W().regions[4]).id}
ACTIONS['war.assault']={d:'交战势力进犯玩家领地（领地保护开启时只损繁荣与军资，关闭时战局大败会失地、分舵受损）',p:{f:FID,r:RID},
  ok:function(p){var R=W().regions[p.r];return W().fac[p.f].alive&&!!X.warOf('P',p.f)&&R.own==='P'},
  run:function(p){var x=E.ensure(),R=W().regions[p.r],w=X.warOf('P',p.f),F=W().fac[p.f],b=x.br[p.r],home=!!REG[p.r].home;
    var gar=W().missions.some(function(m){return m.k==='garrison'&&m.r===p.r&&m.ph==='stay'})?20:0,def=X.playerPower()+gar+(b?b.lvl*10:0)+(home?20:0);
    var c=P.chance(F.pow*0.35,def),win=rnd()<c,sg=w.a===p.f?1:-1,txt;R.war=1;
    if(win){w.score+=sg*2;R.pros=Math.max(5,R.pros-5);var loot=Math.min(Math.floor(S().res.stone),40+(b?b.lvl*30:0));if(loot>0)X.act('player.res',{res:'stone',amt:-loot},'rules');
      txt=X.fname(p.f)+'进犯'+REG[p.r].name+'得手'+(loot>0?'，掠走灵石 '+loot:'');
      if(!x.protect&&b&&b.lvl>1){b.lvl--;txt+='，分舵被毁一层'}
      if(!x.protect&&!home&&P.pScore(w)<=-6){var q=X.act('region.lose',{r:p.r,to:p.f},'rules');if(q.ok){w.score=0;txt+='，'+REG[p.r].name+'失守'}}}
    else{w.score-=sg*2;F.pow=Math.max(5,F.pow*0.97);txt=X.fname(p.f)+'进犯'+REG[p.r].name+'，被浮空仙门击退'}
    X.chron('⚔️ '+txt+'。','war');return txt}};/* 战报由编年史扫描写入，避免重复 */
X.ruleExtra=X.ruleExtra||[];
X.ruleExtra.push(function(){var out=[],pp=X.playerPower();W().wars.forEach(function(w){if(w.a!=='P'&&w.b!=='P')return;var f=w.a==='P'?w.b:w.a,F=W().fac[f];if(!F||!F.alive)return;
  var ag=(X.TRAIT[FAC[f].trait]||{}).ag||0.5;if(F.pow<pp*0.4)return;if(rnd()<0.15+ag*0.2)out.push(['war.assault',{f:f,r:targetFor(f)}])});return out});

/* ================= 主循环挂钩 ================= */
var _wt=X.worldTick;
X.worldTick=function(){var x=E.ensure(),before=x?x.lastDay:null;_wt();if(!W())return;st();try{supportTick(X.TICK);trackWars()}catch(e){console.warn('[战事]',e&&e.message)}
  x=E.ensure();if(x&&x.lastDay!==before){[grudgeDaily,trendDaily].forEach(function(f){try{f()}catch(e){console.warn('[战事]',e&&e.message)}})}};

X.WAR={state:st,report:report,defectBlock:function(s){return defectBlock(P.dBySeed(s))},supportStep:supportStep,grudgeDaily:grudgeDaily,trackWars:trackWars,
  limits:{gap:DF_GAP,win:DF_WIN,max:DF_MAX,min:DF_MIN_SECT,rift:RIFT_AT},left:function(){var s=st();return Object.keys(s.left).map(function(k){return s.left[k]})}};
})();

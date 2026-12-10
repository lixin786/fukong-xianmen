/* 浮空仙门 v6.9 · 宗门侧扩展界面：九州霸业 / 宗门大比 / 秘境远征 / 弟子档案 / 成就图鉴 / 存档位 / 设置 / 错误日志 / 隐私与协议 / 离线收益
   设备级设置存 fk-settings（不进存档、不进导出码）；玩法状态在大世界 W.x（随存档）。所有世界修改走 X.EXT → act() 白名单。 */
(function(){
'use strict';
var G=function(){return window.__game},X=window.__XWI,EXT=function(){return X&&X.EXT};
if(!G()||!G().S){console.error('[扩展界面] 宗门主程序未就绪');return}
var SET_KEY='fk-settings',SLOT_KEY='fkslot-',CONSENT_KEY='fk-consent',CONSENT_VER=1,OFF_MAX=8*3600;
function load(k,d){try{var v=JSON.parse(localStorage.getItem(k)||'null');return v&&typeof v==='object'?v:d}catch(e){return d}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function $(id){return document.getElementById(id)}
function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function toast(t){try{G().toast(t,{now:true})}catch(e){}}
function fmt(n){try{return G().fmt(n)}catch(e){return String(Math.round(n))}}
function S(){return G().S}function W(){return X&&X.W()}
var DEF={font:1,color:false};
var set=Object.assign({},DEF,load(SET_KEY,{}));
function applySettings(){var f=[0.9,1,1.15,1.3].indexOf(+set.font)>=0?+set.font:1;set.font=f;document.documentElement.style.setProperty('--rf-scale',f);document.body.classList.toggle('rf-color',!!set.color)}
applySettings();
/* 弹窗：复用游戏 modal；面板内按钮用 data-rf 属性，统一在 #mbox 上委托 */
var H={};
function panel(title,html,fns){H=fns||{};G().modal(title,'<div class="rfp">'+html+'</div>',[{label:'关闭',fn:function(){}}],true)}
document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('[data-rf]');if(!b||!$('mbox').contains(b))return;var k=b.getAttribute('data-rf'),f=H[k.split(':')[0]];
  if(f){if(b.tagName==="BUTTON")e.preventDefault();try{f(k.split(':').slice(1).join(':'),b)}catch(er){console.error(er);toast('操作失败：'+er.message)}}});
function bt(k,label,cls,dis){return '<button class="btn '+(cls||'')+'" data-rf="'+esc(k)+'"'+(dis?' disabled':'')+'>'+label+'</button>'}
function res(r){if(!r)return;if(r.ok)toast(r.txt||'完成');else toast('⚠ '+(r.err||'当前局势不允许'))}

/* ================= 离线收益：按离开前的净产出折半结算，最多 8 小时，单项有上限 ================= */
function offlineSettle(sec,why){var s=S(),r=s.rates||{};sec=Math.min(OFF_MAX,Math.max(0,sec));if(sec<300)return null;
  var lv=s.level,cap={stone:(600*lv+400)*3,wood:(400*lv+300)*3,herb:800,qi:(300*lv+200)*2},
    g={stone:(r.stoneNet||0),wood:(r.woodNet||0),herb:(r.herbNet||0),qi:(r.qi||0)},got={};
  Object.keys(g).forEach(function(k){var v=Math.floor(Math.max(0,g[k])*sec*0.5);v=Math.min(v,cap[k]);var sc=G().resCap?G().resCap(k):Infinity;if(isFinite(sc))v=Math.max(0,Math.min(v,sc-(s.res[k]||0)));if(v>0){s.res[k]=(s.res[k]||0)+v;got[k]=v}});
  var N={stone:'灵石',wood:'灵木',herb:'灵药',qi:'灵气'},lines=Object.keys(got).map(function(k){return N[k]+' +'+fmt(got[k])});
  var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60);
  if(lines.length)G().modal('🌙 离线收益','<p>宗门在你离开的 '+(h?h+' 小时 ':'')+m+' 分钟里照常运转'+(why?'（'+why+'）':'')+'：</p><p><b>'+lines.join('<br>')+'</b></p><p class="rfn">离线按在线净产出的一半结算，最多计 8 小时；九州大势与弟子修为在离线时不推进。</p>',[{label:'收下',primary:true,fn:function(){}}],true);
  return got}
var hiddenAt=0;
document.addEventListener('visibilitychange',function(){if(document.hidden){hiddenAt=Date.now();return}if(hiddenAt){var sec=(Date.now()-hiddenAt)/1000;hiddenAt=0;if(sec>=300&&!G().isOpen('modal'))offlineSettle(sec,'切到后台')}});
function bootOffline(){var t=G().offlineFrom;if(!t)return;var sec=(Date.now()-t)/1000;
  (function wait(n){if(n>40)return;var s=S();if(!s.rates||s.rates.stoneNet==null||G().isOpen('modal')){setTimeout(function(){wait(n+1)},500);return}offlineSettle(sec)})(0)}

/* ================= 九州霸业：领地、攻势、分舵、附庸 ================= */
function dominion(){var E=EXT();if(!E||!W()){toast('大世界尚未载入');return}var x=E.ensure(),h='<p class="rfn">与某势力交战且战局 ≥ +6 时可占领其领地；战局来自日常交锋、迎战来犯与你发起的攻势（每次 '+E.SIEGE_COST+' 灵石）。领地保护：'+(x.protect?'开启（你的领地不会被夺）':'关闭')+'，可在设置中更改。</p><div class="rflist">';
  E.regions().forEach(function(r){var tag=r.own==='P'?'<b class="rfok">本宗</b>':esc(r.ownName);
    h+='<div class="rfrow"><div><b>'+esc(r.name)+'</b> · '+tag+' · 繁荣 '+r.pros+(r.war?' · 🔥战火':'')+(r.atWar?' · 战局 '+(r.score>0?'+':'')+r.score:'')+(r.branch?' · 🏮分舵 '+r.branch.lvl+' 级（累计 '+fmt(r.branch.earn||0)+' 灵石）':'')+'</div><div class="rfbtns">';
    if(r.canOccupy)h+=bt('occ:'+r.r,'🏯 占领','primary');
    if(r.canSiege)h+=bt('sie:'+r.r,'⚔️ 攻势');
    if(!r.home&&r.own!=='P'&&r.own!==-1&&!r.atWar)h+=bt('war:'+r.own,'宣战');
    if(r.canBuild)h+=bt('bld:'+r.r,'🏮 建分舵 '+r.buildCost,'',S().res.stone<r.buildCost);
    if(r.branch&&r.upCost)h+=bt('upb:'+r.r,'扩建 '+r.upCost,'',S().res.stone<r.upCost);
    h+='</div></div>'});
  h+='</div><h4>附庸</h4><div class="rflist">';var any=false;
  W().fac.forEach(function(f,i){var v=x.vas[i];if(v){any=true;h+='<div class="rfrow"><div>🙇 '+esc(X.FAC[i].name)+' · 每三日纳贡 '+v.amt+'</div></div>'}
    else if(E.canVassal(i)){any=true;h+='<div class="rfrow"><div>'+esc(X.FAC[i].name)+' 势弱可降</div><div class="rfbtns">'+bt('vas:'+i,'迫其称臣','primary')+'</div></div>'}});
  if(!any)h+='<p class="rfn">交战中的势力实力不足你的六成、或战局 ≥ +8 时，可迫其称臣纳贡。</p>';
  panel('🏯 九州霸业',h+'</div>',{occ:function(r){res(E.occupy(+r));dominion()},sie:function(r){res(E.siege(+r));dominion()},bld:function(r){res(E.buildBranch(+r));dominion()},
    upb:function(r){res(E.upBranch(+r));dominion()},vas:function(f){res(E.vassal(+f));dominion()},
    war:function(f){var F=X.FAC[+f];G().modal('⚔️ 宣战','确定向<b>'+esc(F.name)+'</b>宣战？对方会派兵袭扰山门，盟友关系将被撕毁。',[{label:'宣战',primary:true,fn:function(){res(E.declare(+f));setTimeout(dominion,50)}},{label:'再想想',fn:function(){setTimeout(dominion,50)}}],true)}})}

/* ================= 宗门大比与天骄榜 ================= */
function tourney(){var E=EXT();if(!E||!W())return;var t=E.tour(),d=X.day(),h='<p>第 '+(t.n+1)+' 届九州宗门大比'+(t.open?'<b>正在进行</b>，请在九州事件中决定是否参赛。':'将在第 <b>'+t.next+'</b> 天开幕（还有 '+Math.max(0,t.next-d)+' 天）。')+'本宗夺魁 '+t.champ+' 次。</p>';
  if(t.last)h+='<p class="rfn">上届结果：'+esc(t.last)+'</p>';
  h+='<h4>🌟 天骄榜</h4>';if(!t.rank.length)h+='<p class="rfn">首届大比之后公布。</p>';
  else h+='<table class="rft"><tr><th>名次</th><th>天骄</th><th>出身</th><th>战力</th></tr>'+t.rank.map(function(e){return '<tr'+(e.f==='P'?' class="rfme"':'')+'><td>'+e.i+'</td><td>'+esc(e.n)+'</td><td>'+esc(e.f==='P'?'浮空仙门':X.FAC[e.f].name)+'</td><td>'+e.p+'</td></tr>'}).join('')+'</table>';
  panel('🏆 宗门大比',h,{})}

/* ================= 秘境远征 ================= */
var pick={};
function expedition(){var E=EXT();if(!E||!W())return;var st=E.expState();
  if(!st){var free=S().disciples.filter(function(d){return !d.away&&!(d.secl>0)});
    var h='<p>挑选至多 3 名在宗弟子深入五层秘境：每层一次遭遇，可力战、智取、绕行或撤退。体力耗尽会负伤败退、战利品减半'+(E.ensure().hard?'；<b>困难模式下第 3 层以后可能有弟子陨落</b>':'；标准模式下弟子不会陨落')+'。路资 60 灵石。</p><div class="rflist">';
    free.forEach(function(d){var k=String(d.seed);h+='<label class="rfrow rfpick"><input type="checkbox" data-rf="pk:'+k+'"'+(pick[k]?' checked':'')+'> '+esc(d.name)+' · '+esc(G().REALMS[d.realm])+'</label>'});
    if(!free.length)h+='<p class="rfn">没有可出发的弟子（外出或闭关中）。</p>';
    panel('🌀 秘境远征',h+'</div><div class="rfbtns">'+bt('go','出发','primary')+'</div>',{pk:function(k,b){if(b.checked){if(Object.keys(pick).length>=3){b.checked=false;toast('最多 3 人');return}pick[k]=1}else delete pick[k]},
      go:function(){var r=E.expStart(Object.keys(pick).map(Number));if(r.err){toast('⚠ '+r.err);return}pick={};expedition()}});return}
  var L=st.loot,lt=['stone','herb','pill','qi','rep'].filter(function(k){return L[k]>0}).map(function(k){return {stone:'灵石',herb:'灵药',pill:'灵丹',qi:'灵气',rep:'声望'}[k]+' '+L[k]}).join('，')||'暂无';
  var h2='<p>队伍：'+esc(st.party.join('、'))+'</p><div class="rfbar"><i style="width:'+st.hp+'%"></i></div><p>体力 '+st.hp+' / 100 · 第 <b>'+st.floor+'</b> / '+st.max+' 层</p>'+
    '<p class="rfenc">'+st.enc.ic+' 前方：<b>'+esc(st.enc.n)+'</b></p><div class="rfbtns">'+bt('c:fight','⚔️ 力战 '+st.pFight+'%','primary')+bt('c:wit','🧠 智取 '+st.pWit+'%')+(st.enc.k!=='boss'?bt('c:skip','🌫️ 绕行'):'')+bt('c:retreat','🏃 撤退')+'</div>'+
    '<p class="rfn">战利品：'+esc(lt)+'</p><pre class="rflog">'+esc(st.log.join('\n')||'刚踏入秘境。')+'</pre>';
  panel('🌀 秘境 · 第 '+st.floor+' 层',h2,{c:function(m){var r=E.expChoose(m);if(r.err){toast('⚠ '+r.err);return}if(r.done){G().modal('🌀 远征归来',esc(r.txt),[{label:'好',primary:true,fn:function(){}}],true);G().refresh&&G().refresh();return}expedition()}})}

/* ================= 弟子档案 ================= */
function roster(){var E=EXT();if(!E||!W())return;var ds=S().disciples,h='<div class="rflist">';
  ds.forEach(function(d,i){var p=E.profile(d);h+='<div class="rfrow"><div><b>'+esc(p.name)+'</b> · '+esc(p.realm)+' · '+esc(p.pers)+' · '+esc(p.orig)+(p.away?' · 外出':'')+(p.secl?' · 闭关':'')+'</div><div class="rfbtns">'+bt('see:'+i,'档案')+'</div></div>'});
  panel('👥 弟子档案',h+'</div>',{see:function(i){var d=S().disciples[+i];if(!d)return;var p=E.profile(d);
    var hh='<p><b>'+esc(p.name)+'</b> · '+esc(p.realm)+' · 战力 '+p.pow+'</p><p>性格：'+esc(p.pers)+'　出身：'+esc(p.orig)+'</p><p>志向：'+esc(p.asp)+'</p>'+(p.mentor?'<p>师承：'+esc(p.mentor)+'</p>':'')+
      '<h4>羁绊</h4>'+(p.bonds.length?p.bonds.map(function(b){return '<p>'+esc(b.k)+' · '+esc(b.name)+'（'+b.v+'）'+(b.g!=null?' · <b class="'+(b.g>=60?'rfbad':'')+'">怨气 '+b.g+'</b>':'')+'</p>'}).join(''):'<p class="rfn">尚无羁绊。弟子同在宗门时会逐渐结识，知己与道侣同修可加快修为。</p>')+
      '<h4>经历</h4>'+(p.hist.length?'<pre class="rflog">'+esc(p.hist.join('\n'))+'</pre>':'<p class="rfn">还没有值得记下的经历。</p>');
    panel('📜 '+esc(p.name),hh+'<div class="rfbtns">'+bt('back','‹ 返回名单')+'</div>',{back:roster})}})}

/* ================= v6.9.5 战报：每场战争的交锋记录与战局走势 ================= */
function spark(tr){if(!tr||tr.length<2)return '<p class="rfn">战局走势：开战不足两日，暂无曲线。</p>';var n=tr.length,mx=Math.max(8,Math.max.apply(null,tr.map(Math.abs))),W0=300,H0=60;
  var pts=tr.map(function(v,i){return (i/(n-1)*W0).toFixed(1)+','+(H0/2-v/mx*(H0/2-4)).toFixed(1)}).join(' ');
  return '<svg class="rfspark" viewBox="0 0 '+W0+' '+H0+'" preserveAspectRatio="none" role="img" aria-label="战局走势"><line x1="0" y1="'+H0/2+'" x2="'+W0+'" y2="'+H0/2+'" class="z"/><polyline points="'+pts+'"/></svg>'}
function warCard(w,full){var s=w.score,lead=s===0?'势均力敌':esc(w.lead)+'占优 '+Math.abs(s);
  var tag=w.mine===0?'<b class="rfbad">本宗</b> · ':w.mine===1?'<b class="rfok">盟友</b> · ':'';
  var lg=(full?w.lg:w.lg.slice(-4)).map(function(e){return '第'+e.d+'日 '+e.t}).join('\n');
  return '<div class="rfrow rfwar"><div style="width:100%"><b>'+esc(w.an)+' ⚔ '+esc(w.bn)+'</b><br><small>'+tag+'第 '+w.since+' 日开战'+(w.end?' · 第 '+w.end+' 日结束（'+esc(w.why)+'）':' · 战局：'+lead)+'</small>'+
    spark(w.tr)+(lg?'<pre class="rflog">'+esc(lg)+'</pre>':'')+'</div>'+(full?'':'<div class="rfbtns">'+bt('see:'+w.id,'详情')+'</div>')+'</div>'}
function warReport(){var Wr=X&&X.WAR;if(!Wr||!W()){toast('大世界尚未载入');return}var r=Wr.report(),h='';
  h+='<p class="rfn">战局为正表示左方占优；到 ±8 时占优一方可能夺下对方领地。盟友交战时，可在大地图点盟友的州域派弟子「🛡️ 支援盟友」。</p>';
  h+='<h4>进行中（'+r.active.length+'）</h4>'+(r.active.length?'<div class="rflist">'+r.active.map(function(w){return warCard(w)}).join('')+'</div>':'<p class="rfn">九州暂无战事。</p>');
  if(r.past.length)h+='<h4>已结束</h4><div class="rflist">'+r.past.map(function(w){return warCard(w)}).join('')+'</div>';
  var all=r.active.concat(r.past);
  panel('⚔️ 战报',h,{see:function(id){var w=all.filter(function(q){return String(q.id)===id})[0];if(!w)return;panel('⚔️ '+esc(w.an)+' ⚔ '+esc(w.bn),warCard(w,true)+'<div class="rfbtns">'+bt('back','‹ 返回战报')+'</div>',{back:warReport})}})}

/* ================= 成就与图鉴 ================= */
function catalogue(tab){var E=EXT();if(!E||!W())return;tab=tab||'ach';var h='<div class="rftabs">'+[['ach','🎖️ 成就'],['bld','🏯 建筑'],['ev','📖 奇遇'],['trs','💎 珍宝']].map(function(t){return bt('tab:'+t[0],t[1],tab===t[0]?'primary':'')}).join('')+'</div>';
  if(tab==='ach'){var a=E.achList(),n=a.filter(function(x){return x.at}).length;h+='<p>已达成 '+n+' / '+a.length+'</p><div class="rfcat">'+a.map(function(x){return '<div class="rfc'+(x.at?' got':'')+'"><b>'+(x.at?'🎖️ ':'🔒 ')+esc(x.n)+'</b><span>'+esc(x.d)+(x.at?' · 第 '+x.at+' 天':'')+'</span></div>'}).join('')+'</div>'}
  else if(tab==='bld'){var B=G().B,own={};S().buildings.forEach(function(b){own[b.type]=Math.max(own[b.type]|0,b.lvl)});
    h+='<div class="rfcat">'+Object.keys(B).filter(function(k){return B[k].name&&B[k].desc}).map(function(k){var o=own[k];return '<div class="rfc'+(o?' got':'')+'"><b>'+esc(B[k].icon||'')+' '+esc(B[k].name)+(o?' · 最高 '+o+' 级':'')+'</b><span>'+esc(B[k].desc)+'</span></div>'}).join('')+'</div>'}
  else if(tab==='ev'){var EV=X.EVENTS,seen=E.seen(),ks=Object.keys(EV).filter(function(k){return !/^road_|^garrison_/.test(k)});var got=ks.filter(function(k){return seen[k]}).length;
    h+='<p>已经历 '+got+' / '+ks.length+'</p><div class="rfcat">'+ks.map(function(k){return '<div class="rfc'+(seen[k]?' got':'')+'"><b>'+(seen[k]?esc(EV[k].t):'❔ 未知奇遇')+'</b><span>'+(seen[k]?'经历 '+seen[k]+' 次':'')+'</span></div>'}).join('')+'</div>'}
  else{var won=W().chron.filter(function(c){return /浮空仙门以 \d+ 灵石拍得/.test(c.t)});var it=X.AUC_ITEMS||[];
    h+='<div class="rfcat">'+it.map(function(i){var g=won.some(function(c){return c.t.indexOf(i.n)>=0});return '<div class="rfc'+(g?' got':'')+'"><b>'+(g?'💎 ':'🔒 ')+esc(i.n)+'</b><span>'+esc(i.d)+'</span></div>'}).join('')+'</div><p class="rfn">珍宝来自徐州万宝楼拍卖会（编年史只保留最近 150 条记录）。</p>'}
  panel('📚 成就与图鉴',h,{tab:function(t){catalogue(t)}})}

/* ================= 存档位：手动保存当前进度到 3 个本机槽位；读取前先确认，当前进度自动另存 ================= */
function slots(){var IO=window.__saveIO;if(!IO){toast('存档模块未就绪');return}var h='<p class="rfn">槽位保存在本机（与主存档分开），换机请用「存档迁移」导出存档码。读取槽位会覆盖当前进度，覆盖前当前进度会另存一份备份。</p><div class="rflist">';
  for(var i=1;i<=3;i++){var s=load(SLOT_KEY+i,null);h+='<div class="rfrow"><div><b>槽位 '+i+'</b> · '+(s?esc(s.sum)+'<br><small>'+new Date(s.t).toLocaleString()+'</small>':'空')+'</div><div class="rfbtns">'+bt('sv:'+i,'保存到此','primary')+(s?bt('ld:'+i,'读取')+bt('del:'+i,'清空'):'')+'</div></div>'}
  panel('🗂️ 存档位',h+'</div>',{
    sv:function(i){var old=load(SLOT_KEY+i,null);function go(){var code=IO.exportCode(),s=S();store(SLOT_KEY+i,{t:Date.now(),sum:'宗门 '+s.level+' 级 · 第 '+s.day+' 天 · 弟子 '+s.disciples.length,code:code});
        if(!localStorage.getItem(SLOT_KEY+i))toast('⚠ 本机存储空间不足，保存失败');else toast('已保存到槽位 '+i);slots()}
      if(old)G().modal('覆盖槽位','槽位 '+i+' 已有存档（'+esc(old.sum)+'），确定覆盖？',[{label:'覆盖',primary:true,fn:go},{label:'取消',fn:function(){setTimeout(slots,50)}}],true);else go()},
    ld:function(i){var s=load(SLOT_KEY+i,null);if(!s)return;var r=IO.parseImport(s.code);if(r.err){toast('⚠ 槽位数据损坏：'+r.err);return}
      G().modal('读取槽位 '+i,'用槽位存档（'+esc(s.sum)+'）覆盖当前进度？当前进度会另存为备份。',[{label:'读取',primary:true,fn:function(){IO.applyImport(r.pack)}},{label:'取消',fn:function(){setTimeout(slots,50)}}],true)},
    del:function(i){G().modal('清空槽位','确定清空槽位 '+i+'？此操作无法撤销。',[{label:'清空',primary:true,fn:function(){try{localStorage.removeItem(SLOT_KEY+i)}catch(e){}setTimeout(slots,50)}},{label:'取消',fn:function(){setTimeout(slots,50)}}],true)}})}

/* ================= 设置（设备级） ================= */
function settings(){var XF=window.__XF,AI=window.__AI,E=EXT(),x=E&&W()?E.ensure():null,q=G().QL,vol=XF&&XF.getVol?Math.round(XF.getVol()*100):50,low=AI?AI.cfg().lowCost:false;
  var h='<h4>显示</h4><div class="rfbtns">'+[[0.9,'紧凑'],[1,'标准'],[1.15,'大字'],[1.3,'特大']].map(function(o){return bt('font:'+o[0],o[1],set.font===o[0]?'primary':'')}).join('')+'</div>'+
    '<div class="rfbtns">'+bt('color',(set.color?'✅':'⬜')+' 色弱友好配色')+'</div>'+
    '<h4>画质</h4><div class="rfbtns">'+['流畅','均衡','精致'].map(function(n,i){return bt('q:'+i,n,q===i?'primary':'')}).join('')+'</div><p class="rfn">均衡为默认：保留阴影，关闭泛光后期。精致开启柔和阴影与泛光，耗电更多。</p>'+
    '<h4>声音</h4><label class="rfrow">音量 <input type="range" min="0" max="100" step="5" value="'+vol+'" id="rfVol"> <b id="rfVolV">'+vol+'</b></label>'+
    '<div class="rfbtns">'+bt('snd',(XF&&XF.sndOn&&XF.sndOn()?'🔊 音效：开':'🔇 音效：关'))+'</div><p class="rfn">音效与背景音全部由程序实时合成，不含外部音频素材。振动开关在菜单「宗门」分组。人物模型（长老、八方首领）来自 Quaternius「RPG Character Pack」，CC0 公有领域。</p>';
  if(x)h+='<h4>难度</h4><div class="rfbtns">'+bt('prot',(x.protect?'✅':'⬜')+' 领地保护')+bt('hard',(x.hard?'✅':'⬜')+' 困难模式')+'</div><p class="rfn">领地保护开启时，你占领的领地不会在战争中被夺走。困难模式下秘境败退时弟子可能陨落。</p>';
  if(AI)h+='<h4>AI 天道</h4><div class="rfbtns">'+bt('low',(low?'✅':'⬜')+' 💰 省钱模式')+'</div><p class="rfn">省钱模式：天道推演至少 30 天一次、每日最多 30 次调用、单次回复不超过 320 token。详细设置在「🤖 AI 天道设置」。</p>';
  h+='<h4>其他</h4><div class="rfbtns">'+bt('log','🧾 错误日志')+bt('priv','🔐 隐私政策与用户协议')+'</div><p class="rfn">版本 '+esc(G().version)+' · 设置只保存在本机，不写入存档或导出码。</p>';
  panel('⚙️ 设置',h,{font:function(v){set.font=+v;store(SET_KEY,set);applySettings();settings()},color:function(){set.color=!set.color;store(SET_KEY,set);applySettings();settings()},
    q:function(v){G().setQuality(+v,true);settings()},snd:function(){if(XF&&XF.toggleSnd)XF.toggleSnd();settings()},
    prot:function(){E.setProtect(!x.protect);settings()},hard:function(){if(!x.hard){G().modal('困难模式','开启后，秘境远征在第 3 层以后败退时，有 35% 的概率一名队员陨落（永久失去）。确定开启？',[{label:'开启',primary:true,fn:function(){E.setHard(true);setTimeout(settings,50)}},{label:'取消',fn:function(){setTimeout(settings,50)}}],true)}else{E.setHard(false);settings()}},
    low:function(){var c=AI.cfg(),on=!c.lowCost,p={lowCost:on};if(on){p.every=Math.max(c.every,30);p.dailyCalls=Math.min(c.dailyCalls,30)}AI.setCfg(p);settings()},
    log:errlog,priv:privacy});
  var vr=$('rfVol');if(vr)vr.oninput=function(){$('rfVolV').textContent=vr.value;if(XF&&XF.setVol)XF.setVol(vr.value/100)}}

/* ================= 错误日志（本机最近 30 条，已去除疑似 Key） ================= */
function errlog(){var a=load('fk-errlog',[]);if(!Array.isArray(a))a=[];var txt=a.map(function(e){return new Date(e.t).toLocaleString()+'  '+e.m}).join('\n');
  panel('🧾 错误日志','<p class="rfn">记录最近 30 条脚本错误，只保存在本机，便于反馈问题。不包含 API Key 与存档内容。</p><pre class="rflog">'+esc(txt||'暂无错误')+'</pre><div class="rfbtns">'+bt('cp','📋 复制','primary')+bt('clr','清空')+bt('back','‹ 返回设置')+'</div>',
    {cp:function(){var t='浮空仙门 '+G().version+' · '+navigator.userAgent+'\n'+(txt||'暂无错误');var ok=false;try{if(window.AndroidHost&&AndroidHost.copyText){AndroidHost.copyText(t);ok=true}else if(navigator.clipboard){navigator.clipboard.writeText(t);ok=true}}catch(e){}toast(ok?'已复制':'复制失败，请长按文本手动复制')},
     clr:function(){try{localStorage.removeItem('fk-errlog')}catch(e){}errlog()},back:settings})}

/* ================= 隐私政策 / 用户协议 / 适龄提示 ================= */
var PRIV='<h4>隐私政策</h4><p>《浮空仙门》是单机游戏，不需要注册账号，不收集、不上传个人信息。存档、设置与错误日志只保存在本机。</p>'+
  '<p>只有当你在「AI 天道设置」中主动填写服务商地址与 API Key 并启用后，游戏才会把世界摘要、你与 NPC 的对话内容发送到你选择的服务商；相关费用由你的服务商账户承担，数据处理适用该服务商的隐私政策。</p>'+
  '<p>API Key 在安卓上用 Android Keystore 加密保存，并绑定到保存时的服务商域名；Key 不写入存档、导出码或日志。公网服务商必须使用 HTTPS，局域网自建模型可使用 HTTP。</p>'+
  '<p>应用只申请「网络」与「振动」两项权限。卸载应用即删除全部本地数据。</p>'+
  '<h4>用户协议</h4><p>本游戏内容纯属虚构。AI 生成的文字由第三方模型产生，可能不准确，不代表开发者观点；请勿在对话中输入个人敏感信息。请勿利用本应用从事违法活动。</p>'+
  '<h4>适龄提示</h4><p>本游戏适合 12 岁以上用户。游戏含有轻度幻想战斗描写，无真实暴力、赌博与付费内容。请合理安排游戏时间，注意休息。</p>';
function privacy(){panel('🔐 隐私政策与用户协议',PRIV+'<div class="rfbtns">'+bt('back','‹ 返回设置')+'</div>',{back:settings})}
/* 首次启动：把隐私提示附在启动时的第一个弹窗（新手引导 / 新版说明）里，不额外弹窗；5 秒内没有弹窗才显示底部横幅 */
var CONSENT_HTML='<p class="rfn" id="rfCline">🔐 本游戏离线可玩、不收集个人信息，适合 12 岁以上。继续游戏即表示同意<a href="#" data-rfpriv="1">《隐私政策》《用户协议》</a>（菜单 → 设置中可随时查看）。</p>';
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('[data-rfpriv]');if(a){e.preventDefault();e.stopPropagation();privacy()}},true);
function consentCheck(){var c=load(CONSENT_KEY,null);if(c&&c.v>=CONSENT_VER)return;function done(){store(CONSENT_KEY,{v:CONSENT_VER,t:Date.now()})}
  (function wait(n){var mb=document.querySelector('#mbox .mbody');if(G().isOpen('modal')&&mb){if(!$('rfCline'))mb.insertAdjacentHTML('beforeend',CONSENT_HTML);done();return}
    if(n<10||document.body.classList.contains('aiopen')){setTimeout(function(){wait(n+1)},n<10?500:2000);return} /* AI 对话开着时不弹底部横幅，免得挡住发送键（真模型实测发现） */
    var d=document.createElement('div');d.id='rfConsent';d.innerHTML=CONSENT_HTML+'<button class="btn primary" id="rfCok">知道了</button>';document.body.appendChild(d);$('rfCok').onclick=function(){done();d.remove()}})(0)}

/* ================= 菜单挂载 ================= */
function mount(){var side=$('side');if(!side)return;var ref=$('bIO')||null;
  function add(id,txt,fn){if($(id))return;var b=document.createElement('button');b.className='btn';b.id=id;b.textContent=txt;b.onclick=function(){side.classList.remove('open');fn()};if(ref)side.insertBefore(b,ref);else side.appendChild(b)}
  var hd=document.createElement('div');hd.className='sgrp';hd.textContent='九州霸业';if(ref)side.insertBefore(hd,ref);else side.appendChild(hd);
  add('bRfDom','🏯 领地与附庸',dominion);add('bRfExp','🌀 秘境远征',expedition);add('bRfTour','🏆 宗门大比',tourney);add('bRfWar','⚔️ 战报',warReport);add('bRfRoster','👥 弟子档案',roster);add('bRfCat','📚 成就与图鉴',catalogue);
  add('bRfSlot','🗂️ 存档位',slots);add('bRfSet','⚙️ 设置',settings)}
mount();bootOffline();consentCheck();
window.__release={settings:settings,dominion:dominion,warReport:warReport,expedition:expedition,tourney:tourney,roster:roster,catalogue:catalogue,slots:slots,errlog:errlog,privacy:privacy,offlineSettle:offlineSettle,get set(){return Object.assign({},set)}};
})();

/* 浮空仙门 v6.4 · 云海九州：界面（地图 HUD / 底部抽屉面板 / 事件 / 外交 / 坊市 / 拍卖 / 编年史） */
(function(){
'use strict';
var X=window.__XWI;var G=function(){return window.__game};
function S(){return G().S}function W(){return X.W()}
var REG=X.REG,FAC=X.FAC,GOODS=X.GOODS,GK=X.GK,clamp=X.clamp;
function $(id){return document.getElementById(id)}
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function fmt(n){return G().fmt(n)}
function toast(m,o){X.toast(m,o)}
var ui={},sheet=null,stack=[],evHold=0,hudT=0;X.ui=ui;

/* ---------- 骨架 ---------- */
ui.init=function(){
  var top=document.createElement('div');top.id='wtop';top.className='panel';document.body.appendChild(top);
  var hud=document.createElement('div');hud.id='whud';
  hud.innerHTML=[['wHome','🏯','回宗'],['wFac','⚔️','势力'],['wMkt','💰','坊市'],['wMis','🚶','弟子'],['wChr','📜','史册'],['wEv','❗','事件']].map(function(b){return '<button class="btn wb" id="'+b[0]+'"><i>'+b[1]+'</i><span>'+b[2]+'</span><em></em></button>'}).join('');
  document.body.appendChild(hud);
  sheet=document.createElement('div');sheet.id='wsheet';sheet.className='panel';sheet.innerHTML='<div class="wsh"><b id="wsT"></b><button class="btn" id="wsBack" title="返回">‹</button><button class="btn" id="wsX" title="关闭">✕</button></div><div class="wsb" id="wsB"></div>';
  document.body.appendChild(sheet);
  $('wsX').onclick=ui.close;$('wsBack').onclick=function(){ui.back()};
  $('wHome').onclick=function(){X.exit()};$('wFac').onclick=function(){ui.factions()};$('wMkt').onclick=function(){ui.market()};
  $('wMis').onclick=function(){ui.missions()};$('wChr').onclick=function(){ui.chron()};$('wEv').onclick=function(){evHold=0;showEvent(true)};
  // 宗门视角下的入口
  var wb=document.createElement('button');wb.className='btn';wb.id='bWorld';wb.innerHTML='<i>🗺️</i><span>九州</span><em></em>';wb.title='进入云海九州大地图';wb.onclick=function(){X.enter()};
  var mb=$('mbtn');if(mb)mb.insertBefore(wb,mb.firstChild);else{var ac=$('actions');if(ac)ac.appendChild(wb)}
  sheet.addEventListener('click',onSheetClick)};
ui.hud=function(){var w=W();if(!w)return;var t=$('wtop');var f=w.fortune,tn=f>0.66?'顺':f<0.33?'逆':'平';
  var mw=w.wars.filter(function(x){return x.a==='P'||x.b==='P'}).length;
  var h='🗺️ 云海九州 · 第'+X.day()+'天 · <span class="'+(w.karma>=0?'kg':'kb')+'">'+(w.karma>=0?'善缘 ':'恶业 ')+Math.abs(Math.round(w.karma))+'</span> · 天道'+tn+' · 战力 '+X.playerPower()+(mw?' · <span class="kb">⚔ 交战 '+mw+'</span>':'');
  if(t._h!==h){t._h=h;t.innerHTML=h}
  var n=w.evq.length,e=$('wEv');if(e){e.style.display=n?'':'none';e.querySelector('em').textContent=n||''}
  var m=$('wMis');if(m)m.querySelector('em').textContent=w.missions.length||'';
  var wb=$('bWorld');if(wb){var em=wb.querySelector('em');var k=n+(w.auc.cur?1:0);em.textContent=k?k:'';wb.classList.toggle('alert',k>0)}};
/* ---------- 抽屉：push 一层视图；返回键先逐层后退 ---------- */
function open(title,html,render,mode){if(mode==='p')stack.push(render);else if(mode==='r'&&stack.length)stack[stack.length-1]=render;else stack=[render];$('wsT').textContent=title;$('wsB').innerHTML=html;sheet.classList.add('open');$('wsBack').style.display=stack.length>1?'':'none';$('wsB').scrollTop=0;try{G().layout()}catch(e){}}
function rerender(){var r=stack[stack.length-1];if(r)r('r')}
ui.rerender=rerender;
ui.isOpen=function(){return sheet&&sheet.classList.contains('open')};
ui.close=function(){if(!sheet)return;sheet.classList.remove('open');stack=[]};
ui.back=function(){if(!ui.isOpen())return false;if(stack.length>1){stack.pop();stack[stack.length-1]('r')}else ui.close();return true};
var acts={},aid=0;function btn(label,fn,cls,dis){var id='a'+(++aid);acts[id]=fn;return '<button class="btn wbtn '+(cls||'')+'" data-a="'+id+'"'+(dis?' disabled':'')+'>'+label+'</button>'}
function onSheetClick(e){var b=e.target.closest&&e.target.closest('[data-a]');if(!b||b.disabled)return;var f=acts[b.getAttribute('data-a')];if(f){G().hap(8);f()}}
function relBar(v){var c=v>=50?'#7fd08a':v>=0?'#e8c36a':v>-50?'#f0a060':'#ff6f61';return '<span class="rb"><span style="width:'+Math.abs(v)/2+'%;background:'+c+';'+(v<0?'right:50%':'left:50%')+'"></span></span><b style="color:'+c+'">'+(v>0?'+':'')+v+'</b>'}
function tags(f){var w=W(),t=[];if(X.treaty('ally','P',f))t.push('<span class="tg ok">盟友</span>');if(X.warOf('P',f))t.push('<span class="tg bad">交战</span>');if(X.treaty('truce','P',f))t.push('<span class="tg">停战</span>');
  w.treaties.forEach(function(x){if(x.t==='tribute'&&((x.from===f&&x.to==='P')||(x.from==='P'&&x.to===f)))t.push('<span class="tg">'+(x.to==='P'?'向我朝贡':'我方进贡')+'</span>')});if(X.treaty('hostage','P',f))t.push('<span class="tg">质子</span>');if(!w.fac[f].alive)t.push('<span class="tg bad">式微</span>');return t.join('')}

/* ---------- 势力 ---------- */
ui.factions=function(md){var w=W(),pp=X.playerPower();acts={};
  var h='<p class="wnote">本宗战力 <b>'+pp+'</b> · 好感 ≥50 可结盟，≥20 可交换质子。点按势力查看外交。</p>';
  w.fac.forEach(function(f,i){var F=FAC[i];h+='<div class="fcard" data-a="'+(function(){var id='f'+i;acts[id]=function(){ui.fac(i)};return id})()+'"><div class="fh"><i style="background:'+F.col+'"></i><b>'+F.name+'</b><small>'+X.CAMP[F.camp]+'</small>'+tags(i)+'</div>'+
    '<div class="fr"><span>'+F.title+F.leader+'（'+X.TRAIT[F.trait].n+'）</span><span>战力 '+Math.round(f.pow)+' · 领地 '+X.regionsOf(i).length+'</span></div><div class="fr">好感 '+relBar(f.rel.P)+'</div></div>'});
  var wars=w.wars.map(function(x){return X.fname(x.a)+' ⚔ '+X.fname(x.b)}),al=w.treaties.filter(function(x){return x.t==='ally'}).map(function(x){return X.fname(x.a)+' 🤝 '+X.fname(x.b)});
  h+='<p class="wnote">天下战事：'+(wars.join('，')||'暂无')+'<br>盟约：'+(al.join('，')||'暂无')+'</p>';
  open('⚔️ 九州势力',h,ui.factions,md||'n')};
function giftCost(){return 150+S().level*50}
ui.fac=function(i,md){var w=W(),f=w.fac[i],F=FAC[i],pp=X.playerPower(),r=f.rel.P,war=X.warOf('P',i),al=X.treaty('ally','P',i);acts={};
  var others=Object.keys(f.rel).filter(function(k){return k!=='P'}).map(function(k){return [+k,f.rel[k]]}).sort(function(a,b){return b[1]-a[1]});
  var h='<div class="fh big"><i style="background:'+F.col+'"></i><b>'+F.name+'</b><small>'+X.CAMP[F.camp]+'</small>'+tags(i)+'</div>'+
    '<p>'+F.title+'：<b>'+F.leader+'</b>（'+X.TRAIT[F.trait].n+'）<br>志向：'+F.goal+'<br>战力 <b>'+Math.round(f.pow)+'</b>（本宗 '+pp+'）· 财富 '+fmt(f.wealth)+' · 领地：'+(X.regionsOf(i).map(function(x){return REG[x.id].name}).join('、')||'无')+'</p>'+
    '<p>对本宗好感 '+relBar(r)+'</p><p class="wnote">交好：'+others.slice(0,2).map(function(o){return FAC[o[0]].name+'('+o[1]+')'}).join('、')+'　交恶：'+others.slice(-2).map(function(o){return FAC[o[0]].name+'('+o[1]+')'}).join('、')+'</p><div class="wgrid">';
  var alive=f.alive;
  h+=btn('🎁 赠礼<small>'+giftCost()+' 灵石</small>',function(){diplo('gift',i)},'',!alive||war);
  h+=btn('📜 遣使出使<small>派弟子 · 好感↑</small>',function(){ui.pick('envoy',F.home)},'',!alive||!!war);
  h+=btn('🤝 结盟<small>好感 ≥50</small>',function(){diplo('ally',i)},'',!alive||!!war||!!al||r<50);
  h+=war?btn('🕊️ 议和<small>停战 10 日</small>',function(){diplo('peace',i)},'',false):btn('⚔️ 宣战',function(){diplo('war',i)},'danger',!alive||!!X.treaty('truce','P',i)||!!X.treaty('hostage','P',i));
  h+=btn('📦 索要朝贡<small>需战力 ≥1.5 倍</small>',function(){diplo('demand',i)},'',!alive||pp<f.pow*1.5);
  h+=btn('📦 进献朝贡<small>每 3 日 80 灵石</small>',function(){diplo('offer',i)},'',!alive);
  h+=btn('👥 交换质子<small>好感 ≥20 · 20 日</small>',function(){ui.pick('hostage',F.home)},'',!alive||!!war||r<20);
  h+=btn('🏆 邀约大比<small>100 灵石</small>',function(){diplo('duel',i)},'',!alive||!!war);
  h+=btn('📑 签订契约',function(){diplo('contract',i)},'',!alive||!!war||r<0);
  h+=btn('💬 当面交谈<small>'+(window.__AI&&window.__AI.can('npc')?'云端扮演':'离线规则')+'</small>',function(){window.__AIUI&&window.__AIUI.talk('f'+i)},'',false);
  h+=btn('📍 查看领地',function(){ui.close();X.wc.goal={tx:REG[F.home].x,tz:REG[F.home].z+6,dist:110}},'',false);
  h+='</div>';open('外交 · '+F.name,h,function(m){ui.fac(i,m)},md||'p')};
function diplo(k,i){var w=W(),f=w.fac[i],F=FAC[i],pp=X.playerPower(),s=S(),r;
  if(k==='gift'){var c=giftCost();if(s.res.stone<c){toast('灵石不足');return}s.res.stone-=c;var dl=X.ri(6,10)+(F.trait==='tan'?5:0);X.act('faction.relation',{a:i,b:'P',delta:dl},'player');toast('🎁 '+F.name+'收下厚礼，好感 +'+dl)}
  else if(k==='ally'){var ch=clamp((f.rel.P-40)/40+(pp/f.pow)*0.3,0.1,0.95);if(Math.random()<ch){X.act('faction.ally',{a:'P',b:i},'player');toast('🤝 与'+F.name+'结为同盟！')}else{X.act('faction.relation',{a:i,b:'P',delta:-2},'player');toast(F.title+F.leader+'婉拒结盟：「时机未到」')}}
  else if(k==='war'){G().modal('⚔️ 向'+F.name+'宣战？','宣战后对方会袭扰宗门（每日约四成几率），交战期间无法与其通商。'+((F.camp==='zheng'||F.camp==='fan'||F.camp==='shang')&&f.rel.P>0?'<br>无故攻伐'+X.CAMP[F.camp]+'会增加<b>恶业</b>。':''),[
    {label:'确定宣战',primary:true,fn:function(){X.act('faction.declare_war',{a:'P',b:i},'player');if((F.camp==='zheng'||F.camp==='fan'||F.camp==='shang')&&f.rel.P>-50)X.act('player.karma',{delta:-6},'player');toast('已向'+F.name+'宣战');ui.fac(i,'r')}},{label:'取消',fn:function(){}}],true);return}
  else if(k==='peace'){var wr=X.warOf('P',i);var mine=wr.a==='P'?wr.score:-wr.score;var ok=mine>=2||f.weary>4||pp>f.pow*0.9;
    if(ok){X.act('faction.make_peace',{a:'P',b:i,days:10},'player');toast('🕊️ '+F.name+'同意停战 10 日')}else{G().modal('🕊️ 议和','对方自恃占优，要求赔偿 400 灵石才肯停战。',[{label:'赔偿 400 灵石',primary:true,fn:function(){if(s.res.stone<400){toast('灵石不足');return}s.res.stone-=400;X.act('faction.make_peace',{a:'P',b:i,days:10},'player');toast('🕊️ 已停战');ui.fac(i,'r')}},{label:'继续打',fn:function(){}}],true);return}}
  else if(k==='demand'){if(Math.random()<0.75){X.act('faction.tribute',{from:i,to:'P',amt:Math.max(30,Math.round(f.wealth*0.05)),days:15},'player');X.act('faction.relation',{a:i,b:'P',delta:-15},'player');toast('📦 '+F.name+'慑于威势，答应朝贡 15 日')}else{X.act('faction.relation',{a:i,b:'P',delta:-10},'player');toast(F.name+'拒绝朝贡，好感 -10')}}
  else if(k==='offer'){X.act('faction.tribute',{from:'P',to:i,amt:80,days:12},'player');X.act('faction.relation',{a:i,b:'P',delta:18},'player');if(X.warOf('P',i))X.act('faction.make_peace',{a:'P',b:i,days:12},'player');toast('📦 向'+F.name+'称臣纳贡，好感 +18')}
  else if(k==='duel'){if(s.res.stone<100){toast('灵石不足');return}s.res.stone-=100;var c=X.powCheck(f.pow*0.3);if(c.ok){X.act('player.res',{res:'rep',amt:100},'player');X.act('faction.relation',{a:i,b:'P',delta:5},'player');X.chron('🏆 浮空仙门与'+F.name+'切磋论道，技高一筹。','ev');toast('🏆 大比获胜！声望 +100')}
    else{X.act('player.res',{res:'rep',amt:15},'player');X.act('faction.relation',{a:i,b:'P',delta:3},'player');toast('🏆 惜败于'+F.name+'，声望 +15')}}
  else if(k==='contract'){var o=X.contractOffer(i);G().modal('📑 '+F.name+'的契约',
    '每 <b>'+o.every+'</b> 日交付 <b>'+GOODS[o.good].ic+GOODS[o.good].n+' ×'+o.qty+'</b>，对方付 <b>'+o.pay+' 灵石</b>（高于市价约三成），为期 '+o.days+' 日。<br>当前持有：'+X.have(o.good)+'。<br><span style="color:#ffb4a8">按期交不出货或中途毁约：好感 -25、声望 -40。</span>',
    [{label:'签约',primary:true,fn:function(){X.signContract(o);toast('📑 契约已签订');ui.fac(i,'r')}},{label:'再想想',fn:function(){}}],true);return}
  ui.fac(i,'r');ui.hud()}
ui.diplo=diplo;

/* ---------- 区域 ---------- */
ui.region=function(r,md){var w=W(),R=w.regions[r],D=REG[r];acts={};var o=R.own;
  var h='<p>归属：<b style="color:'+(o==='P'?'#ffd86b':o===-1?'#ccc':FAC[o].col)+'">'+X.fname(o)+'</b> · 繁荣 '+Math.round(R.pros)+' · 凶险 '+'★'.repeat(D.danger)+(R.war?' · <span class="kb">战火</span>':'')+(R.dis?' · <span class="kb">灾荒</span>':'')+'</p>'+
    '<p class="wnote">'+D.sites.map(function(s){return X.SITE[s].ic+X.SITE[s].n}).join('　')+'<br>特产：'+D.prod.map(function(g){return GOODS[g].n}).join('、')+'　紧缺：'+D.dem.map(function(g){return GOODS[g].n}).join('、')+'</p>';
  h+='<table class="wt"><tr><th>货物</th><th>此地价</th><th>豫州价</th></tr>'+GK.map(function(g){var p=X.price(r,g),hp=X.price(4,g);return '<tr><td>'+GOODS[g].ic+GOODS[g].n+'</td><td class="'+(p>hp*1.2?'up':p<hp*0.8?'dn':'')+'">'+p+'</td><td>'+hp+'</td></tr>'}).join('')+'</table>';
  if(D.home)h+='<div class="wgrid">'+btn('🏯 回到宗门',function(){X.exit()},'primary')+btn('💰 本宗坊市',function(){ui.market('p')})+btn('💠 派弟子驻守本州灵脉',function(){ui.pick('garrison',4)},'',!!X.canKind('garrison',4))+'</div>';
  else{h+='<div class="wgrid">';['trade','train','explore','garrison','envoy','hostage','support'].forEach(function(k){var why=X.canKind(k,r);if(k==='hostage'&&(typeof o!=='number'||o<0))return;if(k==='support'&&(typeof o!=='number'||o<0||!X.treaty('ally','P',o)))return;if(k==='envoy'&&(typeof o!=='number'||o<0))return;
      h+=btn(X.MKIND[k].ic+' '+X.MKIND[k].n+'<small>'+(why||('单程约 '+X.oneWay(r).toFixed(1)+' 天'))+'</small>',function(){ui.pick(k,r)},'',!!why)});
    if(typeof o==='number'&&o>=0)h+=btn('🏛️ '+FAC[o].name+'外交',function(){ui.fac(o)});h+='</div>'}
  if(D.sites.indexOf('black')>=0){h+='<h4>🕯️ 黑市（飞剑传书交易，可能被骗，沾染恶业）</h4><div class="wgrid">';X.blackOffers(r).forEach(function(b,k){h+=btn(b.n+'<small>'+b.cost+' 灵石 · 被骗 '+Math.round(b.risk*100)+'% · 恶业 '+(-b.karma)+'</small>',function(){var res=X.blackBuy(r,k);if(res.err){toast(res.err);return}toast(res.txt,{now:true,dur:3500});ui.region(r,'r')},'',S().res.stone<b.cost)});h+='</div>'}
  if(D.sites.indexOf('auction')>=0)h+='<h4>🔨 万宝楼拍卖</h4><p>'+(w.auc.cur?'正在拍卖：<b>'+X.aucItem().n+'</b>　'+btn('进入竞拍',function(){ui.close();showAuction()},'primary'):'下一场：第 '+w.auc.next+' 天')+'</p>';
  open((D.home?'🏯 ':'')+D.name,h,function(m){ui.region(r,m)},md||'n')};

/* ---------- 派遣 ---------- */
var pickSel={seed:null,good:null,qty:0};
ui.pick=function(k,r,md){var w=W();acts={};if(md!=='r')pickSel={seed:null,good:null,qty:0};var free=X.freeDisciples();
  if(pickSel.seed==null&&free[0])pickSel.seed=free[0].seed;
  var h='<p>目的地：<b>'+REG[r].name+'</b> · 单程约 '+X.oneWay(r).toFixed(1)+' 天'+({train:' · 停留 1 天，修为大进',explore:' · 收获灵石、妖丹、符箓，可能负伤',garrison:' · 长驻，每 1/4 天产出 12 灵石 + 6 灵气，随时可召回',envoy:' · 抵达后好感 +9~15',hostage:' · 为质 20 日，双方互不攻伐，好感 +25',support:' · 停留 3 日，每日助阵一次，胜负计入盟友战局；战局 ≥8 时盟友夺下敌方领地',trade:' · 在豫州进货，到地卖出'}[k]||'')+'</p>';
  if(!free.length)h+='<p class="kb">没有空闲弟子（外出、闭关中的弟子不能派遣）。回宗门招募更多弟子吧。</p>';
  else{h+='<h4>选择弟子</h4><div class="wgrid dl">';free.forEach(function(d){h+=btn(d.name+'<small>'+G().stageText(d)+'</small>',function(){pickSel.seed=d.seed;ui.pick(k,r,'r')},pickSel.seed===d.seed?'sel':'')});h+='</div>'}
  var est=null;
  if(k==='trade'){h+='<h4>选择货物（豫州进价 → '+REG[r].name+'售价）</h4><div class="wgrid gl">';
    GK.forEach(function(g){var hp=X.price(4,g),tp=X.price(r,g);h+=btn(GOODS[g].ic+GOODS[g].n+'<small>'+hp+' → '+tp+(GOODS[g].res?' · 库存 '+X.have(g):'')+'</small>',function(){pickSel.good=g;pickSel.qty=0;ui.pick(k,r,'r')},(pickSel.good===g?'sel ':'')+(tp>hp*1.15?'good':''))});h+='</div>';
    if(pickSel.good){var g=pickSel.good,big=GOODS[g].base>=30,qs=big?[3,6,10]:[15,30,60];if(!pickSel.qty)pickSel.qty=qs[1];
      h+='<h4>数量</h4><div class="wgrid q3">'+qs.map(function(q){return btn('×'+q,function(){pickSel.qty=q;ui.pick(k,r,'r')},pickSel.qty===q?'sel':'')}).join('')+'</div>';
      est=X.tradeEst(r,g,pickSel.qty);h+='<p>'+(GOODS[g].res?'动用库存（按豫州售价计成本 '+est.cost+'）':'进货花费 <b>'+est.cost+'</b> 灵石')+' · 预计售得 <b>'+est.rev+'</b> · 预计<b class="'+(est.profit>=0?'kg':'kb')+'">'+(est.profit>=0?'赚 ':'亏 ')+Math.abs(est.profit)+'</b><br><small class="wnote">到货时按当地实时行情成交，大批量会压低售价。</small></p>'}}
  var can=free.length&&(k!=='trade'||pickSel.good);
  h+='<div class="wgrid one">'+btn('✔ 派出',function(){var res=X.dispatch(k,r,{seed:pickSel.seed,good:pickSel.good,qty:pickSel.qty});if(res.err){toast(res.err);return}
    toast(X.MKIND[k].ic+' '+res.m.dn+'启程前往'+REG[r].name);ui.close();X.syncMap(false);ui.hud()},'primary',!can)+'</div>';
  open(X.MKIND[k].ic+' '+X.MKIND[k].n+' · '+REG[r].name,h,function(m){ui.pick(k,r,m)},md||'p')};

/* ---------- 弟子任务 ---------- */
var PH={go:'赶路中',stay:'执行中',back:'返程中'};
function mLine(m){var pr=m.ph==='stay'?(m.k==='garrison'?'驻守中 · 已产出 '+m.earn:'执行中'):PH[m.ph]+' '+Math.round(m.p*100)+'%';return X.MKIND[m.k].ic+' <b>'+esc(m.dn)+'</b> · '+X.MKIND[m.k].n+' → '+REG[m.r].name+'<br><small>'+pr+(m.k==='trade'?' · '+GOODS[m.good].n+'×'+m.qty+(m.ph!=='go'?' · '+(m.earn>=0?'赚 ':'亏 ')+Math.abs(m.earn):''):'')+(m.hurt?' · 负伤':'')+'</small>'}
ui.missions=function(md){var w=W();acts={};var h='';
  if(!w.missions.length)h+='<p class="wnote">暂无外出弟子。点地图上的州域即可派遣：跑商、历练、探秘境、驻守灵脉、出使。</p>';
  w.missions.forEach(function(m){h+='<div class="mrow"><div>'+mLine(m)+'</div>'+(m.ph!=='back'?btn('召回',function(){X.recall(m.id);ui.missions('r')}):'')+'</div>'});
  h+='<p class="wnote">累计：跑商 '+w.stats.trades+' 次，净赚 '+w.stats.profit+' 灵石 · 完成任务 '+w.stats.missions+' 次</p>';
  if(w.contracts.length){h+='<h4>📑 契约</h4>';w.contracts.forEach(function(c){h+='<div class="mrow"><div>'+FAC[c.f].name+'：每 '+c.every+' 日交 '+GOODS[c.good].n+'×'+c.qty+' → '+c.pay+' 灵石<br><small>下次交付第 '+Math.ceil(c.next)+' 天 · 持有 '+X.have(c.good)+' · 至第 '+Math.floor(c.until)+' 天</small></div>'+btn('毁约',function(){X.breakContract(c,'主动毁约');ui.missions('r')},'danger')+'</div>'})}
  open('🚶 外出弟子',h,ui.missions,md||'n')};
ui.mission=function(id){var m=X.mById(id);if(!m)return;acts={};var h='<p>'+mLine(m)+'</p><div class="wgrid">'+(m.ph!=='back'?btn('召回',function(){X.recall(m.id);ui.close()}):'')+btn('全部外出弟子',function(){ui.missions('p')})+'</div>';open('🚶 '+m.dn,h,function(){ui.mission(id)})};

/* ---------- 坊市 ---------- */
function tradeHome(g,q,sell){var w=W();if(sell){if(X.have(g)<q){toast(GOODS[g].n+'不足');return}var v=X.trade(4,g,q,true);X.addGood(g,-q);S().res.stone+=v;toast('卖出 '+GOODS[g].n+'×'+q+'，得灵石 '+v)}
  else{var c=X.quote(4,g,q,false);if(S().res.stone<c){toast('灵石不足');return}S().res.stone-=c;X.trade(4,g,q,false);X.addGood(g,q);toast('买入 '+GOODS[g].n+'×'+q+'，花费 '+c)}ui.market('r')}
ui.tradeHome=tradeHome;
ui.market=function(md){var w=W();acts={};
  var h='<p class="wnote">豫州坊市即时买卖；他州差价靠派弟子「跑商」赚取。战乱、灾荒会让物价剧烈波动。</p><table class="wt mk"><tr><th>货物</th><th>持有</th><th>买</th><th>卖</th><th></th></tr>';
  GK.forEach(function(g){var q=GOODS[g].base>=30?2:10;h+='<tr><td>'+GOODS[g].ic+GOODS[g].n+'</td><td>'+X.have(g)+'</td><td>'+X.price(4,g)+'</td><td>'+Math.round(X.price(4,g)*0.92)+'</td><td class="tb">'+btn('买'+q,function(){tradeHome(g,q,false)},'mini')+btn('卖'+q,function(){tradeHome(g,q,true)},'mini',X.have(g)<q)+'</td></tr>'});
  h+='</table><h4>📈 获利商路（每趟估算）</h4>';
  var routes=[];REG.forEach(function(R){if(R.home||X.canKind('trade',R.id))return;GK.forEach(function(g){var q=GOODS[g].base>=30?6:30;if(GOODS[g].res&&X.have(g)<q)return;var e=X.tradeEst(R.id,g,q);if(e.profit>0)routes.push({r:R.id,g:g,q:q,p:e.profit})})});
  routes.sort(function(a,b){return b.p-a.p});routes.slice(0,4).forEach(function(x){h+='<div class="mrow"><div>'+GOODS[x.g].ic+GOODS[x.g].n+'×'+x.q+' → '+REG[x.r].name+'<br><small>预计赚 <b class="kg">'+x.p+'</b> 灵石 · 单程 '+X.oneWay(x.r).toFixed(1)+' 天</small></div>'+btn('跑商',function(){ui.pick('trade',x.r,'p');pickSel.good=x.g;pickSel.qty=x.q;ui.pick('trade',x.r,'r')},'primary')+'</div>'});
  if(!routes.length)h+='<p class="wnote">暂时没有明显获利的商路。</p>';
  h+='<h4>🔨 徐州万宝楼拍卖会</h4><p>'+(w.auc.cur?'正在拍卖：<b>'+X.aucItem().n+'</b>（'+X.aucItem().d+'）　'+btn('进入竞拍',function(){ui.close();showAuction()},'primary'):'每 8 天一场，下一场：第 '+w.auc.next+' 天')+'</p>';
  h+='<h4>🕯️ 黑市</h4><p class="wnote">梁州、兖州有黑市：货便宜，但可能被骗，且沾染恶业。点地图上的州域进入。</p>';
  var sc=md==='r'?$('wsB').scrollTop:0;open('💰 坊市',h,ui.market,md||'n');if(sc)$('wsB').scrollTop=sc};

/* ---------- 编年史 ---------- */
ui.chron=function(md){var w=W();acts={};var h='<div class="wgrid">'+btn('🖋️ 史官卷<small>'+w.ai.annals.length+' 篇</small>',function(){window.__AIUI&&window.__AIUI.annals()})+btn('🔮 天道推演<small>'+w.ai.reports.length+' 条记录</small>',function(){window.__AIUI&&window.__AIUI.reports()})+btn('⚔️ 战报<small>'+w.wars.length+' 场战事</small>',function(){window.__release&&window.__release.warReport()})+'</div><p class="wnote">下面是逐日流水；史官会定期把它撰成篇章。</p><div class="chr">'+w.chron.slice().reverse().slice(0,80).map(function(c){return '<p><b>第'+c.d+'天</b>　'+esc(c.t)+'</p>'}).join('')+'</div>';open('📜 九州编年史',h,ui.chron,md||'n')};

/* ---------- 事件 ---------- */
function showEvent(force){var w=W(),ev=w.evq[0];if(!ev)return false;var b=X.evBody(ev);
  var kn={jie:['劫','#ff8a7a'],yuan:['缘','#8fe39a'],zhong:['事','#e8c36a'],karma:['业','#c9a0ff'],lu:['途','#8fd3ff']}[ev.k]||['事','#e8c36a'];
  var tut=w.tut||(w.tut={}),first=!tut.ev;if(first)tut.ev=1;
  var html=(first?'<p class="wnote wtut">📜 <b>九州事件</b>：天道每隔几日降下一件事。选一个选项即作出决断，结果写入史册；灰色选项表示资源不够。暂时不想处理可点右上角 ✕ 搁置，之后点底部「❗ 事件」再决断。</p>':'')+'<p><span class="evk" style="border-color:'+kn[1]+';color:'+kn[1]+'">天道 · '+kn[0]+'</span> 第'+ev.d+'天</p><p>'+esc(ev.txt)+'</p>'+(w.evq.length>1?'<p class="wnote">另有 '+(w.evq.length-1)+' 件事待决</p>':'');
  G().modal(ev.t,html,b.ch.map(function(c,i){var ok=X.canChoose(c);return {label:c.l+(ok?'':'（资源不足）'),primary:i===0&&ok,fn:function(){
    if(!ok){toast('资源不足，无法选择此项');evHold=0;return}var r=X.resolveEvent(ev.uid,i);if(r.ok){toast(r.txt||'已决断',{now:true,dur:4200})}evHold=Date.now()+2500;ui.hud();if(ui.isOpen())rerender()}}}),true);
  var mc=$('mclose');if(mc)mc.onclick=function(){G().closeModal();evHold=Date.now()+25000;toast('事件已搁置，可点「❗」随时处理')};return true}
ui.showEvent=showEvent;
/* ---------- 拍卖 ---------- */
function showAuction(note){var w=W(),c=w.auc.cur;if(!c)return;c.shown=1;var it=X.aucItem(),st=X.aucStep();
  var lead=c.lead==='P'?'<b class="kg">你</b>':c.lead===-1?'无人出价':FAC[c.lead].name;
  var html='<p><b>'+it.n+'</b><br>'+it.d+'</p><p>当前价 <b>'+c.price+'</b> 灵石 · 领先：'+lead+'<br>同场竞拍：'+c.bidders.map(function(b){return FAC[b.f].name}).join('、')+'</p>'+(note?'<p class="wnote">'+esc(note)+'</p>':'')+'<p class="wnote">你的灵石：'+Math.floor(S().res.stone)+'</p>';
  var nx=c.lead===-1?c.price:c.price+st;
  G().modal('🔨 万宝楼拍卖会',html,[
    {label:c.lead==='P'?'等待落槌（你已领先）':'出价 '+nx+' 灵石',primary:true,fn:function(){if(c.lead==='P'){fin();return}var r=X.aucBid();if(r.err){toast(r.err);setTimeout(function(){showAuction()},30);return}setTimeout(function(){showAuction(r.txt)},30)}},
    {label:c.lead==='P'?'落槌成交':'放弃，看他人竞得',fn:fin}],true);
  function fin(){var r=X.aucClose();if(r)toast('🔨 '+r.txt,{now:true,dur:4000});ui.hud()}}
ui.showAuction=showAuction;

/* ---------- 每帧 ---------- */
/* v6.9.2 任务 0-4：首次进入大地图时的一次性指引（不弹模态框，不挡事件与拍卖） */
function mapGuide(){var w=W(),tut=w.tut||(w.tut={});if(tut.map||$('wGuide'))return;tut.map=1;
  var el=document.createElement('div');el.id='wGuide';el.className='panel';
  el.innerHTML='<b>🗺️ 初入九州</b><p>• 点某一州可查看并<b>派遣弟子</b>（跑商、历练、出使），结果写入弟子小传。</p><p>• 底部「💰 坊市」买卖各州特产，低买高卖；「⚔️ 势力」结交或宣战。</p><p>• 出现「❗ 事件」时点它作出决断；「🏯 回宗」返回仙山。</p><button class="btn primary" id="wGuideOK">知道了</button>';
  document.body.appendChild(el);$('wGuideOK').onclick=function(){el.remove()};setTimeout(function(){if(el.parentNode)el.remove()},30000);var seen=0,iv=setInterval(function(){if(!el.parentNode){clearInterval(iv);return}var on=!!(window.__XW&&window.__XW.active);if(on)seen=1;else if(seen){el.remove();clearInterval(iv)}},400)}
ui.mapGuide=mapGuide;
ui.frame=function(dt){var w=W();hudT+=dt;if(hudT>0.5){hudT=0;ui.hud()}
  if(!(w.tut&&w.tut.map)&&window.__XW&&window.__XW.active&&document.body.classList.contains('world'))mapGuide();
  var g=G();if(!g)return;var busy=g.isOpen('modal')||$('side').classList.contains('open')||!!(window.__AIUI&&window.__AIUI.isOpen());
  if(w.auc.cur&&w.d>w.auc.cur.open+1.5&&!busy){var r=X.aucClose();if(r)toast('🔨 拍卖结束：'+r.txt)}
  if(busy||Date.now()<evHold)return;
  if(w.auc.cur&&!w.auc.cur.shown){showAuction();return}
  if(w.evq.length)showEvent()};
})();

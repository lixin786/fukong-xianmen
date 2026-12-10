/* 浮空仙门 v6.5 · 第二期界面：AI 设置 / NPC 对话 / 天道推演记录 / 史官卷 / 状态提示
   沿用 v6.3 触屏规范：触控目标 ≥44px、安全区、提示走统一队列；返回键逐层后退；软键盘弹出时面板底边跟随 --kb 上移。 */
(function(){
'use strict';
var AI=window.__AI,X=window.__XWI;if(!AI||!X)return;
var G=function(){return window.__game};function S(){return G().S}function W(){return X.W()}
function $(id){return document.getElementById(id)}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function toast(m,o){try{G().toast(m,o)}catch(e){}}
var UI=window.__AIUI={};AI.ui=UI;

/* ---------- 骨架 ---------- */
var ov=document.createElement('div');ov.id='aiov';ov.className='panel';
ov.innerHTML='<div class="aih"><button class="btn" id="aiBack" title="返回">‹</button><b id="aiT"></b><button class="btn" id="aiX" title="关闭">✕</button></div><div class="aib" id="aiB"></div><div class="aif" id="aiF"></div>';
document.body.appendChild(ov);
var pill=document.createElement('div');pill.id='aist';document.body.appendChild(pill);
var stack=[],acts={},aid=0,cur=null;
function btn(label,fn,cls,dis,extra){var id='x'+(++aid);acts[id]=fn;return '<button class="btn abtn '+(cls||'')+'" data-x="'+id+'"'+(dis?' disabled':'')+(extra||'')+'>'+label+'</button>'}
ov.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-x]');if(!b||b.disabled)return;var f=acts[b.getAttribute('data-x')];if(f){try{G().hap(8)}catch(er){}f(b)}});
$('aiX').onclick=function(){UI.close()};$('aiBack').onclick=function(){UI.back()};
function open(title,body,foot,render,mode){if(mode==='p')stack.push(render);else if(mode==='r'&&stack.length)stack[stack.length-1]=render;else stack=[render];
  cur=render;$('aiT').innerHTML=title;$('aiB').innerHTML=body;$('aiF').innerHTML=foot||'';$('aiF').style.display=foot?'':'none';
  ov.classList.add('open');document.body.classList.add('aiopen');$('aiBack').style.display=stack.length>1?'':'none';if(mode!=='r')$('aiB').scrollTop=0;kb()}
UI.isOpen=function(){return ov.classList.contains('open')};
UI.close=function(){if(!UI.isOpen())return;if(talkId)AI.cancelTalk();talkId=null;ov.classList.remove('open');document.body.classList.remove('aiopen');stack=[];cur=null;acts={};
  try{var a=document.activeElement;if(a&&a.blur)a.blur()}catch(e){}try{G().refresh()}catch(e){}};
UI.back=function(){if(!UI.isOpen())return false;var a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&kbH()>0){a.blur();return true}
  if(stack.length>1){if(talkId)AI.cancelTalk();talkId=null;stack.pop();stack[stack.length-1]('r')}else UI.close();return true};
function rerender(){if(cur)cur('r')}

/* ---------- 软键盘：原生层推 --kbn；网页用 visualViewport；窗口自己缩了就不再叠加 ---------- */
var maxH={};function kbH(){var o=innerWidth>innerHeight?'l':'p';maxH[o]=Math.max(maxH[o]||0,innerHeight);var vv=window.visualViewport;
  var v=vv?Math.max(0,innerHeight-vv.height-vv.offsetTop):0;var n=window.__kbNative||0;if(innerHeight<maxH[o]-120)n=0;return Math.round(Math.max(v,n))}
function kb(){var h=kbH();document.documentElement.style.setProperty('--kb',h+'px');document.body.classList.toggle('kbup',h>0);
  if(h>0&&UI.isOpen()){var a=document.activeElement;if(a&&ov.contains(a)&&a.scrollIntoView)setTimeout(function(){try{a.scrollIntoView({block:'nearest'})}catch(e){}},60)}}
UI.kb=kb;
window.addEventListener('kbchange',kb);window.addEventListener('resize',kb);if(window.visualViewport){visualViewport.addEventListener('resize',kb);visualViewport.addEventListener('scroll',kb)}
ov.addEventListener('focusin',function(){setTimeout(kb,250)});

/* ---------- 状态提示 ---------- */
function syncPill(){var ks=Object.keys(AI.busy);if(!ks.length){pill.classList.remove('on');return}pill.textContent=AI.busy[ks[0]];pill.classList.add('on')}
AI.on(syncPill);AI.on(function(){if(UI.isOpen()&&cur&&cur._live)rerender()});

/* ---------- 通用小件 ---------- */
function impBar(v){var c=v>=40?'#7fd08a':v>=0?'#e8c36a':v>-40?'#f0a060':'#ff6f61';return '<span class="rb"><span style="width:'+Math.abs(v)/2+'%;background:'+c+';'+(v<0?'right:50%':'left:50%')+'"></span></span><b style="color:'+c+'">'+(v>0?'+':'')+v+'</b>'}
function modeTag(){return AI.can('npc')?'<span class="atag ok">云端</span>':'<span class="atag">离线 · 规则</span>'}
function fmtN(n){n=n|0;return n>=10000?(n/10000).toFixed(1)+'万':String(n)}
/* v6.9.6 每次调用的用量与费用（单价为 0 时只显示 token） */
function tokLine(t){if(!t)return '';var c=AI.cfg(),y=t.yuan||0;return '输入 '+fmtN(t.in)+' · 输出 '+fmtN(t.out)+' token'+(c.priceIn||c.priceOut?' · ¥'+(y<0.01?y.toFixed(4):y.toFixed(2)):'')}
UI.tokLine=tokLine;

/* ================= AI 设置 ================= */
var draft=null,testMsg='';
UI.settings=function(md){var c=draft||(draft=AI.cfg()),P=AI.PRESETS,ki=AI.keyInfo(),st=AI.stats(),w=W();acts={};
  var h='<p class="anote">在这里填你自己的大模型 API（兼容 OpenAI Chat Completions）。不填也能玩：天道、对话、史官会用离线规则版。</p>';
  h+='<div class="arow">'+btn(c.enabled?'🟢 云端 AI：已启用':'⚪ 云端 AI：未启用',function(){keep();draft.enabled=!draft.enabled;UI.settings('r')},c.enabled?'on wide':'wide')+'</div>';
  h+='<h4>服务商</h4><div class="agrid g3">';Object.keys(P).forEach(function(k){h+=btn(P[k].n,function(){keep();draft.preset=k;if(k!=='custom'){draft.base=P[k].base;draft.model=P[k].model}draft.extra='';UI.settings('r')},c.preset===k?'sel':'')});h+='</div>';
  var pr=P[c.preset]||P.custom;h+='<p class="anote">'+esc(pr.note)+'</p>';
  if(pr.keyUrl)h+='<div class="aline"><span>申请 Key：<code>'+esc(pr.keyUrl)+'</code></span>'+btn('📋 复制',function(){copy(pr.keyUrl)},'mini')+'</div>';
  h+='<label class="af"><span>Base URL</span><input id="aBase" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(c.base)+'" placeholder="https://…/v1"></label>';
  h+='<label class="af"><span>API Key</span><input id="aKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="'+(ki.has?'已保存 '+esc(ki.mask)+'，留空则不变':'粘贴你的 Key（sk-…）')+'"></label>';
  h+='<div class="aline"><span class="anote">'+(ki.has?'🔐 已保存：'+esc(ki.mask)+(ki.secure?'（安卓密钥库加密）':ki.web?'（仅存本机浏览器）':'（仅本次运行有效：本机密钥库不可用）')+(ki.host?' · 只发往 '+esc(ki.host):''):'尚未保存 Key')+'</span>'+(ki.has?btn('清除 Key',function(){keep();AI.clearKey();toast('已清除 API Key');UI.settings('r')},'mini danger'):'')+'</div>';
  h+='<label class="af"><span>模型名</span><input id="aModel" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(c.model)+'" placeholder="例如 deepseek-flash"></label>';
  h+='<label class="af"><span>温度 <b id="aTv">'+c.temp.toFixed(1)+'</b>'+(pr.noTemp?'（该服务商固定，不发送）':'')+'</span><input id="aTemp" type="range" min="0" max="1.5" step="0.1" value="'+c.temp+'"'+(pr.noTemp?' disabled':'')+'></label>';
  h+='<h4>天道性格</h4><div class="agrid g3">';Object.keys(AI.PERSONA).forEach(function(k){h+=btn(AI.PERSONA[k].n,function(){keep();w.ai.persona=k;toast('天道性格：'+AI.PERSONA[k].n);UI.settings('r')},w.ai.persona===k?'sel':'')});h+='</div>';
  h+='<p class="anote">'+esc(AI.PERSONA[w.ai.persona].d)+'。离线规则版同样受性格影响（跟随存档）。</p>';
  h+='<h4>天道推演频率</h4><div class="agrid g4">';[[5,'5 天'],[10,'10 天'],[20,'20 天'],[30,'30 天']].forEach(function(o){h+=btn(o[1],function(){keep();draft.every=o[0];UI.settings('r')},c.every===o[0]?'sel':'')});h+='</div>';
  h+='<p class="anote">游戏 1 天约等于现实 1.5 分钟（1× 速度）。每 10 天推演一次 ≈ 现实 15 分钟调用 1 次。</p>';
  h+='<h4>功能开关</h4><div class="agrid g3">'+[['td','🔮 天道推演'],['npc','💬 NPC 对话'],['sg','🖋️ 史官']].map(function(o){return btn((c.on[o[0]]?'✅ ':'⬜ ')+o[1],function(){keep();draft.on[o[0]]=!draft.on[o[0]];UI.settings('r')},c.on[o[0]]?'sel':'')}).join('')+'</div>';
  h+='<h4>费用控制</h4><div class="agrid g2"><label class="af"><span>每日调用上限（次）</span><input id="aCalls" type="number" inputmode="numeric" min="5" max="2000" value="'+c.dailyCalls+'"></label>'+
    '<label class="af"><span>每日 token 预算</span><input id="aTok" type="number" inputmode="numeric" min="5000" max="5000000" step="1000" value="'+c.dailyTokens+'"></label>'+
    '<label class="af"><span>超时（秒）</span><input id="aTo" type="number" inputmode="numeric" min="5" max="120" value="'+c.timeout+'"></label>'+
    '<label class="af"><span>输入单价（元/百万 token）</span><input id="aPin" type="number" inputmode="decimal" min="0" max="1000" step="0.1" value="'+c.priceIn+'"></label>'+
    '<label class="af"><span>输出单价（元/百万 token）</span><input id="aPout" type="number" inputmode="decimal" min="0" max="1000" step="0.1" value="'+c.priceOut+'"></label></div>';
  h+='<div class="agrid g2">'+btn((c.lowCost?'✅ ':'⬜ ')+'💰 省钱模式',function(){keep();draft.lowCost=!draft.lowCost;if(draft.lowCost){draft.every=Math.max(draft.every,30);draft.dailyCalls=Math.min(draft.dailyCalls,30)}UI.settings('r')},c.lowCost?'sel':'')+'</div>';
  h+='<div class="agrid g2">'+btn((c.stream!==false?'✅ ':'⬜ ')+'⌨️ 对话逐字显示',function(){keep();draft.stream=!(draft.stream!==false);UI.settings('r')},c.stream!==false?'sel':'')+'</div>';
  h+='<p class="anote">省钱模式：推演至少 30 天一次、每日最多 30 次、单次回复不超过 320 token，发给天道的世界摘要也会精简（势力、区域与新闻字段减少）。单价请按服务商官网价目填写，默认 0 只统计 token。</p>';
  h+='<details class="adv"><summary>高级：附加请求参数（JSON）</summary><textarea id="aExtra" class="iota" spellcheck="false" placeholder="'+esc(JSON.stringify(pr.extra||{}))+'">'+esc(c.extra)+'</textarea><p class="anote">留空则用服务商默认（上面灰字）。用于关闭思考模式等；服务商不认时会自动去掉重试一次。</p></details>';
  h+='<div class="agrid g2">'+btn('💾 保存',function(){saveForm(true)},'primary')+btn('🔌 测试连接',function(b){if(!saveForm(false))return;testMsg='⏳ 正在连接 '+esc(draft.model||'')+' …';UI.settings('r');
      AI.test().then(function(r){testMsg=esc(r.msg);if(UI.isOpen()&&cur===UI.settings)UI.settings('r')})})+'</div>';
  if(testMsg)h+='<p class="atest" id="aTest">'+testMsg+'</p>';
  h+='<h4>用量</h4><p class="anote">今日：调用 <b>'+st.calls+'</b> / '+c.dailyCalls+' 次 · 输入 '+fmtN(st.tin)+' · 输出 '+fmtN(st.tout)+' token（预算 '+fmtN(c.dailyTokens)+'）'+(st.fail?' · 失败 '+st.fail+' 次':'')+
    '<br>累计：'+st.allCalls+' 次 · '+fmtN(st.allTok)+' token（输入 '+fmtN(st.allIn|0)+' · 输出 '+fmtN(st.allOut|0)+'）'+(c.priceIn||c.priceOut?' · 估算费用 ¥'+AI.cost().yuan.toFixed(2):'')+(st.lastOk?'<br>最近成功：'+new Date(st.lastOk.at).toLocaleTimeString()+' · '+esc(st.lastOk.model)+' · '+(st.lastOk.ms/1000).toFixed(1)+' 秒':'')+
    (st.lastErr?'<br><span class="kb">最近错误：'+esc(st.lastErr.msg)+'</span>':'')+'</p>';
  h+='<div class="agrid g2">'+btn('🔮 立即推演一次',function(){saveForm(false);UI.close();AI.runTiandao(true)})+btn('📜 推演记录',function(){UI.reports('p')})+btn('🖋️ 史官卷',function(){UI.annals('p')})+btn('🧹 重置用量统计',function(){AI.resetStats();UI.settings('r')})+'</div>';
  h+='<p class="apriv">🔒 隐私：API Key 只保存在这台设备上'+(window.AndroidHost?'（Android 密钥库加密，页面脚本也读不到原文）':'')+'，不会写进存档，也不会出现在导出的存档码里。启用后，世界摘要和你与 NPC 的对话内容会发送给你选择的服务商，费用由你的账户承担。</p>';
  open('🤖 AI 天道设置',h,'',UI.settings,md||'n');
  var tr=$('aTemp');if(tr)tr.oninput=function(){$('aTv').textContent=(+tr.value).toFixed(1)}};
UI.settings._live=false;
function keep(){if(!draft)return;var g=function(id){var e=$(id);return e?e.value:null};
  if(g('aBase')!=null)draft.base=g('aBase');if(g('aModel')!=null)draft.model=g('aModel');if(g('aTemp')!=null)draft.temp=+g('aTemp');
  if(g('aCalls')!=null)draft.dailyCalls=+g('aCalls');if(g('aTok')!=null)draft.dailyTokens=+g('aTok');if(g('aTo')!=null)draft.timeout=+g('aTo');if(g('aExtra')!=null)draft.extra=g('aExtra');
  if(g('aPin')!=null)draft.priceIn=+g('aPin');if(g('aPout')!=null)draft.priceOut=+g('aPout');
  var k=$('aKey');if(k&&k.value.trim())draft._key=k.value.trim()}
function saveForm(say){keep();var c=draft;var bad=c.base?AI.urlCheck(c.base.replace(/\/+$/,'')+'/chat/completions'):'请填写 Base URL';
  if(bad){toast('⚠ '+bad,{now:true});return false}if(!String(c.model||'').trim()){toast('⚠ 请填写模型名',{now:true});return false}
  if(!AI.extraValid(c.extra)){toast('⚠ 附加参数不是合法的 JSON 对象',{now:true});return false}
  var key=c._key;delete c._key;AI.setCfg(c);draft=AI.cfg();
  if(key){var r=AI.setKey(key);if(r.err){toast('⚠ '+r.err,{now:true});return false}}
  if(say)toast(AI.ready()?'✅ 已保存，云端天道已就绪':!AI.cfg().enabled?'已保存（云端 AI 未启用，仍用离线规则版）':'已保存，但还缺 API Key',{now:true});
  if(UI.isOpen()&&cur===UI.settings)UI.settings('r');return true}
function copy(t){try{if(window.AndroidHost&&AndroidHost.copyText){AndroidHost.copyText(t);toast('已复制');return}}catch(e){}try{navigator.clipboard.writeText(t);toast('已复制')}catch(e){toast(t)}}
UI.openSettings=function(){draft=null;testMsg='';UI.settings()};

/* ================= 人物列表 ================= */
UI.people=function(md){var w=W();acts={};var h='<p class="anote">'+(AI.can('npc')?'云端对话已启用：NPC 有自己的记忆与对你的印象，谈判、劝降、收徒、讨价还价都能谈出结果。':'当前为离线规则对话。到「🤖 AI 天道设置」填好模型 API 后，NPC 会由大模型扮演。')+'</p>';
  var L=[AI.npcOf('elder'),AI.npcOf('merchant')];w.fac.forEach(function(f,i){L.push(AI.npcOf('f'+i))});
  h+='<div class="plist">';L.forEach(function(n){var m=w.ai.npc[n.id];var sub=n.kind==='leader'?X.FAC[n.f].name+(w.fac[n.f].alive?'':'（式微）')+' · 好感 '+w.fac[n.f].rel.P:n.org;
    h+=btn('<i>'+n.ic+'</i><span><b>'+esc(n.name)+'</b><small>'+esc(sub)+(m?' · 印象 '+m.imp+' · 谈过 '+m.n+' 次':'')+'</small></span>',function(){UI.talk(n.id,'p')},'prow')});
  h+='</div><p class="anote">想和本宗弟子聊聊？在宗门里点选弟子，信息面板上有「💬 交谈」。</p>';
  open('💬 人物',h,'',UI.people,md||'n')};

/* ================= NPC 对话 ================= */
var talkId=null,sess={id:null,items:[]};
var CHIPS={leader:[['🎁 示好','久闻贵派大名，今日特来拜会，愿两派世代交好。'],['🕊️ 求和','兵戈相向，两败俱伤。不如就此罢兵，你意下如何？'],['🤝 结盟','你我两派志同道合，何不结为同盟，共御外敌？'],['🏳️ 劝降','如今浮空仙门势大，贵派若肯称臣纳贡，可保无虞。'],['📑 谈契约','贵派可缺什么货？我宗愿长期供应。']],
  elder:[['📖 请教修行','长老，弟子们修行遇到瓶颈，可否指点一二？'],['🧑 收徒','宗门缺人，长老可有合适的苗子引荐？'],['🏯 问经营','依长老看，宗门眼下最该做什么？']],
  merchant:[['💰 讨价还价','三娘，这批货能不能再便宜些？'],['📦 有啥货','今天带了什么好货？'],['🪙 收货吗','我手里有些货，你收不收？']],
  disciple:[['💬 问近况','近来修行可还顺利？'],['📖 指点修行','来，为师指点你几句。'],['🧑 引荐同乡','你家乡可有资质不错的后生，愿意拜入我门下？']]};
UI.talk=function(id,md){var n=AI.npcOf(id);if(!n){toast('对方已不在');return}var w=W(),m=AI.mem(id);
  if(sess.id!==id){sess={id:id,items:[]};m.log.slice(-6).forEach(function(t){sess.items.push({k:t.r==='p'?'me':'npc',t:t.t,old:1,tok:t.tok})});if(!sess.items.length)sess.items.push({k:'sys',t:greet(n)})}
  talkId=id;acts={};
  var sub=n.kind==='leader'?X.FAC[n.f].name+' · 好感 '+w.fac[n.f].rel.P+' · 战力 '+Math.round(w.fac[n.f].pow)+(X.warOf('P',n.f)?' · <span class="kb">交战中</span>':''):esc(n.org)+(n.kind==='disciple'?' · '+G().stageText(n.d):'');
  var h='<div class="thead"><i>'+n.ic+'</i><div><div>'+sub+'</div><div class="anote">印象 '+impBar(m.imp)+' '+modeTag()+(AI.can('npc')?'':' '+btn('去设置',function(){UI.settings('p')},'mini'))+'</div></div></div><div class="chat" id="aChat">';
  sess.items.forEach(function(it){h+=bubble(it,n)});h+='</div>';
  var chips=(CHIPS[n.kind]||[]).map(function(c){return btn(c[0],function(){send(c[1])},'chip')}).join('');
  var foot='<div class="chips">'+chips+'</div><div class="tin"><textarea id="aIn" rows="1" maxlength="120" placeholder="对'+esc(n.short)+'说…（最多 120 字）" enterkeyhint="send"></textarea>'+(AI.busy.npc?btn('⏹ 停止',function(){AI.cancelTalk();var i=sess.items.findIndex(function(x){return x.k==='think'||x.k==='stream'});if(i>=0)sess.items.splice(i,1);sess.items.push({k:'sys',t:'你打断了对方，这句话不作数。'});UI.talk(id,'r')},'send stop'):btn('发送',function(){send($('aIn').value)},'primary send'))+'</div>';
  open(n.ic+' '+esc(n.name),h,foot,function(mm){UI.talk(id,mm)},md||'n');
  var sb=$('aiB');if(sb)sb.scrollTop=sb.scrollHeight;var ta=$('aIn');if(ta){ta.onkeydown=function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send(ta.value)}e.stopPropagation()};ta.oninput=function(){ta.style.height='auto';ta.style.height=Math.min(96,ta.scrollHeight)+'px'}}};
function greet(n){return n.kind==='leader'?'你前往'+X.FAC[n.f].name+'拜会'+n.short+'。':n.kind==='elder'?'你来到传功殿，玄微子正闭目打坐。':n.kind==='merchant'?'胡三娘的驼队歇在山门外，货箱一字排开。':'你唤来弟子'+n.short+'。'}
function bubble(it,n){if(it.k==='me')return '<div class="bub me">'+esc(it.t)+'</div>';
  if(it.k==='npc')return '<div class="bub npc"><b>'+esc(n.short)+'</b>'+esc(it.t)+(it.off?'<small>（离线规则对话）</small>':'')+(it.tok?'<small class="atok">'+esc(tokLine(it.tok))+'</small>':'')+'</div>';
  if(it.k==='stream')return '<div class="bub npc stream"><b>'+esc(n.short)+'</b><span id="aStream">'+esc(it.t)+'</span><span class="dots">▍</span></div>';
  if(it.k==='think')return '<div class="bub npc think"><b>'+esc(n.short)+'</b>思索中<span class="dots">…</span></div>';
  if(it.k==='done')return '<div class="sys ok">✔ '+esc(it.t)+'</div>';
  if(it.k==='rej')return '<div class="sys">🛡 已拦截：'+esc(it.t)+'</div>';
  if(it.k==='deal'){var d=it.deal;return '<div class="deal"><span>'+esc(d.label)+'</span>'+(d.done?'<b class="kg">已成交</b>':btn('成交',function(){var r=AI.dealExec(sess.id,d);if(r.err){toast('⚠ '+r.err,{now:true});return}toast(r.txt,{now:true});sess.items.push({k:'done',t:r.txt});try{G().refresh()}catch(e){}UI.talk(sess.id,'r')},'primary mini')+btn('算了',function(){d.done=1;sess.items.push({k:'sys',t:'你婉拒了这笔交易。'});UI.talk(sess.id,'r')},'mini'))+'</div>'}
  return '<div class="sys">'+esc(it.t)+'</div>'}
function send(text){text=String(text||'').trim();if(!text||!talkId||AI.busy.npc)return;var id=talkId,n=AI.npcOf(id);
  sess.items.push({k:'me',t:text.slice(0,120)});var th={k:'think'};sess.items.push(th);UI.talk(id,'r');var ta=$('aIn');if(ta)ta.value='';
  AI.say(id,text,function(part){if(sess.id!==id)return;var fresh=th.k!=='stream';th.k='stream';th.t=part;var el=$('aStream');if(el&&!fresh)el.textContent=part;else if(UI.isOpen()&&talkId===id){UI.talk(id,'r')}}).then(function(r){var i=sess.items.indexOf(th);if(i>=0)sess.items.splice(i,1);if(sess.id!==id)return;
    if(r.cancelled)return;if(r.err&&!r.reply){sess.items.push({k:'sys',t:r.err})}
    else{if(r.why&&r.offline&&r.err)sess.items.push({k:'sys',t:'云端未能回应：'+r.err+' 已改用离线规则对话。'});
      sess.items.push({k:'npc',t:r.reply,off:r.offline,tok:r.tok});(r.done||[]).forEach(function(t){sess.items.push({k:'done',t:t})});(r.deals||[]).forEach(function(d){sess.items.push({k:'deal',deal:d})});
      if(r.rej&&r.rej.length)sess.items.push({k:'rej',t:r.rej.join('；')});if(r.imp)sess.items.push({k:'sys',t:n.short+'对你的印象 '+(r.imp>0?'+':'')+r.imp})}
    if(sess.items.length>40)sess.items.splice(0,sess.items.length-40);try{G().refresh()}catch(e){}if(UI.isOpen()&&talkId===id)UI.talk(id,'r')})}
UI.send=send;

/* ================= 天道推演记录 / 史官卷 ================= */
UI.reports=function(md){var w=W();acts={};var R=w.ai.reports.slice().reverse();
  var h='<p class="anote">天道性格：<b>'+AI.PERSONA[w.ai.persona].n+'</b> · '+(AI.can('td')?'云端推演，每 '+AI.cfg().every+' 天一次（下一次约第 '+(w.ai.td.last+AI.cfg().every)+' 天）':'离线规则天道（未启用云端）')+'。模型给出的每个动作都要过白名单与数值上限，越权的会被拦下并记在这里。</p>';
  h+='<div class="agrid g2">'+btn('🔮 立即推演',function(){UI.close();AI.runTiandao(true)},'primary',!!AI.busy.td)+btn('🤖 AI 设置',function(){draft=null;UI.settings('p')})+'</div>';
  if(!R.length)h+='<p class="anote">尚无推演记录。</p>';
  R.forEach(function(r){h+='<div class="rep"><div class="rh"><b>第'+r.d+'天</b> <span class="atag'+(r.src==='llm'?' ok':'')+'">'+(r.src==='llm'?'云端天道':'离线天道')+'</span></div>'+(r.omen?'<p class="omen">🔮 '+esc(r.omen)+'</p>':'')+
    (r.evs||[]).map(function(e){return '<p>🌩️ <b>'+esc(e.t)+'</b> '+esc(e.x)+'</p>'}).join('')+
    (r.acts&&r.acts.length?'<p class="kg">落地：'+esc(r.acts.join('；'))+'</p>':'')+(r.rej&&r.rej.length?'<p class="anote">🛡 拦截 '+r.rej.length+' 项：'+esc(r.rej.join('；'))+'</p>':'')+(r.note?'<p class="anote">'+esc(r.note)+'</p>':'')+(r.tok?'<p class="anote atok">本次用量：'+esc(tokLine(r.tok))+' · '+((r.tok.ms||0)/1000).toFixed(1)+' 秒</p>':'')+'</div>'});
  open('🔮 天道推演',h,'',UI.reports,md||'n')};
UI.reports._live=true;
UI.annals=function(md){var w=W();acts={};var A=w.ai.annals.slice().reverse();
  var h='<p class="anote">'+(AI.can('sg')?'云端史官每 15 天把《九州编年史》的流水记录撰成一篇；也可随时请史官执笔。':'离线规则史官：每 15 天按模板汇总成一篇。启用云端后由大模型执笔。')+'</p>';
  h+='<div class="agrid g2">'+btn('🖋️ 请史官执笔',function(){AI.runShiguan(true).then(function(){if(UI.isOpen()&&cur===UI.annals)UI.annals('r')});UI.annals('r')},'primary',!!AI.busy.sg)+btn('📜 编年流水',function(){UI.close();if(!X.isActive())X.enter(true);setTimeout(function(){X.ui.chron()},X.isActive()?0:400)})+'</div>';
  if(!A.length)h+='<p class="anote">史官尚未落笔。</p>';
  A.forEach(function(a){h+='<div class="rep annal"><div class="rh"><b>'+esc(a.t)+'</b> <span class="atag'+(a.src==='llm'?' ok':'')+'">'+(a.src==='llm'?'云端史官':'规则史官')+'</span></div><p class="anote">第'+a.d0+'至'+a.d1+'日</p><p>'+esc(a.x)+'</p>'+(a.note?'<p class="anote">'+esc(a.note)+'</p>':'')+(a.tok?'<p class="anote atok">本次用量：'+esc(tokLine(a.tok))+'</p>':'')+'</div>'});
  open('🖋️ 史官卷',h,'',UI.annals,md||'n')};
UI.annals._live=true;

/* ================= 挂钩：菜单 / 弟子面板 / 返回键 ================= */
(function(){var side=$('side'),ref=$('bQ');if(!side)return;
  function add(id,txt,fn){var b=document.createElement('button');b.className='btn';b.id=id;b.textContent=txt;b.onclick=function(){side.classList.remove('open');fn()};if(ref)side.insertBefore(b,ref);else side.appendChild(b);return b}
  var hd=document.createElement('div');hd.className='sgrp';hd.textContent='天道与人物';if(ref)side.insertBefore(hd,ref);else side.appendChild(hd);
  add('bAI','🤖 AI 天道设置',UI.openSettings);add('bPeople','💬 人物对话',function(){UI.people()});add('bAnnals','🖋️ 史官卷',function(){UI.annals()})})();
window.__WH.dButtons=function(d,row){var b=document.createElement('button');b.className='btn';b.textContent='💬 交谈';b.onclick=function(){UI.talk(AI.npcIdOfDisciple(d))};row.insertBefore(b,row.lastChild)};
})();

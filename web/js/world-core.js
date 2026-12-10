/* 浮空仙门 v6.4 · 云海九州（第一期）—— 世界数据 / 天道动作白名单 / 规则引擎
   架构：世界状态 W 只经由 act(动作名, 参数, 来源) 修改；规则引擎、玩家操作、事件选项都走同一张白名单。
   第二期的云端大模型通过 Provider 接口输出同样的动作，由 act() 校验后执行。 */
(function(){
'use strict';
var X=window.__XWI=window.__XWI||{};
var WH=window.__WH=window.__WH||{};
var G=function(){return window.__game};
function S(){return G().S}
function rnd(){return Math.random()}
function ri(a,b){return a+Math.floor(Math.random()*(b-a+1))}
function pickOne(a){return a[Math.floor(Math.random()*a.length)]}
function clamp(v,a,b){return v<a?a:(v>b?b:v)}
X.clamp=clamp;X.ri=ri;X.pickOne=pickOne;

/* ================= 静态定义 ================= */
var GOODS={
  herb:{n:'灵药',ic:'🌿',base:8,res:true},wood:{n:'灵木',ic:'🪵',base:5,res:true},pill:{n:'灵丹',ic:'💊',base:40,res:true},
  iron:{n:'玄铁',ic:'⛓️',base:30},core:{n:'妖丹',ic:'🔮',base:70},silk:{n:'云锦',ic:'🧣',base:22},tea:{n:'灵茶',ic:'🍵',base:14},talis:{n:'符箓',ic:'📜',base:35}};
var GK=Object.keys(GOODS);
var SITE={market:{n:'坊市',ic:'🏮'},vein:{n:'灵脉',ic:'💠'},secret:{n:'秘境',ic:'🌀'},city:{n:'凡人城池',ic:'🏙️'},beast:{n:'妖兽领地',ic:'🐺'},black:{n:'黑市',ic:'🕯️'},auction:{n:'拍卖行',ic:'🔨'}};
var REG=[
 {id:0,name:'雍州',x:-62,z:-50,ter:0x9aa77a,sites:['vein','secret','market'],prod:['iron'],dem:['pill','silk'],danger:2},
 {id:1,name:'冀州',x:0,z:-58,ter:0xc2b27f,sites:['city','market'],prod:['silk','tea'],dem:['pill','talis'],danger:1},
 {id:2,name:'青州',x:62,z:-48,ter:0x86b56a,sites:['beast','secret','vein'],prod:['core','herb'],dem:['iron'],danger:3},
 {id:3,name:'梁州',x:-64,z:4,ter:0x8c7a6b,sites:['black','secret','vein'],prod:['core','iron'],dem:['herb','pill'],danger:4},
 {id:4,name:'豫州',x:0,z:0,ter:0x7fb069,sites:['market','vein','city'],prod:['wood','herb'],dem:['iron','silk'],danger:1,home:true},
 {id:5,name:'徐州',x:64,z:6,ter:0xb7c28a,sites:['market','auction','city'],prod:['talis','silk'],dem:['core'],danger:1},
 {id:6,name:'荆州',x:-58,z:56,ter:0x5f9a52,sites:['beast','vein','secret'],prod:['core','wood','herb'],dem:['talis','iron'],danger:4},
 {id:7,name:'扬州',x:2,z:60,ter:0x89c08f,sites:['market','vein','city'],prod:['tea','herb'],dem:['iron','core'],danger:1},
 {id:8,name:'兖州',x:60,z:54,ter:0xa9a58a,sites:['market','black','secret'],prod:['talis','tea'],dem:['core','pill'],danger:2}];
var CAMP={zheng:'正道',mo:'魔门',yao:'妖族',fan:'王朝',shang:'商会',san:'散修'};
var TRAIT={gang:{n:'刚正',ag:0.45},ren:{n:'仁厚',ag:0.15},hao:{n:'好战',ag:0.85},jiao:{n:'狡诈',ag:0.5},shou:{n:'守成',ag:0.2},tan:{n:'贪婪',ag:0.4},xiao:{n:'逍遥',ag:0.25}};
var FAC=[
 {id:0,name:'天剑宗',camp:'zheng',col:'#8fd3ff',home:0,leader:'凌霄子',title:'掌门',trait:'gang',goal:'斩尽天下魔修',pow:120,wealth:300},
 {id:1,name:'玄女宫',camp:'zheng',col:'#f6a6d0',home:7,leader:'素月仙子',title:'宫主',trait:'ren',goal:'护佑扬州百姓',pow:90,wealth:260},
 {id:2,name:'血煞教',camp:'mo',col:'#e0554b',home:3,leader:'血无涯',title:'教主',trait:'hao',goal:'血炼九州灵脉',pow:110,wealth:240},
 {id:3,name:'青丘狐族',camp:'yao',col:'#ffb35c',home:2,leader:'涂山璃',title:'狐王',trait:'jiao',goal:'重开青丘仙境',pow:70,wealth:200},
 {id:4,name:'万妖山',camp:'yao',col:'#8fb04a',home:6,leader:'苍狼王',title:'妖皇',trait:'hao',goal:'妖族统御荆扬',pow:100,wealth:180},
 {id:5,name:'大周王朝',camp:'fan',col:'#e8c36a',home:1,leader:'姬昊',title:'周天子',trait:'shou',goal:'延续国祚',pow:80,wealth:420},
 {id:6,name:'万宝商会',camp:'shang',col:'#c9a0ff',home:5,leader:'金万两',title:'会长',trait:'tan',goal:'垄断九州商路',pow:50,wealth:600},
 {id:7,name:'散修联盟',camp:'san',col:'#a8c4b8',home:8,leader:'独孤游',title:'盟主',trait:'xiao',goal:'散修自在、不受宗门辖制',pow:60,wealth:220}];
var CAMP_REL={zheng:{zheng:30,mo:-60,yao:-20,fan:20,shang:10,san:0},mo:{zheng:-60,mo:10,yao:0,fan:-30,shang:0,san:-10},yao:{zheng:-20,mo:0,yao:15,fan:-25,shang:-5,san:0},
  fan:{zheng:20,mo:-30,yao:-25,fan:0,shang:15,san:0},shang:{zheng:10,mo:0,yao:-5,fan:15,shang:0,san:5},san:{zheng:0,mo:-10,yao:0,fan:0,shang:5,san:0}};
var PREL0={zheng:10,mo:-20,yao:-5,fan:10,shang:15,san:5};
var MKIND={trade:{n:'跑商',ic:'💰'},train:{n:'历练',ic:'⚔️'},explore:{n:'探秘境',ic:'🌀'},garrison:{n:'驻守灵脉',ic:'💠'},envoy:{n:'出使',ic:'📜'},hostage:{n:'为质',ic:'🤝'},support:{n:'支援盟友',ic:'🛡️'}};
var AUC_ITEMS=[
 {id:'jian',n:'《太虚剑经》残卷',d:'全宗修炼速度永久 +10%',base:900,acts:[['player.buff',{k:'cult',amt:10,days:0}]]},
 {id:'zhen',n:'玄冰护山阵图',d:'宗门守御（势力战力）永久 +25',base:800,acts:[['player.buff',{k:'def',amt:25,days:0}]]},
 {id:'dan',n:'九转还魂丹 ×20',d:'获得灵丹 20',base:700,acts:[['player.res',{res:'pill',amt:20}]]},
 {id:'egg',n:'青鸾灵蛋',d:'声望 +120，守御 +10',base:1000,acts:[['player.res',{res:'rep',amt:120}],['player.buff',{k:'def',amt:10,days:0}]]},
 {id:'fang',n:'上古聚灵丹方',d:'灵气 +600，修炼 +5%',base:750,acts:[['player.res',{res:'qi',amt:600}],['player.buff',{k:'cult',amt:5,days:0}]]},
 {id:'core',n:'千年妖丹 ×6',d:'获得妖丹 6（可转卖）',base:500,acts:[['player.inv',{good:'core',amt:6}]]}];
X.GOODS=GOODS;X.GK=GK;X.SITE=SITE;X.REG=REG;X.FAC=FAC;X.CAMP=CAMP;X.TRAIT=TRAIT;X.MKIND=MKIND;X.AUC_ITEMS=AUC_ITEMS;

/* ================= 世界状态 ================= */
var W=null;X.W=function(){return W};
function eqStock(r,g){var R=REG[r];return 100*(R.prod.indexOf(g)>=0?1.9:1)*(R.dem.indexOf(g)>=0?0.5:1)}
function newAI(d0){return {persona:'wuqing',td:{last:Math.floor(d0),n:0,fail:0},reports:[],npc:{},annals:[],sg:{last:Math.floor(d0),n:0,ci:0}}}
X.newAI=newAI;
function newWorld(){
  var s=S(),d0=(s.day||1)+(s.t||0);
  var w={v:1,d:d0,acc:0,tickN:0,regions:[],fac:[],wars:[],treaties:[],contracts:[],missions:[],evq:[],chain:[],karma:0,tension:0,
    nextEv:d0+2.5,lastDay:Math.floor(d0),auc:{next:Math.floor(d0)+6,cur:null},chron:[],alog:[],inv:{},stats:{trades:0,profit:0,events:0,auctions:0,missions:0},
    buffs:{cult:0,def:0,tmp:[]},nid:1,offers:[],fortune:0,lastStone:s.res.stone,provider:'llm',
    /* v6.5 第二期：天道性格、云端推演记录、NPC 记忆与印象、史官卷（API Key 绝不进存档） */
    ai:newAI(d0)};
  GK.forEach(function(g){if(!GOODS[g].res)w.inv[g]=0});
  REG.forEach(function(R){var o=R.home?'P':-1;FAC.forEach(function(f){if(f.home===R.id)o=f.id});
    var st={},sh={};GK.forEach(function(g){st[g]=Math.round(eqStock(R.id,g)*(0.85+rnd()*0.3));sh[g]=1});
    w.regions.push({id:R.id,own:o,pros:50+ri(-8,8),stock:st,shock:sh,shockT:0,war:0,dis:'',disT:0})});
  FAC.forEach(function(f){var rel={};FAC.forEach(function(o){if(o.id!==f.id)rel[o.id]=CAMP_REL[f.camp][o.camp]+ri(-10,10)});rel.P=PREL0[f.camp]+ri(-5,5);
    w.fac.push({id:f.id,pow:f.pow,wealth:f.wealth,alive:true,rel:rel,weary:0})});
  return w}
function sanitize(w){
  if(!w||w.v!==1||!Array.isArray(w.fac)||w.fac.length!==FAC.length||!Array.isArray(w.regions)||w.regions.length!==REG.length)return null;
  var n=newWorld();
  for(var k in n)if(w[k]===undefined)w[k]=n[k];
  ['wars','treaties','contracts','missions','evq','chain','chron','alog','offers'].forEach(function(k){if(!Array.isArray(w[k]))w[k]=[]});
  if(typeof w.d!=='number'||!isFinite(w.d))w.d=n.d;
  w.regions.forEach(function(r,i){if(!r.stock)r.stock=n.regions[i].stock;if(!r.shock)r.shock=n.regions[i].shock;GK.forEach(function(g){if(!(r.stock[g]>0))r.stock[g]=eqStock(i,g);if(!(r.shock[g]>0))r.shock[g]=1})});
  w.fac.forEach(function(f,i){if(!f.rel)f.rel=n.fac[i].rel;if(f.rel.P==null)f.rel.P=0;if(!(f.pow>=0))f.pow=FAC[i].pow;if(!(f.wealth>=0))f.wealth=FAC[i].wealth});
  if(!w.buffs||typeof w.buffs!=='object')w.buffs=n.buffs;if(!Array.isArray(w.buffs.tmp))w.buffs.tmp=[];
  if(!w.inv||typeof w.inv!=='object')w.inv=n.inv;if(!w.auc)w.auc=n.auc;if(!w.stats)w.stats=n.stats;
  w.provider='llm';/* llm 不可用时 provider() 自动退回离线规则天道 */
  var a=w.ai;if(!a||typeof a!=='object'||Array.isArray(a))a=w.ai=n.ai;
  if(['wuqing','jieshu','cibei'].indexOf(a.persona)<0)a.persona='wuqing';
  if(!a.td||typeof a.td!=='object')a.td=n.ai.td;if(!a.sg||typeof a.sg!=='object')a.sg=n.ai.sg;
  ['reports','annals'].forEach(function(k){if(!Array.isArray(a[k]))a[k]=[]});if(!a.npc||typeof a.npc!=='object'||Array.isArray(a.npc))a.npc={};
  a.reports=a.reports.slice(-12);a.annals=a.annals.slice(-24);
  return w}
X.newWorld=newWorld;X.sanitize=sanitize;

/* ================= 工具 ================= */
function day(){return Math.floor(W.d)}
function fname(f){return f==='P'?'浮空仙门':(FAC[f]?FAC[f].name:'无主')}
X.fname=fname;X.day=day;
function chron(t,k){W.chron.push({d:day(),t:t,k:k||'w'});if(W.chron.length>150)W.chron.splice(0,W.chron.length-150)}
X.chron=chron;
function rel(a,b){if(a==='P')return W.fac[b].rel.P;if(b==='P')return W.fac[a].rel.P;return W.fac[a].rel[b]}
function setRel(a,b,v){v=clamp(Math.round(v),-100,100);if(a==='P'){W.fac[b].rel.P=v;return}if(b==='P'){W.fac[a].rel.P=v;return}W.fac[a].rel[b]=v;W.fac[b].rel[a]=v}
X.rel=rel;
function warOf(a,b){for(var i=0;i<W.wars.length;i++){var w=W.wars[i];if((w.a===a&&w.b===b)||(w.a===b&&w.b===a))return w}return null}
function treaty(t,a,b){for(var i=0;i<W.treaties.length;i++){var x=W.treaties[i];if(x.t===t&&((x.a===a&&x.b===b)||(x.a===b&&x.b===a)))return x}return null}
X.warOf=warOf;X.treaty=treaty;
function regionsOf(f){return W.regions.filter(function(r){return r.own===f})}
X.regionsOf=regionsOf;
function playerPower(){var s=S(),p=s.level*10+(W?W.buffs.def:0);var M=[1,3,8,20,50,120];
  s.disciples.forEach(function(d){if(!d.away)p+=M[d.realm]*(1+0.3*Math.min(1,d.xp/(G().XP_NEED[d.realm]||1)))});
  if(W)W.buffs.tmp.forEach(function(b){if(b.k==='def')p+=b.amt});
  return Math.round(p)}
X.playerPower=playerPower;
function powOf(f){return f==='P'?playerPower():W.fac[f].pow}
X.powOf=powOf;
function price(r,g){var R=W.regions[r],e=eqStock(r,g),s=Math.max(5,R.stock[g]);var D=REG[r],p=GOODS[g].base*(D.dem.indexOf(g)>=0?1.45:1)*(D.prod.indexOf(g)>=0?0.62:1)*clamp(Math.pow(e/s,0.6),0.35,3)*(R.shock[g]||1);
  if(R.war)p*=(g==='iron'||g==='pill'||g==='talis')?1.35:1.12;return Math.max(1,Math.round(p))}
X.price=price;
/* 成交：逐件结算，价格随库存变化（供需） */
function quote(r,g,qty,sell){var R=W.regions[r],st=R.stock[g],tot=0;for(var i=0;i<qty;i++){R.stock[g]=sell?st+i:Math.max(5,st-i);tot+=price(r,g)*(sell?0.92:1)}R.stock[g]=st;return Math.round(tot)}
X.quote=quote;
function trade(r,g,qty,sell){var R=W.regions[r],v=quote(r,g,qty,sell);R.stock[g]=sell?R.stock[g]+qty:Math.max(5,R.stock[g]-qty);return v}
X.trade=trade;
function have(g){var s=S();return GOODS[g].res?Math.floor(s.res[g]||0):(W.inv[g]|0)}
function addGood(g,n){var s=S();if(GOODS[g].res)s.res[g]=Math.max(0,(s.res[g]||0)+n);else W.inv[g]=Math.max(0,(W.inv[g]|0)+n)}
X.have=have;X.addGood=addGood;

/* ================= 天道动作白名单 =================
   每个动作：p = 参数定义（类型 / 枚举 / 范围），ok(params) 额外语义校验，run(params) 执行并返回中文描述。
   规则引擎、玩家操作、事件选项与第二期 LLM 输出全部经 act() 执行，越权或越界的参数会被拒绝或截断。 */
var FID={t:'fac'},FIDP={t:'facP'},RID={t:'int',min:0,max:8};
var ACTIONS={
 'faction.relation':{d:'调整两方好感',p:{a:FIDP,b:FIDP,delta:{t:'num',min:-30,max:30}},ok:function(p){return p.a!==p.b},
   run:function(p){setRel(p.a,p.b,rel(p.a,p.b)+p.delta);return fname(p.a)+'与'+fname(p.b)+'好感'+(p.delta>=0?'+':'')+p.delta}},
 'faction.declare_war':{d:'宣战',p:{a:FIDP,b:FIDP},ok:function(p){return p.a!==p.b&&!warOf(p.a,p.b)&&!treaty('truce',p.a,p.b)&&!treaty('hostage',p.a,p.b)&&(p.a==='P'||W.fac[p.a].alive)&&(p.b==='P'||W.fac[p.b].alive)},
   run:function(p){var al=treaty('ally',p.a,p.b);if(al)W.treaties.splice(W.treaties.indexOf(al),1);W.wars.push({a:p.a,b:p.b,since:W.d,score:0});setRel(p.a,p.b,Math.min(rel(p.a,p.b),-50));
     chron('⚔️ '+fname(p.a)+'向'+fname(p.b)+'宣战'+(al?'，昔日盟约撕毁':'')+'。','war');return fname(p.a)+'向'+fname(p.b)+'宣战'}},
 'faction.make_peace':{d:'停战并签订停战协定',p:{a:FIDP,b:FIDP,days:{t:'num',min:3,max:30}},ok:function(p){return !!warOf(p.a,p.b)},
   run:function(p){var w=warOf(p.a,p.b);W.wars.splice(W.wars.indexOf(w),1);W.treaties.push({t:'truce',a:p.a,b:p.b,until:W.d+p.days});
     [p.a,p.b].forEach(function(f){if(f!=='P')W.fac[f].weary=0});chron('🕊️ '+fname(p.a)+'与'+fname(p.b)+'罢兵言和，约定 '+Math.round(p.days)+' 日内互不相犯。','peace');return fname(p.a)+'与'+fname(p.b)+'停战'}},
 'faction.ally':{d:'结盟',p:{a:FIDP,b:FIDP},ok:function(p){return p.a!==p.b&&!warOf(p.a,p.b)&&!treaty('ally',p.a,p.b)},
   run:function(p){W.treaties.push({t:'ally',a:p.a,b:p.b,until:0});setRel(p.a,p.b,Math.max(rel(p.a,p.b),55));chron('🤝 '+fname(p.a)+'与'+fname(p.b)+'歃血为盟。','ally');return fname(p.a)+'与'+fname(p.b)+'结盟'}},
 'faction.break_alliance':{d:'解除盟约',p:{a:FIDP,b:FIDP},ok:function(p){return !!treaty('ally',p.a,p.b)},
   run:function(p){var t=treaty('ally',p.a,p.b);W.treaties.splice(W.treaties.indexOf(t),1);setRel(p.a,p.b,rel(p.a,p.b)-35);chron('💔 '+fname(p.a)+'背弃与'+fname(p.b)+'的盟约。','war');return '盟约解除'}},
 'faction.tribute':{d:'订立朝贡（from 每 3 日向 to 进贡灵石）',p:{from:FIDP,to:FIDP,amt:{t:'num',min:20,max:400},days:{t:'num',min:6,max:30}},ok:function(p){return p.from!==p.to&&!treaty('tribute',p.from,p.to)},
   run:function(p){W.treaties.push({t:'tribute',a:p.from,b:p.to,from:p.from,to:p.to,amt:Math.round(p.amt),next:W.d+3,until:W.d+p.days});chron('📦 '+fname(p.from)+'向'+fname(p.to)+'称臣纳贡。','ally');return fname(p.from)+'向'+fname(p.to)+'朝贡'}},
 'faction.power':{d:'势力战力增减（百分比）',p:{f:FID,pct:{t:'num',min:-0.3,max:0.3}},run:function(p){var f=W.fac[p.f];f.pow=Math.max(5,f.pow*(1+p.pct));return FAC[p.f].name+'实力'+(p.pct>=0?'增长':'受损')}},
 'faction.wealth':{d:'势力财富增减',p:{f:FID,amt:{t:'num',min:-2000,max:2000}},run:function(p){var f=W.fac[p.f];f.wealth=Math.max(0,f.wealth+p.amt);return FAC[p.f].name+'财富变动'}},
 'region.transfer':{d:'区域易主（须与原主交战，或原主为无主）',p:{r:RID,to:FID},ok:function(p){var R=W.regions[p.r];return R.own!==p.to&&R.own!=='P'&&(R.own===-1||!!warOf(R.own,p.to))&&REG[p.r].home!==true},
   run:function(p){var R=W.regions[p.r],o=R.own;R.own=p.to;R.pros=Math.max(20,R.pros-12);chron('🏴 '+REG[p.r].name+'易主：'+fname(o)+' → '+fname(p.to)+'。','war');return REG[p.r].name+'归'+fname(p.to)}},
 'region.price_shock':{d:'物价冲击',p:{r:RID,good:{t:'enum',v:GK.concat(['*'])},mul:{t:'num',min:0.5,max:2.5},days:{t:'num',min:1,max:15}},
   run:function(p){var R=W.regions[p.r];(p.good==='*'?GK:[p.good]).forEach(function(g){R.shock[g]=clamp(R.shock[g]*p.mul,0.3,4)});R.shockT=Math.max(R.shockT,W.d+p.days);return REG[p.r].name+'物价'+(p.mul>1?'飞涨':'大跌')}},
 'region.disaster':{d:'区域天灾',p:{r:RID,kind:{t:'enum',v:['flood','drought','beast','plague']}},
   run:function(p){var R=W.regions[p.r],N={flood:'洪灾',drought:'大旱',beast:'兽潮',plague:'瘟疫'};R.dis=p.kind;R.disT=W.d+5;R.pros=Math.max(10,R.pros-15);
     ['herb','wood','pill'].forEach(function(g){R.shock[g]=clamp(R.shock[g]*1.5,0.3,4)});R.shockT=Math.max(R.shockT,W.d+6);chron('🌊 '+REG[p.r].name+'遭'+N[p.kind]+'，民生凋敝，物价腾贵。','dis');return REG[p.r].name+N[p.kind]}},
 'region.prosperity':{d:'区域繁荣度增减',p:{r:RID,delta:{t:'num',min:-20,max:20}},run:function(p){var R=W.regions[p.r];R.pros=clamp(R.pros+p.delta,5,100);return REG[p.r].name+'繁荣'+(p.delta>=0?'+':'')+p.delta}},
 'player.res':{d:'宗门资源增减（上限随宗门等级）',p:{res:{t:'enum',v:['stone','wood','herb','pill','qi','rep']},amt:{t:'num',min:-5000,max:5000}},
   run:function(p){var s=S(),cap=600*s.level+400,a=clamp(p.amt,-cap*2,cap);if(p.res==='rep'){a=clamp(a,-300,300);s.rep=Math.max(0,s.rep+a)}else s.res[p.res]=Math.max(0,(s.res[p.res]||0)+a);
     var N={stone:'灵石',wood:'灵木',herb:'灵药',pill:'灵丹',qi:'灵气',rep:'声望'};return N[p.res]+(a>=0?' +':' ')+Math.round(a)}},
 'player.inv':{d:'行商货物增减',p:{good:{t:'enum',v:GK},amt:{t:'num',min:-200,max:200}},run:function(p){addGood(p.good,Math.round(p.amt));return GOODS[p.good].n+(p.amt>=0?' +':' ')+Math.round(p.amt)}},
 'player.karma':{d:'业力（正为善缘，负为恶业）',p:{delta:{t:'num',min:-20,max:20}},run:function(p){W.karma=clamp(W.karma+p.delta,-100,100);return (p.delta>=0?'善缘 +':'恶业 +')+Math.abs(p.delta)}},
 'player.buff':{d:'宗门增益（days=0 为永久，仅限拍卖/机缘）',p:{k:{t:'enum',v:['cult','def']},amt:{t:'num',min:-30,max:30},days:{t:'num',min:0,max:20}},
   run:function(p){if(!p.days){W.buffs[p.k]=(W.buffs[p.k]||0)+p.amt}else W.buffs.tmp.push({k:p.k,amt:p.amt,until:W.d+p.days});return (p.k==='cult'?'修炼':'守御')+(p.amt>=0?' +':' ')+p.amt+(p.k==='cult'?'%':'')+(p.days?'（'+p.days+' 日）':'')}},
 'disciple.xp':{d:'在宗弟子修为增减（占本境界所需百分比）',p:{n:{t:'num',min:1,max:50},pct:{t:'num',min:-0.5,max:1}},
   run:function(p){var g=G(),ds=S().disciples.filter(function(d){return !d.away}).slice(0,p.n);ds.forEach(function(d){d.xp=clamp(d.xp+g.XP_NEED[d.realm]*p.pct,0,g.XP_NEED[d.realm])});return ds.length+' 名弟子修为'+(p.pct>=0?'精进':'受损')}},
 'disciple.injure':{d:'弟子负伤闭关（天数）',p:{n:{t:'num',min:1,max:3},days:{t:'num',min:1,max:5}},
   run:function(p){var ds=S().disciples.filter(function(d){return !d.away&&!d.secl}).slice(0,p.n);ds.forEach(function(d){d.secl=Math.round(p.days*90);d.job='secl'});return ds.length+' 名弟子负伤闭关'}},
 'disciple.recruit':{d:'招入弟子（受宗门容量限制）',p:{realm:{t:'num',min:0,max:2}},ok:function(){var g=G();return S().disciples.length<g.capOf()},
   run:function(p){var d=G().addDisciple(true);d.realm=Math.round(p.realm);d.rank=1;try{G().paint(d)}catch(e){}return '新弟子'+d.name+'入门'}},
 'disciple.expel':{d:'逐出一名弟子（仅限事件）',p:{},ok:function(){return S().disciples.filter(function(d){return !d.away}).length>2},
   run:function(){var s=S(),ds=s.disciples.filter(function(d){return !d.away}),d=ds[ds.length-1];if(d.mesh&&d.mesh.parent)d.mesh.parent.remove(d.mesh);s.disciples.splice(s.disciples.indexOf(d),1);return d.name+'被逐出山门'}},
 'event.spawn':{d:'立即降下事件',p:{id:{t:'event'}},run:function(p){queueEvent(p.id,p.data||{});return '天道降下事件'}},
 'event.chain':{d:'预约后续事件（因果链）',p:{id:{t:'event'},inDays:{t:'num',min:0.3,max:12}},run:function(p){W.chain.push({id:p.id,at:W.d+p.inDays,data:p.data||{}});return '因果已种下'}},
 'world.tension':{d:'天道张力增减',p:{delta:{t:'num',min:-50,max:50}},run:function(p){W.tension=clamp(W.tension+p.delta,0,100);return '天道张力变化'}},
 'chronicle.write':{d:'写入编年史（≤60字）',p:{text:{t:'str',max:60}},run:function(p){chron('📜 '+p.text,'tiandao');return '史官落笔'}}};
X.ACTIONS=ACTIONS;
function checkParam(def,v){
  if(def.t==='fac')return typeof v==='number'&&W.fac[v]?{v:v}:{e:'势力编号无效'};
  if(def.t==='facP')return v==='P'||(typeof v==='number'&&W.fac[v])?{v:v}:{e:'势力编号无效'};
  if(def.t==='int'){if(typeof v!=='number'||v!==Math.floor(v)||v<def.min||v>def.max)return {e:'整数越界'};return {v:v}}
  if(def.t==='num'){if(typeof v!=='number'||!isFinite(v))return {e:'需要数值'};return {v:clamp(v,def.min,def.max)}}
  if(def.t==='enum')return def.v.indexOf(v)>=0?{v:v}:{e:'取值不在允许范围'};
  if(def.t==='event')return EVENTS[v]?{v:v}:{e:'未知事件'};
  if(def.t==='str'){if(typeof v!=='string'||!v.trim())return {e:'需要文本'};return {v:v.replace(/[<>]/g,'').slice(0,def.max)}}
  return {e:'未知参数类型'}}
/* act：唯一的世界修改入口。src：rules / player / event / llm */
function act(name,params,src){
  var A=ACTIONS[name];if(!A)return {ok:false,err:'动作不在白名单：'+name};
  params=params||{};var p={};
  for(var k in A.p){var r=checkParam(A.p[k],params[k]);if(r.e)return {ok:false,err:name+'.'+k+'：'+r.e};p[k]=r.v}
  if(params.data&&typeof params.data==='object')p.data=params.data;
  if(A.ok&&!A.ok(p))return {ok:false,err:name+'：当前局势不允许'};
  var txt=A.run(p);W.alog.push({d:+W.d.toFixed(2),a:name,src:src||'rules'});if(W.alog.length>40)W.alog.shift();
  return {ok:true,txt:txt}}
X.act=act;
function runActs(list,src){var out=[];(list||[]).forEach(function(a){var r=act(a[0],a[1],src);if(r.ok&&r.txt)out.push(r.txt);else if(!r.ok)console.warn('[天道] 拒绝动作',a[0],r.err)});return out}
X.runActs=runActs;
X.actionSchema=function(){var o={};for(var k in ACTIONS){var ps={};for(var q in ACTIONS[k].p){var d=ACTIONS[k].p[q];ps[q]=d.t==='fac'?'势力编号 0-7':d.t==='facP'?'势力编号 0-7 或 "P"(玩家)':d.t==='enum'?d.v.join('|'):d.t==='event'?'事件编号：'+Object.keys(EVENTS).join('|'):d.t==='str'?'文本≤'+d.max:d.t+' ['+d.min+','+d.max+']'}o[k]={desc:ACTIONS[k].d,params:ps}}return o};

/* ================= 世界摘要（第二期发给云端天道）================= */
function summary(){
  return {schema:'fukong.world.summary/1',day:day(),
    player:{name:'浮空仙门',region:4,level:S().level,rep:Math.round(S().rep),power:playerPower(),karma:Math.round(W.karma),
      res:{stone:Math.round(S().res.stone),herb:Math.round(S().res.herb),pill:Math.round(S().res.pill)},disciples:S().disciples.length,away:S().disciples.filter(function(d){return d.away}).length},
    tiandao:{tension:Math.round(W.tension),fortune:+W.fortune.toFixed(2),persona:W.ai?W.ai.persona:'wuqing'},
    factions:W.fac.map(function(f,i){var F=FAC[i];return {id:i,name:F.name,camp:CAMP[F.camp],leader:F.title+F.leader,trait:TRAIT[F.trait].n,goal:F.goal,power:Math.round(f.pow),wealth:Math.round(f.wealth),
      regions:regionsOf(i).map(function(r){return r.id}),relToPlayer:f.rel.P,wars:W.wars.filter(function(w){return w.a===i||w.b===i}).map(function(w){return w.a===i?w.b:w.a})}}),
    regions:W.regions.map(function(r,i){return {id:i,name:REG[i].name,owner:r.own,prosperity:Math.round(r.pros),atWar:!!r.war,disaster:r.dis||null,sites:REG[i].sites}}),
    treaties:W.treaties.map(function(t){return {type:t.t,a:t.a,b:t.b,until:t.until?+t.until.toFixed(1):null}}),
    missions:W.missions.map(function(m){return {kind:m.k,to:m.r,phase:m.ph}}),
    recent:W.chron.slice(-10).map(function(c){return '第'+c.d+'天 '+c.t})}}
X.summary=summary;

/* ================= Provider：离线规则天道 / 云端天道（第二期）================= */
var Providers={
  rules:{id:'rules',name:'离线规则天道',available:function(){return true},
    decide:function(sum){return {actions:ruleFactionMoves(),omen:null}}},
  llm:{id:'llm',name:'云端天道（第二期接入）',available:function(){return false},
    /* 第二期：POST {summary, actions: actionSchema()} → 模型返回 {actions:[[name,params],...], omen:'谶语'}；由 applyDecision 逐条 act() 校验执行 */
    decide:function(){return Promise.reject(new Error('云端天道将在第二期接入'))}}};
X.Providers=Providers;
function applyDecision(out,src){if(!out)return;if(typeof out.then==='function'){out.then(function(o){applyDecision(o,src)},function(e){console.warn('[天道] provider 失败，退回规则版：',e&&e.message)});return}
  (out.actions||[]).forEach(function(a){var r=act(a[0],a[1],src);if(!r.ok&&src==='llm')console.warn('[天道] LLM 动作被拒',a,r.err)});
  if(out.omen)chron('🔮 天机：'+String(out.omen).slice(0,40),'tiandao')}
function provider(){var p=Providers[W.provider];return p&&p.available()?p:Providers.rules}

/* 规则版势力决策：每日一次，输出白名单动作 */
function ruleFactionMoves(){var out=[];
  W.fac.forEach(function(f,i){if(!f.alive)return;var F=FAC[i],ag=TRAIT[F.trait].ag;
    var wars=W.wars.filter(function(w){return w.a===i||w.b===i});
    // 停战：厌战或打不过
    wars.forEach(function(w){var o=w.a===i?w.b:w.a;var mine=f.pow,theirs=powOf(o);if(f.weary>5&&rnd()<0.25+f.weary*0.03||mine<theirs*0.45&&rnd()<0.3){if(o!=='P')out.push(['faction.make_peace',{a:i,b:o,days:ri(6,14)}])}});
    // 宣战：好战 + 仇怨 + 实力占优
    if(wars.length===0&&rnd()<ag*0.3){var tg=null,best=0;W.fac.forEach(function(o,j){if(j===i||!o.alive)return;var r=f.rel[j];var sc=(-r-35)+(f.pow/o.pow-1)*40;if(r<-30&&f.pow>o.pow*(1.15-ag*0.35)&&sc>best){best=sc;tg=j}});
      if(tg!==null)out.push(['faction.declare_war',{a:i,b:tg}]);
      else if(f.rel.P<-55&&f.pow>playerPower()*1.3&&rnd()<0.35)out.push(['faction.declare_war',{a:i,b:'P'}])}
    // 结盟
    if(rnd()<0.12){W.fac.forEach(function(o,j){if(j>i&&o.alive&&f.rel[j]>55&&!treaty('ally',i,j)&&!warOf(i,j)&&rnd()<0.5)out.push(['faction.ally',{a:i,b:j}])})}
    // 好感漂移：同阵营渐近、敌对阵营渐远
    var j=ri(0,7);if(j!==i){var tgt=CAMP_REL[F.camp][FAC[j].camp];var cur=f.rel[j];if(Math.abs(cur-tgt)>8&&!warOf(i,j))out.push(['faction.relation',{a:i,b:j,delta:cur<tgt?ri(1,4):-ri(1,4)}])}
    // 对玩家：好感随时间回归阵营基线
    var bp=PREL0[F.camp];if(f.rel.P<bp-10&&rnd()<0.3)out.push(['faction.relation',{a:i,b:'P',delta:1}]);
  });
  // 背刺：狡诈/好战的盟友在玩家势弱时可能背盟（规则事件里处理）
  /* v6.9.5 扩展：规则天道的追加动作（world-war.js：对交战中的玩家发起攻势），同样只经 act() 白名单 */
  (X.ruleExtra||[]).forEach(function(f){try{out=out.concat(f()||[])}catch(e){console.warn('[天道] 追加规则失败',e&&e.message)}});
  return out}

/* ================= 世界推进 ================= */
var TICK=0.25;// 每 1/4 天一跳
function worldTick(){W.tickN++;
  W.regions.forEach(function(R,i){
    GK.forEach(function(g){var e=eqStock(i,g)*(R.pros/50*0.4+0.6);R.stock[g]+=(e-R.stock[g])*0.06+(rnd()-0.5)*3;R.stock[g]=Math.max(5,R.stock[g]);
      if(W.d>R.shockT)R.shock[g]+=(1-R.shock[g])*0.12});
    if(R.dis&&W.d>R.disT)R.dis='';
    R.pros=clamp(R.pros+(R.war?-0.6:0.15)+(R.dis?-0.4:0),5,100);R.war=0});
  // 战争：每跳一次交锋
  W.wars.slice().forEach(function(w){var pa=powOf(w.a),pb=powOf(w.b);var ra=pa*(0.7+rnd()*0.6),rb=pb*(0.7+rnd()*0.6);var win=ra>=rb?w.a:w.b,lose=win===w.a?w.b:w.a;
    w.score+=(win===w.a?1:-1);[w.a,w.b].forEach(function(f){if(f!=='P'){W.fac[f].pow=Math.max(5,W.fac[f].pow*(f===lose?0.985:0.995));W.fac[f].weary+=0.25;W.fac[f].wealth=Math.max(0,W.fac[f].wealth-3)}});
    // 交战区域：双方相邻的领地
    var lr=lose==='P'?null:regionsOf(lose).filter(function(r){return !REG[r.id].home})[0];if(lr)lr.war=1;var wr=win==='P'?W.regions[4]:regionsOf(win)[0];if(wr)wr.war=1;
    if(lose==='P'||win==='P'){W.regions[4].war=1}
    if(Math.abs(w.score)>=8&&lr&&win!=='P'&&rnd()<0.5){act('region.transfer',{r:lr.id,to:win},'rules');w.score=0}
    if(lose!=='P'&&W.fac[lose].pow<12&&regionsOf(lose).length===0&&W.fac[lose].alive){W.fac[lose].alive=false;chron('🥀 '+FAC[lose].name+'元气尽丧，门人星散，自此名存实亡。','war');var k=W.wars.indexOf(w);if(k>=0)W.wars.splice(k,1)}});
  // 势力自然增长 / 衰落
  W.fac.forEach(function(f,i){if(!f.alive){if(rnd()<0.01&&f.pow>=10){f.alive=true;chron('🌱 '+FAC[i].name+'残部重聚，东山再起。','w')}f.pow=Math.min(40,f.pow+0.2);return}
    var rs=regionsOf(i),inc=rs.reduce(function(a,r){return a+r.pros},0)/50*4+(i===6?6:0);f.wealth+=inc;var cap=40+rs.length*45+f.wealth*0.04;
    f.pow+=(cap-f.pow)*0.01;f.wealth=Math.min(f.wealth,5000);if(!W.wars.some(function(w){return w.a===i||w.b===i}))f.weary=Math.max(0,f.weary-0.3);
    if(f.pow<cap*0.4&&rnd()<0.01)chron('📉 '+FAC[i].name+'内斗不休，日渐式微。','w')});
  // 条约到期 / 朝贡
  W.treaties.slice().forEach(function(t){
    if(t.t==='tribute'&&W.d>=t.next){t.next+=3;if(t.from==='P'){var s=S();if(s.res.stone>=t.amt){s.res.stone-=t.amt}else{setRel(t.to,'P',rel(t.to,'P')-15);X.toast&&X.toast('灵石不足，未能按期向'+fname(t.to)+'进贡，对方不满')}}
      else{var f=W.fac[t.from];var pay=Math.min(f.wealth,t.amt);f.wealth-=pay;if(t.to==='P'){S().res.stone+=pay;X.toast&&X.toast('📦 '+fname(t.from)+'贡上灵石 '+Math.round(pay))}else W.fac[t.to].wealth+=pay}}
    if(t.until&&W.d>=t.until){W.treaties.splice(W.treaties.indexOf(t),1);if(t.t==='truce')chron('⌛ '+fname(t.a)+'与'+fname(t.b)+'的停战期满。','w');if(t.t==='tribute')chron('⌛ '+fname(t.from)+'对'+fname(t.to)+'的朝贡期满。','w')}});
  W.buffs.tmp=W.buffs.tmp.filter(function(b){return b.until>W.d});
  contractsTick();
  // 每日：Provider 决策、天道张力、拍卖、因果链
  var dd=day();if(dd!==W.lastDay){W.lastDay=dd;dailyStep()}
  // 驻守收益
  W.missions.forEach(function(m){if(m.k==='garrison'&&m.ph==='stay'){var R=W.regions[m.r];if(R.war&&rnd()<0.08){X.travelEvent&&X.travelEvent(m,'garrison_raid')}else{S().res.stone+=12;S().res.qi=Math.min(S().res.qi+6,99999);m.earn=(m.earn||0)+12;
    if(R.own!=='P'&&R.own!==-1&&!treaty('ally','P',R.own)&&rnd()<0.1)setRel(R.own,'P',rel(R.own,'P')-1)}}});
}
function dailyStep(){
  /* 每日势力动向始终由规则引擎给出；云端天道按玩家设置的间隔异步推演，结果经 act() 白名单校验后落地（见 ai.js） */
  applyDecision(provider().decide(summary()),'rules');
  // 天道运势：宗门实力在九州中的位次 + 灵石增势
  var pp=playerPower(),rank=W.fac.filter(function(f){return f.alive&&f.pow>pp}).length,s=S();
  var trend=clamp((s.res.stone-W.lastStone)/Math.max(200,W.lastStone),-1,1);W.lastStone=s.res.stone;
  W.fortune=clamp(0.6*(1-rank/7)+0.4*(trend*0.5+0.5)-(W.wars.some(function(w){return w.a==='P'||w.b==='P'})?0.25:0),0,1);
  W.tension=clamp(W.tension+(4+W.fortune*4)*(W.ai&&W.ai.persona==='jieshu'?1.4:1),0,100);
  if(W.auc&&!W.auc.cur&&day()>=W.auc.next){X.auctionOpen&&X.auctionOpen()}
  else if(W.auc&&day()===W.auc.next-1&&X.toast)X.toast('🔨 明日徐州万宝楼开拍，可在「坊市」查看');
  // 战争中的敌对势力袭扰玩家
  W.wars.forEach(function(w){if(w.a==='P'||w.b==='P'){var o=w.a==='P'?w.b:w.a;if(rnd()<0.45)queueEvent('raid',{f:o})}});
  // 盟友求援
  W.treaties.forEach(function(t){if(t.t==='ally'&&(t.a==='P'||t.b==='P')){var al=t.a==='P'?t.b:t.a;var aw=W.wars.filter(function(w){return (w.a===al||w.b===al)&&w.a!=='P'&&w.b!=='P'})[0];
    if(aw&&rnd()<0.2&&!W.evq.some(function(e){return e.id==='ally_call'}))queueEvent('ally_call',{f:al,e:aw.a===al?aw.b:aw.a})}})}
X.worldTick=worldTick;

/* ================= 契约 ================= */
function contractsTick(){W.contracts.slice().forEach(function(c){
  if(W.d>=c.next){c.next+=c.every;
    if(have(c.good)>=c.qty){addGood(c.good,-c.qty);S().res.stone+=c.pay;c.done++;setRel(c.f,'P',rel(c.f,'P')+2);X.toast&&X.toast('📑 契约交付：'+GOODS[c.good].n+' ×'+c.qty+' → 灵石 +'+c.pay)}
    else breakContract(c,'未能按期交付')}
  if(W.contracts.indexOf(c)>=0&&W.d>=c.until){W.contracts.splice(W.contracts.indexOf(c),1);setRel(c.f,'P',rel(c.f,'P')+8);chron('📑 浮空仙门与'+FAC[c.f].name+'的'+GOODS[c.good].n+'契约圆满履约。','trade');X.toast&&X.toast('📑 契约期满，'+FAC[c.f].name+'好感 +8')}})}
function breakContract(c,why){var i=W.contracts.indexOf(c);if(i<0)return;W.contracts.splice(i,1);setRel(c.f,'P',rel(c.f,'P')-25);S().rep=Math.max(0,S().rep-40);
  chron('📑 浮空仙门'+why+'，违背与'+FAC[c.f].name+'的契约，信誉受损。','trade');X.toast&&X.toast('违约！'+FAC[c.f].name+'好感 -25，声望 -40',{now:true})}
X.breakContract=breakContract;
function contractOffer(f){var F=FAC[f],R=REG[F.home];var g=pickOne(R.dem.filter(function(x){return GOODS[x]})||['herb']);if(!g)g='herb';
  var qty=GOODS[g].base>30?ri(3,6):ri(15,30);var pay=Math.round(GOODS[g].base*qty*1.3);return {f:f,good:g,qty:qty,pay:pay,every:4,days:24}}
function signContract(o){W.contracts.push({id:W.nid++,f:o.f,good:o.good,qty:o.qty,pay:o.pay,every:o.every,next:W.d+o.every,until:W.d+o.days,done:0});
  setRel(o.f,'P',rel(o.f,'P')+5);chron('📑 浮空仙门与'+FAC[o.f].name+'签订'+GOODS[o.good].n+'供货契约。','trade')}
X.contractOffer=contractOffer;X.signContract=signContract;

/* ================= 突发事件：规则引擎 + 叙事者 ================= */
function aliveFac(f){return W.fac[f]&&W.fac[f].alive}
function pc(ch){return rnd()<ch}
function powCheck(str){var pp=playerPower();var ch=clamp(pp/(pp+str)*1.15,0.08,0.95);return {ok:pc(ch),ch:ch}}
X.powCheck=powCheck;
var EVENTS={
 vein_dry:{k:'jie',t:'💠 灵脉枯竭',w:function(){return 1},
   b:function(){return {txt:'豫州灵脉忽然黯淡，地底灵气外泄，宗门灵气积蓄日减。',ch:[
     {l:'以灵石修补地脉（-300 灵石）',a:[['player.res',{res:'stone',amt:-300}],['player.res',{res:'qi',amt:150}]],need:{stone:300}},
     {l:'任其自愈（修炼 -10%，持续 6 日）',a:[['player.buff',{k:'cult',amt:-10,days:6}]]},
     {l:'夺取梁州灵脉补足（恶业，血煞教好感 -20）',a:[['player.res',{res:'qi',amt:300}],['player.karma',{delta:-10}],['faction.relation',{a:2,b:'P',delta:-20}],['event.chain',{id:'vein_revenge',inDays:2}]]}]}}},
 vein_revenge:{k:'jie',t:'🩸 血煞教寻仇',chain:true,w:function(){return 0},
   b:function(){var c=powCheck(W.fac[2].pow*0.35);return {txt:'血煞教察觉灵脉被夺，派出血衣卫前来讨还。',ch:[
     {l:'开山门迎战（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){return c.ok?[['player.res',{res:'rep',amt:60}],['faction.power',{f:2,pct:-0.08}]]:[['player.res',{res:'stone',amt:-400}],['disciple.injure',{n:2,days:2}]]},res:function(){return c.ok?'击退血衣卫，声威大振':'不敌，宗门受损'}},
     {l:'赔礼了事（-250 灵石）',a:[['player.res',{res:'stone',amt:-250}],['faction.relation',{a:2,b:'P',delta:10}]]}]}}},
 beast_tide:{k:'jie',t:'🐺 兽潮来袭',w:function(){return 1+(aliveFac(4)?0.5:0)},
   b:function(){var c=powCheck(40+S().level*12);return {txt:'荆州万妖山方向兽吼震天，一股兽潮正向豫州涌来。',ch:[
     {l:'全宗迎战（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){return c.ok?[['player.res',{res:'rep',amt:50}],['player.inv',{good:'core',amt:3}]]:[['player.res',{res:'stone',amt:-200}],['player.res',{res:'wood',amt:-80}],['disciple.injure',{n:1,days:2}]]},res:function(){return c.ok?'斩妖无数，收获妖丹':'兽潮冲破外围，损失不小'}},
     {l:'开启护山大阵硬扛（-200 灵气）',a:[['player.res',{res:'qi',amt:-200}]],need:{qi:200}},
     {l:'以秘术引兽潮转向徐州（恶业，商会好感 -15）',a:[['player.karma',{delta:-12}],['region.disaster',{r:5,kind:'beast'}],['faction.relation',{a:6,b:'P',delta:-15}]]}]}}},
 thunder:{k:'yuan',t:'⚡ 天雷淬体',w:function(){return 0.8},
   b:function(){var c={ok:pc(0.6)};return {txt:'宗门上空劫云凝聚，有弟子感应天雷，欲借雷劫淬炼道体。',ch:[
     {l:'令弟子引雷淬体（六成把握）',f:function(){return c.ok?[['disciple.xp',{n:3,pct:0.6}]]:[['disciple.injure',{n:1,days:3}]]},res:function(){return c.ok?'雷劫过后，弟子修为大进':'雷火伤身，弟子需闭关调养'}},
     {l:'布阵导雷入灵脉（+250 灵气）',a:[['player.res',{res:'qi',amt:250}]]}]}}},
 traitor:{k:'jie',t:'🗡️ 门中叛徒',w:function(){return S().disciples.length>=4?1:0},
   b:function(){var c={ok:pc(0.5)};return {txt:'巡山弟子截获密信：门中有人私通血煞教，出卖宗门布防。',ch:[
     {l:'废其修为，逐出山门',a:[['disciple.expel',{}],['player.res',{res:'rep',amt:20}]]},
     {l:'以德感化（善缘；五成会再犯）',f:function(){return c.ok?[['player.karma',{delta:8}],['disciple.xp',{n:1,pct:0.3}]]:[['player.karma',{delta:4}],['player.res',{res:'stone',amt:-300}]]},res:function(){return c.ok?'叛徒痛哭悔过，誓死效忠':'叛徒卷走灵石潜逃'}},
     {l:'严刑拷问，顺藤摸瓜（恶业）',a:[['player.karma',{delta:-8}],['faction.relation',{a:2,b:'P',delta:-15}],['faction.relation',{a:0,b:'P',delta:8}],['player.res',{res:'stone',amt:200}]]}]}}},
 mo_infil:{k:'jie',t:'🌑 魔修渗透',w:function(){return rel(2,'P')<10?1:0.3},
   b:function(){var c=powCheck(W.fac[2].pow*0.2);return {txt:'豫州坊市接连有凡人失踪，疑有魔修潜伏吸人精血。',ch:[
     {l:'派弟子清剿（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){return c.ok?[['player.karma',{delta:10}],['player.res',{res:'rep',amt:40}],['faction.relation',{a:2,b:'P',delta:-10}]]:[['disciple.injure',{n:1,days:2}],['region.prosperity',{r:4,delta:-8}]]},res:function(){return c.ok?'魔修伏诛，百姓称颂':'魔修遁走，坊市人心惶惶'}},
     {l:'收受魔修贿赂，睁一只眼闭一只眼（+400 灵石，恶业）',a:[['player.res',{res:'stone',amt:400}],['player.karma',{delta:-15}],['faction.relation',{a:2,b:'P',delta:12}]]},
     {l:'上报天剑宗（天剑宗 +10，血煞教 -15）',a:[['faction.relation',{a:0,b:'P',delta:10}],['faction.relation',{a:2,b:'P',delta:-15}]]}]}}},
 betrayal:{k:'jie',t:'💔 盟友背刺',w:function(){return W.treaties.some(function(t){return t.t==='ally'&&(t.a==='P'||t.b==='P')&&t.a!=='P'?['jiao','hao','tan'].indexOf(FAC[t.a].trait)>=0:false})&&W.fortune<0.5?0.8:0},
   b:function(){var al=W.treaties.filter(function(t){return t.t==='ally'&&(t.a==='P'||t.b==='P')})[0];var f=al?(al.a==='P'?al.b:al.a):0;
     return {txt:FAC[f].title+FAC[f].leader+'见浮空仙门势弱，暗中撕毁盟约，扣下了你寄存在其处的物资。',data:{f:f},ch:[
     {l:'兴师问罪：向'+FAC[f].name+'宣战',a:[['faction.break_alliance',{a:'P',b:f}],['faction.declare_war',{a:'P',b:f}]]},
     {l:'忍辱负重（声望 -50）',a:[['faction.break_alliance',{a:'P',b:f}],['player.res',{res:'rep',amt:-50}]]},
     {l:'联络其宿敌（与其最大的敌人好感 +20）',f:function(){var en=0,lo=999;W.fac[f].rel&&Object.keys(W.fac[f].rel).forEach(function(k){if(k!=='P'&&W.fac[f].rel[k]<lo){lo=W.fac[f].rel[k];en=+k}});return [['faction.break_alliance',{a:'P',b:f}],['faction.relation',{a:en,b:'P',delta:20}]]}}]}}},
 cave:{k:'yuan',t:'🏔️ 上古洞府现世',w:function(){return 1},
   b:function(){var r=pickOne([0,2,3,6,8]);return {txt:REG[r].name+'山崩地裂，一座上古修士洞府显露，宝光冲霄。',data:{r:r},ch:[
     {l:'抢先派弟子探寻（下次去'+REG[r].name+'探秘境收益翻倍）',f:function(){W.caveBonus=r;return [['event.chain',{id:'cave_rival',inDays:1.5,data:{r:r}}]]},res:function(){return '已记下洞府方位'}},
     {l:'昭告天下，共探洞府（声望 +60，正道好感 +8）',a:[['player.res',{res:'rep',amt:60}],['faction.relation',{a:0,b:'P',delta:8}],['faction.relation',{a:1,b:'P',delta:8}],['player.karma',{delta:5}]]},
     {l:'把消息卖给万宝商会（+350 灵石）',a:[['player.res',{res:'stone',amt:350}],['faction.relation',{a:6,b:'P',delta:6}]]}]}}},
 cave_rival:{k:'jie',t:'⚔️ 洞府之争',chain:true,w:function(){return 0},
   b:function(){var f=pickOne([0,2,3,7]);var c=powCheck(W.fac[f].pow*0.3);return {txt:FAC[f].name+'也盯上了那座洞府，派人传话要你让路。',ch:[
     {l:'寸步不让（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){return c.ok?[['player.res',{res:'stone',amt:500}],['player.buff',{k:'cult',amt:8,days:8}],['faction.relation',{a:f,b:'P',delta:-15}]]:[['disciple.injure',{n:2,days:2}],['faction.relation',{a:f,b:'P',delta:-5}]]},res:function(){return c.ok?'夺得洞府传承':'铩羽而归'}},
     {l:'让出洞府（'+FAC[f].name+'好感 +15）',a:[['faction.relation',{a:f,b:'P',delta:15}]]}]}}},
 genius:{k:'yuan',t:'🌟 天骄来投',w:function(){return S().disciples.length<G().capOf()?1:0.1},
   b:function(){return {txt:'一名身负异象的少年跪在山门外三日三夜，求拜入浮空仙门。',ch:[
     {l:'收入门下（筑基期弟子）',a:[['disciple.recruit',{realm:1}],['player.res',{res:'rep',amt:20}]]},
     {l:'先考验其心性',a:[['event.chain',{id:'genius_test',inDays:1}]]},
     {l:'婉言谢绝',a:[]}]}}},
 genius_test:{k:'yuan',t:'🌟 心性考验',chain:true,w:function(){return 0},
   b:function(){var good=pc(0.65);return {txt:good?'考验之中，少年舍身救下落崖的杂役弟子，心性无瑕。':'考验之中，少年偷看了藏经阁禁书，似有隐情。',ch:good?[
     {l:'收为真传（金丹期弟子）',a:[['disciple.recruit',{realm:2}],['player.karma',{delta:3}]]}]:[
     {l:'仍收为弟子（炼气期）',a:[['disciple.recruit',{realm:0}]]},{l:'逐其下山',a:[]}]}}},
 relic:{k:'yuan',t:'💎 遗宝出土',w:function(){return 0.8},
   b:function(){var n=ri(250,500);return {txt:'灵田深处翻出一口古鼎，鼎中封存着前人遗留的灵石与符箓。',ch:[
     {l:'收入宗库（+'+n+' 灵石，符箓 +4）',a:[['player.res',{res:'stone',amt:n}],['player.inv',{good:'talis',amt:4}]]}]}}},
 caravan:{k:'zhong',t:'🐫 商队遇险',w:function(){return 1},
   b:function(){var c=powCheck(35);return {txt:'万宝商会一支商队在豫州边境遭劫修围攻，派人向你求救。',ch:[
     {l:'出手相救（胜算约 '+Math.round(c.ch*100)+'%，善缘）',f:function(){return c.ok?[['player.karma',{delta:8}],['faction.relation',{a:6,b:'P',delta:12}],['player.res',{res:'stone',amt:200}]]:[['player.karma',{delta:4}],['disciple.injure',{n:1,days:2}]]},res:function(){return c.ok?'劫修溃散，商会重谢':'虽未能退敌，商会记下了这份情'}},
     {l:'趁火打劫（+500 灵石，恶业，商会 -25）',a:[['player.res',{res:'stone',amt:500}],['player.karma',{delta:-15}],['faction.relation',{a:6,b:'P',delta:-25}]]},
     {l:'视而不见',a:[['faction.relation',{a:6,b:'P',delta:-4}]]}]}}},
 famine:{k:'zhong',t:'🌾 凡间饥荒',w:function(){return 0.8},
   b:function(){return {txt:'冀州大旱，大周百姓易子而食，周天子遣使求援。',ch:[
     {l:'开仓赈济（-60 灵药、-60 灵木，善缘，大周 +15）',a:[['player.res',{res:'herb',amt:-60}],['player.res',{res:'wood',amt:-60}],['player.karma',{delta:12}],['faction.relation',{a:5,b:'P',delta:15}],['region.disaster',{r:1,kind:'drought'}]],need:{herb:60,wood:60}},
     {l:'囤积居奇（冀州灵药价格翻倍，恶业）',a:[['region.disaster',{r:1,kind:'drought'}],['region.price_shock',{r:1,good:'herb',mul:2,days:8}],['player.karma',{delta:-8}]]},
     {l:'修士不问凡事',a:[['region.disaster',{r:1,kind:'drought'}]]}]}}},
 heart_demon:{k:'karma',t:'👁️ 心魔劫',w:function(){return W.karma<-30?3:0},
   b:function(){return {txt:'恶业缠身，宗门上下夜夜梦魇，弟子修行屡屡走火入魔。',ch:[
     {l:'全宗闭关镇压心魔（修炼 -20%，6 日）',a:[['player.buff',{k:'cult',amt:-20,days:6}],['player.karma',{delta:10}]]},
     {l:'散去部分灵气洗涤因果（-400 灵气）',a:[['player.res',{res:'qi',amt:-400}],['player.karma',{delta:20}]]},
     {l:'以杀止杀（守御 +15，恶业更深）',a:[['player.buff',{k:'def',amt:15,days:8}],['player.karma',{delta:-10}],['disciple.injure',{n:1,days:3}]]}]}}},
 rescue:{k:'karma',t:'🙏 善缘来援',w:function(){return W.karma>30&&(W.fortune<0.4||W.wars.some(function(w){return w.a==='P'||w.b==='P'}))?3:0},
   b:function(){return {txt:'昔日受过浮空仙门恩惠的散修、凡人与商旅闻讯赶来，愿助宗门渡过难关。',ch:[
     {l:'感念善缘（守御 +30 持续 8 日，+300 灵石）',a:[['player.buff',{k:'def',amt:30,days:8}],['player.res',{res:'stone',amt:300}],['faction.relation',{a:7,b:'P',delta:8}]]}]}}},
 qi_tide:{k:'yuan',t:'🌈 灵潮外溢',w:function(){return 0.8},
   b:function(){return {txt:'九州灵潮涨落，一缕浓郁灵气流经豫州。',ch:[{l:'引灵入阵（+300 灵气，弟子修为精进）',a:[['player.res',{res:'qi',amt:300}],['disciple.xp',{n:6,pct:0.15}]]}]}}},
 tournament:{k:'zhong',t:'🏆 宗门大比之邀',w:function(){return aliveFac(0)&&!warOf(0,'P')?0.6:0},
   b:function(){return {txt:'天剑宗广发请柬，邀九州诸派三日后于雍州论剑。',ch:[
     {l:'应邀参赛（-100 灵石报名费）',a:[['player.res',{res:'stone',amt:-100}],['event.chain',{id:'tourney_result',inDays:1}]],need:{stone:100}},{l:'婉拒',a:[['faction.relation',{a:0,b:'P',delta:-3}]]}]}}},
 tourney_result:{k:'zhong',t:'🏆 雍州论剑',chain:true,w:function(){return 0},
   b:function(){var c=powCheck(W.fac[0].pow*0.3);return {txt:'论剑台上，浮空仙门弟子与九州天骄同台竞技。',ch:[
     {l:'出战（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){return c.ok?[['player.res',{res:'rep',amt:150}],['faction.relation',{a:0,b:'P',delta:10}],['disciple.xp',{n:2,pct:0.4}]]:[['player.res',{res:'rep',amt:20}],['disciple.xp',{n:2,pct:0.15}]]},res:function(){return c.ok?'夺得魁首，名动九州':'虽败犹荣，弟子获益良多'}}]}}},
 raid:{k:'jie',t:'⚔️ 敌军压境',sys:true,w:function(){return 0},
   b:function(d){var f=d.f,c=powCheck(W.fac[f].pow*0.3*(0.7+rnd()*0.5));var al=W.treaties.filter(function(t){return t.t==='ally'&&(t.a==='P'||t.b==='P')}).map(function(t){return t.a==='P'?t.b:t.a}).filter(aliveFac)[0];
     var ch=[{l:'开山门迎战（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){var w=warOf('P',f);if(w)w.score+=(w.a==='P'?1:-1)*(c.ok?3:-3);return c.ok?[['player.res',{res:'rep',amt:40}],['faction.power',{f:f,pct:-0.06}]]:[['player.res',{res:'stone',amt:-300}],['disciple.injure',{n:2,days:2}],['region.prosperity',{r:4,delta:-6}]]},res:function(){return c.ok?'击退来犯之敌':'山门失守一角，损失惨重'}},
       {l:'献上灵石求和（-500 灵石）',a:[['player.res',{res:'stone',amt:-500}],['faction.make_peace',{a:'P',b:f,days:8}]],need:{stone:500}}];
     if(al!=null)ch.push({l:'向盟友'+FAC[al].name+'求援（盟友好感 -5，必胜）',a:[['faction.relation',{a:al,b:'P',delta:-5}],['faction.power',{f:f,pct:-0.08}],['player.res',{res:'rep',amt:20}]]});
     return {txt:FAC[f].name+'大军压境，'+FAC[f].title+FAC[f].leader+'扬言要踏平浮空仙门。',data:d,ch:ch}}},
 ally_call:{k:'zhong',t:'📯 盟友求援',sys:true,w:function(){return 0},
   b:function(d){return {txt:'盟友'+FAC[d.f].name+'与'+FAC[d.e].name+'交战正酣，遣使请浮空仙门出兵。',data:d,ch:[
     {l:'出兵相助：向'+FAC[d.e].name+'宣战',a:[['faction.declare_war',{a:'P',b:d.e}],['faction.relation',{a:d.f,b:'P',delta:15}]]},
     {l:'送去物资（-300 灵石，盟友 +8）',a:[['player.res',{res:'stone',amt:-300}],['faction.relation',{a:d.f,b:'P',delta:8}],['faction.power',{f:d.f,pct:0.04}]],need:{stone:300}},
     {l:'按兵不动（盟友 -20）',a:[['faction.relation',{a:d.f,b:'P',delta:-20}]]}]}}},
 /* 途中遭遇（任务触发） */
 road_bandit:{k:'lu',t:'🗡️ 拦路劫修',sys:true,w:function(){return 0},
   b:function(d){var m=mById(d.m);var nm=m?m.dn:'弟子';var c=powCheck(25+REG[d.r].danger*12);return {txt:nm+'行至'+REG[d.r].name+'地界，被一伙劫修拦住去路。',data:d,ch:[
     {l:'拔剑迎敌（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){if(!c.ok&&m)m.hurt=1;return c.ok?[['player.res',{res:'rep',amt:10}],['player.res',{res:'stone',amt:ri(60,160)}]]:[]},res:function(){return c.ok?'劫修伏诛，缴获灵石':'弟子负伤，仍坚持赶路'}},
     {l:'交买路钱（-80 灵石）',a:[['player.res',{res:'stone',amt:-80}]]},
     {l:'绕道而行（行程延误）',f:function(){if(m)m.dur*=1.25;return []},res:function(){return '绕了远路'}}]}}},
 road_help:{k:'lu',t:'🤲 落难修士',sys:true,w:function(){return 0},
   b:function(d){var m=mById(d.m);var nm=m?m.dn:'弟子';return {txt:nm+'途中遇到一位身受重伤的散修，奄奄一息。',data:d,ch:[
     {l:'赠丹相救（-2 灵丹，善缘，散修联盟 +6）',a:[['player.res',{res:'pill',amt:-2}],['player.karma',{delta:6}],['faction.relation',{a:7,b:'P',delta:6}]]},
     {l:'搜刮其储物袋（恶业）',a:[['player.res',{res:'stone',amt:120}],['player.karma',{delta:-10}]]},
     {l:'赶路要紧',a:[]}]}}},
 road_luck:{k:'lu',t:'🍀 途中奇遇',sys:true,w:function(){return 0},
   b:function(d){var m=mById(d.m);var nm=m?m.dn:'弟子';return {txt:nm+'在山涧中发现一株百年灵芝，旁有灵兽守护。',data:d,ch:[
     {l:'采之（+40 灵药）',a:[['player.res',{res:'herb',amt:40}]]},{l:'留待灵兽，结一份善缘',a:[['player.karma',{delta:4}]]}]}}},
 garrison_raid:{k:'lu',t:'💠 灵脉遇袭',sys:true,w:function(){return 0},
   b:function(d){var m=mById(d.m);var nm=m?m.dn:'弟子';var c=powCheck(30+REG[d.r].danger*10);return {txt:REG[d.r].name+'战火蔓延，驻守灵脉的'+nm+'遭到乱兵冲击。',data:d,ch:[
     {l:'死守灵脉（胜算约 '+Math.round(c.ch*100)+'%）',f:function(){if(!c.ok&&m){m.hurt=1;X.recall&&X.recall(m.id,true)}return c.ok?[['player.res',{res:'rep',amt:15}]]:[]},res:function(){return c.ok?'灵脉无恙':'弟子负伤撤回'}},
     {l:'撤回弟子',f:function(){if(m)X.recall&&X.recall(m.id,true);return []},res:function(){return '弟子已启程返回'}}]}}}};
X.EVENTS=EVENTS;
function mById(id){for(var i=0;i<W.missions.length;i++)if(W.missions[i].id===id)return W.missions[i];return null}
X.mById=mById;
function queueEvent(id,data){var E=EVENTS[id];if(!E)return null;var b=E.b(data||{});var ev={uid:W.nid++,id:id,t:E.t,k:E.k,txt:b.txt,data:b.data||data||{},d:day(),
    ch:b.ch.map(function(c){return {l:c.l,need:c.need||null}})};ev._b=b;W.evq.push(ev);W.stats.events++;W.tension=Math.max(0,W.tension-(E.k==='jie'?30:12));return ev}
X.queueEvent=queueEvent;
/* 读档后 _b（含闭包）丢失：重建选项，保持标题/文字 */
function evBody(ev){if(!ev._b){ev._b=EVENTS[ev.id].b(ev.data||{});ev._b.txt=ev.txt}return ev._b}
X.evBody=evBody;
function canChoose(c){if(!c.need)return true;var s=S();for(var k in c.need)if((s.res[k]||0)<c.need[k])return false;return true}
X.canChoose=canChoose;
function resolveEvent(uid,ci){var i=-1;W.evq.forEach(function(e,k){if(e.uid===uid)i=k});if(i<0)return {ok:false,err:'事件不存在'};
  var ev=W.evq[i],b=evBody(ev),c=b.ch[ci];if(!c)return {ok:false,err:'选项不存在'};if(!canChoose(c))return {ok:false,err:'资源不足'};
  W.evq.splice(i,1);var acts=c.f?c.f():c.a;var out=runActs(acts,'event');var rs=c.res?c.res():'';
  var kn={jie:'劫',yuan:'缘',zhong:'事',karma:'业',lu:'途'}[ev.k]||'事';
  if(!EVENTS[ev.id].sys||ev.k!=='lu')chron('【'+kn+'】'+ev.t.replace(/^\S+\s/,'')+'：'+c.l.replace(/（.*?）/g,'')+(rs?'，'+rs:'')+'。','ev');
  return {ok:true,txt:(rs?rs+'；':'')+out.join('，')}}
X.resolveEvent=resolveEvent;
/* v6.5 天道性格：太上无情（不偏不倚）/ 劫数天道（多降大劫）/ 慈悲天道（扶弱，逆境多缘）。离线规则版同样生效 */
function personaMul(k,F){var p=W.ai&&W.ai.persona;if(p==='jieshu')return k==='jie'?1.5:k==='yuan'?0.75:1;if(p==='cibei')return k==='jie'?(F<0.4?0.6:0.85):k==='yuan'?(F<0.4?1.6:1.2):1;return 1}
X.personaMul=personaMul;
/* 叙事者：顺风多劫，逆风多缘；张力越高越快来事 */
function storyteller(){
  W.chain=W.chain.filter(function(c){if(W.d>=c.at){queueEvent(c.id,c.data);return false}return true});
  if(W.evq.length>=3||W.d<W.nextEv)return;
  var F=W.fortune,pool=[];
  for(var id in EVENTS){var E=EVENTS[id];if(E.chain||E.sys)continue;var w=E.w();if(w<=0)continue;
    var m=E.k==='jie'?0.4+F*1.6:E.k==='yuan'?1.6-F*1.2:E.k==='karma'?1:0.9;m*=personaMul(E.k,F);pool.push([id,w*m])}
  var tot=pool.reduce(function(a,p){return a+p[1]},0),r=rnd()*tot,pick=pool[0][0];
  for(var i=0;i<pool.length;i++){r-=pool[i][1];if(r<=0){pick=pool[i][0];break}}
  queueEvent(pick);W.nextEv=W.d+clamp(2.6-W.tension/60,0.9,2.6)*(0.8+rnd()*0.4)}
X.storyteller=storyteller;

/* ================= 拍卖会 ================= */
X.auctionOpen=function(){var it=pickOne(AUC_ITEMS);var bid=W.fac.map(function(f,i){return i}).filter(function(i){return aliveFac(i)&&W.fac[i].wealth>it.base*0.6}).sort(function(){return rnd()-0.5}).slice(0,3);
  W.auc.cur={item:it.id,price:Math.round(it.base*0.6),lead:-1,bidders:bid.map(function(i){return {f:i,val:Math.round(Math.min(W.fac[i].wealth*0.8,it.base*(0.8+rnd()*0.7)))}}),open:W.d};
  X.toast&&X.toast('🔨 徐州万宝楼拍卖会开拍：'+it.n,{now:true});return W.auc.cur};
X.aucItem=function(){var c=W.auc.cur;if(!c)return null;for(var i=0;i<AUC_ITEMS.length;i++)if(AUC_ITEMS[i].id===c.item)return AUC_ITEMS[i];return null};
X.aucStep=function(){var c=W.auc.cur;return Math.max(20,Math.round(c.price*0.1/10)*10)};
X.aucBid=function(){var c=W.auc.cur;if(!c)return {err:'没有进行中的拍卖'};var np=c.lead===-1?c.price:c.price+X.aucStep();if(c.lead==='P')return {txt:'你已领先，无需再加价'};
  if(S().res.stone<np)return {err:'灵石不足'};c.price=np;c.lead='P';
  var rivals=c.bidders.filter(function(b){return b.val>=c.price+X.aucStep()&&W.fac[b.f].wealth>=c.price+X.aucStep()});
  if(rivals.length){var r=pickOne(rivals);c.price+=X.aucStep();c.lead=r.f;return {txt:FAC[r.f].name+'加价至 '+c.price}}
  return {txt:'无人跟价，你暂时领先（'+c.price+' 灵石）'}};
X.aucClose=function(){var c=W.auc.cur;if(!c)return null;var it=X.aucItem(),res;
  if(c.lead!=='P'){var best=null;c.bidders.forEach(function(b){if(b.val>=c.price&&(!best||b.val>best.val))best=b});if(best){c.lead=best.f;}}
  if(c.lead==='P'){S().res.stone-=c.price;runActs(it.acts,'player');W.stats.auctions++;chron('🔨 浮空仙门以 '+c.price+' 灵石拍得「'+it.n+'」。','trade');res={win:true,txt:'拍得「'+it.n+'」：'+it.d}}
  else if(c.lead!==-1){var f=W.fac[c.lead];f.wealth-=c.price;f.pow*=1.04;chron('🔨 '+FAC[c.lead].name+'以 '+c.price+' 灵石拍得「'+it.n+'」。','trade');res={win:false,txt:FAC[c.lead].name+'以 '+c.price+' 灵石拍走「'+it.n+'」'}}
  else res={win:false,txt:'「'+it.n+'」流拍'};
  W.auc.cur=null;W.auc.next=day()+8;return res};

/* ================= 黑市 ================= */
X.blackOffers=function(r){var seed=day()*31+r;function sr(n){seed=(seed*9301+49297)%233280;return seed/233280*n}
  return [{id:'core',n:'来路不明的妖丹 ×5',cost:Math.round(price(r,'core')*5*0.55),acts:[['player.inv',{good:'core',amt:5}]],risk:0.25,karma:-3},
    {id:'forbid',n:'禁术残卷《血炼诀》',cost:420+Math.round(sr(120)),acts:[['player.buff',{k:'cult',amt:12,days:10}]],risk:0.2,karma:-12},
    {id:'blood',n:'血炼丹 ×12',cost:260+Math.round(sr(80)),acts:[['player.res',{res:'pill',amt:12}]],risk:0.3,karma:-6}]};
X.blackBuy=function(r,i){var o=X.blackOffers(r)[i];if(!o)return {err:'无此货'};if(S().res.stone<o.cost)return {err:'灵石不足'};
  S().res.stone-=o.cost;act('player.karma',{delta:o.karma},'player');
  if(rnd()<o.risk){chron('🕯️ 浮空仙门在'+REG[r].name+'黑市被骗走 '+o.cost+' 灵石。','trade');return {scam:true,txt:'上当了！对方卷走 '+o.cost+' 灵石消失在夜色里（业力 '+o.karma+'）'}}
  var out=runActs(o.acts,'player');return {txt:'成交：'+out.join('，')+'（业力 '+o.karma+'）'}};

/* ================= 存读档 ================= */
X.init=function(raw){var ok=raw?sanitize(raw):null;if(raw&&!ok){try{localStorage.setItem('xianxia-world-broken-'+Date.now(),JSON.stringify(raw))}catch(e){}X.loadNote='大世界数据无法读取，已另存并重建九州'}
  W=ok||newWorld();if(!ok)chron('🏯 浮空仙门立派于豫州云海之上，九州风云自此始。','w');W.evq.forEach(function(e){delete e._b});return W};
X.serialize=function(){if(!W)return null;return JSON.parse(JSON.stringify(W,function(k,v){return k==='_b'?undefined:v}))};
X.setW=function(w){W=w};
X.TICK=TICK;
})();

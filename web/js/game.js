(function(){
'use strict';
var THREE=window.THREE;
var T=2, SAVE_KEY='xianxia-floating-sect-v1';
/* —— v6.3：宿主环境 / 版本 / 触感 —— */
var HOST=window.AndroidHost||null;
var APP_VER=(function(){try{return (HOST&&HOST.version&&HOST.version())||window.__APP_VER||'6.9.1'}catch(e){return '6.9.1'}})();
var SAVE_VER=4,WH=window.__WH=window.__WH||{},BAK_KEY=SAVE_KEY+'.bak1',BAK2_KEY=SAVE_KEY+'.bak2';
var COARSE=(function(){try{return window.matchMedia('(pointer:coarse)').matches}catch(e){return false}})()||!!HOST;
var VIB=(function(){try{return localStorage.getItem('xianxia-vib')!=='0'}catch(e){return true}})();
function hap(ms){if(!VIB)return;try{if(HOST&&HOST.vibrate)HOST.vibrate(ms|0);else if(navigator.vibrate)navigator.vibrate(ms|0)}catch(e){}}
/* 画质档位：0 流畅 / 1 均衡 / 2 精致。触屏默认均衡，首帧即按档位设置，不再先开高 DPR 和柔和阴影 */
var QL=(function(){var q=null;try{q=localStorage.getItem('xianxia-q')}catch(e){}if(q==='0'||q==='1'||q==='2')return +q;return COARSE?1:2})();
var QL_NAME=['流畅','均衡','精致'];
function qlPR(q){var d=window.devicePixelRatio||1;return q===2?Math.min(d,2):q===1?Math.min(d,1.5):1}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var clamp=function(v,a,b){return v<a?a:(v>b?b:v)};
var lerp=function(a,b,t){return a+(b-a)*t};
function fmt(n){n=Math.floor(n);if(n>=1e8)return (n/1e8).toFixed(2)+'亿';if(n>=1e4)return (n/1e4).toFixed(1)+'万';return String(n)}
var CN={stone:'灵石',wood:'灵木',pill:'灵丹',qi:'灵气',herb:'灵药',rep:'声望'};
function costText(c){var s=[];for(var k in c)s.push(CN[k]+fmt(c[k]));return s.join(' ')}
window.addEventListener('error',function(e){var el=document.getElementById('err');if(el)el.textContent='脚本错误：'+(e.message||e);});

/* ================= 数据定义 ================= */
var ISLANDS=[
 {id:0,name:'主峰',cx:0,cz:0,r:10.6,y:0,seed:11},
 {id:1,name:'东华峰',cx:28,cz:-6,r:5.3,y:3.2,seed:23,cost:{stone:600},rep:150},
 {id:2,name:'栖霞峰',cx:-23,cz:14,r:5.3,y:-2.2,seed:37,cost:{stone:1500},rep:600},
 {id:3,name:'紫霄峰',cx:4,cz:31,r:6.3,y:5.0,seed:51,cost:{stone:3500},rep:1600},
 {id:4,name:'寒潭峰',cx:-21,cz:-26,r:4.5,y:1.6,seed:67,cost:{stone:8000},rep:3500}
];
var B={
 hall:{name:'宗门大殿',icon:'🏯',s:2,unique:true,qicap:150,desc:'宗门中枢。升级宗门即可解锁更多建筑与浮岛。'},
 field:{name:'灵田',icon:'🌾',cost:{stone:30},lvl:1,prod:{herb:0.5},workers:1,root:'mu',desc:'种植灵药，供炼丹房炼制灵丹。需 1 名弟子劳作（木灵根效率 +50%）。'},
 wood:{name:'灵林',icon:'🌲',cost:{stone:25},lvl:1,prod:{wood:0.6},workers:1,root:'mu',desc:'培育灵木。需 1 名弟子劳作。'},
 mine:{name:'灵石矿',icon:'💎',cost:{stone:60},lvl:1,prod:{stone:1.6},workers:2,root:'jin',desc:'开采灵石，产量高。需 2 名弟子劳作。'},
 dorm:{name:'弟子舍',icon:'🛏️',cost:{stone:50,wood:20},lvl:1,cap:4,desc:'弟子上限 +4（每级再 +2）。'},
 tree:{name:'灵树',icon:'🌸',cost:{wood:8},lvl:1,prod:{qi:0.2},qicap:40,desc:'装点山门，微增灵气。'},
 lamp:{name:'石灯',icon:'🏮',cost:{stone:12},lvl:1,desc:'夜间照亮山门，纯装饰。'},
 array:{name:'聚灵阵',icon:'🔯',cost:{stone:120,wood:40},lvl:2,prod:{qi:2},qicap:300,desc:'汇聚天地灵气，供弟子突破时消耗。'},
 train:{name:'练功场',icon:'🧘',cost:{stone:150,wood:60},lvl:2,slots:3,desc:'空闲弟子在此修炼，积累修为并突破境界。'},
 pond:{name:'灵泉',icon:'⛲',cost:{stone:90},lvl:2,prod:{qi:0.8},qicap:120,desc:'清泉灵水，涵养灵气。'},
 alchemy:{name:'炼丹房',icon:'⚗️',cost:{stone:260,wood:120},lvl:3,prod:{pill:0.25},use:{herb:0.4},workers:2,root:'huo',desc:'以灵药炼制灵丹，突破必备；可切换三种丹方。需 2 名弟子劳作（火灵根效率 +50%）。'},
 forge:{name:'炼器房',icon:'⚒️',cost:{stone:180,wood:60},lvl:2,prod:{stone:2.4},use:{wood:0.5,stone:0.3},workers:2,root:'huo',desc:'把灵木与灵石炼成法器出售，换取大量灵石。需 2 名弟子劳作（火灵根效率 +50%）。'},
 library:{name:'藏经阁',icon:'📜',cost:{stone:400,wood:200},lvl:3,boost:0.25,desc:'全宗修炼速度 +25%（可叠加），每级再提高突破成功率 6%。'},
 shield:{name:'护山大阵',icon:'🛡️',cost:{stone:800,wood:300,qi:200},lvl:4,s:2,unique:true,prodBoost:0.1,qicap:400,desc:'阵眼一立，光罩护岛。全宗产出 +10%（每级再 +10%），灵气上限 +400。'},
 pillar:{name:'护山阵柱',icon:'🗿',cost:{stone:300,wood:100,pill:5},lvl:4,desc:'护山大阵的一角，可无损抵御灵兽潮。'},
 gate:{name:'飞升台',icon:'🌟',cost:{stone:3000,wood:1500,pill:120},lvl:5,unique:true,desc:'筑成后可举宗飞升，全宗产出永久 +50%。'},
 market:{name:'坊市',icon:'🏪',cost:{stone:400,wood:240},lvl:2,workers:2,root:'shui',trade:{stone:1.5,wood:0.6,pill:0.12,qi:0.9},desc:'把灵石换成稀缺资源：每级每秒用 1.5 灵石换 0.6 灵木、0.12 灵丹、0.9 灵气（只动用 200 以上的灵石；声望够升级时先攒够升级所需）；灵药、灵木堆到仓库八成以上时，自动把多余的卖成灵石。需 2 名弟子劳作。'},
 beast:{name:'灵兽园',icon:'🦌',cost:{stone:320,wood:200},lvl:3,workers:1,root:'tu',prod:{stone:0.5},desc:'驯养灵兽，产出灵石；灵兽潮来时可驱兽化解，无损击退并收获声望。需 1 名弟子劳作。'},
 mystic:{name:'秘境',icon:'🧭',cost:{stone:300,wood:120,pill:3},lvl:2,desc:'连通云海深处的秘境。选中后可选「云游探索」（派 1~3 名弟子挂机 60 秒）或「秘境远征」（五层回合制）；云游探索，按境界带回灵丹、灵药、灵石与声望；小概率受伤。薄雾天气收获 +30%。'},
 tele:{name:'传送阵',icon:'🌀',cost:{stone:600,wood:150,pill:20},lvl:3,desc:'连通各座浮岛：选中后可一键跳转至任意已购入的仙山；两座仙山都有传送阵时，闲置弟子会经此迁往其他仙山。'},
 resonance:{name:'天衍台',icon:'🔮',cost:{stone:900,wood:360,pill:12},lvl:3,unique:true,prod:{qi:0.8},qicap:160,boost:0.1,desc:'以灵脉为弦、以众生为谱的共鸣中枢。灵气 +0.8/秒、修炼速度 +10%，可积蓄天衍灵机发动一次宗门律令。'}
};
for(var _k in B){if(!B[_k].s)B[_k].s=1;if(!B[_k].lvl)B[_k].lvl=1;}
var ORDER=['field','wood','mine','dorm','tree','lamp','market','forge','array','train','pond','beast','alchemy','library','tele','mystic','resonance','pillar','shield','gate'];
var REALMS=['炼气','筑基','金丹','元婴','化神','渡劫'];
var XP_NEED=[12,40,150,400,1000,2400];
var PILL_NEED=[0,1,2,3,5,10];
var QI_NEED=[0,8,40,120,400,1200];
var REP_GAIN=[5,15,40,100,250,600];
var REALM_COL=[0x7f9bb5,0x4fa36a,0xe0b040,0x9b6be0,0xffc9e6,0xffffff];
var BREAK_P=[0.95,0.85,0.7,0.55,0.4,0.3];
var FAIL_XP=0.4,SECl_T=24;
var RECIPES=[
 {id:'hui',name:'回灵丹',desc:'灵丹 +0.25/秒，耗灵药 0.4',pill:0.25,herb:0.4,stone:0,qi:0,brk:0},
 {id:'ju',name:'聚灵丹',desc:'灵丹 +0.10/秒、灵气 +1.2/秒，耗灵药 0.4、灵石 0.3',pill:0.10,herb:0.4,stone:0.3,qi:1.2,brk:0},
 {id:'cui',name:'淬体丹',desc:'灵丹 +0.10/秒、全宗突破成功率 +12%，耗灵药 0.4、灵石 0.5',pill:0.10,herb:0.4,stone:0.5,qi:0,brk:0.12}];
var SUR='李王张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗'.split(''),GIV='清玄云鹤松竹梅兰一无子道若灵虚长青白紫明安然宁远舟溪山风月'.split('');
function dname(d){var s=Math.floor(d.seed*1000);return SUR[s%SUR.length]+GIV[(s*7+3)%GIV.length]+(s%3?GIV[(s*13+5)%GIV.length]:'')}
var ROOTS=[{id:'jin',name:'金灵根',col:'#e8d48a'},{id:'mu',name:'木灵根',col:'#7fd08a'},{id:'shui',name:'水灵根',col:'#7fb8f0'},{id:'huo',name:'火灵根',col:'#f08a6a'},{id:'tu',name:'土灵根',col:'#c9a878'},{id:'yi',name:'变异灵根',col:'#d79bf0'}];
function rootOf(d){var h=Math.floor(d.seed*911);return h%11===0?5:h%5}
function affinity(d,root){var r=rootOf(d);return r===5?1.3:(root&&ROOTS[r].id===root?1.5:1)}
function stageText(d){return d.realm>=REALMS.length-1?REALMS[d.realm]+'期':REALMS[d.realm]+['初期','中期','后期'][Math.min(2,Math.floor(d.xp/XP_NEED[d.realm]*3))]}
function brkBonus(){var lv=0;S.buildings.forEach(function(b){if(b.type==='library')lv=Math.max(lv,b.lvl)});return lv*0.06+((S.recipe|0)===2?0.12:0)+(S.wx==='storm'?0.06:0)}
var WX={clear:{name:'晴',icon:'☀️',desc:'天朗气清，一切如常。',top:null,hor:null,sun:1,fog:[70,330]},
 mist:{name:'薄雾',icon:'🌫️',desc:'云雾缭绕：秘境收获 +30%。',top:0xb9c6d2,hor:0xdfe6ec,sun:0.86,fog:[16,118]},
 rain:{name:'灵雨',icon:'🌧️',desc:'灵气化雨：灵气产出 +50%。',top:0x7f8fa3,hor:0xaab6c2,sun:0.62,fog:[38,190]},
 snow:{name:'飞雪',icon:'❄️',desc:'雪落无声：修炼速度 +20%。',top:0xc4d2e0,hor:0xeef3f7,sun:0.82,fog:[48,220]},
 storm:{name:'雷暴',icon:'⛈️',desc:'天雷滚滚：突破成功率 +6%，灵兽潮更频繁。',top:0x3f4a5c,hor:0x6f7b8c,sun:0.42,fog:[30,160]}};
function wxInfo(){return WX[S.wx]||WX.clear}
function setWx(id,sec,quiet){if(!WX[id])return;S.wx=id;S.wxT=sec||0;renderWx();if(!quiet)toast(wxInfo().icon+' 天象转为「'+wxInfo().name+'」：'+wxInfo().desc)}
function renderWx(){var e=$('wx');if(e)e.textContent=wxInfo().icon+' '+wxInfo().name}
var SECT=[null,
 {rep:0,cost:null,cap:6},
 {rep:60,cost:{stone:300,wood:120},cap:8},
 {rep:300,cost:{stone:1000,wood:400,pill:10},cap:10},
 {rep:900,cost:{stone:3000,wood:1200,pill:40},cap:12},
 {rep:2400,cost:{stone:8000,wood:3000,pill:120},cap:15}
];
var MAXLVL=5;
function mult(l){return 1+0.75*(l-1)}
function qiCap(){var c=300+150*S.level;for(var i=0;i<S.buildings.length;i++){var b=S.buildings[i],d=B[b.type];if(d.qicap)c+=d.qicap*mult(b.lvl)}return Math.round(c)}
function upCost(d,l){var c={};for(var k in d.cost)c[k]=Math.round(d.cost[k]*Math.pow(1.7,l));return c}

/* ================= 存档状态 ================= */
var S=null;
function newState(){
  return {res:{stone:220,wood:80,pill:0,qi:0,herb:10},rep:0,level:1,day:1,t:0.30,speed:1,
    disciples:[],buildings:[],owned:[true,false,false,false,false],nextId:1,
    ascended:false,evT:75,recipe:0,tickN:0,stats:{built:0,break:0,fail:0,orb:0,exp:0},rates:{},wx:'clear',wxT:0,exp:null,ach:{},edict:{mode:'growth',charge:0,buff:'',buffT:0,pulses:0},eff:1,need:0,work:0,cult:0,slots:0,sc:{}};
}

/* ================= 渲染基础 ================= */
var STYLE=(function(){try{return localStorage.getItem('xianxia-style')||'guofeng'}catch(e){return 'guofeng'}})();
var GF=STYLE!=='xieshi';
var canvas=document.getElementById('c');
var renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(qlPR(QL));
renderer.setSize(window.innerWidth,window.innerHeight,false);
renderer.shadowMap.enabled=QL>0;renderer.shadowMap.type=QL===2?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
renderer.toneMapping=GF?THREE.LinearToneMapping:THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=GF?1.0:1.22;renderer.outputColorSpace=THREE.SRGBColorSpace;
var scene=new THREE.Scene();
scene.fog=new THREE.Fog(GF?0xe8eef3:0xdff1ff,GF?70:110,GF?330:430);
var camera=new THREE.PerspectiveCamera(45,window.innerWidth/window.innerHeight,0.5,1200);
var hemi=new THREE.HemisphereLight(0xcfe8ff,0xb9b3a6,1.05);scene.add(hemi);
var bounce=new THREE.DirectionalLight(0xffdcb8,0.5);scene.add(bounce);scene.add(bounce.target);
var sun=new THREE.DirectionalLight(0xfff1d6,1.25);sun.castShadow=QL>0;
sun.shadow.mapSize.set(QL===2?2048:1024,QL===2?2048:1024);sun.shadow.camera.near=1;sun.shadow.camera.far=220;
var SH=48;sun.shadow.camera.left=-SH;sun.shadow.camera.right=SH;sun.shadow.camera.top=SH;sun.shadow.camera.bottom=-SH;
sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.04;sun.shadow.radius=3;sun.shadow.blurSamples=4;scene.add(sun);scene.add(sun.target);
var rim=new THREE.DirectionalLight(0x8dbbff,0.24);rim.position.set(-42,34,-56);rim.target.position.set(0,0,0);scene.add(rim);scene.add(rim.target);
var nightMat=[];

function ctex(size,draw,rx,ry){var c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size,mulberry32(size*7+(rx||1)*13));
  var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
if(true){
var texGrass=ctex(256,function(g,s,r){g.fillStyle='#6f9a48';g.fillRect(0,0,s,s);
  for(var i=0;i<3200;i++){g.fillStyle='hsl('+(76+r()*28)+','+(36+r()*24)+'%,'+(26+r()*24)+'%)';g.fillRect(r()*s,r()*s,1+r()*2.5,1+r()*5)}
  for(var i=0;i<170;i++){g.fillStyle='rgba(38,58,24,0.16)';g.beginPath();g.arc(r()*s,r()*s,4+r()*14,0,7);g.fill()}},1,1);
var texRock=ctex(256,function(g,s,r){g.fillStyle='#8f867c';g.fillRect(0,0,s,s);
  for(var i=0;i<80;i++){var y=r()*s;g.fillStyle='rgba('+((40+r()*60)|0)+','+((36+r()*50)|0)+','+((30+r()*40)|0)+','+(0.10+r()*0.22)+')';g.fillRect(0,y,s,2+r()*10)}
  for(var i=0;i<1100;i++){g.fillStyle='rgba('+((30+r()*120)|0)+','+((28+r()*110)|0)+','+((25+r()*100)|0)+',0.25)';g.fillRect(r()*s,r()*s,1+r()*3,1+r()*3)}
  for(var i=0;i<28;i++){g.strokeStyle='rgba(30,26,22,0.35)';g.lineWidth=1;g.beginPath();var x=r()*s,y=r()*s;g.moveTo(x,y);g.lineTo(x+(r()-0.5)*60,y+20+r()*40);g.stroke()}},5,3);
var texRoof=ctex(64,function(g,s){g.fillStyle='#7d848c';g.fillRect(0,0,s,s);
  for(var x=0;x<s;x+=8){g.fillStyle='rgba(0,0,0,0.38)';g.fillRect(x,0,2,s);g.fillStyle='rgba(255,255,255,0.12)';g.fillRect(x+3,0,2,s)}
  for(var y=0;y<s;y+=16){g.fillStyle='rgba(0,0,0,0.30)';g.fillRect(0,y,s,2)}},4,2);
var texWall=ctex(128,function(g,s,r){g.fillStyle='#e9e2d2';g.fillRect(0,0,s,s);
  for(var i=0;i<600;i++){g.fillStyle='rgba('+((120+r()*60)|0)+','+((110+r()*50)|0)+','+((95+r()*40)|0)+',0.10)';g.fillRect(r()*s,r()*s,2+r()*8,1+r()*3)}},1,1);
var texWood=ctex(128,function(g,s,r){g.fillStyle='#7c563a';g.fillRect(0,0,s,s);
  for(var i=0;i<70;i++){g.fillStyle='rgba(40,22,10,'+(0.08+r()*0.16)+')';g.fillRect(0,r()*s,s,1+r()*3)}},1,1);
var texGrain=ctex(128,function(g,s,r){g.fillStyle='#f1f1f1';g.fillRect(0,0,s,s);
  for(var i=0;i<900;i++){var v=(90+r()*150)|0;g.fillStyle='rgba('+v+','+v+','+v+','+(0.10+r()*0.22)+')';g.fillRect(r()*s,r()*s,1+r()*4,1+r()*3)}
  for(var i=0;i<40;i++){g.fillStyle='rgba(60,60,60,0.10)';g.fillRect(0,r()*s,s,1+r()*2)}},1,1);
var texSoil=ctex(128,function(g,s,r){g.fillStyle='#6d5642';g.fillRect(0,0,s,s);
  for(var i=0;i<1000;i++){g.fillStyle='rgba('+((50+r()*80)|0)+','+((38+r()*60)|0)+','+((26+r()*40)|0)+',0.35)';g.fillRect(r()*s,r()*s,1+r()*3,1+r()*3)}},1,1);
}
/* —— 写实 PBR 贴图（Poly Haven CC0，内嵌）—— */
var AS=(window.__ASSETS||{tex:{},glb:{}});var pend=0;
var texUsers=[];
function applyBoost(m,k){if(!m||m.userData.tb)return;m.userData.tb=1;m.color.multiplyScalar(k)}
function useTex(m,t){if(!t||!m)return;if(t.userData.boost)applyBoost(m,t.userData.boost);else texUsers.push([m,t])}
function atex(name,kind,rep){var s=AS.tex[name]&&AS.tex[name][kind];if(!s)return null;
  var t=new THREE.Texture();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep||1,rep||1);
  if(kind==='d')t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;pend++;
  var im=new Image();im.onload=function(){t.image=im;t.needsUpdate=true;pend--;
  if(kind==='d'&&GF){try{var sz=Math.min(384,im.width||256),c=document.createElement('canvas');c.width=c.height=sz;var x=c.getContext('2d');x.drawImage(im,0,0,sz,sz);
    var d=x.getImageData(0,0,sz,sz).data,n=d.length/4,i,j,L=new Float32Array(n),mean=0,kk=0.55,sa=0.22;
    for(i=0,j=0;i<d.length;i+=4,j++){L[j]=Math.pow(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2],2.2);mean+=L[j]}
    mean=mean/n||0.2;
    for(i=0,j=0;i<d.length;i+=4,j++){var l=Math.max(1,0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]),tg=255*Math.pow(Math.min(1,0.82*Math.pow(L[j]/mean,kk)),1/2.2)/l;
      d[i]=Math.min(255,(l+(d[i]-l)*sa)*tg);d[i+1]=Math.min(255,(l+(d[i+1]-l)*sa)*tg);d[i+2]=Math.min(255,(l+(d[i+2]-l)*sa)*tg)}
    x.putImageData(new ImageData(d,sz,sz),0,0);t.image=c}catch(e){}}
  };im.onerror=function(){pend--};im.src=s;return t}
if(true){
var texBark=AS.tex.bark?atex('bark','d'):texWood,tBarkN=AS.tex.bark?atex('bark','n'):tWoodN;
var tRockN=atex('rock','n'),tRockA=atex('rock','a'),tGrassN=atex('grass','n'),tSoilN=atex('soil','n'),tRoofN=atex('roof','n'),tRoofA=atex('roof','a'),
    tPlasterN=atex('plaster','n'),tWoodN=atex('wood','n'),tStoneN=atex('stone','n'),tStoneA=atex('stone','a');
if(AS.tex.rock)texRock=atex('rock','d');if(AS.tex.grass)texGrass=atex('grass','d');if(AS.tex.soil)texSoil=atex('soil','d');
if(AS.tex.roof)texRoof=atex('roof','d');if(AS.tex.plaster)texWall=atex('plaster','d');if(AS.tex.wood)texWood=atex('wood','d');if(AS.tex.grain)texGrain=atex('grain','d');
var texStone=AS.tex.stone?atex('stone','d'):texRock;
}
var allMats=[];var GFK=1.13;
function lam(c,o,c2){var m=new THREE.MeshStandardMaterial({color:(GF&&c2!==undefined)?c2:c,roughness:GF?0.92:0.86,metalness:0.0});
  if(o)for(var k in o){if(k==='emissive')m.emissive.setHex(o[k]);else if(k==='flat')m.flatShading=!!o[k];
    else if(!GF||k==='map'||k==='normalMap'||k==='roughnessMap'||k==='aoMap'||k==='metalness'||k==='vertexColors'||k==='transparent'||k==='opacity'||k==='side'||k==='emissiveIntensity')m[k]=o[k]}
  if(GF){m.flatShading=true;m.color.multiplyScalar(GFK)}if(o&&o.map)useTex(m,o.map);allMats.push(m);return m}
var M={
 stone:lam(0xeeebe4,{map:texStone},0xd9cfba),stoneL:lam(0xe6e2d8,{map:texStone},0xe6ddcc),
 rock:lam(0xffffff,{map:texRock},0x9a8f84),rockD:lam(0xb9b5ae,{map:texRock},0x7d7168),
 earth:lam(0xffffff,{map:texSoil},0x8a6a4a),
 grass:lam(0xffffff,{map:texGrass,roughness:0.96},0x7cc24f),
  wood:lam(0xffffff,{map:texWood},0x9a6a44),woodD:lam(0x9c928a,{map:texWood},0x7a4f33),bark:lam(0xffffff,{map:texBark,roughness:0.95},0x7a5a40),
 wall:lam(0xffffff,{map:texWall,roughness:0.95},0xf4eedd),red:lam(0x8f2b22,{roughness:0.5,normalMap:tPlasterN},0xb83a2e),
 tile:lam(0x70777f,{map:texRoof,roughness:0.7},0x3b6f66),tileBlue:lam(0x58738f,{map:texRoof,roughness:0.7},0x3d6a8a),tileGreen:lam(0x5f826e,{map:texRoof,roughness:0.7},0x3f7a62),
 roofRed:lam(0x70777f,{map:texRoof,roughness:0.7},0x2f6f62),roofBlue:lam(0x58738f,{map:texRoof,roughness:0.7},0x35607e),roofGreen:lam(0x5f826e,{map:texRoof,roughness:0.7},0x3b7a5e),
 roofGold:lam(0xd6a53e,{map:texRoof,roughness:0.4,metalness:0.12},0xd9a93f),
 gold:lam(0xdcb04a,{roughness:0.35,metalness:0.2},0xe2b84f),
 leaf:lam(0x3f6b35,{roughness:0.9},0x3f8f4f),leafD:lam(0x2b4b2b,{roughness:0.9},0x2c6b43),leafPink:lam(0xe6a2bb,{roughness:0.8},0xf3a6c0),leafPink2:lam(0xf4c9d8,{roughness:0.8},0xf9d3e0),
 soil:lam(0xffffff,{map:texSoil},0x7a5a3e),crop:lam(0x86b24a,{roughness:0.9},0x8ccf5a),cropTip:lam(0xd9c36a),
 water:lam(0x4a9cc4,{roughness:0.12,metalness:0.1,emissive:0x0f3a58},0x6ec6e8),
 crystal:lam(0xa6ecff,{roughness:0.15,metalness:0.1,emissive:0x2aa6e0,flat:true},0x9fe6ff),
 glow:new THREE.MeshBasicMaterial({color:0xa8f4ff,transparent:true,opacity:0.5,depthWrite:false}),
 lampOn:new THREE.MeshBasicMaterial({color:0xffd68a}),
 white:lam(0xf2efe8),dark:lam(0x2c2c30),iron:lam(0x55585e,{roughness:0.5,metalness:0.25},0x6a6e76),
  tuft:lam(0xffffff,{roughness:0.95},0x86c85a),flower:lam(0xffffff,{roughness:0.7},0xf5c0d0),
  skin:lam(0xf0d5ba),orb:new THREE.MeshBasicMaterial({color:0xffd76a}),vein:new THREE.MeshBasicMaterial({color:0x7fe9ff})
};
function nm(m,n,a,sc){if(n){m.normalMap=n;if(m.normalScale)m.normalScale.set(sc||1,sc||1)}if(a){m.roughnessMap=a;m.aoMap=a;m.roughness=1;m.aoMapIntensity=0.8}return m}
nm(M.stone,tStoneN,tStoneA);nm(M.stoneL,tStoneN,tStoneA);nm(M.rock,tRockN,tRockA);nm(M.rockD,tRockN,tRockA);nm(M.earth,tSoilN);nm(M.soil,tSoilN);
nm(M.grass,tGrassN,null,0.8);nm(M.wood,tWoodN);nm(M.woodD,tWoodN);nm(M.bark,tBarkN);nm(M.wall,tPlasterN,null,0.6);nm(M.red,tPlasterN,null,0.4);
[M.tile,M.tileBlue,M.tileGreen,M.roofRed,M.roofBlue,M.roofGreen,M.roofGold].forEach(function(m){nm(m,tRoofN,tRoofA,1.2)});
if(!GF){
var envTex=(function(){var c=document.createElement('canvas');c.width=256;c.height=128;var g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#5b8fd0');gr.addColorStop(0.45,'#cfe3f7');gr.addColorStop(0.5,'#f3e6cf');gr.addColorStop(0.56,'#8a8375');gr.addColorStop(1,'#3b3a3a');g.fillStyle=gr;g.fillRect(0,0,256,128);
  var rg=g.createRadialGradient(70,34,2,70,34,26);rg.addColorStop(0,'rgba(255,250,235,1)');rg.addColorStop(1,'rgba(255,250,235,0)');g.fillStyle=rg;g.fillRect(40,4,60,60);
  var t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;return t})();
var envMap=new THREE.PMREMGenerator(renderer).fromEquirectangular(envTex).texture;
[M.gold,M.water,M.crystal,M.iron].forEach(function(m){m.envMap=envMap;m.userData.ei=1.7});
scene.environment=envMap;
}
M.lampRed=lam(0xc8301e,{emissive:0xff4a22,emissiveIntensity:0.9,roughness:0.6},0xd8402c);
M.sword=lam(0xdfe6f0,{metalness:0.85,roughness:0.25},0xe6ecf4);
var MAT_PLAIN=new THREE.MeshStandardMaterial({vertexColors:true,map:texGrain,roughness:GF?0.9:0.85,flatShading:GF});
var MAT_ROOF=new THREE.MeshStandardMaterial({vertexColors:true,map:texRoof,normalMap:tRoofN,roughnessMap:tRoofA,roughness:GF?0.85:0.8,flatShading:GF});
useTex(MAT_PLAIN,texGrain);useTex(MAT_ROOF,texRoof);if(GF){MAT_PLAIN.color.setScalar(GFK);MAT_ROOF.color.setScalar(GFK)}allMats.push(MAT_PLAIN,MAT_ROOF);
/* —— 扫描模型（Poly Haven CC0，GLB 内嵌）—— */
function parseGLB(b64){var u;if(b64 instanceof ArrayBuffer)u=new Uint8Array(b64);else{var bin=atob(b64),n=bin.length;u=new Uint8Array(n);for(var i=0;i<n;i++)u[i]=bin.charCodeAt(i)}
  var dv=new DataView(u.buffer),off=12,J=null,B=null;
  while(off<u.length){var len=dv.getUint32(off,true),ty=dv.getUint32(off+4,true);off+=8;
    if(ty===0x4E4F534A)J=JSON.parse(new TextDecoder().decode(u.subarray(off,off+len)));else if(ty===0x004E4942)B=u.subarray(off,off+len);off+=len}
  function acc(idx){var a=J.accessors[idx],bv=J.bufferViews[a.bufferView],comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
    var CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    var o=(bv.byteOffset||0)+(a.byteOffset||0),sz=CT.BYTES_PER_ELEMENT*comps,st=bv.byteStride||0;
    if(st&&st!==sz){var buf=new Uint8Array(a.count*sz);for(var i=0;i<a.count;i++)buf.set(B.subarray(o+i*st,o+i*st+sz),i*sz);return new CT(buf.buffer)}
    return new CT(B.buffer.slice(B.byteOffset+o,B.byteOffset+o+a.count*sz))}
  var texs=(J.textures||[]).map(function(t){var im=J.images[t.source],bv=J.bufferViews[im.bufferView];
    var blob=new Blob([B.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength)],{type:im.mimeType||'image/jpeg'});
    var tx=new THREE.TextureLoader().load(URL.createObjectURL(blob));tx.flipY=false;tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=4;return tx});
  var mats=(J.materials||[]).map(function(m){var p=m.pbrMetallicRoughness||{},f=p.baseColorFactor||[1,1,1,1];
    var mt=new THREE.MeshStandardMaterial({color:new THREE.Color(f[0],f[1],f[2]),roughness:p.roughnessFactor===undefined?1:p.roughnessFactor,metalness:p.metallicFactor===undefined?1:p.metallicFactor});
    if(p.baseColorTexture)mt.map=texs[p.baseColorTexture.index];
    if(m.normalTexture){mt.normalMap=texs[m.normalTexture.index]}
    if(p.metallicRoughnessTexture){mt.roughnessMap=texs[p.metallicRoughnessTexture.index];mt.metalnessMap=mt.roughnessMap}
    if(m.alphaMode==='MASK')mt.alphaTest=0.5;else if(m.alphaMode==='BLEND'){mt.transparent=true;mt.opacity=0.45;mt.depthWrite=false}
    if(m.doubleSided)mt.side=THREE.DoubleSide;return mt});
  var out=[];
  (J.nodes||[]).forEach(function(nd){if(nd.mesh===undefined)return;
    J.meshes[nd.mesh].primitives.forEach(function(pr){var g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(acc(pr.attributes.POSITION),3));
      if(pr.attributes.NORMAL!==undefined)g.setAttribute('normal',new THREE.BufferAttribute(acc(pr.attributes.NORMAL),3));
      if(pr.attributes.TEXCOORD_0!==undefined)g.setAttribute('uv',new THREE.BufferAttribute(acc(pr.attributes.TEXCOORD_0),2));
      if(pr.indices!==undefined)g.setIndex(new THREE.BufferAttribute(acc(pr.indices),1));
      g.computeBoundingBox();out.push({name:nd.name||'',geo:g,mat:mats[pr.material]||new THREE.MeshStandardMaterial()})})});
  return out}
var SCAN={rocks:[],fern:[],lantern:[],stump:[]};['rocks','fern','stump'].forEach(function(k){SCAN[k]=AS.glb[k]?parseGLB(AS.glb[k]):[]});if(!GF)SCAN.lantern=AS.glb.lantern?parseGLB(AS.glb.lantern):[];
function scanMat(list,vc){if(!list.length)return null;var m=list[0].mat.clone();m.color.set(0xffffff);m.vertexColors=!!vc;return m}
M.scan=scanMat(SCAN.rocks,true)||M.rock;if(GF&&SCAN.rocks.length)M.scan.color.multiplyScalar(1.75);M.fern=scanMat(SCAN.fern,true)||M.leaf;M.brass=scanMat(SCAN.lantern,true)||M.gold;
var MAT_SCAN=M.scan,MAT_FERN=M.fern,MAT_BRASS=M.brass;
var MAT_EMIS=new THREE.MeshBasicMaterial({vertexColors:true});
var MAT_GLOW=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0.5,depthWrite:false});
var GEO={
 box:new THREE.BoxGeometry(1,1,1),
 cyl:new THREE.CylinderGeometry(1,1,1,16),
 cyl6:new THREE.CylinderGeometry(1,1,1,6),
 cyl4:new THREE.CylinderGeometry(0.72,1,1,4),
 cone:new THREE.ConeGeometry(1,1,10),
 sph:new THREE.SphereGeometry(1,14,10),
 sphLow:new THREE.SphereGeometry(1,6,5),
 robe:new THREE.CylinderGeometry(0.55,1,1,12),
 ico:new THREE.IcosahedronGeometry(1,1),
 oct:new THREE.OctahedronGeometry(1,0),
 tor:new THREE.TorusGeometry(1,0.07,6,24),
 dode:new THREE.DodecahedronGeometry(1,0)
};
var ROOF=(function(){var g=new THREE.ConeGeometry(1,1,4,6);g.rotateY(Math.PI/4);g.translate(0,0.5,0);
  var p=g.attributes.position;
  for(var i=0;i<p.count;i++){var x=p.getX(i),y=p.getY(i),z=p.getZ(i),t=clamp(y,0,1),rad=Math.hypot(x,z);
    if(rad>1e-4&&t<0.999){var k=Math.pow(1-t,1.45)/(1-t);x*=k;z*=k}
    p.setXYZ(i,x,y+Math.pow(1-t,3)*0.10,z)}
  g.computeVertexNormals();return g})();
var PB=null;
function mk(g,geo,mat,x,y,z,sx,sy,sz){var m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);
  if(sx!==undefined){m.scale.set(sx,sy===undefined?sx:sy,sz===undefined?sx:sz)}
  m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
function add(g,geo,mat,x,y,z,sx,sy,sz){
  if(!PB)return mk(g,geo,mat,x,y,z,sx,sy,sz);
  var grp=(mat===M.glow)?'glow':(mat===M.lampOn||mat===M.orb||mat===M.vein)?'emis':(mat===M.scan)?'scan':(mat===M.fern)?'fern':(mat===M.brass)?'brass':(mat.map===texRoof?'roof':'plain');
  var o={geo:geo,mat:mat,c:mat.color,x:x,y:y,z:z,sx:sx===undefined?1:sx,sy:sy===undefined?(sx===undefined?1:sx):sy,sz:sz===undefined?(sx===undefined?1:sx):sz,rx:0,ry:0,rz:0};
  o.rotation={get x(){return o.rx},set x(v){o.rx=v},get y(){return o.ry},set y(v){o.ry=v},get z(){return o.rz},set z(v){o.rz=v},set:function(a,b,c){o.rx=a;o.ry=b;o.rz=c}};
  o.castShadow=false;PB[grp].push(o);return o}
function beginParts(){PB={plain:[],roof:[],emis:[],glow:[],scan:[],fern:[],brass:[]}}
var _pm=new THREE.Matrix4(),_pq=new THREE.Quaternion(),_pe=new THREE.Euler(),_pv=new THREE.Vector3(),_ps=new THREE.Vector3();
function mergeParts(parts,jit){
  var P=[],N=[],U=[],C=[];
  for(var i=0;i<parts.length;i++){var p=parts[i];
    var geo=p.geo.index?p.geo.toNonIndexed():p.geo.clone();
    _pq.setFromEuler(_pe.set(p.rx,p.ry,p.rz));_pm.compose(_pv.set(p.x,p.y,p.z),_pq,_ps.set(p.sx,p.sy,p.sz));geo.applyMatrix4(_pm);
    var pa=geo.attributes.position.array,na=geo.attributes.normal.array,ua=geo.attributes.uv?geo.attributes.uv.array:null;
    var k=jit?(0.90+((i*37)%13)/13*0.2):1;
    for(var j=0;j<pa.length;j+=3){P.push(pa[j],pa[j+1],pa[j+2]);N.push(na[j],na[j+1],na[j+2]);C.push(p.c.r*k,p.c.g*k,p.c.b*k)}
    if(ua)for(var j2=0;j2<ua.length;j2++)U.push(ua[j2]);else for(var j3=0;j3<pa.length/3*2;j3++)U.push(0)}
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  return g}
function finishParts(g){
  if(!PB)return;
  var defs=[['plain',MAT_PLAIN,true,true],['roof',MAT_ROOF,true,true],['emis',MAT_EMIS,false,false],['glow',MAT_GLOW,false,false],['scan',MAT_SCAN,true,true],['fern',MAT_FERN,true,false],['brass',MAT_BRASS,true,false]];
  for(var i=0;i<defs.length;i++){var d=defs[i];if(!PB[d[0]].length)continue;
    var m=new THREE.Mesh(mergeParts(PB[d[0]],d[2]),d[1]);m.castShadow=d[3];m.receiveShadow=d[3];m.userData.part=d[0];g.add(m)}
  PB=null}
function roofOld(g,w,d,h,mat,y){
  var m=add(g,ROOF,mat,0,y,0,w*0.884,h,d*0.884),rw=w*0.34,ry=y+h+0.02;
  add(g,GEO.box,M.dark,0,ry,0,rw,0.07,0.09);
  if(w>0.8){ // 封檐板 + 翘角
    var ey=y+0.1*h,ex=0.625*w,ez=0.625*d;
    add(g,GEO.box,M.dark,0,ey,ez,2*ex,0.035,0.03);add(g,GEO.box,M.dark,0,ey,-ez,2*ex,0.035,0.03);
    add(g,GEO.box,M.dark,ex,ey,0,0.03,0.035,2*ez);add(g,GEO.box,M.dark,-ex,ey,0,0.03,0.035,2*ez);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(q){var c=add(g,GEO.cone,M.gold,q[0]*ex*1.02,ey+0.06,q[1]*ez*1.02,0.03,0.17,0.03);c.rotation.x=q[1]*0.7;c.rotation.z=-q[0]*0.7})}
  if(w>0.8){ // 正脊 + 鸱吻 + 脊兽
    add(g,GEO.box,mat,0,ry+0.05,0,rw*1.02,0.05,0.07);
    [-1,1].forEach(function(sg){var e=add(g,GEO.cone,M.gold,sg*rw*0.5,ry+0.14,0,0.035,0.17,0.035);e.rotation.z=-sg*0.5;
      add(g,GEO.sphLow,M.gold,sg*rw*0.5,ry+0.06,0,0.04,0.045,0.04);
      if(w>1.5)for(var k=1;k<=2;k++)add(g,GEO.box,M.dark,sg*(rw*0.5-0.12*k),ry+0.11,0,0.03,0.06,0.03)})}
  return m}
var plaqueMats={};
function plaqueMat(text){
  if(plaqueMats[text])return plaqueMats[text];
  var c=document.createElement('canvas');c.width=256;c.height=96;var q=c.getContext('2d');
  q.fillStyle='#1d1410';q.fillRect(0,0,256,96);q.strokeStyle='#d9b24a';q.lineWidth=6;q.strokeRect(5,5,246,86);
  q.fillStyle='#f0cf6a';q.textAlign='center';q.textBaseline='middle';
  var n=text.length,fs=n>3?46:56;q.font='bold '+fs+'px "Noto Serif CJK SC","Songti SC","STSong","SimSun","KaiTi",serif';
  var step=220/n;for(var i=0;i<n;i++)q.fillText(text[i],18+step*(i+0.5),50);
  var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  var m=new THREE.MeshStandardMaterial({map:t,roughness:0.55,metalness:0.1,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.28});
  allMats.push(m);return plaqueMats[text]=m}
function plaque(g,text,x,y,z,w,h,ry){
  var f=mk(g,new THREE.PlaneGeometry(1,1),plaqueMat(text),x,y,z,w,h,1);f.rotation.y=ry||0;f.castShadow=false;
  var b=add(g,GEO.box,M.woodD,x,y,z,w+0.05,h+0.05,0.03);b.rotation.y=ry||0;return f}
function hangLantern(g,x,y,z,s){
  add(g,GEO.cyl6,M.dark,x,y+0.11*s,z,0.006*s,0.12*s,0.006*s);
  mk(g,GEO.sphLow,M.lampRed,x,y,z,0.075*s,0.09*s,0.075*s).castShadow=false;
  add(g,GEO.cyl6,M.gold,x,y+0.085*s,z,0.035*s,0.015*s,0.035*s);add(g,GEO.cyl6,M.gold,x,y-0.085*s,z,0.035*s,0.015*s,0.035*s)}

/* ================= 天空 / 云海 ================= */
var skyGeo=new THREE.SphereGeometry(500,24,12);
var skyCols=new Float32Array(skyGeo.attributes.position.count*3);
skyGeo.setAttribute('color',new THREE.BufferAttribute(skyCols,3));
var sky=new THREE.Mesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));
sky.renderOrder=-10;scene.add(sky);
var starGeo=new THREE.BufferGeometry();var sp=[];
(function(){var r=mulberry32(7);for(var i=0;i<420;i++){var u=r()*2-1,a=r()*Math.PI*2,s=Math.sqrt(1-u*u);sp.push(s*Math.cos(a)*460,Math.abs(u)*460+10,s*Math.sin(a)*460)}})();
starGeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
var stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xffffff,size:1.6,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));
stars.renderOrder=-9;scene.add(stars);
var sunOrb=new THREE.Mesh(new THREE.SphereGeometry(14,20,14),new THREE.MeshBasicMaterial({color:0xfff3c4,fog:false}));scene.add(sunOrb);
var glowTex=(function(){var c=document.createElement('canvas');c.width=c.height=128;var g=c.getContext('2d');
  var gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.22,'rgba(255,238,200,0.55)');gr.addColorStop(1,'rgba(255,215,150,0)');
  g.fillStyle=gr;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
var sunGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
sunGlow.scale.set(210,210,1);scene.add(sunGlow);

function cloudTexture(){var c=document.createElement('canvas');c.width=c.height=256;var g=c.getContext('2d');
  var r=mulberry32(99);g.clearRect(0,0,256,256);
  for(var i=0;i<70;i++){var x=r()*256,y=r()*256,rad=18+r()*44;var gr=g.createRadialGradient(x,y,0,x,y,rad);
    gr.addColorStop(0,'rgba(255,255,255,'+(0.30+r()*0.35)+')');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;
    for(var ox=-256;ox<=256;ox+=256)for(var oy=-256;oy<=256;oy+=256){g.beginPath();g.arc(x+ox,y+oy,rad,0,7);g.fill()}}
  var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(7,7);return t}
var seaTex=cloudTexture();
var sea=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshBasicMaterial({map:seaTex,transparent:true,opacity:0.95,color:0xffffff,depthWrite:false}));
sea.rotation.x=-Math.PI/2;sea.position.y=-16;scene.add(sea);
var seaBase=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshBasicMaterial({color:0xf2f7ff}));
seaBase.rotation.x=-Math.PI/2;seaBase.position.y=-16.5;scene.add(seaBase);

var PUFFS=90,PUFF_N=4;
var puffMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x8e98ad,emissiveIntensity:0.55,transparent:true,opacity:0.9}),PUFFS*PUFF_N);
puffMesh.frustumCulled=false;scene.add(puffMesh);
var puffs=[];var _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
(function(){var r=mulberry32(5);
 for(var i=0;i<PUFFS;i++){var p={x:(r()-0.5)*380,z:(r()-0.5)*380,y:-13+r()*8,sc:5+r()*8,v:0.6+r()*1.4,parts:[]};
  for(var j=0;j<PUFF_N;j++)p.parts.push({dx:(r()-0.5)*p.sc*1.6,dz:(r()-0.5)*p.sc*0.9,dy:(r()-0.5)*0.8,s:p.sc*(0.45+r()*0.45)});
  puffs.push(p)}})();
function updatePuffs(dt){
  var i=0;
  for(var k=0;k<puffs.length;k++){var p=puffs[k];p.x+=p.v*dt;if(p.x>200)p.x=-200;
    for(var j=0;j<PUFF_N;j++){var q=p.parts[j];
      _v.set(p.x+q.dx,p.y+q.dy,p.z+q.dz);_s.set(q.s,q.s*0.42,q.s);_m4.compose(_v,_q,_s);
      puffMesh.setMatrixAt(i++,_m4)}}
  puffMesh.instanceMatrix.needsUpdate=true}

/* 灵气光点 */
var moteGeo=new THREE.BufferGeometry();var mp=[],motes=[];
(function(){var r=mulberry32(21);
 for(var i=0;i<260;i++){var m={x:(r()-0.5)*120,y:r()*26-6,z:(r()-0.5)*120,v:0.4+r()*0.9,ph:r()*6.28};motes.push(m);mp.push(m.x,m.y,m.z)}})();
moteGeo.setAttribute('position',new THREE.Float32BufferAttribute(mp,3));
var moteTex=(function(){var c=document.createElement('canvas');c.width=c.height=32;var g=c.getContext('2d');var gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.5,'rgba(255,255,255,0.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,32,32);return new THREE.CanvasTexture(c)})();
var motePts=new THREE.Points(moteGeo,new THREE.PointsMaterial({map:moteTex,color:0xbff6ff,size:0.7,transparent:true,opacity:0.7,blending:THREE.AdditiveBlending,depthWrite:false}));
motePts.frustumCulled=false;scene.add(motePts);
function updateMotes(dt,time){var a=moteGeo.attributes.position.array;
 for(var i=0;i<motes.length;i++){var m=motes[i];m.y+=m.v*dt;if(m.y>24)m.y=-6;
  a[i*3]=m.x+Math.sin(time*0.6+m.ph)*0.8;a[i*3+1]=m.y;a[i*3+2]=m.z+Math.cos(time*0.5+m.ph)*0.8}
 moteGeo.attributes.position.needsUpdate=true}

/* ================= 浮岛与地块 ================= */
var tiles=new Map();
function tkey(x,z){return x+','+z}
function buildIslands(){
  ISLANDS.forEach(function(def,idx){
    var g=new THREE.Group();g.position.set(def.cx*T,def.y,def.cz*T);scene.add(g);def.group=g;def.tiles=[];
    var r=mulberry32(def.seed),list=[],R=Math.ceil(def.r+1);
    for(var x=-R;x<=R;x++)for(var z=-R;z<=R;z++){
      var d=Math.hypot(x,z),a=Math.atan2(z,x);
      var rr=def.r*(0.84+0.12*Math.sin(a*3+def.seed)+0.06*Math.sin(a*7+def.seed*1.7));
      if(d<=rr)list.push({x:x,z:z,edge:d>rr-1.3,rr:rr});
    }
    var im=new THREE.InstancedMesh(new THREE.BoxGeometry(T,0.6,T),[M.earth,M.earth,M.grass,M.earth,M.earth,M.earth],list.length);
    im.receiveShadow=true;
    var tuft=new THREE.InstancedMesh(TUFT_GEO,M.tuft,list.length*3);
    var rkm=new THREE.InstancedMesh(GEO.dode,M.rock,Math.ceil(list.length*0.4));
    var flw=new THREE.InstancedMesh(GEO.sphLow,M.flower,Math.ceil(list.length*0.35));
    var ti=0,ri=0,fi=0,_e=new THREE.Euler(),_qq=new THREE.Quaternion();
    function decoItem(mesh,idx,x,y,z,sx,sy,sz,rx,ry,rz,col,tile){
      _qq.setFromEuler(_e.set(rx,ry,rz));var mm=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),_qq,new THREE.Vector3(sx,sy,sz));
      mesh.setMatrixAt(idx,mm);if(col)mesh.setColorAt(idx,col);tile.deco.push({im:mesh,i:idx,m:mm})}
    list.forEach(function(t,i){
      var h=(r(),topH(def,t.x*T,t.z*T));
      _m4.makeTranslation(t.x*T,h-0.3,t.z*T);im.setMatrixAt(i,_m4);
      var l=t.edge?0.80+r()*0.12:0.86+r()*0.14;
      _c.setHSL(t.edge?0.20+r()*0.05:0.25+r()*0.05,0.30+r()*0.12,l);im.setColorAt(i,_c);
      var tile={x:def.cx+t.x,z:def.cz+t.z,isl:idx,h:h,b:null,key:tkey(def.cx+t.x,def.cz+t.z),deco:[]};
      tiles.set(tile.key,tile);def.tiles.push(tile);
      for(var k=0;k<3;k++){var sc=0.7+r()*0.7;
        decoItem(tuft,ti++,t.x*T+(r()-0.5)*1.7,h+0.12*sc,t.z*T+(r()-0.5)*1.7,sc,sc,sc,(r()-0.5)*0.5,r()*6.28,(r()-0.5)*0.5,_c.setHSL(0.27+r()*0.06,0.48,0.36+r()*0.12).clone(),tile)}
      if(r()<0.4){var rs=0.07+r()*0.13;
        decoItem(rkm,ri++,t.x*T+(r()-0.5)*1.6,h+rs*0.5,t.z*T+(r()-0.5)*1.6,rs,rs*(0.6+r()*0.5),rs,r()*3,r()*3,r()*3,null,tile)}
      if(r()<0.35){var fc=[0xffffff,0xffe27a,0xf7a8c4,0xc9b6ff][(r()*4)|0],fs=0.035+r()*0.03;
        decoItem(flw,fi++,t.x*T+(r()-0.5)*1.6,h+0.12+fs,t.z*T+(r()-0.5)*1.6,fs,fs,fs,0,0,0,_c.setHex(fc).clone(),tile)}
    });
    /* v6.9.1：石子、花按概率生成，预分配的槽位用不完；没写入的槽位是单位矩阵，会在岛心（大殿底下）画出半径 1 的球。
       大殿被搬走后露出一块黑色六边形（func/p4_after_move.png）。把没用到的槽位缩放为 0。 */
    [[tuft,ti],[rkm,ri],[flw,fi]].forEach(function(q){_m4.makeScale(0,0,0);for(var u=q[1];u<q[0].count;u++)q[0].setMatrixAt(u,_m4)});
    [tuft,rkm,flw].forEach(function(m){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;g.add(m)});
    var Rw=def.r*T*0.98,Hh=Rw*(1.25+r()*0.35),k,ang,rad,sc,bounce;
    def.Rw=Rw;g.add(buildIslandBody(def,Rw,Hh));g.add(buildTop(def));
    beginParts();
    var nb=10+Math.round(def.r);
    for(k=0;k<nb;k++){ang=r()*6.28;rad=Rw*(0.93+r()*0.1);sc=0.35+r()*0.75;
      var sg=SCAN.rocks.length?SCAN.rocks[k%SCAN.rocks.length].geo:GEO.dode,sm=SCAN.rocks.length?M.scan:(k%2?M.rock:M.rockD),ss=SCAN.rocks.length?sc*0.6:sc;
      var bk=add(g,sg,sm,Math.cos(ang)*rad,-0.25+ss*0.2,Math.sin(ang)*rad,ss,ss*(0.6+r()*0.5),ss);bk.rotation.set(SCAN.rocks.length?(r()-0.5)*0.5:r()*3,r()*6.28,SCAN.rocks.length?(r()-0.5)*0.5:r()*3);
      if(k%3===0){pine(g,Math.cos(ang)*(rad-0.2),0,Math.sin(ang)*(rad-0.2),0.95+r()*0.8,r)}}
    var nv=12+Math.round(def.r*0.8);
    for(k=0;k<nv;k++){ang=r()*6.28;rad=Rw*(0.84+r()*0.16);var vl=1.2+r()*3.6;
      add(g,GEO.cone,M.leafD,Math.cos(ang)*rad,-0.9-vl/2,Math.sin(ang)*rad,0.09+vl*0.02,vl,0.09+vl*0.02).rotation.x=Math.PI;
      if(r()<0.6)add(g,GEO.ico,M.leaf,Math.cos(ang)*rad,-0.8-vl*0.3,Math.sin(ang)*rad,0.2,0.16,0.2)}
    if(SCAN.fern.length){var nf2=6+Math.round(def.r*0.5);
      for(k=0;k<nf2;k++){ang=r()*6.28;rad=Rw*(0.9+r()*0.12);var fs2=0.9+r()*0.8;
        add(g,SCAN.fern[2+(k%2)%SCAN.fern.length].geo,M.fern,Math.cos(ang)*rad,-0.42,Math.sin(ang)*rad,fs2,fs2,fs2).rotation.y=r()*6.28}}
    var ncr=6+Math.round(def.r*0.6);
    for(k=0;k<ncr;k++){ang=r()*6.28;var vv=0.18+r()*0.6,rad2=Rw*Math.pow(1-vv,0.72)*(1.02+r()*0.28),cs=0.28+r()*0.4;
      var cr=add(g,GEO.oct,M.vein,Math.cos(ang)*rad2,-0.45-vv*Hh,Math.sin(ang)*rad2,cs,cs*2.2,cs);cr.rotation.set((r()-0.5)*1.2,ang,(r()-0.5)*1.2)}
    finishParts(g);
    var nf=5+Math.round(def.r*0.4);
    for(k=0;k<nf;k++){ang=r()*6.28;rad=Rw*(1.2+r()*0.5);var fy=-1-r()*Hh*0.75,fs=0.3+r()*0.8;
      var fsc=SCAN.rocks.length?fs*0.7:fs,fg=SCAN.rocks.length?SCAN.rocks[k%SCAN.rocks.length].geo:GEO.dode,fmat=SCAN.rocks.length?M.scan:(k%2?M.rock:M.rockD);
      var fm=mk(g,fg,fmat,Math.cos(ang)*rad,fy,Math.sin(ang)*rad,fsc,fsc*(0.7+r()*0.8),fsc);fm.rotation.set(SCAN.rocks.length?(r()-0.5)*0.6:r()*3,r()*6.28,SCAN.rocks.length?(r()-0.5)*0.6:r()*3);
      if(r()<0.5)mk(fm,GEO.ico,M.leaf,0,0.7,0,0.6,0.3,0.6);
      animated.push({o:fm,y:fy,sp:0.15+r()*0.25,ph:r()*6.28,bob:0.25+r()*0.3})}
    for(k=0;k<7;k++){ang=r()*6.28;rad=Rw*(0.5+r()*0.7);
      var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:mistTex,transparent:true,opacity:0.2+r()*0.2,depthWrite:false,fog:false}));
      var ms=Rw*(0.7+r()*0.6);sp.scale.set(ms,ms*0.45,1);sp.position.set(Math.cos(ang)*rad,-Hh*(0.55+r()*0.5),Math.sin(ang)*rad);g.add(sp)}
    def.label=makeLabel(def);def.label.position.set(-def.r*T*0.72,4.5,-def.r*T*0.72);g.add(def.label);
  });
}
function setDeco(tile,vis){if(!tile||!tile.deco)return;
  for(var i=0;i<tile.deco.length;i++){var d=tile.deco[i];if(vis)_m4.copy(d.m);else _m4.makeScale(0,0,0);d.im.setMatrixAt(d.i,_m4);d.im.instanceMatrix.needsUpdate=true}}
function makeLabel(def){
  var c=document.createElement('canvas');c.width=512;c.height=160;var t=new THREE.CanvasTexture(c);
  var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false}));
  s.scale.set(9.5,2.97,1);s.userData={canvas:c,tex:t};def.label=s;paintLabel(def);return s}
function paintLabel(def){
  if(!S)return;
  var c=def.label.userData.canvas,g=c.getContext('2d');g.clearRect(0,0,512,160);
  g.fillStyle='rgba(14,20,34,0.72)';rr(g,20,22,472,116,26);g.fill();
  g.strokeStyle='rgba(232,195,106,0.8)';g.lineWidth=3;rr(g,20,22,472,116,26);g.stroke();
  g.textAlign='center';g.fillStyle='#f1d68a';g.font='600 46px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  var locked=!S.owned[def.id];
  g.fillText((locked?'🔒 ':'')+def.name,256,78);
  g.font='30px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';g.fillStyle='#e8eef7';
  var sub=locked?('点击购入 · '+costText(def.cost)+' · 声望'+def.rep):SC.zoneLabel(def);
  g.fillText(sub,256,122);def.label.userData.tex.needsUpdate=true}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}

/* ================= 仙山山体（噪声位移 · 分层岩 · 苔藓 · 垂藤 · 灵晶） ================= */
function hash3(x,y,z){var n=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(z|0,1440662683))|0;n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;return (n>>>0)/4294967295}
function vnoise(x,y,z){var xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi;
  var u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf);
  var a=hash3(xi,yi,zi),b=hash3(xi+1,yi,zi),c=hash3(xi,yi+1,zi),d=hash3(xi+1,yi+1,zi),
      e=hash3(xi,yi,zi+1),f=hash3(xi+1,yi,zi+1),g=hash3(xi,yi+1,zi+1),h=hash3(xi+1,yi+1,zi+1);
  var x1=a+(b-a)*u,x2=c+(d-c)*u,x3=e+(f-e)*u,x4=g+(h-g)*u,y1=x1+(x2-x1)*v,y2=x3+(x4-x3)*v;
  return y1+(y2-y1)*w}
function fbm(x,y,z){return vnoise(x,y,z)*0.55+vnoise(x*2.03+11,y*2.03+5,z*2.03+7)*0.28+vnoise(x*4.1+3,y*4.1+9,z*4.1+1)*0.17}
var mistTex=(function(){var c=document.createElement('canvas');c.width=c.height=128;var g=c.getContext('2d');
  var gr=g.createRadialGradient(64,64,4,64,64,64);gr.addColorStop(0,'rgba(255,255,255,0.85)');gr.addColorStop(0.5,'rgba(235,244,255,0.35)');gr.addColorStop(1,'rgba(235,244,255,0)');
  g.fillStyle=gr;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
function buildIslandBody(def,Rw,Hh){
  var NS=80,NV=18,rows=[],seed=def.seed,i,is,iv;
  for(iv=0;iv<=NV;iv++){var v=iv/NV,row=[];
    var prof=v<0.1?(1+0.06*Math.sin(v/0.1*Math.PI)):(Math.pow(1-(v-0.1)/0.9,0.72)*0.94+0.06);
    for(is=0;is<NS;is++){var a=is/NS*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
      var lob=clamp(0.5+0.5*Math.sin(a*2+seed)+0.3*Math.sin(a*3+seed*1.7)+0.18*Math.sin(a*5+seed*2.3),0,1.6);
      var dep=Hh*(0.5+0.5*lob/1.6*1.3),y=-0.45-v*dep;
      var n=fbm(ca*1.9+seed,y*0.2+seed*0.37,sa*1.9+seed*0.71),n2=vnoise(ca*6+seed*2,y*0.8,sa*6+3);
      var rr=Rw*prof*(1+(n-0.5)*0.46*(0.2+0.8*v)+(n2-0.5)*0.08);
      if(iv===0)rr=Rw*(1+(n-0.5)*0.05);
      row.push([ca*rr,y,sa*rr,rr/(Rw*prof),a]);}
    rows.push(row)}
  var P=[],C=[],U=[];
  function tri(A,B,D){
    var ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=D[0]-A[0],vy=D[1]-A[1],vz=D[2]-A[2];
    var nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;
    P.push(A[0],A[1],A[2],B[0],B[1],B[2],D[0],D[1],D[2]);
    U.push(A[4]*1.27,A[1]*0.22,B[4]*1.27,B[1]*0.22,D[4]*1.27,D[1]*0.22);
    var cy=(A[1]+B[1]+D[1])/3,dk=clamp((-cy-0.45)/Hh,0,1),out=(A[3]+B[3]+D[3])/3;
    var band=Math.sin(cy*1.25+seed)+0.6*Math.sin(cy*2.7+seed*2);
    var L=0.64-0.16*dk+(band>0.7?0.06:band<-0.85?-0.06:0)-(out<0.9?(0.9-out)*0.9:0)+(hash3(A[0]*13,B[1]*7,D[2]*17)-0.5)*0.06;
    if(GF){
      if(ny/l>0.55||cy>-1.1){var gq=clamp(0.86+(hash3(A[0]*13,B[1]*7,D[2]*17)-0.5)*0.16,0.6,1.0);_c.setRGB(0.40*gq,0.70*gq,0.28*gq)}
      else{var bq=clamp(0.74+band*0.07-dk*0.26+(hash3(A[0]*13,B[1]*7,D[2]*17)-0.5)*0.09,0.36,0.9);_c.setRGB(bq*0.66,bq*0.44,bq*0.29)}
    }
    else if(ny/l>0.55||cy>-1.1){var g2=clamp(0.45+L*0.9,0.5,1.0);_c.setRGB(g2*0.70,g2*0.98,g2*0.58)}
    else{var g1=clamp(0.40+L*0.95,0.5,1.0);_c.setRGB(g1,g1,g1)}
    for(var k=0;k<3;k++)C.push(_c.r,_c.g,_c.b)}
  for(iv=0;iv<NV;iv++)for(is=0;is<NS;is++){var j=(is+1)%NS;
    tri(rows[iv][is],rows[iv][j],rows[iv+1][is]);tri(rows[iv][j],rows[iv+1][j],rows[iv+1][is])}
  var CP=[],CU=[],CC=[],cen=[0,-0.42,0,1,0];
  for(is=0;is<NS;is++){var j2=(is+1)%NS,A=rows[0][j2],B=rows[0][is];
    CP.push(A[0],A[1],A[2],B[0],B[1],B[2],cen[0],cen[1],cen[2]);CU.push(A[0]*0.3,A[2]*0.3,B[0]*0.3,B[2]*0.3,0,0);
    if(GF){var tr=clamp((Math.hypot(A[0],A[2])+Math.hypot(B[0],B[2]))/2/Rw,0,1),wv=1+(hash3(is*3.1,seed,1.7)-0.5)*0.16;
      _c.setRGB(lerp(0.58,0.40,tr)*wv,lerp(0.86,0.72,tr)*wv,lerp(0.38,0.27,tr)*wv)}
    else{var g3=0.84+0.16*hash3(A[0]*7,4,B[2]*7);_c.setRGB(g3*0.92,g3,g3*0.86)}
    CC.push(_c.r,_c.g,_c.b,_c.r,_c.g,_c.b,_c.r,_c.g,_c.b)}
  var last=rows[NV],bot=[0,-Hh*1.45,0,0,0];for(is=0;is<NS;is++){var j3=(is+1)%NS;tri(last[is],last[j3],bot)}
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(C,3));geo.computeVertexNormals();
  var m=new THREE.Mesh(geo,lam(0xffffff,{map:texRock,vertexColors:true,normalMap:tRockN,roughnessMap:tRockA,aoMap:tRockA,flatShading:true,emissive:0x1c1915}));m.castShadow=true;m.receiveShadow=true;
  var cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(CP,3));cg.setAttribute('uv',new THREE.Float32BufferAttribute(CU,2));
  cg.setAttribute('color',new THREE.Float32BufferAttribute(CC,3));cg.computeVertexNormals();
  var cm=new THREE.Mesh(cg,lam(0xffffff,{map:texGrass,vertexColors:true,normalMap:tGrassN,roughness:0.95}));cm.receiveShadow=true;
  var grp=new THREE.Group();grp.add(m);grp.add(cm);return grp}

/* 主峰瀑布 */
var fallTex=(function(){var c=document.createElement('canvas');c.width=32;c.height=128;var g=c.getContext('2d');
  g.fillStyle='#bfe9ff';g.fillRect(0,0,32,128);var r=mulberry32(3);
  for(var i=0;i<40;i++){g.fillStyle='rgba(255,255,255,'+(0.35+r()*0.5)+')';g.fillRect(r()*30,r()*128,2+r()*3,10+r()*26)}
  var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,3);return t})();

/* ================= 建筑模型 ================= */
var animated=[];
function col(g,mat,x,z,y0,h,r){add(g,GEO.cyl,M.stoneL,x,y0+0.03,z,r*1.5,0.06,r*1.5);add(g,GEO.cyl,mat,x,y0+h/2,z,r,h,r);add(g,GEO.cyl,M.gold,x,y0+h-0.04,z,r*1.25,0.05,r*1.25)}
function rail(g,mat,x1,z1,x2,z2,y,h){var dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),ry=Math.atan2(dx,dz);
  var a=add(g,GEO.box,mat,(x1+x2)/2,y+h,(z1+z2)/2,0.035,0.035,len);a.rotation.y=ry;
  var b=add(g,GEO.box,mat,(x1+x2)/2,y+h*0.5,(z1+z2)/2,0.025,0.025,len);b.rotation.y=ry;
  var n=Math.max(2,Math.round(len/0.4));for(var i=0;i<=n;i++){var t=i/n;add(g,GEO.box,mat,x1+dx*t,y+h/2,z1+dz*t,0.045,h,0.045)}}
function win(g,x,y,z,w,h,ry){var cx=Math.cos(ry),sx=Math.sin(ry);
  var f=add(g,GEO.box,M.woodD,x,y,z,w+0.07,h+0.07,0.03);f.rotation.y=ry;
  var p=add(g,GEO.box,M.dark,x,y,z,w,h,0.05);p.rotation.y=ry;
  for(var i=-1;i<=1;i++){var b=add(g,GEO.box,M.wood,x+i*w/3.2*cx,y,z-i*w/3.2*sx,0.02,h,0.07);b.rotation.y=ry}
  var hz=add(g,GEO.box,M.wood,x,y,z,w,0.02,0.07);hz.rotation.y=ry}
function pine(g,x,y,z,s,r){var lean=(r()-0.5)*0.16,k;
  var t=add(g,GEO.cyl6,M.bark,x,y+0.3*s,z,0.055*s,0.6*s,0.055*s);t.rotation.z=lean;
  for(k=0;k<5;k++){var f=k/4,rr=(0.5-0.34*f)*s*(0.9+r()*0.2),hh=(0.36-0.1*f)*s,ox=(r()-0.5)*0.08*s-k*lean*0.36*s,oz=(r()-0.5)*0.08*s;
    var c=add(g,GEO.cone,k%2?M.leaf:M.leafD,x+ox,y+(0.52+0.34*k)*s,z+oz,rr,hh,rr);c.rotation.y=r()*6.28;c.rotation.z=lean*0.6}}
function stoneLamp(g,x,y0,z,s){add(g,GEO.box,M.stone,x,y0+0.04*s,z,0.26*s,0.08*s,0.26*s);add(g,GEO.cyl6,M.stoneL,x,y0+0.26*s,z,0.045*s,0.36*s,0.045*s);
  add(g,GEO.box,M.stoneL,x,y0+0.46*s,z,0.2*s,0.04*s,0.2*s);add(g,GEO.box,M.lampOn,x,y0+0.55*s,z,0.13*s,0.13*s,0.13*s);roof(g,0.26*s,0.26*s,0.11*s,M.dark,y0+0.62*s);add(g,GEO.sphLow,M.stone,x,y0+0.76*s,z,0.025*s)}
var BM={
 hall:function(g){
  add(g,GEO.box,M.stone,0,0.17,0,3.8,0.34,3.8);
  add(g,GEO.box,M.stoneL,0,0.36,0,3.84,0.04,3.84);
  add(g,GEO.box,M.stone,0,0.46,0,3.2,0.2,3.2);
  add(g,GEO.box,M.stoneL,0,0.57,0,3.24,0.03,3.24);
  for(var st=0;st<4;st++)add(g,GEO.box,M.stoneL,0,0.09+st*0.12,2.2-st*0.16,1.2,0.12,0.26);
  rail(g,M.stoneL,-1.55,1.55,1.55,1.55,0.58,0.22);rail(g,M.stoneL,-1.55,-1.55,1.55,-1.55,0.58,0.22);
  rail(g,M.stoneL,-1.55,-1.55,-1.55,1.55,0.58,0.22);rail(g,M.stoneL,1.55,-1.55,1.55,1.55,0.58,0.22);
  add(g,GEO.box,M.wall,0,1.2,0,2.5,1.24,1.7);
  add(g,GEO.box,M.stoneL,0,0.64,0,2.6,0.1,1.8);
  [-1.5,-0.9,-0.3,0.3,0.9,1.5].forEach(function(x){col(g,M.red,x,1.22,0.58,1.24,0.075);col(g,M.red,x,-1.22,0.58,1.24,0.075)});
  add(g,GEO.box,M.woodD,0,1.76,1.22,3.2,0.1,0.12);add(g,GEO.box,M.woodD,0,1.76,-1.22,3.2,0.1,0.12);
  add(g,GEO.box,M.red,0,1.86,1.22,3.3,0.06,0.14);add(g,GEO.box,M.red,0,1.86,-1.22,3.3,0.06,0.14);
  for(var i=0;i<9;i++){var x=-1.4+i*0.35;add(g,GEO.box,M.wood,x,1.93,1.22,0.1,0.07,0.2);add(g,GEO.box,M.wood,x,1.93,-1.22,0.1,0.07,0.2)}
  add(g,GEO.box,M.woodD,0,1.0,0.87,0.7,0.9,0.05);add(g,GEO.box,M.wood,0,1.0,0.9,0.03,0.86,0.02);
  [-0.2,0.2].forEach(function(x){add(g,GEO.sphLow,M.gold,x,1.02,0.93,0.03)});
  win(g,-0.9,1.28,0.87,0.4,0.42,0);win(g,0.9,1.28,0.87,0.4,0.42,0);
  win(g,-1.26,1.28,0,0.5,0.42,Math.PI/2);win(g,1.26,1.28,0,0.5,0.42,Math.PI/2);
  add(g,GEO.box,M.dark,0,1.62,0.9,0.5,0.16,0.04);add(g,GEO.box,M.gold,0,1.62,0.92,0.44,0.11,0.02);
  roof(g,3.2,2.5,0.72,M.tile,1.9);
  plaque(g,'宗门大殿',0,1.6,1.3,1.05,0.3);
  hangLantern(g,-1.45,1.62,1.2,1);hangLantern(g,1.45,1.62,1.2,1);
  add(g,GEO.box,M.wall,0,2.48,0,1.7,0.56,1.05);
  [[-0.8,-0.48],[0.8,-0.48],[-0.8,0.48],[0.8,0.48]].forEach(function(q){col(g,M.red,q[0],q[1],2.2,0.56,0.05)});
  win(g,0,2.5,0.54,0.5,0.26,0);
  roof(g,2.2,1.6,0.72,M.roofGold,2.74);
  add(g,GEO.sph,M.gold,0,3.58,0,0.11);add(g,GEO.cone,M.gold,0,3.74,0,0.05,0.24,0.05);
  [-1,1].forEach(function(sg){add(g,GEO.cone,M.gold,sg*0.62,3.5,0,0.04,0.14,0.04)});
  [[-1.45,1.5],[1.45,1.5]].forEach(function(q){stoneLamp(g,q[0],0.58,q[1],0.9)});
  add(g,GEO.cyl,M.iron,0,0.7,1.45,0.14,0.16,0.14);add(g,GEO.cyl,M.gold,0,0.8,1.45,0.16,0.03,0.16);
  [[-1.75,1.75],[1.75,1.75]].forEach(function(q){add(g,GEO.cyl6,M.woodD,q[0],1.2,q[1],0.025,2.4,0.025);add(g,GEO.box,M.red,q[0]+0.12,1.75,q[1],0.22,0.9,0.015);add(g,GEO.box,M.gold,q[0]+0.12,2.22,q[1],0.26,0.04,0.02)});
 },
 field:function(g){
  add(g,GEO.box,M.soil,0,0.05,0,1.8,0.1,1.8);
  [[0,0.9,1.8,0.05],[0,-0.9,1.8,0.05],[0.9,0,0.05,1.8],[-0.9,0,0.05,1.8]].forEach(function(q){add(g,GEO.box,M.wood,q[0],0.12,q[1],q[2],0.1,q[3])});
  for(var i=0;i<5;i++){var z=-0.66+i*0.33;add(g,GEO.box,M.soil,0,0.13,z,1.6,0.08,0.2);
   for(var j=0;j<7;j++){var x=-0.69+j*0.23;add(g,GEO.cone,M.crop,x,0.3,z,0.06,0.3,0.06);add(g,GEO.sphLow,M.cropTip,x,0.46,z,0.03)}}
  add(g,GEO.cyl6,M.woodD,0.5,0.45,-0.5,0.02,0.6,0.02);var a=add(g,GEO.box,M.woodD,0.5,0.6,-0.5,0.4,0.03,0.03);a.rotation.y=0.5;
  add(g,GEO.sphLow,M.cropTip,0.5,0.78,-0.5,0.07);add(g,GEO.cone,M.cropTip,0.5,0.87,-0.5,0.11,0.08,0.11);
  add(g,GEO.cyl,M.wood,-0.6,0.2,0.62,0.1,0.18,0.1);add(g,GEO.cyl,M.water,-0.6,0.28,0.62,0.085,0.02,0.085);
 },
 wood:function(g){
  var pr=mulberry32(77);
  [[-0.5,-0.45,1.15],[0.5,-0.3,0.95],[0.1,0.5,1.05],[-0.2,0.0,0.8],[0.55,0.4,0.7]].forEach(function(q){pine(g,q[0],0,q[1],q[2]*0.8,pr)});
  add(g,GEO.cyl6,M.woodD,-0.62,0.08,0.6,0.1,0.16,0.1);add(g,GEO.cyl6,M.wood,-0.35,0.08,0.68,0.1,0.16,0.1);
  if(SCAN.stump.length){add(g,SCAN.stump[0].geo,M.scan,-0.74,0.14,0.62,0.36,0.4,0.36);add(g,SCAN.stump[0].geo,M.scan,0.74,0.12,-0.55,0.28,0.32,0.28).rotation.y=2.1}
  for(var i=0;i<3;i++){var l=add(g,GEO.cyl6,M.wood,-0.1+i*0.09,0.08+(i===2?0.13:0),0.72,0.045,0.5,0.045);l.rotation.x=Math.PI/2}
 },
 mine:function(g){
  var a=add(g,SCAN.rocks.length?SCAN.rocks[3].geo:GEO.dode,SCAN.rocks.length?M.scan:M.rock,0,0.3,0,SCAN.rocks.length?0.42:0.82,SCAN.rocks.length?0.42:0.52,SCAN.rocks.length?0.42:0.82);a.rotation.set(0.3,0.4,0.2);
  add(g,GEO.dode,M.rockD,0.55,0.17,0.42,0.44,0.32,0.44);add(g,GEO.dode,M.rock,-0.52,0.15,-0.45,0.38,0.28,0.38);add(g,GEO.dode,M.rockD,-0.55,0.12,0.5,0.26,0.2,0.26);
  add(g,GEO.box,M.woodD,0.42,0.34,-0.62,0.06,0.68,0.06);add(g,GEO.box,M.woodD,-0.08,0.34,-0.62,0.06,0.68,0.06);add(g,GEO.box,M.wood,0.17,0.7,-0.62,0.62,0.06,0.09);
  add(g,GEO.box,M.woodD,0.17,0.6,-0.62,0.02,0.2,0.02);add(g,GEO.box,M.lampOn,0.17,0.47,-0.62,0.07,0.09,0.07);
  add(g,GEO.box,M.wood,0.55,0.16,-0.2,0.3,0.16,0.22);add(g,GEO.box,M.dark,0.55,0.25,-0.2,0.26,0.03,0.18);
  [-0.1,0.1].forEach(function(z){var w=add(g,GEO.cyl6,M.iron,0.55,0.07,-0.2+z,0.06,0.02,0.06);w.rotation.x=Math.PI/2});
  [[-0.2,0.74,0.15,0.24],[0.32,0.62,-0.2,0.19],[-0.48,0.46,-0.3,0.15],[0.1,0.56,0.5,0.14],[-0.1,0.5,-0.5,0.12]].forEach(function(q){
   var c=add(g,GEO.oct,M.crystal,q[0],q[1],q[2],q[3],q[3]*1.8,q[3]);c.rotation.set(0.2,q[0]*3,0.15)});
 },
 dorm:function(g){
  add(g,GEO.box,M.stone,0,0.08,0,1.72,0.16,1.52);add(g,GEO.box,M.stoneL,0,0.17,0,1.76,0.03,1.56);
  add(g,GEO.box,M.stoneL,0,0.06,0.82,0.5,0.08,0.16);
  add(g,GEO.box,M.wall,0,0.58,0,1.36,0.8,1.1);
  [[-0.68,-0.55],[0.68,-0.55],[-0.68,0.55],[0.68,0.55]].forEach(function(q){add(g,GEO.box,M.woodD,q[0],0.58,q[1],0.07,0.8,0.07)});
  add(g,GEO.box,M.woodD,0,0.45,0.56,0.36,0.56,0.04);add(g,GEO.box,M.wood,0,0.45,0.585,0.03,0.52,0.02);
  win(g,0.42,0.62,0.56,0.24,0.24,0);win(g,-0.42,0.62,0.56,0.24,0.24,0);win(g,-0.69,0.62,0,0.3,0.24,Math.PI/2);win(g,0.69,0.62,0,0.3,0.24,Math.PI/2);
  add(g,GEO.box,M.woodD,0,0.98,0,1.44,0.05,1.18);
  roof(g,1.62,1.38,0.55,M.tile,1.0);
  plaque(g,'弟子舍',0,0.86,0.585,0.46,0.15);
  add(g,GEO.cyl6,M.woodD,-0.75,0.35,-0.8,0.02,0.5,0.02);add(g,GEO.cyl6,M.woodD,0.75,0.35,-0.8,0.02,0.5,0.02);add(g,GEO.box,M.wood,0,0.58,-0.8,1.5,0.015,0.015);
  add(g,GEO.box,M.white,-0.3,0.45,-0.8,0.24,0.24,0.012);add(g,GEO.box,M.tileBlue,0.15,0.44,-0.8,0.2,0.26,0.012);
  add(g,GEO.cyl,M.wood,0.78,0.26,0.62,0.09,0.2,0.09);
 },
 tree:function(g){
  add(g,GEO.cyl6,M.bark,0,0.3,0,0.09,0.6,0.09);var b1=add(g,GEO.cyl6,M.bark,0.1,0.7,0.03,0.06,0.42,0.06);b1.rotation.z=-0.5;
  var b2=add(g,GEO.cyl6,M.bark,-0.1,0.72,-0.05,0.05,0.4,0.05);b2.rotation.z=0.6;
  [[0,1.08,0,0.56],[0.4,0.9,0.18,0.36],[-0.34,0.98,-0.2,0.38],[0.12,1.38,-0.1,0.34],[-0.1,0.86,0.38,0.3],[0.3,1.2,0.3,0.26],[-0.3,1.25,0.1,0.26]].forEach(function(q,i){
   add(g,GEO.ico,i%2?M.leafPink2:M.leafPink,q[0],q[1],q[2],q[3],q[3]*0.82,q[3])});
  for(var i=0;i<9;i++)add(g,GEO.sphLow,M.leafPink2,Math.sin(i*2.4)*0.55,0.03,Math.cos(i*2.4)*0.55,0.03);
  add(g,GEO.dode,M.rock,0.45,0.06,0.5,0.12,0.08,0.12);add(g,GEO.dode,M.rockD,-0.5,0.05,-0.4,0.1,0.07,0.1);
 },
  lamp:function(g){stoneLamp(g,0,0,0,1.25);if(SCAN.lantern.length)add(g,SCAN.lantern[0].geo,M.brass,0.52,0.02,0.42,3.2,3.2,3.2);else add(g,GEO.dode,M.rock,0.4,0.05,0.3,0.12,0.08,0.12)},
 array:function(g){
  add(g,GEO.cyl,M.stone,0,0.06,0,0.95,0.12,0.95);add(g,GEO.cyl,M.stoneL,0,0.16,0,0.82,0.08,0.82);add(g,GEO.cyl,M.stone,0,0.23,0,0.66,0.06,0.66);
  var t=add(g,GEO.tor,M.gold,0,0.27,0,0.78);t.rotation.x=Math.PI/2;
  var t2=add(g,GEO.tor,M.crystal,0,0.27,0,0.5);t2.rotation.x=Math.PI/2;
  add(g,GEO.cyl,M.glow,0,0.27,0,0.44,0.02,0.44);
  for(var i=0;i<8;i++){var a=i*Math.PI/4;add(g,GEO.cyl6,M.stoneL,Math.cos(a)*0.86,0.3,Math.sin(a)*0.86,0.035,0.28,0.035);
   if(i%2===0)add(g,GEO.sphLow,M.lampOn,Math.cos(a)*0.86,0.47,Math.sin(a)*0.86,0.045)}
  var c=mk(g,GEO.oct,M.crystal,0,1.0,0,0.2,0.44,0.2);animated.push({o:c,y:1.0,sp:1.4,ph:0});
  var bm=mk(g,GEO.cyl,M.glow,0,0.75,0,0.13,1.1,0.13);bm.castShadow=false;
 },
 train:function(g){
  add(g,GEO.box,M.stone,0,0.06,0,1.86,0.12,1.86);add(g,GEO.box,M.wood,0,0.15,0,1.72,0.06,1.72);
  for(var i=0;i<5;i++)add(g,GEO.box,M.woodD,-0.68+i*0.34,0.185,0,0.02,0.01,1.7);
  add(g,GEO.cyl,M.white,0,0.2,0,0.5,0.03,0.5);add(g,GEO.cyl,M.dark,0.17,0.205,0.1,0.2,0.03,0.2);add(g,GEO.sphLow,M.white,0.17,0.215,0.1,0.06);
  [[-0.8,-0.8],[0.8,-0.8],[-0.8,0.8],[0.8,0.8]].forEach(function(q){col(g,M.red,q[0],q[1],0.18,0.8,0.05);add(g,GEO.sphLow,M.gold,q[0],1.03,q[1],0.06)});
  rail(g,M.woodD,-0.8,-0.8,0.8,-0.8,0.18,0.3);rail(g,M.woodD,-0.8,-0.8,-0.8,0.8,0.18,0.3);
  add(g,GEO.box,M.woodD,0.62,0.42,-0.45,0.5,0.03,0.03);add(g,GEO.box,M.woodD,0.4,0.3,-0.45,0.03,0.3,0.03);add(g,GEO.box,M.woodD,0.84,0.3,-0.45,0.03,0.3,0.03);
  for(var k=0;k<3;k++){var w=add(g,GEO.cyl6,M.wood,0.46+k*0.16,0.45,-0.42,0.012,0.62,0.012);w.rotation.x=0.12;add(g,GEO.oct,M.iron,0.46+k*0.16,0.78,-0.38,0.03,0.08,0.02)}
  add(g,GEO.cyl6,M.wood,0.6,0.45,0.55,0.07,0.55,0.07);add(g,GEO.box,M.woodD,0.6,0.62,0.55,0.36,0.04,0.04);add(g,GEO.sphLow,M.cropTip,0.6,0.78,0.55,0.085);
 },
 pond:function(g){
  var t=add(g,GEO.tor,M.stoneL,0,0.1,0,0.82);t.rotation.x=Math.PI/2;
  add(g,GEO.cyl,M.water,0,0.08,0,0.8,0.1,0.8);
  for(var i=0;i<10;i++){var a=i*0.628;add(g,GEO.dode,i%2?M.rock:M.rockD,Math.cos(a)*0.84,0.1,Math.sin(a)*0.84,0.11,0.08,0.11)}
  [[0.25,0.1,0.2],[-0.3,-0.2,0.17],[0.05,0.38,0.14],[-0.35,0.3,0.12]].forEach(function(q){add(g,GEO.cyl,M.leaf,q[0],0.14,q[1],q[2],0.012,q[2])});
  add(g,GEO.sphLow,M.leafPink2,0.25,0.2,0.1,0.09,0.07,0.09);add(g,GEO.sphLow,M.leafPink,-0.3,0.19,-0.2,0.07,0.06,0.07);add(g,GEO.sphLow,M.gold,0.25,0.26,0.1,0.025);
  for(var k=0;k<5;k++)add(g,GEO.cone,M.leafD,0.5+k*0.05,0.3,-0.35+(k%2)*0.06,0.02,0.5,0.02);
  stoneLamp(g,-0.55,0,0.5,0.7);
 },
 alchemy:function(g){
  add(g,GEO.box,M.stone,0,0.07,0,1.76,0.14,1.66);add(g,GEO.box,M.stoneL,0,0.15,0,1.8,0.03,1.7);
  add(g,GEO.box,M.wall,0,0.6,0.18,1.3,0.86,1.0);
  [[-0.65,-0.32],[0.65,-0.32],[-0.65,0.68],[0.65,0.68]].forEach(function(q){add(g,GEO.box,M.woodD,q[0],0.6,q[1],0.07,0.86,0.07)});
  add(g,GEO.box,M.woodD,-0.3,0.44,0.69,0.32,0.52,0.04);win(g,0.3,0.68,0.69,0.28,0.26,0);win(g,-0.66,0.68,0.18,0.3,0.26,Math.PI/2);
  add(g,GEO.box,M.woodD,0,1.03,0.18,1.4,0.05,1.1);
  roof(g,1.58,1.3,0.6,M.tileGreen,1.06);
  plaque(g,'炼丹房',0,0.92,0.71,0.46,0.15);
  add(g,GEO.cyl6,M.stoneL,0.42,1.35,0.42,0.1,1.0,0.1);add(g,GEO.cyl6,M.dark,0.42,1.87,0.42,0.125,0.06,0.125);
  add(g,GEO.sph,M.iron,-0.3,0.42,-0.62,0.3,0.24,0.3);add(g,GEO.cyl,M.iron,-0.3,0.63,-0.62,0.24,0.05,0.24);add(g,GEO.cyl,M.gold,-0.3,0.66,-0.62,0.25,0.02,0.25);
  [[-0.48,-0.8],[-0.12,-0.8],[-0.3,-0.42]].forEach(function(q){add(g,GEO.cyl6,M.iron,q[0],0.14,q[1],0.03,0.22,0.03)});
  add(g,GEO.sphLow,M.lampOn,-0.3,0.2,-0.62,0.15,0.07,0.15);
  var sm=mk(g,GEO.sph,M.glow,-0.3,0.92,-0.62,0.15,0.2,0.15);sm.castShadow=false;animated.push({o:sm,y:0.92,sp:0.6,ph:3});
  add(g,GEO.cyl6,M.woodD,0.35,0.3,-0.72,0.018,0.5,0.018);add(g,GEO.cyl6,M.woodD,0.78,0.3,-0.72,0.018,0.5,0.018);add(g,GEO.box,M.wood,0.56,0.52,-0.72,0.5,0.02,0.02);
  [[0.45,M.leaf],[0.56,M.crop],[0.68,M.leafPink]].forEach(function(q){add(g,GEO.box,q[1],0.4,-0.72,0.07,0.2,0.02)});
  add(g,GEO.sphLow,M.cropTip,-0.5,1.0,0.7,0.05);add(g,GEO.sphLow,M.cropTip,-0.5,1.08,0.7,0.035);
  add(g,GEO.cyl,M.wood,0.72,0.3,0.2,0.09,0.2,0.09);
 },
 library:function(g){
  add(g,GEO.box,M.stone,0,0.09,0,1.84,0.18,1.84);add(g,GEO.box,M.stoneL,0,0.19,0,1.88,0.03,1.88);
  add(g,GEO.box,M.stoneL,0,0.08,1.0,0.5,0.1,0.2);
  var tiers=[[1.36,0.7,1.66],[1.0,0.54,1.3],[0.7,0.44,0.95]],y=0.2;
  tiers.forEach(function(t,i){
    add(g,GEO.box,M.wall,0,y+t[1]/2,0,t[0],t[1],t[0]);
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(c){col(g,M.red,c[0]*t[0]/2,c[1]*t[0]/2,y,t[1],0.04)});
    var ww=Math.min(0.4,t[0]*0.35),hh=t[1]*0.42;
    win(g,0,y+t[1]*0.55,t[0]/2+0.005,ww,hh,0);win(g,0,y+t[1]*0.55,-t[0]/2-0.005,ww,hh,0);
    win(g,t[0]/2+0.005,y+t[1]*0.55,0,ww,hh,Math.PI/2);win(g,-t[0]/2-0.005,y+t[1]*0.55,0,ww,hh,Math.PI/2);
    add(g,GEO.box,M.woodD,0,y+t[1]-0.02,0,t[0]+0.1,0.04,t[0]+0.1);
    roof(g,t[2],t[2],t[1]*0.72,i===2?M.roofGold:M.tileBlue,y+t[1]);y+=t[1]+t[1]*0.5});
  add(g,GEO.sphLow,M.gold,0,y+0.22,0,0.07);add(g,GEO.sphLow,M.gold,0,y+0.33,0,0.05);add(g,GEO.cone,M.gold,0,y+0.48,0,0.03,0.26,0.03);
  plaque(g,'藏经阁',0,0.82,0.71,0.56,0.15);
  hangLantern(g,-0.72,0.74,0.76,0.8);hangLantern(g,0.72,0.74,0.76,0.8);
 },
 mystic:function(g){
  add(g,GEO.cyl,M.stone,0,0.07,0,0.92,0.14,0.92);add(g,GEO.cyl,M.stoneL,0,0.17,0,0.78,0.07,0.78);
  for(var i=0;i<2;i++){var x=i?0.62:-0.62;add(g,GEO.cyl6,M.stoneL,x,0.62,0,0.11,0.86,0.11);add(g,GEO.box,M.gold,x,1.08,0,0.3,0.07,0.3);add(g,GEO.sphLow,M.orb,x,1.2,0,0.08)}
  add(g,GEO.box,M.red,0,1.02,0,1.4,0.07,0.14);add(g,GEO.box,M.gold,0,1.1,0,1.5,0.04,0.1);
  var pd=mk(g,GEO.cyl,M.glow,0,0.62,0,0.42,0.8,0.06);pd.rotation.x=Math.PI/2;pd.castShadow=false;
  var r=mk(g,GEO.tor,M.crystal,0,0.62,0,0.5);r.castShadow=false;animated.push({o:r,y:0.62,sp:1.4,ph:0,bob:0.03});
  var r2=mk(g,GEO.tor,M.gold,0,0.62,0,0.6);r2.castShadow=false;animated.push({o:r2,y:0.62,sp:-0.9,ph:1,bob:0.03})},
 shield:function(g){
  add(g,GEO.cyl,M.stone,0,0.09,0,1.95,0.18,1.95);add(g,GEO.cyl,M.stoneL,0,0.22,0,1.7,0.1,1.7);
  for(var i=0;i<4;i++){var a=i*Math.PI/2+Math.PI/4,x=Math.cos(a)*1.3,z=Math.sin(a)*1.3;
    add(g,GEO.cyl6,M.stoneL,x,0.62,z,0.15,0.72,0.15);add(g,GEO.cyl6,M.red,x,1.0,z,0.19,0.08,0.19);add(g,GEO.sphLow,M.gold,x,1.12,z,0.12,0.12,0.12);
    add(g,GEO.box,M.gold,x*0.72,0.3,z*0.72,0.5,0.05,0.08).rotation.y=-a}
  add(g,GEO.cyl6,M.stoneL,0,0.62,0,0.44,0.76,0.44);add(g,GEO.cyl6,M.gold,0,1.03,0,0.52,0.07,0.52);
  add(g,GEO.cyl,M.crystal,0,1.42,0,0.2,0.72,0.2);add(g,GEO.cone,M.crystal,0,1.92,0,0.2,0.26,0.2);
  var rg=mk(g,GEO.cyl,M.gold,0,1.5,0,0.72,0.035,0.72);animated.push({o:rg,y:1.5,sp:1.1,ph:0,bob:0.14});
  var rg2=mk(g,GEO.cyl,M.gold,0,1.5,0,0.5,0.03,0.5);animated.push({o:rg2,y:1.5,sp:-1.6,ph:2,bob:0.1});
  mk(g,GEO.sphLow,M.orb,0,1.5,0,0.17,0.17,0.17)},
 pillar:function(g){
  add(g,GEO.box,M.stone,0,0.08,0,1.0,0.16,1.0);add(g,GEO.box,M.stoneL,0,0.22,0,0.76,0.12,0.76);add(g,GEO.box,M.stone,0,0.33,0,0.56,0.1,0.56);
  var o=add(g,GEO.cyl4,M.stoneL,0,1.05,0,0.24,1.34,0.24);o.rotation.y=Math.PI/4;
  add(g,GEO.box,M.crystal,0,0.62,0,0.42,0.05,0.42);add(g,GEO.box,M.crystal,0,1.0,0,0.39,0.05,0.39);add(g,GEO.box,M.crystal,0,1.38,0,0.36,0.05,0.36);
  [[-0.4,-0.4],[0.4,-0.4],[-0.4,0.4],[0.4,0.4]].forEach(function(q){add(g,GEO.cyl6,M.stoneL,q[0],0.26,q[1],0.04,0.2,0.04);add(g,GEO.sphLow,M.lampOn,q[0],0.4,q[1],0.04)});
  var c=mk(g,GEO.oct,M.crystal,0,1.95,0,0.16,0.32,0.16);animated.push({o:c,y:1.95,sp:1.0,ph:1});
 },
 market:function(g){
  add(g,GEO.box,M.stone,0,0.07,0,1.9,0.14,1.9);add(g,GEO.box,M.stoneL,0,0.15,0,1.94,0.03,1.94);
  [[-0.52,-0.45,0],[0.52,-0.45,1]].forEach(function(q){
    add(g,GEO.box,M.wood,q[0],0.38,q[1],0.8,0.42,0.5);add(g,GEO.box,M.woodD,q[0],0.6,q[1],0.86,0.04,0.56);
    for(var s=-1;s<=1;s+=2){add(g,GEO.cyl6,M.woodD,q[0]+s*0.38,0.62,q[1]+0.22,0.03,1.1,0.03);add(g,GEO.cyl6,M.woodD,q[0]+s*0.38,0.62,q[1]-0.22,0.03,1.1,0.03)}
    var aw=add(g,GEO.box,q[2]?M.red:M.tileBlue,q[0],1.2,q[1],0.95,0.04,0.72);aw.rotation.x=0.22;
    for(var k=0;k<3;k++)add(g,GEO.sphLow,[M.crop,M.gold,M.crystal][k],q[0]-0.25+k*0.25,0.66,q[1]+0.1,0.07,0.06,0.07)});
  add(g,GEO.box,M.wall,0,0.62,0.62,0.7,0.9,0.3);roof(g,0.9,0.46,0.26,M.tileGreen,1.07);
  add(g,GEO.box,M.woodD,0,0.62,0.46,0.26,0.62,0.04);
  plaque(g,'坊市',0,0.92,0.49,0.3,0.12);
  [[0.62,0.55],[-0.72,0.5],[0.78,0.2]].forEach(function(q,i){add(g,GEO.box,i%2?M.wood:M.woodD,q[0],0.3,q[1],0.22,0.22,0.22)});
  stoneLamp(g,0,0.15,0.02,0.8);
 },
 beast:function(g){
  add(g,GEO.cyl,M.grass,0,0.05,0,0.98,0.1,0.98);
  add(g,GEO.cyl,M.water,0.3,0.11,0.25,0.3,0.03,0.24);var pr=add(g,GEO.tor,M.stoneL,0.3,0.11,0.25,0.31);pr.rotation.x=Math.PI/2;
  for(var i=0;i<12;i++){var a=i*Math.PI/6;add(g,GEO.cyl6,M.woodD,Math.cos(a)*0.92,0.25,Math.sin(a)*0.92,0.035,0.36,0.035)}
  var rg=add(g,GEO.tor,M.wood,0,0.34,0,0.92);rg.rotation.x=Math.PI/2;
  add(g,GEO.box,M.woodD,-0.45,0.36,-0.45,0.6,0.5,0.5);roof(g,0.74,0.64,0.26,M.roofGreen,0.62);
  add(g,GEO.box,M.dark,-0.45,0.3,-0.19,0.3,0.32,0.03);
  [[0.45,-0.4,0.85],[0.0,0.6,1.0],[-0.2,0.15,0.7]].forEach(function(q,i){var x=q[0],z=q[1],sc=q[2],fur=lam(i===1?0xf2efe6:0xcaa878,{roughness:0.9});
    add(g,GEO.box,fur,x,0.28*sc+0.1,z,0.16*sc,0.14*sc,0.34*sc);
    [[-0.06,-0.12],[0.06,-0.12],[-0.06,0.12],[0.06,0.12]].forEach(function(l){add(g,GEO.cyl6,fur,x+l[0]*sc,0.18*sc+0.05,z+l[1]*sc,0.022*sc,0.18*sc,0.022*sc)});
    add(g,GEO.box,fur,x,0.42*sc+0.1,z+0.2*sc,0.1*sc,0.1*sc,0.14*sc);
    add(g,GEO.sphLow,M.skin,x,0.45*sc+0.1,z+0.27*sc,0.06*sc);
    add(g,GEO.cyl6,M.gold,x-0.03*sc,0.55*sc+0.1,z+0.18*sc,0.012*sc,0.12*sc,0.012*sc);add(g,GEO.cyl6,M.gold,x+0.03*sc,0.55*sc+0.1,z+0.18*sc,0.012*sc,0.12*sc,0.012*sc)});
 },
 forge:function(g){
  add(g,GEO.box,M.stone,0,0.07,0,1.8,0.14,1.8);add(g,GEO.box,M.stoneL,0,0.15,0,1.84,0.03,1.84);
  add(g,GEO.box,M.wall,0,0.62,-0.2,1.3,0.9,1.0);
  [[-0.65,-0.7],[0.65,-0.7],[-0.65,0.3],[0.65,0.3]].forEach(function(q){add(g,GEO.box,M.woodD,q[0],0.62,q[1],0.07,0.9,0.07)});
  add(g,GEO.box,M.woodD,0,0.5,0.31,0.4,0.6,0.04);add(g,GEO.box,M.woodD,0,1.07,-0.2,1.4,0.05,1.1);
  roof(g,1.6,1.32,0.56,M.roofRed,1.1);
  add(g,GEO.cyl,M.stoneL,0.42,0.42,0.66,0.26,0.5,0.26);add(g,GEO.cyl,M.dark,0.42,0.68,0.66,0.2,0.03,0.2);
  add(g,GEO.sphLow,M.lampOn,0.42,0.66,0.66,0.16,0.08,0.16);add(g,GEO.cyl6,M.stoneL,0.42,1.0,0.66,0.1,0.6,0.1);
  add(g,GEO.box,M.woodD,-0.3,0.2,0.62,0.2,0.1,0.14);add(g,GEO.box,M.iron,-0.3,0.31,0.62,0.28,0.12,0.16);
  var sw=add(g,GEO.box,M.sword,-0.3,0.4,0.62,0.02,0.02,0.42);sw.rotation.y=0.5;
  add(g,GEO.cyl6,M.iron,0.05,0.24,0.7,0.1,0.18,0.1);
  var sm=mk(g,GEO.sph,M.glow,0.42,0.95,0.66,0.1,0.14,0.1);sm.castShadow=false;animated.push({o:sm,y:0.95,sp:0.8,ph:1});
 },
 tele:function(g){
  add(g,GEO.cyl,M.stone,0,0.07,0,0.98,0.14,0.98);add(g,GEO.cyl,M.stoneL,0,0.17,0,0.86,0.06,0.86);add(g,GEO.cyl,M.stone,0,0.22,0,0.72,0.04,0.72);
  var g1=mk(g,GEO.tor,M.crystal,0,0.25,0,0.62);g1.rotation.x=Math.PI/2;
  var g2=mk(g,GEO.tor,M.gold,0,0.25,0,0.4);g2.rotation.x=Math.PI/2;
  for(var i=0;i<6;i++){var a=i*Math.PI/3;add(g,GEO.cyl6,M.stoneL,Math.cos(a)*0.88,0.42,Math.sin(a)*0.88,0.045,0.5,0.045);
    add(g,GEO.oct,M.crystal,Math.cos(a)*0.88,0.78,Math.sin(a)*0.88,0.05,0.1,0.05)}
  var c=mk(g,GEO.oct,M.glow,0,0.75,0,0.14,0.3,0.14);animated.push({o:c,y:0.75,sp:1.5,ph:0.5});
  var r=mk(g,GEO.tor,M.glow,0,0.75,0,0.3);animated.push({o:r,y:0.75,sp:-1.3,ph:0,spinX:1});
 },
 gate:function(g){
  add(g,GEO.cyl,M.stone,0,0.08,0,0.98,0.16,0.98);add(g,GEO.cyl,M.stoneL,0,0.24,0,0.82,0.16,0.82);add(g,GEO.cyl,M.stone,0,0.4,0,0.64,0.16,0.64);
  for(var st=0;st<3;st++)add(g,GEO.box,M.stoneL,0,0.06+st*0.14,0.98-st*0.14,0.5,0.14,0.2);
  add(g,GEO.cyl,M.gold,0,0.5,0,0.5,0.04,0.5);
  for(var i=0;i<8;i++){var a=i*Math.PI/4+0.39;add(g,GEO.cyl6,M.stoneL,Math.cos(a)*0.9,0.34,Math.sin(a)*0.9,0.035,0.36,0.035)}
  [[-0.45,-0.45],[0.45,-0.45],[-0.45,0.45],[0.45,0.45]].forEach(function(q){col(g,M.stoneL,q[0],q[1],0.48,1.3,0.07);add(g,GEO.sphLow,M.gold,q[0],1.85,q[1],0.09)});
  add(g,GEO.box,M.stoneL,0,0.6,0,0.3,0.16,0.3);
  var b=mk(g,GEO.cyl,M.glow,0,2.5,0,0.28,3.8,0.28);b.castShadow=false;
  var c=mk(g,GEO.oct,M.gold,0,1.4,0,0.24,0.38,0.24);animated.push({o:c,y:1.4,sp:2,ph:2});
  var r=mk(g,GEO.tor,M.gold,0,1.4,0,0.5);animated.push({o:r,y:1.4,sp:-1.2,ph:1,spinX:1});
  var r2=mk(g,GEO.tor,M.crystal,0,1.4,0,0.36);animated.push({o:r2,y:1.4,sp:1.6,ph:0.5,spinX:1});
 }
};
/* ================= 建模重制（Hark v3）================= */
GEO.sphHi=new THREE.SphereGeometry(1,22,16);
GEO.cylHi=new THREE.CylinderGeometry(1,1,1,20);
GEO.cyl8=new THREE.CylinderGeometry(1,1,1,8);
M.beamBlue=lam(0x2c6a86,{roughness:0.6},0x2f7590);M.beamGreen=lam(0x2f7a5c,{roughness:0.6},0x34866a);
M.marble=lam(0xf1eee8,{map:texStone,roughness:0.7},0xf3efe6);nm(M.marble,tStoneN,null,0.5);
M.bronze=lam(0x6b5a3a,{roughness:0.35,metalness:0.55},0x7a6640);M.lacq=lam(0x9c2a20,{roughness:0.45},0xb5352a);
M.hair=lam(0x1a1714,{roughness:0.55},0x1c1916);M.silk=lam(0xf6f3ec,{roughness:0.8},0xf8f5ef);
MAT_ROOF.flatShading=false;
var MAT_CHAR=MAT_PLAIN.clone();MAT_CHAR.flatShading=false;MAT_CHAR.map=null;MAT_CHAR.roughness=0.75;allMats.push(MAT_CHAR);

/* —— 曲面屋顶：凹曲面 + 翼角起翘 + 垂脊 —— */
var RG={};
function stripGeo(pts,wd,ht){var P=[],N=[],U=[],up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),dir=new THREE.Vector3(),sd=new THREE.Vector3(),uv=new THREE.Vector3();
  var c=[];for(var i=0;i<pts.length-1;i++){a.copy(pts[i]);b.copy(pts[i+1]);dir.subVectors(b,a).normalize();sd.crossVectors(dir,up);if(sd.lengthSq()<1e-6)sd.set(1,0,0);sd.normalize().multiplyScalar(wd/2);uv.crossVectors(sd,dir).normalize().multiplyScalar(ht);
    var v=[a.clone().sub(sd),a.clone().add(sd),a.clone().add(sd).add(uv),a.clone().sub(sd).add(uv),b.clone().sub(sd),b.clone().add(sd),b.clone().add(sd).add(uv),b.clone().sub(sd).add(uv)];
    [[3,2,6,7],[0,3,7,4],[1,5,6,2],[0,1,2,3],[4,7,6,5]].forEach(function(f){var p0=v[f[0]],p1=v[f[1]],p2=v[f[2]],p3=v[f[3]];var n=new THREE.Vector3().subVectors(p1,p0).cross(new THREE.Vector3().subVectors(p2,p0)).normalize();
      [p0,p1,p2,p0,p2,p3].forEach(function(p){P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);U.push(p.x,p.z)})})}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));return g}
function roofGeo(w,d,h){
  var key=w.toFixed(2)+'_'+d.toFixed(2)+'_'+h.toFixed(2);if(RG[key])return RG[key];
  var A=0.625*w,Bz=0.625*d,Lx=w>d?(A-Bz)*0.9:0,Lz=d>w?(Bz-A)*0.9:0,N=w>0.8?26:10,th=Math.min(0.08,h*0.16);
  function q(x,z){return [Math.min(1,Math.max(0,Math.abs(x)-Lx)/(A-Lx)),Math.min(1,Math.max(0,Math.abs(z)-Lz)/(Bz-Lz))]}
  function prof(s){return h*(1-s)*(1-0.45*s)+h*0.05*s*s}
  function lift(Q){return h*0.46*Math.pow(Q[0]*Q[1],3.0)}/* v6.9.4 飞檐起翘更陡：翼角抬高、檐口中段保持平直 */
  function H(x,z){var Q=q(x,z);return prof(Math.max(Q[0],Q[1]))+lift(Q)}
  function Hf(x,z,f){var Q=q(x,z);return prof(f?Q[1]:Q[0])+lift(Q)}
  function ext(x,z){var Q=q(x,z),c=Math.pow(Q[0]*Q[1],3)*0.08;return [x*(1+c),z*(1+c)]}
  var P=[],Nn=[],U=[],BP=[],BN=[],BU=[],e=Math.max(A,Bz)*0.004;
  function vert(x,z,f){var y=H(x,z),gx=(Hf(x+e,z,f)-Hf(x-e,z,f))/(2*e),gz=(Hf(x,z+e,f)-Hf(x,z-e,f))/(2*e),l=Math.hypot(gx,1,gz),Q=q(x,z),E=ext(x,z);
    P.push(E[0],y,E[1]);Nn.push(-gx/l,1/l,-gz/l);
    if(f)U.push(x*1.6,(Q[1]*(Bz-Lz))*2.2);else U.push(z*1.6,(Q[0]*(A-Lx))*2.2);
    BP.push(E[0],y-th,E[1]);BN.push(0,-1,0);BU.push(x,z)}
  for(var i=0;i<N;i++)for(var j=0;j<N;j++){
    var x0=-A+2*A*i/N,x1=-A+2*A*(i+1)/N,z0=-Bz+2*Bz*j/N,z1=-Bz+2*Bz*(j+1)/N;
    [[[x0,z0],[x0,z1],[x1,z1]],[[x0,z0],[x1,z1],[x1,z0]]].forEach(function(t){
      var cx=(t[0][0]+t[1][0]+t[2][0])/3,cz=(t[0][1]+t[1][1]+t[2][1])/3,Q=q(cx,cz),f=Q[1]>=Q[0]?1:0;
      t.forEach(function(p){vert(p[0],p[1],f)})})}
  // 底面反向
  for(var k=0;k<BP.length;k+=9){var t0=[BP[k],BP[k+1],BP[k+2]];BP[k]=BP[k+3];BP[k+1]=BP[k+4];BP[k+2]=BP[k+5];BP[k+3]=t0[0];BP[k+4]=t0[1];BP[k+5]=t0[2]}
  // 檐口立面
  var ring=[];for(i=0;i<=N;i++)ring.push([-A+2*A*i/N,Bz]);for(i=N-1;i>=0;i--)ring.push([A,-Bz+2*Bz*i/N]);
  for(i=N-1;i>=0;i--)ring.push([-A+2*A*i/N,-Bz]);for(i=1;i<=N;i++)ring.push([-A,-Bz+2*Bz*i/N]);
  for(i=0;i<ring.length-1;i++){var pa=ring[i],pb=ring[i+1],Ea=ext(pa[0],pa[1]),Eb=ext(pb[0],pb[1]),ya=H(pa[0],pa[1]),yb=H(pb[0],pb[1]);
    var nx=(pb[1]-pa[1]),nz=-(pb[0]-pa[0]),nl=Math.hypot(nx,nz)||1;nx/=nl;nz/=nl;
    [[Ea,ya],[Eb,yb],[Eb,yb-th],[Ea,ya],[Eb,yb-th],[Ea,ya-th]].forEach(function(p){BP.push(p[0][0],p[1],p[0][1]);BN.push(nx,0,nz);BU.push(0,0)})}
  var top=new THREE.BufferGeometry();top.setAttribute('position',new THREE.Float32BufferAttribute(P,3));top.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));top.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  var bot=new THREE.BufferGeometry();bot.setAttribute('position',new THREE.Float32BufferAttribute(BP,3));bot.setAttribute('normal',new THREE.Float32BufferAttribute(BN,3));bot.setAttribute('uv',new THREE.Float32BufferAttribute(BU,2));
  // 垂脊
  var hips=[],rw=Math.max(0.03,w*0.028);
  [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(sg){var pts=[];for(var s=0;s<=12;s++){var t=s/12,x=sg[0]*(Lx+(A-Lx)*t),z=sg[1]*(Lz+(Bz-Lz)*t),E=ext(x,z);pts.push(new THREE.Vector3(E[0],H(x,z)-0.005,E[1]))}hips.push(pts)});
  var hipGeo=null;if(w>0.5){var gs=hips.map(function(p){return stripGeo(p,rw,rw*0.9)});var HP=[],HN=[],HU=[];gs.forEach(function(g){HP.push.apply(HP,g.attributes.position.array);HN.push.apply(HN,g.attributes.normal.array);HU.push.apply(HU,g.attributes.uv.array)});
    hipGeo=new THREE.BufferGeometry();hipGeo.setAttribute('position',new THREE.Float32BufferAttribute(HP,3));hipGeo.setAttribute('normal',new THREE.Float32BufferAttribute(HN,3));hipGeo.setAttribute('uv',new THREE.Float32BufferAttribute(HU,2))}
// 传统筒瓦的浅浮雕分缝：沿坡面从脊线延伸到檐口，作为共享几何缓存。
  var tileParts=[],tileN=Math.min(22,Math.max(4,Math.round(Math.max(w,d)*3.6)));
  for(var ti=0;ti<tileN;ti++){
    var pos=-((w>=d?A:Lx)+(w>=d?A:Lx))*0.5+(ti+1)*(w>=d?2*A:2*Lx)/(tileN+1);
    if(w>=d){if(Lx>0.04&&Math.abs(pos)<Lx*0.72)continue;}
    else if(Lz>0.04&&Math.abs(pos)<Lz*0.72)continue;
    var pts=[];for(var tj=0;tj<=14;tj++){var f=tj/14,v=-1.0+2*f,x,z;
      if(w>=d){x=pos;z=v*Bz*0.96}else{z=pos;x=v*A*0.96}
      var E0=ext(x,z);pts.push(new THREE.Vector3(E0[0],H(x,z)+0.009,E0[1]))}
    tileParts.push(stripGeo(pts,Math.max(0.008,Math.min(0.022,Math.max(w,d)*0.006)),0.006));
  }
  var tileGeo=null;if(tileParts.length){var TP=[],TN=[],TU=[];tileParts.forEach(function(g){TP.push.apply(TP,g.attributes.position.array);TN.push.apply(TN,g.attributes.normal.array);TU.push.apply(TU,g.attributes.uv.array)});
    tileGeo=new THREE.BufferGeometry();tileGeo.setAttribute('position',new THREE.Float32BufferAttribute(TP,3));tileGeo.setAttribute('normal',new THREE.Float32BufferAttribute(TN,3));tileGeo.setAttribute('uv',new THREE.Float32BufferAttribute(TU,2))}
  var trimGeo=null;if(w>0.72&&d>0.72){var ep=[];ring.forEach(function(p){var E1=ext(p[0],p[1]);ep.push(new THREE.Vector3(E1[0],H(p[0],p[1])-0.012,E1[1]))});ep.push(ep[0].clone());trimGeo=stripGeo(ep,Math.min(0.05,Math.max(0.025,Math.min(w,d)*0.022)),0.022)}
  return RG[key]={top:top,bot:bot,hip:hipGeo,tiles:tileGeo,trim:trimGeo,hips:hips,A:A,Bz:Bz,Lx:Lx,Lz:Lz,rw:rw,H:H,th:th}}
function roof(g,w,d,h,mat,y){
  var R=roofGeo(w,d,h),m=add(g,R.top,mat,0,y,0);add(g,R.bot,w>0.8?M.woodD:M.dark,0,y,0);
  if(R.trim)add(g,R.trim,M.woodD,0,y,0);
  if(R.tiles)add(g,R.tiles,M.woodD,0,y,0);
  if(R.hip)add(g,R.hip,M.dark,0,y,0);
  if(w>0.8&&d>0.6)eaveBand(g,R,w,d,y);
  var ry=y+h,rw=R.rw;
  if(R.Lx>0||R.Lz>0){var L=Math.max(R.Lx,R.Lz),ax=R.Lx>0;
    add(g,GEO.box,mat,0,ry+rw*0.6,0,ax?2*L+rw*2:rw*1.6,rw*1.6,ax?rw*1.6:2*L+rw*2);
    add(g,GEO.box,M.dark,0,ry+rw*0.1,0,ax?2*L+rw*2.2:rw*2,rw*0.7,ax?rw*2:2*L+rw*2.2);
    if(w>0.8)[-1,1].forEach(function(sg){var ex=ax?sg*(L+rw):0,ez=ax?0:sg*(L+rw);
      add(g,GEO.box,M.gold,ex,ry+rw*2.4,ez,rw*1.6,rw*3.4,rw*1.6);
      var c=add(g,GEO.cone,M.gold,ex+(ax?-sg*rw*0.8:0),ry+rw*4.4,ez+(ax?0:-sg*rw*0.8),rw*0.9,rw*2.4,rw*0.9);if(ax)c.rotation.z=sg*0.9;else c.rotation.x=-sg*0.9;
      add(g,GEO.sphLow,M.gold,ex,ry+rw*3.6,ez,rw*1.1)})}
  else{ // 攒尖宝顶
    add(g,GEO.cyl8,M.gold,0,ry+rw*0.8,0,rw*1.4,rw*1.6,rw*1.4);add(g,GEO.sphHi,M.gold,0,ry+rw*2.6,0,rw*1.7);add(g,GEO.cone,M.gold,0,ry+rw*5,0,rw*0.7,rw*3,rw*0.7)}
  if(w>0.5)R.hips.forEach(function(p){var e=p[p.length-1],e2=p[p.length-2],dx=e.x-e2.x,dz=e.z-e2.z,l=Math.hypot(dx,dz)||1;
    var tip=add(g,GEO.cone,M.gold,e.x+dx/l*rw,y+e.y+rw*1.2,e.z+dz/l*rw,rw*0.8,rw*3.2,rw*0.8);tip.rotation.set(dz/l*0.9,0,-dx/l*0.9);
    if(w>1.2)for(var k=1;k<=3;k++){var pp=p[p.length-1-k];add(g,GEO.sphLow,M.dark,pp.x,y+pp.y+rw*1.1,pp.z,rw*0.55)}});
  return m}

/* v6.9.4 任务 1-1：檐下彩画色带（青绿底、金线、旋子点），贴在檐下墙线位置，走 plain 合批，不新增绘制 */
function eaveBand(g,R,w,d,y){var hx=w*0.46,hz=d*0.46,bh=Math.min(0.09,Math.max(0.045,Math.min(w,d)*0.05)),t=0.025;
  function side(cx,cz,len,alongX){var yy=y+Math.min(R.H(alongX?0:cx,alongX?cz:0),R.H(alongX?len*0.5:cx,alongX?cz:len*0.5))-R.th-bh*0.5-0.005;
    var sx=alongX?len:t,sz=alongX?t:len;
    add(g,GEO.box,M.beamBlue,cx,yy,cz,sx,bh,sz);
    add(g,GEO.box,M.beamGreen,cx+(alongX?0:Math.sign(cx)*0.004),yy,cz+(alongX?Math.sign(cz)*0.004:0),alongX?len*0.98:t,bh*0.45,alongX?t:len*0.98);
    add(g,GEO.box,M.gold,cx,yy-bh*0.5,cz,alongX?len:t*1.2,0.012,alongX?t*1.2:len);
    var n=Math.max(2,Math.round(len/0.32));for(var i=0;i<n;i++){var f=-len/2+len*(i+0.5)/n;
      add(g,GEO.sphLow,M.gold,alongX?cx+f:cx+Math.sign(cx)*0.016,yy,alongX?cz+Math.sign(cz)*0.016:cz+f,alongX?0.035:0.012,bh*0.32,alongX?0.012:0.035)}}
  side(0,hz,2*hx,true);side(0,-hz,2*hx,true);side(hx,0,2*hz,false);side(-hx,0,2*hz,false)}
/* —— 须弥座 / 栏杆 / 斗拱 / 格扇 —— */
function balus(g,x1,z1,x2,z2,y,h,mat){var dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),ry=Math.atan2(dx,dz),n=Math.max(2,Math.round(len/0.32));
  var a=add(g,GEO.box,mat,(x1+x2)/2,y+h,(z1+z2)/2,0.05,0.04,len);a.rotation.y=ry;
  var b=add(g,GEO.box,mat,(x1+x2)/2,y+h*0.32,(z1+z2)/2,0.03,h*0.5,len);b.rotation.y=ry;
  for(var i=0;i<=n;i++){var t=i/n,px=x1+dx*t,pz=z1+dz*t;add(g,GEO.box,mat,px,y+h*0.55,pz,0.06,h*1.1,0.06);add(g,GEO.sphLow,mat,px,y+h*1.16,pz,0.04,0.05,0.04)}}
function xumi(g,w,d,y0,h,mat,mat2){
  add(g,GEO.box,mat,0,y0+h*0.12,0,w,h*0.24,d);add(g,GEO.box,mat2,0,y0+h*0.3,0,w-0.08,h*0.12,d-0.08);
  add(g,GEO.box,mat,0,y0+h*0.55,0,w-0.16,h*0.38,d-0.16);add(g,GEO.box,mat2,0,y0+h*0.8,0,w-0.08,h*0.12,d-0.08);add(g,GEO.box,mat,0,y0+h*0.93,0,w,h*0.14,d)}
function dougong(g,w,d,y,s){var per=[],n,i;s=s||1;
  function one(x,z,ry){var b=add(g,GEO.box,M.wood,x,y,z,0.07*s,0.05*s,0.07*s);b.rotation.y=ry;var a=add(g,GEO.box,M.beamGreen,x,y+0.05*s,z,0.16*s,0.035*s,0.06*s);a.rotation.y=ry;
    var c=add(g,GEO.box,M.beamBlue,x,y+0.085*s,z,0.06*s,0.035*s,0.16*s);c.rotation.y=ry;add(g,GEO.box,M.gold,x,y+0.115*s,z,0.05*s,0.025*s,0.05*s)}
  n=Math.max(2,Math.round(w/0.3));for(i=0;i<=n;i++){var x=-w/2+w*i/n;one(x,d/2,0);one(x,-d/2,0)}
  n=Math.max(2,Math.round(d/0.3));for(i=1;i<n;i++){var z=-d/2+d*i/n;one(w/2,z,Math.PI/2);one(-w/2,z,Math.PI/2)}}
var latticeMat=(function(){var c=document.createElement('canvas');c.width=128;c.height=256;var q=c.getContext('2d');
  q.fillStyle='#8a2218';q.fillRect(0,0,128,256);q.fillStyle='#2a0f0a';q.fillRect(12,12,104,150);
  q.strokeStyle='#c9553f';q.lineWidth=4;for(var i=0;i<=8;i++){q.beginPath();q.moveTo(12+i*13,12);q.lineTo(12+i*13,162);q.stroke()}
  for(i=0;i<=11;i++){q.beginPath();q.moveTo(12,12+i*13.6);q.lineTo(116,12+i*13.6);q.stroke()}
  q.strokeStyle='#e0b85a';q.lineWidth=3;q.strokeRect(12,12,104,150);q.strokeRect(18,178,92,40);q.fillStyle='#e0b85a';q.fillRect(58,186,12,24);
  q.fillStyle='rgba(255,210,140,0.18)';q.fillRect(16,16,96,142);
  var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  var m=new THREE.MeshStandardMaterial({map:t,roughness:0.55,emissive:0xffb070,emissiveMap:t,emissiveIntensity:0.0});allMats.push(m);nightMat.push&&nightMat.push(m);return m})();
function lattice(g,x,y,z,w,h,ry){var p=mk(g,new THREE.PlaneGeometry(1,1),latticeMat,x,y,z,w,h,1);p.rotation.y=ry||0;p.castShadow=false;return p}
var paintMat=(function(){var c=document.createElement('canvas');c.width=256;c.height=32;var q=c.getContext('2d');
  q.fillStyle='#1f5d78';q.fillRect(0,0,256,32);q.fillStyle='#2f8a68';q.fillRect(0,9,256,14);
  for(var i=0;i<8;i++){var x=i*32+16;q.fillStyle='#e8c36a';q.beginPath();q.ellipse(x,16,11,7,0,0,7);q.fill();q.fillStyle='#1f5d78';q.beginPath();q.ellipse(x,16,6,3.5,0,0,7);q.fill();q.fillStyle='#f4efe2';q.fillRect(i*32,14,4,4)}
  q.fillStyle='#e8c36a';q.fillRect(0,0,256,2);q.fillRect(0,30,256,2);
  var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=4;
  var m=new THREE.MeshStandardMaterial({map:t,roughness:0.6});allMats.push(m);return m})();
function beam(g,x,y,z,len,ht,ry){var p=mk(g,new THREE.BoxGeometry(1,1,1),paintMat,x,y,z,len,ht,0.06);p.rotation.y=ry||0;p.castShadow=false;
  var t=p.material.map;return p}
function colR(g,x,z,y0,h,r){add(g,GEO.cyl8,M.marble,x,y0+0.04,z,r*1.7,0.08,r*1.7);add(g,GEO.cylHi,M.lacq,x,y0+h/2,z,r,h,r);add(g,GEO.cyl8,M.gold,x,y0+h-0.03,z,r*1.15,0.04,r*1.15)}
function ding(g,x,y,z,s){add(g,GEO.sphHi,M.bronze,x,y+0.22*s,z,0.2*s,0.16*s,0.2*s);add(g,GEO.cylHi,M.bronze,x,y+0.34*s,z,0.17*s,0.05*s,0.17*s);
  for(var i=0;i<3;i++){var a=i*2.094;var l=add(g,GEO.cyl8,M.bronze,x+Math.cos(a)*0.12*s,y+0.08*s,z+Math.sin(a)*0.12*s,0.025*s,0.16*s,0.025*s)}
  [-1,1].forEach(function(sg){var e=add(g,GEO.tor,M.bronze,x+sg*0.14*s,y+0.42*s,z,0.06*s,0.06*s,0.06*s);e.rotation.y=Math.PI/2});
  add(g,GEO.sphLow,M.lampOn,x,y+0.36*s,z,0.1*s,0.02*s,0.1*s)}
function lion(g,x,y,z,s,ry){var c=Math.cos(ry),sn=Math.sin(ry);function P(a,b){return [x+a*c+b*sn,z-a*sn+b*c]}
  add(g,GEO.box,M.marble,x,y+0.08*s,z,0.3*s,0.16*s,0.4*s);var p=P(0,0.02);add(g,GEO.sphHi,M.stoneL,p[0],y+0.3*s,p[1],0.12*s,0.16*s,0.14*s);
  p=P(0,0.1);add(g,GEO.sphHi,M.stoneL,p[0],y+0.48*s,p[1],0.11*s,0.1*s,0.1*s);p=P(0,0.06);add(g,GEO.sphLow,M.stoneL,p[0],y+0.5*s,p[1],0.14*s,0.12*s,0.1*s);
  p=P(-0.06,0.14);add(g,GEO.cyl8,M.stoneL,p[0],y+0.22*s,p[1],0.03*s,0.18*s,0.03*s);p=P(0.06,0.14);add(g,GEO.cyl8,M.stoneL,p[0],y+0.22*s,p[1],0.03*s,0.18*s,0.03*s)}

/* —— 宗门大殿 · 重檐庑殿 —— */
BM.hall=function(g){
  var y0=0.5;xumi(g,3.9,3.6,0,y0,M.marble,M.stoneL);
  for(var st=0;st<5;st++){add(g,GEO.box,M.marble,-0.55,0.05+st*0.1,2.0-st*0.11,0.72,0.1,0.22);add(g,GEO.box,M.marble,0.55,0.05+st*0.1,2.0-st*0.11,0.72,0.1,0.22)}
  var ramp=add(g,GEO.box,M.stoneL,0,0.27,1.78,0.38,0.06,0.72);ramp.rotation.x=0.62;add(g,GEO.box,M.gold,0,0.3,1.78,0.08,0.02,0.6).rotation.x=0.62;
  balus(g,-1.9,1.75,-0.95,1.75,y0,0.2,M.marble);balus(g,0.95,1.75,1.9,1.75,y0,0.2,M.marble);balus(g,-1.9,-1.75,1.9,-1.75,y0,0.2,M.marble);
  balus(g,-1.9,-1.75,-1.9,1.75,y0,0.2,M.marble);balus(g,1.9,-1.75,1.9,1.75,y0,0.2,M.marble);
  // 主体
  var W=2.7,D=1.7,H=1.15,yb=y0;
  add(g,GEO.box,M.wall,0,yb+H/2,-0.06,W-0.1,H,D-0.25);
  add(g,GEO.box,M.stoneL,0,yb+0.04,0,W+0.5,0.08,D+0.5);
  var xs=[-1.55,-0.93,-0.31,0.31,0.93,1.55];
  xs.forEach(function(x){colR(g,x,D/2+0.18,yb,H,0.075);colR(g,x,-D/2-0.18,yb,H,0.075)});
  [-0.4,0.4].forEach(function(z){colR(g,-1.55,z,yb,H,0.075);colR(g,1.55,z,yb,H,0.075)});
  for(var i=0;i<5;i++){var cx=(xs[i]+xs[i+1])/2;lattice(g,cx,yb+H*0.48,D/2-0.12+0.001,0.56,H*0.92,0)}
  [-1,1].forEach(function(sg){lattice(g,sg*(W/2-0.05+0.002),yb+H*0.5,-0.06,0.7,H*0.7,sg*Math.PI/2)});
  beam(g,0,yb+H-0.06,D/2+0.18,3.3,0.12,0);beam(g,0,yb+H-0.06,-D/2-0.18,3.3,0.12,0);beam(g,1.55,yb+H-0.06,0,2.1,0.12,Math.PI/2);beam(g,-1.55,yb+H-0.06,0,2.1,0.12,Math.PI/2);
  add(g,GEO.box,M.lacq,0,yb+H+0.03,0,3.3,0.06,2.16);
  dougong(g,3.2,2.06,yb+H+0.08,1);
  roof(g,3.55,2.6,0.42,M.tile,yb+H+0.2);
  // 上层
  var y2=yb+H+0.48,W2=2.0,D2=1.1,H2=0.5;
  add(g,GEO.box,M.wall,0,y2+H2/2,0,W2,H2,D2);
  [-1,-0.33,0.33,1].forEach(function(f){colR(g,f*W2/2,D2/2+0.03,y2,H2,0.05);colR(g,f*W2/2,-D2/2-0.03,y2,H2,0.05)});
  [-0.66,0,0.66].forEach(function(x){lattice(g,x,y2+H2*0.5,D2/2+0.004,0.5,H2*0.8,0)});
  beam(g,0,y2+H2-0.04,D2/2+0.04,W2+0.1,0.08,0);beam(g,0,y2+H2-0.04,-D2/2-0.04,W2+0.1,0.08,0);
  dougong(g,W2+0.1,D2+0.12,y2+H2+0.02,0.85);
  roof(g,2.75,1.9,0.82,M.tile,y2+H2+0.12);
  plaque(g,'宗门大殿',0,y2+H2*0.55,D2/2+0.06,0.9,0.28);
  hangLantern(g,-1.24,yb+H-0.26,D/2+0.2,1.1);hangLantern(g,1.24,yb+H-0.26,D/2+0.2,1.1);hangLantern(g,-0.62,yb+H-0.26,D/2+0.2,0.9);hangLantern(g,0.62,yb+H-0.26,D/2+0.2,0.9);
  ding(g,0,y0,1.25,1.1);lion(g,-0.95,y0,1.45,0.8,0);lion(g,0.95,y0,1.45,0.8,0);
  [[-1.65,1.55],[1.65,1.55]].forEach(function(q){stoneLamp(g,q[0],y0,q[1],0.8)});
  [[-1.85,1.95],[1.85,1.95]].forEach(function(q){add(g,GEO.cyl8,M.woodD,q[0],1.0,q[1],0.022,2.0,0.022);var f=add(g,GEO.box,M.lacq,q[0]+(q[0]<0?0.12:-0.12),1.62,q[1],0.22,0.7,0.012);add(g,GEO.box,M.gold,q[0]+(q[0]<0?0.12:-0.12),1.98,q[1],0.26,0.035,0.02);add(g,GEO.sphLow,M.gold,q[0],2.03,q[1],0.045)});
};
/* —— 藏经阁 · 三重檐楼阁 —— */
BM.library=function(g){
  xumi(g,1.86,1.86,0,0.24,M.marble,M.stoneL);add(g,GEO.box,M.marble,0,0.08,1.02,0.5,0.12,0.24);add(g,GEO.box,M.marble,0,0.16,0.9,0.5,0.1,0.2);
  var tiers=[[1.3,0.64,1.78,0.42],[1.0,0.48,1.42,0.36],[0.74,0.4,1.12,0.5]],y=0.24;
  tiers.forEach(function(t,i){var w=t[0],h=t[1];
    add(g,GEO.box,M.wall,0,y+h/2,0,w,h,w);
    [[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[0,1],[-1,0],[1,0]].forEach(function(c){if(i>0&&(c[0]===0||c[1]===0))return;colR(g,c[0]*(w/2+0.02),c[1]*(w/2+0.02),y,h,0.035)});
    [0,Math.PI/2,Math.PI,-Math.PI/2].forEach(function(r){var cx=Math.sin(r)*(w/2+0.004),cz=Math.cos(r)*(w/2+0.004);lattice(g,cx,y+h*0.48,cz,w*0.42,h*0.78,r)});
    beam(g,0,y+h-0.03,w/2+0.03,w+0.1,0.06,0);beam(g,0,y+h-0.03,-w/2-0.03,w+0.1,0.06,0);beam(g,w/2+0.03,y+h-0.03,0,w+0.1,0.06,Math.PI/2);beam(g,-w/2-0.03,y+h-0.03,0,w+0.1,0.06,Math.PI/2);
    dougong(g,w+0.06,w+0.06,y+h+0.01,0.7);
    roof(g,t[2],t[2],t[3],i===2?M.roofGold:M.tileBlue,y+h+0.09);
    y+=h+0.09+t[3]*0.42;
    if(i<2){add(g,GEO.box,M.woodD,0,y-0.02,0,tiers[i+1][0]+0.4,0.04,tiers[i+1][0]+0.4);var bw=(tiers[i+1][0]+0.36)/2;balus(g,-bw,bw,bw,bw,y,0.1,M.lacq);balus(g,-bw,-bw,bw,-bw,y,0.1,M.lacq);balus(g,-bw,-bw,-bw,bw,y,0.1,M.lacq);balus(g,bw,-bw,bw,bw,y,0.1,M.lacq)}});
  plaque(g,'藏经阁',0,0.24+0.64*0.86,0.67,0.56,0.15);
  hangLantern(g,-0.66,0.24+0.42,0.7,0.8);hangLantern(g,0.66,0.24+0.42,0.7,0.8);
};
/* —— 灵纹长廊（新）—— */
B.corridor={s:1,name:'灵纹长廊',icon:'⛩️',cost:{stone:120,wood:80},lvl:2,prod:{qi:0.6},qicap:60,boost:0.05,desc:'朱柱回廊，灵纹流转。灵气 +0.6/秒，全宗修炼速度 +5%（可叠加）。'};
BM.corridor=function(g){
  add(g,GEO.box,M.marble,0,0.06,0,1.94,0.12,0.9);add(g,GEO.box,M.stoneL,0,0.13,0,1.98,0.03,0.94);
  [-0.88,-0.44,0,0.44,0.88].forEach(function(x){colR(g,x,0.34,0.14,0.82,0.035);colR(g,x,-0.34,0.14,0.82,0.035)});
  balus(g,-0.92,-0.36,0.92,-0.36,0.14,0.12,M.lacq);
  for(var i=0;i<4;i++){var x=-0.66+i*0.44;add(g,GEO.box,M.woodD,x,0.32,0.34,0.4,0.04,0.05);add(g,GEO.box,M.wood,x,0.3,0.25,0.4,0.03,0.16)}
  beam(g,0,0.92,0.36,1.94,0.07,0);beam(g,0,0.92,-0.36,1.94,0.07,0);
  var gv=add(g,GEO.box,M.vein,0,0.135,0,1.7,0.012,0.04);
  roof(g,2.15,0.98,0.34,M.tileGreen,1.0);
  [-0.66,0,0.66].forEach(function(x){hangLantern(g,x,0.78,0,0.7)});
  for(var k=0;k<6;k++){var cx=-0.8+k*0.32,c=add(g,GEO.oct,M.crystal,cx,0.2,0.47,0.03,0.07,0.03)}
};
/* —— 天衍台：以几何灵脉与动态光源表现宗门共鸣 —— */
BM.resonance=function(g){
  add(g,GEO.cyl8,M.marble,0,0.08,0,0.78,0.16,0.78);add(g,GEO.cyl8,M.lacq,0,0.18,0,0.62,0.06,0.62);
  for(var i=0;i<4;i++){var a=i*Math.PI/2+Math.PI/4,x=Math.cos(a)*0.54,z=Math.sin(a)*0.54;
    add(g,GEO.cyl8,M.gold,x,0.72,z,0.055,1.12,0.055);add(g,GEO.sphLow,M.gold,x,1.3,z,0.105,0.105,0.105);
    var rune=add(g,GEO.tor,M.vein,x*0.94,0.38,z*0.94,0.22,0.035,0.22);rune.rotation.x=Math.PI/2}
  var ring=mk(g,GEO.tor,M.glow,0,1.08,0,0.66,0.06,0.66);ring.rotation.x=Math.PI/2;ring.userData.resRing=1;ring.castShadow=false;
  var core=mk(g,GEO.oct,M.crystal,0,0.92,0,0.24,0.38,0.24);core.rotation.set(0.2,0.4,0.15);core.castShadow=false;
  var halo=mk(g,GEO.tor,M.vein,0,0.92,0,0.38,0.025,0.38);halo.rotation.x=Math.PI/2;halo.castShadow=false;
  animated.push({o:ring,y:1.08,sp:0.9,ph:0.4,bob:0.05});animated.push({o:core,y:0.92,sp:-0.7,ph:0.9,bob:0.08});
  var light=new THREE.PointLight(0x8fefff,1.1,5.5,2);light.position.set(0,1.0,0);g.add(light);
};

/* —— 灵晶簇（新，可点击聚气）—— */
B.crystal={s:1,name:'灵晶簇',icon:'🔮',cost:{stone:90,wood:20},lvl:1,prod:{qi:0.3},qicap:80,desc:'切面灵晶自地脉生长。灵气 +0.3/秒；轻触晶簇可立即聚气（30 秒冷却）。'};
BM.crystal=function(g){
  var r=mulberry32(91);add(g,GEO.cyl,M.rockD,0,0.05,0,0.62,0.1,0.62);
  for(var i=0;i<9;i++){var a=r()*6.28,d=i?0.2+r()*0.32:0,s=i?0.08+r()*0.08:0.17,h=i?s*2.6+r()*0.3:0.95;
    var c=add(g,GEO.oct,M.crystal,Math.cos(a)*d,h*0.45,Math.sin(a)*d,s,h*0.55,s);c.rotation.set((r()-0.5)*0.5+(i?Math.cos(a)*0.35:0),r()*3,(r()-0.5)*0.5-(i?Math.sin(a)*0.35:0))}
  for(var k=0;k<6;k++){var a2=k*1.047+0.3;add(g,SCAN.rocks.length?SCAN.rocks[k%SCAN.rocks.length].geo:GEO.dode,SCAN.rocks.length?M.scan:M.rock,Math.cos(a2)*0.56,0.06,Math.sin(a2)*0.56,0.16,0.12,0.16).rotation.y=a2}
  var core=mk(g,GEO.oct,M.glow,0,0.5,0,0.22,0.5,0.22);core.castShadow=false;animated.push({o:core,y:0.5,sp:0.9,ph:0.3,bob:0.04});
  var rg=mk(g,GEO.tor,M.glow,0,0.5,0,0.42);rg.rotation.x=Math.PI/2;rg.castShadow=false;rg.userData.cring=1;
};
ORDER.splice(ORDER.indexOf('tree')+1,0,'crystal');ORDER.splice(ORDER.indexOf('pond')+1,0,'corridor');

/* —— 灵树重做 —— */
BM.tree=function(g){
  var r=mulberry32(33);
  add(g,GEO.cyl8,M.bark,0,0.32,0,0.08,0.64,0.1);
  var br=[[0.5,0.28,1.0],[-0.55,0.3,1.1],[0.15,-0.5,0.95],[-0.1,0.55,1.15]];
  br.forEach(function(b){var l=add(g,GEO.cyl8,M.bark,b[0]*0.28,0.78,b[1]*0.28,0.035,0.5,0.045);l.rotation.set(b[1]*0.9,0,-b[0]*0.9)});
  for(var i=0;i<22;i++){var a=r()*6.28,rr=0.15+r()*0.48,y=0.9+r()*0.55-rr*0.25,s=0.13+r()*0.13;
    add(g,GEO.ico,r()<0.5?M.leafPink:M.leafPink2,Math.cos(a)*rr,y,Math.sin(a)*rr,s,s*0.8,s)}
  for(i=0;i<14;i++){var a3=r()*6.28,d3=0.2+r()*0.55;add(g,GEO.sphLow,M.leafPink2,Math.cos(a3)*d3,0.02,Math.sin(a3)*d3,0.025+r()*0.02,0.008,0.025+r()*0.02)}
  add(g,GEO.dode,M.rock,0.45,0.06,0.5,0.12,0.08,0.12);
};

/* —— 弟子：平滑长袍 + 交领 + 广袖 + 发髻 —— */
var ROBE_GEO=(function(){var p=[[0.0,0],[0.17,0],[0.165,0.04],[0.13,0.2],[0.095,0.36],[0.088,0.4],[0.1,0.48],[0.105,0.53],[0.07,0.585],[0.035,0.6],[0,0.6]].map(function(v){return new THREE.Vector2(v[0],v[1])});
  var g=new THREE.LatheGeometry(p,22);g.computeVertexNormals();return g})();
var SLEEVE_GEO=(function(){var g=new THREE.CylinderGeometry(0.03,0.07,0.28,12,1,true);g.translate(0,-0.14,0);return g})();
function buildDiscipleMesh(d){
  var g=d.mesh;while(g.children.length)g.remove(g.children[0]);
  beginParts();
  var rc=new THREE.Color(REALM_COL[d.realm]),robe=lam(rc.getHex(),{roughness:0.85}),inner=M.silk,rootc=lam(new THREE.Color(ROOTS[rootOf(d)].col).getHex(),{roughness:0.8});
  var hairLong=Math.floor(d.seed*10)%2===0;
  add(g,ROBE_GEO,robe,0,0,0);
  add(g,GEO.cylHi,inner,0,0.012,0,0.168,0.024,0.168);
  add(g,GEO.cylHi,rootc,0,0.38,0,0.094,0.035,0.094);
  var sash=add(g,GEO.box,rootc,0.03,0.29,0.09,0.025,0.16,0.008);sash.rotation.z=0.08;
  [-1,1].forEach(function(sg){var c=add(g,GEO.box,inner,sg*0.026,0.505,0.085,0.022,0.12,0.012);c.rotation.z=sg*0.62;c.rotation.x=-0.18});
  [-1,1].forEach(function(sg){var s=add(g,SLEEVE_GEO,robe,sg*0.105,0.52,0.0);s.rotation.z=sg*0.28;s.rotation.x=-0.25;
    add(g,GEO.sphHi,M.skin,sg*0.155,0.27,0.045,0.026)});
  add(g,GEO.cylHi,M.skin,0,0.615,0,0.03,0.05,0.03);
  add(g,GEO.sphHi,M.skin,0,0.69,0.004,0.078,0.088,0.078);
  add(g,GEO.sphHi,M.hair,0,0.712,-0.012,0.083,0.084,0.083);
  add(g,GEO.box,M.skin,0,0.672,0.056,0.1,0.07,0.05);
  [-1,1].forEach(function(sg){add(g,GEO.sphHi,M.dark,sg*0.028,0.684,0.075,0.011,0.014,0.006);add(g,GEO.box,M.hair,sg*0.03,0.705,0.074,0.026,0.005,0.004)});
  add(g,GEO.sphHi,M.hair,0,0.79,-0.02,0.042,0.045,0.042);add(g,GEO.cylHi,M.gold,0,0.79,-0.02,0.012,0.13,0.012).rotation.z=Math.PI/2;
  if(d.realm>=1)add(g,GEO.cylHi,M.gold,0,0.765,-0.02,0.046,0.012,0.046);
  if(hairLong){var hl=add(g,GEO.box,M.hair,0,0.56,-0.07,0.1,0.26,0.03);hl.rotation.x=0.12}
  [-1,1].forEach(function(sg){var rb=add(g,GEO.box,rootc,sg*0.025,0.72,-0.07,0.014,0.14,0.004);rb.rotation.z=sg*0.25;rb.rotation.x=0.35});
  if(d.realm>=2){var sw=add(g,GEO.box,M.iron,0.02,0.45,-0.11,0.018,0.5,0.012);sw.rotation.z=0.55;add(g,GEO.box,M.gold,0.12,0.62,-0.11,0.06,0.016,0.02).rotation.z=0.55}
  /* v6.9 真传弟子：披风与高冠，远看也能分辨 */
  if((d.rank|0)>=3){var cp=add(g,GEO.box,robe,0,0.36,-0.1,0.17,0.4,0.012);cp.rotation.x=0.12;add(g,GEO.cylHi,M.gold,0,0.83,-0.02,0.028,0.07,0.028)}
  finishParts(g);
  g.children.forEach(function(c){if(c.material===MAT_PLAIN)c.material=MAT_CHAR});
  g.userData.aura=null;if(d.realm>=3){var a=mk(g,GEO.tor,M.glow,0,0.05,0,0.3);a.rotation.x=Math.PI/2;a.castShadow=false;g.userData.aura=a}
}

/* —— 地表：平滑草坡替代方格 —— */
function topH(def,x,z){return 0.045+0.03*Math.sin(x*0.45+def.seed)*Math.cos(z*0.38+def.seed*1.3)+0.02*(vnoise(x*0.6+def.seed,1.3,z*0.6)-0.5)}
function buildTop(def){
  var Rw=def.Rw,seed=def.seed,NS=144,NR=30,P=[],C=[],U=[],I=[],idx=0;
  function rimR(a){var ca=Math.cos(a),sa=Math.sin(a),n=fbm(ca*1.9+seed,-0.45*0.2+seed*0.37,sa*1.9+seed*0.71);return Rw*(1+(n-0.5)*0.05)}
  P.push(0,topH(def,0,0),0);U.push(0,0);C.push(0.42,0.72,0.3);idx=1;
  for(var ir=1;ir<=NR;ir++){var f=ir/NR;
    for(var is=0;is<NS;is++){var a=is/NS*Math.PI*2,R=rimR(a),rr=R*f,x=Math.cos(a)*rr,z=Math.sin(a)*rr,edge=R-rr;
      var y=topH(def,x,z),fall=clamp(1-edge/1.1,0,1);y=lerp(y,-0.44,Math.pow(fall,1.8));
      P.push(x,y,z);U.push(x*0.22,z*0.22);
      var n=vnoise(x*0.18+seed,2.1,z*0.18),n2=vnoise(x*0.9,5.3,z*0.9+seed),gq=0.82+n*0.22+(n2-0.5)*0.08-fall*0.18;
      var dry=clamp((vnoise(x*0.12+seed*2,7.1,z*0.12)-0.62)*3,0,1);
      _c.setRGB(lerp(0.40,0.52,dry)*gq,lerp(0.72,0.62,dry)*gq,lerp(0.30,0.30,dry)*gq);C.push(_c.r,_c.g,_c.b)}}
  for(is=0;is<NS;is++){I.push(0,1+(is+1)%NS,1+is)}
  for(ir=1;ir<NR;ir++)for(is=0;is<NS;is++){var a0=1+(ir-1)*NS+is,a1=1+(ir-1)*NS+(is+1)%NS,b0=1+ir*NS+is,b1=1+ir*NS+(is+1)%NS;I.push(a0,a1,b1,a0,b1,b0)}
  var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(C,3));geo.setIndex(I);geo.computeVertexNormals();
  var m=new THREE.Mesh(geo,TOP_MAT);m.receiveShadow=true;return m}
var TOP_MAT=lam(0xffffff,{map:texGrass,vertexColors:true,normalMap:tGrassN,roughness:0.95});TOP_MAT.flatShading=false;
/* —— 草丛：交叉弯叶 —— */
var TUFT_GEO=(function(){var P=[],N=[],nb=6;for(var b=0;b<nb;b++){var a=b/nb*Math.PI*2+b*0.7,lean=0.25+((b*37)%10)/30,h=0.75+((b*53)%10)/22,w=0.05,seg=4,ca=Math.cos(a),sa=Math.sin(a);
  for(var s=0;s<seg;s++){var t0=s/seg,t1=(s+1)/seg,w0=w*(1-t0),w1=w*(1-t1),y0=h*t0*0.3,y1=h*t1*0.3,o0=lean*t0*t0*0.12,o1=lean*t1*t1*0.12;
    var A=[ca*o0-sa*w0,y0,sa*o0+ca*w0],B=[ca*o0+sa*w0,y0,sa*o0-ca*w0],C=[ca*o1+sa*w1,y1,sa*o1-ca*w1],D=[ca*o1-sa*w1,y1,sa*o1+ca*w1];
    [A,B,C,A,C,D].forEach(function(p){P.push(p[0],p[1],p[2]);N.push(ca*0.4,0.9,sa*0.4)})}}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.translate(0,-0.12,0);return g})();
M.tuft.side=THREE.DoubleSide;

function makeBuilding(b){
  var d=B[b.type],g=new THREE.Group();
  g.userData.bid=b.id;beginParts();
  BM[b.type](g);
  ornament(g,d,b);
  var w=d.s*T;
  for(var i=0;i<b.lvl;i++)add(g,GEO.sphLow,M.orb,-w/2+0.22+i*0.26,0.22,d.s===2?1.95:0.9,0.07);
  finishParts(g);ornamentGlow(g,d,b);mergeStatic(g);
  var t=tiles.get(tkey(b.x,b.z));var isl=ISLANDS[t.isl];
  g.position.set((b.x-isl.cx)*T+w/2,t.h,(b.z-isl.cz)*T+w/2);
  if(b.rot)g.rotation.y=b.rot*Math.PI/2;
  isl.group.add(g);b.mesh=g;lodTag(g,w);return g}
/* v6.9.3 任务 0-1：同一建筑里共用同一不透明材质、没有动画、没有子节点的零散网格（贴图木板、石块、牌匾底板、等级宝珠）合成一个网格。
   画面不变，大殿 / 藏经阁各少约 20 次绘制。 */
function mergeStatic(g){var an=new Set();animated.forEach(function(a){an.add(a.o)});var by={};
  g.children.forEach(function(c){if(!c.isMesh||c.isInstancedMesh||c.isSkinnedMesh||c.children.length||c.userData.part||Object.keys(c.userData).length||an.has(c))return;
    var m=c.material;if(!m||Array.isArray(m)||m.transparent||!c.geometry||!c.geometry.attributes.normal||!c.geometry.attributes.uv||c.geometry.morphAttributes&&Object.keys(c.geometry.morphAttributes).length)return;
    (by[m.uuid]=by[m.uuid]||[]).push(c)});
  for(var k in by){var L=by[k];if(L.length<2)continue;var P=[],N=[],U=[],cs=false,rs=false;
    L.forEach(function(c){c.updateMatrix();var geo=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();geo.applyMatrix4(c.matrix);
      var pa=geo.attributes.position.array,na=geo.attributes.normal.array,ua=geo.attributes.uv.array;for(var i=0;i<pa.length;i++){P.push(pa[i]);N.push(na[i])}for(var j=0;j<ua.length;j++)U.push(ua[j]);
      geo.dispose();cs=cs||c.castShadow;rs=rs||c.receiveShadow;g.remove(c)});
    var mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));mg.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));mg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
    var mm=new THREE.Mesh(mg,L[0].material);mm.castShadow=cs;mm.receiveShadow=rs;mm.userData.part='plainTex';g.add(mm)}}
/* v6.9.3 任务 0-1 远处建筑分级：离镜头注视点较远的建筑隐藏小零件（灯、金饰、幡旗、灵纹、牌匾等），主体不投影。
   只隐藏自己藏起来的对象（userData.lodHid），不干扰其他代码对 visible 的控制。 */
var LOD_PART={emis:1,glow:1,brass:1,fern:1},_lodV=new THREE.Vector3(),lodT=0,LOD_OFF=false;
function lodTag(g,w){var det=[],body=[];g.children.forEach(function(c){var p=c.userData.part;
    if(p==='plain'||p==='roof'||p==='scan'||p==='plainTex'){body.push(c);return}
    if(LOD_PART[p]||c.isSprite){det.push(c);return}
    if(c.isMesh&&c.geometry){c.geometry.boundingSphere||c.geometry.computeBoundingSphere();var r=c.geometry.boundingSphere.radius*Math.max(c.scale.x,c.scale.y,c.scale.z);if(r<Math.max(0.3,w*0.18))det.push(c);else body.push(c)}});
  g.userData.lod={det:det,body:body,far:false}}
function lodApply(g,far){var L=g.userData.lod;if(!L||L.far===far)return;L.far=far;
  L.det.forEach(function(c){if(far){if(c.visible){c.visible=false;c.userData.lodHid=1}}else if(c.userData.lodHid){c.visible=true;c.userData.lodHid=0}});
  L.body.forEach(function(c){if(far){c.userData.cs0=c.castShadow;c.castShadow=false}else if(c.userData.cs0!==undefined){c.castShadow=c.userData.cs0}})}
function lodRadius(){return 34}
function lodUpdate(force){var R=lodRadius(),R2=R*R;S.buildings.forEach(function(b){if(!b.mesh)return;b.mesh.getWorldPosition(_lodV);var dx=_lodV.x-cam.tx,dz=_lodV.z-cam.tz;lodApply(b.mesh,!LOD_OFF&&dx*dx+dz*dz>R2)})}
/* v6.9 等级装饰：2 级起脊兽与檐灯，3 级起幡旗，4 级起地面灵纹，5 级金顶宝珠。脊兽等仍走 beginParts/finishParts 合批，只有灵纹单独一次绘制 */
var ORN_SKIP={tree:1,lamp:1,pillar:1,pond:1,field:1,mist:1,rain:1,snow:1,storm:1,growth:1,insight:1,ward:1};
/* 合批前零件还在 PB 里，按零件位置与缩放估算外形边界（单位几何体 ±0.5） */
function partsBounds(g){var bb=new THREE.Box3().setFromObject(g);if(PB)for(var k in PB)PB[k].forEach(function(o){var h=Math.max(o.sx,o.sy,o.sz)*0.5;
  bb.expandByPoint(_pv.set(o.x-h,o.y-o.sy*0.5,o.z-h));bb.expandByPoint(_pv.set(o.x+h,o.y+o.sy*0.5,o.z+h))});return bb}
function ornament(g,d,b){if(b.lvl<2||ORN_SKIP[b.type])return;var bb=partsBounds(g);if(bb.isEmpty())return;
  var w=d.s*T,top=Math.max(0.3,bb.max.y),hx=Math.min(Math.abs(bb.max.x),w/2)*0.8,hz=Math.min(Math.abs(bb.max.z),w/2)*0.8;
  [-1,1].forEach(function(s){add(g,GEO.box,M.gold,s*hx*0.7,top+0.03,0,0.05,0.08,0.05)});
  [-1,1].forEach(function(s){add(g,GEO.sphLow,M.lampOn,s*hx,top*0.62,hz,0.05)});
  if(b.lvl>=3)[-1,1].forEach(function(s){add(g,GEO.cyl,M.woodD,s*hx,(top+0.4)/2,-hz,0.015,top+0.4,0.015);add(g,GEO.box,M.roofRed,s*(hx+0.07),top*0.85,-hz,0.12,0.24,0.01)});
  if(b.lvl>=5)add(g,GEO.sphLow,M.gold,0,top+0.14,0,0.07)}
function ornamentGlow(g,d,b){if(b.lvl<4||ORN_SKIP[b.type])return;var r=mk(g,GEO.tor,M.glow,0,0.04,0,d.s*T*0.48);r.rotation.x=Math.PI/2;r.castShadow=false;r.receiveShadow=false}
function removeBuildingMesh(b){if(b.mesh){b.mesh.parent.remove(b.mesh);b.mesh=null}}

/* ================= 经营逻辑 ================= */
var tool=null,selId=null,hoverTile=null;
function canPay(c){if(!c)return true;for(var k in c)if(S.res[k]<c[k])return false;return true}
function pay(c){for(var k in c)S.res[k]-=c[k]}
/* v6.3：统一提示队列。一次只显示一条，位置自动避开底部栏/面板，可带「撤销」等操作按钮 */
var TQ=[],tCur=null,tTimer=0;
function toast(msg,opt){try{XF.onToast(msg)}catch(e){}opt=opt||{};if(undoOffer&&!opt.action){undoOffer=false;opt={action:undo,label:'↩ 撤销'}}
  if(tCur&&tCur.msg===msg&&!opt.action){clearTimeout(tTimer);tTimer=setTimeout(toastNext,tDur(tCur));return}
  for(var i=0;i<TQ.length;i++)if(TQ[i].msg===msg)return;
  var it={msg:msg,action:opt.action||null,label:opt.label||'',dur:opt.dur||0};
  if(opt.action||opt.now){TQ.unshift(it);if(tCur&&!tCur.action){clearTimeout(tTimer);toastNext();return}}else{TQ.push(it);if(TQ.length>4)TQ.splice(TQ[0].action?1:0,1)}
  if(!tCur)toastNext()}
function tDur(it){return it.dur||(it.action?4200:Math.min(4200,1700+it.msg.length*45))}
function toastPos(){var el=document.getElementById('toast');if(!el)return;var H=window.innerHeight,top=H;
  /* v6.4：大地图抽屉打开时提示改到顶部信息条下方 */
  var ao=document.getElementById('aiov');if(ao&&ao.classList.contains('open')){var ar=ao.getBoundingClientRect();el.style.bottom='auto';el.style.top=(Math.max(ar.top,0)+58)+'px';return}
  var ws=document.getElementById('wsheet');if(ws&&ws.classList.contains('open')&&document.body.classList.contains('world')&&!document.body.classList.contains('land')){var wt=document.getElementById('wtop');el.style.bottom='auto';el.style.top=((wt?wt.getBoundingClientRect().bottom:60)+8)+'px';return}
  el.style.top='auto';el.style.left='50%';
  var W=window.innerWidth,info=null;
  ['bar','islands','info','pbar','dfBar','side','whud','wsheet','goal'].forEach(function(id){var e=document.getElementById(id);if(!e)return;var cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return;var r=e.getBoundingClientRect();if(r.height<4||r.bottom<H*0.5)return;
    /* v6.9.1：横屏时建筑面板贴右侧，只占右半边：提示改放到左半边，避免盖住面板文字（截图 perf_landscape_sect_dev） */
    if(id==='info'&&r.left>W*0.35){info=r;return}top=Math.min(top,r.top)});
  var th=el.offsetHeight||40,tb=document.getElementById('top'),hud=tb?tb.getBoundingClientRect().bottom:60;var gl=document.getElementById('goal');if(gl&&gl.offsetHeight&&getComputedStyle(gl).display!=='none'){var gr=gl.getBoundingClientRect();if(gr.bottom<H*0.5)hud=Math.max(hud,gr.bottom)}
  if(info){el.style.left=Math.max(th,info.left/2)+'px'}
  if(top-th-10<hud+8){el.style.bottom='auto';el.style.top=(hud+8)+'px';return}
  el.style.bottom=Math.max(12,H-top+10)+'px'}
function toastNext(){var el=document.getElementById('toast');tCur=TQ.shift()||null;if(!el)return;
  if(!tCur){el.style.opacity=0;el.style.pointerEvents='none';return}
  el.innerHTML='';var sp=document.createElement('span');sp.textContent=tCur.msg;el.appendChild(sp);
  if(tCur.action){var b=document.createElement('button');b.className='tact';b.textContent=tCur.label||'撤销';var act=tCur.action;
    b.onclick=function(e){e.stopPropagation();clearTimeout(tTimer);tCur=null;el.style.opacity=0;el.style.pointerEvents='none';act();setTimeout(toastNext,120)};el.appendChild(b);el.style.pointerEvents='auto'}
  else el.style.pointerEvents='none';
  toastPos();el.style.opacity=1;clearTimeout(tTimer);clearInterval(toastPos._iv);toastPos._iv=setInterval(function(){if(+el.style.opacity>0)toastPos();else clearInterval(toastPos._iv)},300);tTimer=setTimeout(function(){el.style.opacity=0;el.style.pointerEvents='none';tTimer=setTimeout(toastNext,260)},tDur(tCur))}
function unlocked(type){return B[type].lvl<=S.level}
function capOf(){
  var c=SECT[S.level].cap;
  S.buildings.forEach(function(b){if(b.type==='dorm')c+=4+2*(b.lvl-1)});
  return c}
function recruitCost(){return Math.round((20+5*S.disciples.length)*SC.recruitMul())}
function footprintOK(x,z,s,isl,self){
  for(var i=0;i<s;i++)for(var j=0;j<s;j++){var t=tiles.get(tkey(x+i,z+j));if(!t||t.isl!==isl||(t.b!==null&&(self==null||t.b!==self)))return false}
  return true}
function place(type,x,z,free,rot){
  var d=B[type],t0=tiles.get(tkey(x,z));if(!t0)return false;
  if(!free){
    if(!unlocked(type)){toast('需要宗门 '+d.lvl+' 级');return false}
    if(!S.owned[t0.isl]){toast('该浮岛尚未购入');return false}
    if(!footprintOK(x,z,d.s,t0.isl)){toast('此处无法建造');return false}
    if(!canPay(d.cost)){toast('资源不足：需要 '+costText(d.cost));return false}
    if(d.unique&&S.buildings.some(function(b){return b.type===type})){toast(d.name+'只能建造一座');return false}
    pay(d.cost);S.stats.built++;
  }
  var b={id:S.nextId++,type:type,x:x,z:z,lvl:1,rot:rot|0};
  for(var i=0;i<d.s;i++)for(var j=0;j<d.s;j++){var tt=tiles.get(tkey(x+i,z+j));tt.b=b.id;setDeco(tt,false)}
  S.buildings.push(b);makeBuilding(b);return b}
function demolish(b){
  var d=B[b.type];if(b.type==='hall'){toast('宗门大殿不可拆除');return}
  if(b.type==='mystic'&&S.exp){toast('探索队归来后才能拆除');return}
  var _dp=b.mesh?b.mesh.getWorldPosition(new THREE.Vector3()):null;removeBuildingMesh(b);XF.onDemo(_dp);
  for(var i=0;i<d.s;i++)for(var j=0;j<d.s;j++){var t=tiles.get(tkey(b.x+i,b.z+j));if(t){t.b=null;setDeco(t,true)}}
  S.buildings=S.buildings.filter(function(x){return x.id!==b.id});
  var refund={};if(d.cost)for(var k in d.cost){refund[k]=Math.floor(d.cost[k]*0.5);S.res[k]+=refund[k]}
  pushUndo({k:'demolish',type:b.type,x:b.x,z:b.z,lvl:b.lvl,rot:b.rot||0,refund:refund});
  if(selId===b.id)select(null);
  toast('已拆除'+d.name+'，返还部分材料');refreshAll()}
function upgrade(b){
  var d=B[b.type];if(b.lvl>=MAXLVL){toast('已达最高等级');return}
  var c=upCost(d,b.lvl);
  if(!canPay(c)){toast('升级需要 '+costText(c));return}
  pay(c);pushUndo({k:'upgrade',id:b.id,lvl:b.lvl,cost:c});b.lvl++;removeBuildingMesh(b);makeBuilding(b);XF.onUp(b);
  toast(d.name+' 升至 '+b.lvl+' 级');select(b.id);refreshAll()}
function moveBuilding(b,x,z,silent){
  var d=B[b.type],t0=tiles.get(tkey(b.x,b.z));if(!t0)return false;
  if(x===b.x&&z===b.z)return false;
  if(!footprintOK(x,z,d.s,t0.isl,b.id)){toast('目标位置被占用或越界');return false}
  for(var i=0;i<d.s;i++)for(var j=0;j<d.s;j++){var t=tiles.get(tkey(b.x+i,b.z+j));if(t){t.b=null;setDeco(t,true)}}
  for(var i2=0;i2<d.s;i2++)for(var j2=0;j2<d.s;j2++){var tt=tiles.get(tkey(x+i2,z+j2));tt.b=b.id;setDeco(tt,false)}
  b.x=x;b.z=z;removeBuildingMesh(b);makeBuilding(b);
  if(!silent){toast(d.name+' 已移位');refreshAll()}return true}
var undoStack=[];
var undoOffer=false;function pushUndo(u){undoStack.push(u);if(undoStack.length>12)undoStack.shift();var el=$('bUndo');if(el)el.disabled=false;var e2=$('bUndo2');if(e2)e2.disabled=false;undoOffer=true;setTimeout(function(){undoOffer=false},0)}
function undo(){
  var u=undoStack.pop(),el=$('bUndo');if(el)el.disabled=!undoStack.length;var e2=$('bUndo2');if(e2)e2.disabled=!undoStack.length;hap(12);
  if(!u){toast('没有可撤销的操作');return}
  if(u.k==='place'){var b=findB(u.id);if(b){var d=B[b.type];removeBuildingMesh(b);
      for(var i=0;i<d.s;i++)for(var j=0;j<d.s;j++){var t=tiles.get(tkey(b.x+i,b.z+j));if(t){t.b=null;setDeco(t,true)}}
      S.buildings=S.buildings.filter(function(x){return x.id!==b.id});if(d.cost)for(var k in d.cost)S.res[k]+=d.cost[k];if(selId===b.id)select(null)}
    toast('已撤销建造：'+u.name)}
  else if(u.k==='demolish'){var nb=place(u.type,u.x,u.z,true,u.rot||0);if(nb){nb.lvl=u.lvl;removeBuildingMesh(nb);makeBuilding(nb);for(var k2 in u.refund)S.res[k2]=Math.max(0,S.res[k2]-u.refund[k2]);select(nb.id)}
    toast('已撤销拆除：'+B[u.type].name)}
  else if(u.k==='move'){var b2=findB(u.id);if(b2){moveBuilding(b2,u.x,u.z,true);select(b2.id)}toast('已撤销移位')}
  else if(u.k==='upgrade'){var b3=findB(u.id);if(b3){b3.lvl=u.lvl;removeBuildingMesh(b3);makeBuilding(b3);for(var k3 in u.cost)S.res[k3]+=u.cost[k3];select(b3.id)}toast('已撤销升级')}
  refreshAll()}
function moveDisciple(d,islIdx,teleB){
  var isl=ISLANDS[islIdx],g=isl.group;if(d.mesh.parent!==g)g.add(d.mesh);
  var t=tiles.get(tkey(teleB.x,teleB.z));
  d.isl=islIdx;d.tx=0;d.tz=0;d.ty=t.h;
  d.mesh.position.set((t.x-isl.cx)*T+(Math.random()-0.5)*2.4,t.h,(t.z-isl.cz)*T+(Math.random()-0.5)*2.4);
  toast(d.name+' 经传送阵前往 '+isl.name)}
function teleportTo(def){
  camGoal=null;camVel.x=camVel.z=camVel.yaw=camVel.pitch=0;distGoal=null;
  if(viewMode==='follow')setView('god',true);
  cam.tx=def.cx*T;cam.tz=def.cz*T;
  var f=$('flash');if(f){f.style.transition='none';f.style.opacity=0.85;requestAnimationFrame(function(){f.style.transition='opacity .6s';f.style.opacity=0})}
  toast('已传送至 '+def.name)}
function findB(id){for(var i=0;i<S.buildings.length;i++)if(S.buildings[i].id===id)return S.buildings[i];return null}

function pickFreeTile(isl){
  var ts=ISLANDS[isl].tiles,t=null;
  for(var k=0;k<8;k++){t=ts[(Math.random()*ts.length)|0];if(t.b===null)break}
  return t}
/* v6.9 仓储上限（任务 0 的 200 日模拟：灵木/灵药、灵石、灵丹都会线性膨胀到数万）：
   超过上限后建筑产出暂停，已有库存不扣除；事件、大比、分舵等奖励不受限制。升级宗门扩容。 */
var CAPS={stone:function(){return 2000+2500*S.level},wood:function(){return 1000+1000*S.level},herb:function(){return 400+400*S.level},pill:function(){return 100+150*S.level}},capWarned={};
function herbCap(){return CAPS.herb()}
/* 坊市保留：平时 200；声望已够升下一级时，保留下一级所需灵石（与 pillReserve 同理） */
function mktKeep(){var nx=SECT[S.level+1];return Math.max(200,nx&&nx.cost&&S.rep>=nx.rep?nx.cost.stone:0)}
function resCap(k){return CAPS[k]?CAPS[k]():Infinity}
/* v6.9 升级储备（200 日模拟发现：自动突破把灵丹吃光，宗门卡在 2 级无法攒够升 3 级的 10 枚灵丹）：
   声望已够下一级时，突破只动用超出升级所需的灵丹 */
function pillReserve(){var nx=SECT[S.level+1];return nx&&nx.cost&&nx.cost.pill&&S.rep>=nx.rep?nx.cost.pill:0}
function capClamp(prev){for(var k in CAPS){var c=CAPS[k]();if(S.res[k]>c&&S.res[k]>prev[k]){S.res[k]=Math.max(prev[k],c);
  if(!capWarned[k]){capWarned[k]=1;toast({stone:'灵石',wood:'灵木',herb:'灵药',pill:'灵丹'}[k]+'仓库已满（上限 '+fmt(c)+'），产出暂停。升级宗门可扩容')}}else if(S.res[k]<c*0.9)capWarned[k]=0}}
function addDisciple(quiet){
  var d={realm:0,xp:0,job:'idle',isl:0,tx:0,tz:0,ty:0,wait:0,seed:Math.random()*10,mesh:null,secl:0,comp:0,bone:0,name:''};
  d.comp=Math.floor(d.seed*37)%31;d.bone=Math.floor(d.seed*53)%21;d.name=dname(d);
  var g=new THREE.Group();
  ISLANDS[0].group.add(g);d.mesh=g;buildDiscipleMesh(d);
  var t=pickFreeTile(0);
  g.position.set((t.x-ISLANDS[0].cx)*T,t.h,(t.z-ISLANDS[0].cz)*T);
  S.disciples.push(d);if(!quiet)toast('新弟子入门');return d}
function buildDiscipleMeshOld(d){
  var g=d.mesh;while(g.children.length)g.remove(g.children[0]);
  beginParts();
  var robe=lam(REALM_COL[d.realm],{roughness:0.9});
  add(g,GEO.robe,robe,0,0.24,0,0.17,0.46,0.17);
  add(g,GEO.cyl,M.white,0,0.3,0,0.105,0.05,0.105);
  add(g,GEO.cyl,robe,0,0.5,0,0.075,0.1,0.075);
  var a1=add(g,GEO.cyl,robe,0.11,0.4,0,0.035,0.24,0.035);a1.rotation.z=0.35;
  var a2=add(g,GEO.cyl,robe,-0.11,0.4,0,0.035,0.24,0.035);a2.rotation.z=-0.35;
  add(g,GEO.box,lam(new THREE.Color(ROOTS[rootOf(d)].col).getHex(),{roughness:0.85}),0,0.31,0,0.185,0.035,0.185);
  add(g,GEO.box,M.gold,0,0.77,-0.02,0.012,0.012,0.11);
  add(g,GEO.sphLow,M.dark,0.035,0.645,0.076,0.012);add(g,GEO.sphLow,M.dark,-0.035,0.645,0.076,0.012);
  add(g,GEO.box,M.white,0,0.5,0.062,0.1,0.07,0.03);
  add(g,GEO.sph,M.skin,0,0.63,0,0.085);
  add(g,GEO.sphLow,M.dark,0,0.67,-0.02,0.088,0.07,0.088);
  add(g,GEO.sphLow,M.dark,0,0.76,-0.02,0.04);
  if(d.realm>=2){var sw=add(g,GEO.box,M.iron,0,0.45,-0.1,0.02,0.5,0.02);sw.rotation.z=0.5}
  finishParts(g);
  if(d.realm>=3){var a=mk(g,GEO.tor,M.glow,0,0.05,0,0.3);a.rotation.x=Math.PI/2;a.castShadow=false}
}
function paintDisciple(d){buildDiscipleMesh(d)}
function updateDisciples(dt,time){
  for(var i=0;i<S.disciples.length;i++){var d=S.disciples[i],m=d.mesh,isl=ISLANDS[d.isl];
    if(d.away){if(m)m.visible=false;continue}
    if(!d.tx&&d.tz===0){var t=pickFreeTile(d.isl);d.tx=t.x;d.tz=t.z;d.ty=t.h;d.wait=1+Math.random()*4}
    var tx=(d.tx-isl.cx)*T,tz=(d.tz-isl.cz)*T,dx=tx-m.position.x,dz=tz-m.position.z,dist=Math.hypot(dx,dz);
    var fly=d.realm>=2,fy=fly?0.4+Math.sin(time*2+d.seed)*0.04:0;
    if(fly&&!d.sword){d.sword=new THREE.Mesh(GEO.box,M.sword);d.sword.scale.set(0.06,0.02,0.56);d.sword.position.y=0.03;d.sword.castShadow=false;m.add(d.sword)}
    if(dist<0.06){m.position.y=d.ty+fy;d.wait-=dt;if(d.wait<=0){d.tx=0;d.tz=0}
      /* v6.9 动作状态：修炼时静坐吐纳、缓缓转身；劳作时上下起伏 */
      if(d.job==='cult'){m.position.y+=Math.sin(time*1.3+d.seed)*0.012-0.02;m.rotation.y+=dt*0.12}else if(d.job==='work')m.position.y+=Math.abs(Math.sin(time*5+d.seed))*0.03}
    if(m.userData.aura)m.userData.aura.rotation.z+=dt*(d.job==='cult'?2.2:0.5);
    else{var sp=(fly?2.1:1.3)*dt,mv=Math.min(sp,dist);m.position.x+=dx/dist*mv;m.position.z+=dz/dist*mv;
      m.position.y=d.ty+(fly?fy:Math.abs(Math.sin(time*7+d.seed))*0.04);m.rotation.y=Math.atan2(dx,dz)}
  }}

function simTick(){
  if(S.exp){S.exp.t--;if(S.exp.t<=0)expDone()}
  var act=S.disciples.filter(function(d){return !d.away});var n=act.length,need=0,slots=0,boost=0;
  S.buildings.forEach(function(b){var d=B[b.type];
    if(d.prod&&d.workers)need+=d.workers;
    if(d.slots)slots+=d.slots+(b.lvl-1);
    if(d.boost)boost+=d.boost*mult(b.lvl)*SC.zoneMul(b)});
  var eff=need>0?Math.min(1,n/need):1;
  var rate={stone:0,wood:0,pill:0,qi:0.1*S.level,herb:0},use={wood:0,herb:0,stone:0},tr={wood:0,pill:0,qi:0},trUse=0,trM=0;
  var wk=S.disciples.filter(function(d){return !d.secl&&!d.away}),wi=0;
  S.buildings.forEach(function(b){var d=B[b.type],m=mult(b.lvl)*(d.workers?eff:1),prod=d.prod,us=d.use;
    if(b.type==='alchemy'){var rc=RECIPES[S.recipe|0];prod={pill:rc.pill,qi:rc.qi};us={herb:rc.herb,stone:rc.stone}}
    if(d.workers){var sm=0;for(var q=0;q<d.workers;q++){var dd=wk[wi++];if(dd)sm+=affinity(dd,d.root)*SC.workMul(dd)}m=mult(b.lvl)*sm/d.workers}m*=SC.bMul(b);
    if(d.trade){trM+=m;trUse+=d.trade.stone*m;tr.wood+=d.trade.wood*m;tr.pill+=d.trade.pill*m;tr.qi+=d.trade.qi*m}
    if(!prod)return;
    for(var k in prod)rate[k]+=prod[k]*m;if(us)for(var k2 in us)use[k2]+=us[k2]*m});
  var pb=1;S.buildings.forEach(function(b){var d=B[b.type];if(d.prodBoost)pb+=d.prodBoost*mult(b.lvl)});
  pb+=SC.pbBonus();if(pb>1){for(var k4 in rate)rate[k4]*=pb;for(var k5 in tr)tr[k5]*=pb}
  if(S.wx==='rain'){rate.qi*=1.5;tr.qi*=1.5}
  if(S.wx==='snow')boost+=0.2;boost+=SC.cultBonus();
  var ratio=1;for(var u in use)if(use[u]>0)ratio=Math.min(ratio,S.res[u]/use[u]);
  if(S.ascended){for(var k3 in rate)rate[k3]*=1.5}
  /* v6.9.2 数值（200 日模拟：种田流只有灵药没有灵石来源，坊市又把灵石换光，200 天停在 2 级）：
     ① 坊市保留 mktKeep() 灵石不动（声望够升级时保留升级所需），只用余量换货；
     ② 灵药 / 灵木堆到仓库 80% 以上时，坊市把溢出部分卖成灵石（每级每秒最多 0.6 灵药→1.2 灵石、0.5 灵木→0.6 灵石）。 */
  var trr=trUse>0?Math.min(1,Math.max(0,S.res.stone-mktKeep())/trUse):0,sellH=0,sellW=0;
  if(trM>0){sellH=Math.min(0.6*trM,Math.max(0,S.res.herb-0.8*resCap('herb')));sellW=Math.min(0.5*trM,Math.max(0,S.res.wood-0.8*resCap('wood')));
    S.res.herb-=sellH;S.res.wood-=sellW;rate.stone+=sellH*2+sellW*1.2;S.stats.sold=(S.stats.sold||0)+sellH+sellW}
  var _prev={stone:S.res.stone,wood:S.res.wood,herb:S.res.herb,pill:S.res.pill};
  S.res.wood=Math.max(0,S.res.wood+(rate.wood-use.wood*ratio+tr.wood*trr));
  S.res.stone=Math.max(0,S.res.stone+rate.stone-trUse*trr);S.res.qi+=rate.qi+tr.qi*trr;S.res.pill+=rate.pill*ratio+tr.pill*trr;var qc=qiCap();if(S.res.qi>qc)S.res.qi=qc;
  S.res.herb=Math.max(0,S.res.herb+(rate.herb-use.herb*ratio));capClamp(_prev);rate.herbNet=rate.herb-use.herb*ratio;
  rate.woodNet=rate.wood-use.wood*ratio+tr.wood*trr;rate.stoneNet=rate.stone-trUse*trr;
  S.rates=rate;S.eff=eff;S.need=need;S.slots=slots;S.ratio=ratio;
  var work=Math.min(n,need),cult=Math.min(n-work,slots);
  var bb=brkBonus();
  for(var i=0;i<n;i++){var d2=act[i];
    if(d2.secl>0){d2.secl--;d2.job='secl';continue}
    var job=i<work?'work':(i<work+cult?'cult':'idle');
    if(d2.job!==job)d2.job=job;
    if(job==='cult'){
      if(d2.realm>=REALMS.length-1)continue;
      d2.xp+=1*(1+boost)*(1+d2.comp/100)*XF.tideMul*SC.rankMul(d2);
      if(d2.xp>=XP_NEED[d2.realm]){
        var pn=PILL_NEED[d2.realm],qn=QI_NEED[d2.realm];
        if(S.res.pill-pillReserve()>=pn&&S.res.qi>=qn){
          var pr=clamp(BREAK_P[d2.realm+1]+bb+d2.bone/100+(d2.nb||0)*0.1,0.05,0.98);
          var ex=pr<0.9?Math.min(3,Math.max(0,Math.floor(S.res.pill-pillReserve()-pn))):0;
          S.res.pill-=pn+ex;S.res.qi-=qn;pr=Math.min(0.98,pr+ex*0.08);
          if(Math.random()<pr){d2.nb=0;d2.realm++;d2.xp=0;S.rep+=REP_GAIN[d2.realm-1];S.stats.break++;paintDisciple(d2);XF.onBreak(d2,true);
            toast(d2.name+' 突破至'+REALMS[d2.realm]+'期！声望 +'+REP_GAIN[d2.realm-1]);refreshAll()}
          else{d2.xp=Math.floor(XP_NEED[d2.realm]*(1-FAIL_XP*SC.failMul()));d2.secl=Math.round(SECl_T*SC.seclMul());S.stats.fail=(S.stats.fail||0)+1;d2.job='secl';d2.nb=(d2.nb||0)+1;XF.onBreak(d2,false);
            toast(d2.name+' 冲击'+REALMS[d2.realm+1]+'期失败，道基受损，闭关调息 '+d2.secl+' 秒（下次成功率 +'+Math.min(30,d2.nb*10)+'%）');refreshAll()}
        }
        else d2.xp=XP_NEED[d2.realm];
      }}}
  S.work=work;S.cult=cult;S.tickN=(S.tickN||0)+1;
  if(S.tickN%15===0){var teles={};S.buildings.forEach(function(b){if(b.type==='tele'){var t=tiles.get(tkey(b.x,b.z));if(t)teles[t.isl]=b}});
    var isls=Object.keys(teles).map(Number);
    if(isls.length>=2){var idle=S.disciples.filter(function(d){return d.job==='idle'&&!d.secl});
      if(idle.length){var d3=idle[0],tg=isls.filter(function(q){return q!==d3.isl})[0];if(tg!==undefined)moveDisciple(d3,tg,teles[tg])}}}
  if(S.ascendable&&!S.ascended){}
  S.evT-=1;
  if(S.evT<=0){S.evT=70+Math.random()*60;if(S.day>=2&&!DF.active)randomEvent()}
  if(S.wxT>0){S.wxT--;if(S.wxT<=0)setWx('clear')}
  else if(S.tickN%45===0){var wp=['clear','clear','mist','rain','snow','storm'];if(S.level<2)wp.pop();setWx(wp[(Math.random()*wp.length)|0])}
  if(S.tickN===3&&S.wx==='clear')setWx('rain',70);
  if((S.tickN===2||S.tickN%18===5)&&orbs.length<3)spawnOrb();
  XF.sim();SC.tick();checkAch();
  goalDirty=true;
}
/* ================= 天衍共鸣：布局驱动的宗门律令 ================= */
var EDICT={
 growth:{name:'生发律',icon:'🌱',desc:'下一次共鸣后 30 秒内，灵木、灵药与灵气同步涌动。适合扩张与筑造。'},
 insight:{name:'问道律',icon:'🧠',desc:'下一次共鸣后 30 秒内，修炼中的弟子获得额外悟道进度。适合冲击境界。'},
 ward:{name:'镇域律',icon:'🛡️',desc:'下一次共鸣后 30 秒内，宗门声望缓慢增长，随机事件倒计时减缓。适合守成与经营。'}
};
function edictHarmony(){
  var islands={};S.buildings.forEach(function(b){var t=tiles.get(tkey(b.x,b.z));if(t)islands[t.isl]=1});
  var spread=Object.keys(islands).length,axisScore=0;try{axisScore=axis().score||0}catch(e){}
  return Math.min(1,0.18*spread+0.04*axisScore+(S.disciples.length>=6?0.08:0));
}
function edictPulse(){
  if(!S.edict)S.edict={mode:'growth',charge:0,buff:'',buffT:0,pulses:0};
  if(S.edict.charge<100){toast('天衍灵机尚未圆满（'+Math.floor(S.edict.charge)+'%）');return false}
  S.edict.charge=0;S.edict.buff=S.edict.mode;S.edict.buffT=30;S.edict.pulses=(S.edict.pulses||0)+1;
  var rb=S.buildings.filter(function(b){return b.type==='resonance'})[0];
  if(rb&&rb.mesh){var p=rb.mesh.getWorldPosition(new THREE.Vector3());XF.burst(p,'#8fefff',72,3,1.4,1.8,0.16,0.25);XF.ring(p,'#b5f6ff',4.2,1.8);XF.pillar(p,'#8fefff',7,1.3,0.28);XF.flash('#d9f8ff',0.22);XF.sfx('chime')}
  toast('🔮 '+EDICT[S.edict.buff].name+' 已发动，持续 30 秒');save(true);refreshAll();return true;
}
function resonanceUI(){
  if(!S.edict)S.edict={mode:'growth',charge:0,buff:'',buffT:0,pulses:0};
  var has=S.buildings.some(function(b){return b.type==='resonance'}),harmony=Math.round(edictHarmony()*100),e=S.edict,cur=EDICT[e.mode]||EDICT.growth;
  if(!has){modal('🔮 天衍共鸣','建造「天衍台」后，宗门的浮岛分布、布局与弟子规模会共同编织出可发动的宗门律令。',[{label:'去建造天衍台',primary:true,fn:function(){setTool({type:'build',id:'resonance'})}},{label:'关闭',fn:function(){}}]);return}
  var ready=e.charge>=100,modeChoices=[];
  Object.keys(EDICT).forEach(function(k){var q=EDICT[k];modeChoices.push({label:q.icon+' '+q.name+'：'+q.desc+(e.mode===k?'（当前）':''),primary:e.mode===k,fn:function(){e.mode=k;toast('天衍律令改为：'+q.name);resonanceUI();refreshAll()}})});
  var h='<p>天衍台把宗门布局变成主动决策：拥有更多浮岛、完成中轴布局、培养更多弟子，灵机积蓄更快。</p><p>当前共鸣度：<b style="color:#8fefff">'+harmony+'%</b>　灵机：<b style="color:#ffe9a6">'+Math.floor(e.charge)+'/100</b>　累计律令：'+(e.pulses||0)+'</p><p>当前律令：<b>'+cur.icon+' '+cur.name+'</b>'+(e.buffT>0?'　生效中（'+Math.ceil(e.buffT)+' 秒）':'')+'</p>';
  modal('🔮 天衍共鸣',h,modeChoices.concat([{label:ready?'⚡ 发动「'+cur.name+'」':'灵机积蓄中（'+Math.floor(e.charge)+'/100）',primary:true,fn:function(){edictPulse()}},{label:'关闭',fn:function(){}}]),true);
}
function edictTick(){
  var e=S.edict;if(!e)return;
  var has=S.buildings.some(function(b){return b.type==='resonance'}),before=e.charge||0;
  if(has){e.charge=Math.min(100,before+0.42+edictHarmony()*0.58)}
  if(before<100&&e.charge>=100)toast('🔮 天衍灵机已圆满，可在菜单发动宗门律令');
  if(e.buffT>0){e.buffT=Math.max(0,e.buffT-1);if(e.buff==='growth'){S.res.wood+=0.85;S.res.herb+=0.65;S.res.qi=Math.min(qiCap(),S.res.qi+0.35)}else if(e.buff==='insight'){S.disciples.filter(function(d){return d.job==='cult'&&!d.away}).forEach(function(d){d.xp+=4})}else if(e.buff==='ward'){S.rep+=0.7;S.evT+=0.4}}
}
var _simTick=simTick;simTick=function(){_simTick();edictTick()};

function dayTick(dt){
  S.t+=dt/90;if(S.t>=1){S.t-=1;S.day++}
}
function shichen(){var h=(6+S.t*24)%24;var names=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];return names[Math.floor(((h+1)%24)/2)]+'时'}

/* ================= 事件 ================= */
function randomEvent(){
  var pool=['ausp','beast','wander','realm','merchant'];
  if(S.level>=2)pool.push('beast');if(S.wx==='storm')pool.push('beast');
  var id=pool[(Math.random()*pool.length)|0],n=S.disciples.length;
  if(id==='ausp'){var g=60+Math.round(Math.random()*20)*n;modal('🌈 天降祥瑞','祥云笼罩'+ISLANDS[0].name+'，灵石自天而降。',[{label:'收下灵石（+'+g+' 灵石）',fn:function(){S.res.stone+=g;toast('获得灵石 '+g)}}])}
  else if(id==='beast'){
    var pillars=S.buildings.filter(function(b){return b.type==='pillar'}).length;
    var ch=[{label:'弟子迎战（损失 '+Math.round(n*12)+' 灵石、'+Math.round(n*6)+' 灵木）',fn:function(){S.res.stone=Math.max(0,S.res.stone-n*12);S.res.wood=Math.max(0,S.res.wood-n*6);toast('击退灵兽，但山门受损')}}];
    var gardens=S.buildings.filter(function(b){return b.type==='beast'}).length;
    if(gardens>0)ch.unshift({label:'放出灵兽园的灵兽（无损击退，声望 +'+(15+5*gardens)+'，获灵丹 2）',fn:function(){S.rep+=15+5*gardens;S.res.pill+=2;toast('灵兽园的灵兽出面，灵兽潮退散')}});
    SC.beastChoice(ch);if(pillars>0)ch.unshift({label:'启动护山大阵（无损击退，声望 +10）',fn:function(){S.rep+=10;toast('护山大阵显威，灵兽退散')}});
    if(S.res.pill>=3)ch.push({label:'投喂灵丹（-3 灵丹，声望 +5）',fn:function(){S.res.pill-=3;S.rep+=5;toast('灵兽饱食而去')}});
    ch.unshift({label:'⚔️ 亲自坐镇守山（实战：点屏出剑、施放天雷，奖励丰厚）',primary:true,fn:function(){setTimeout(DF.start,50)}});
    modal('🐺 灵兽潮','一群灵兽自云海冲向山门！可亲自坐镇指挥弟子御剑迎敌，也可选择其他方式化解。',ch)}
  else if(id==='wander'){
    modal('🧙 游方散修','一位散修路过仙山，恳请盘缠。',[
      {label:'赠 50 灵石结缘（声望 +25）',fn:function(){if(S.res.stone<50){toast('灵石不足');return}S.res.stone-=50;S.rep+=25;toast('散修感激涕零，为你扬名')}},
      {label:'婉拒',fn:function(){}}])}
  else if(id==='realm'&&S.buildings.some(function(b){return b.type==='mystic'})){var p2=2+((Math.random()*5)|0);S.res.pill+=p2;toast('🌀 秘境现世：门内弟子自行探索，带回灵丹 '+p2)}
  else if(id==='realm'){
    modal('🌀 秘境现世','云海深处浮现一处秘境，可派弟子探索。',[
      {label:'派弟子探索（获得 2~6 灵丹）',fn:function(){var p=2+((Math.random()*5)|0);S.res.pill+=p;toast('秘境归来，获得灵丹 '+p)}},
      {label:'稳妥为上，不去',fn:function(){}}])}
  else{
    modal('🏮 云游商人','一位商人乘鹤而来，带来些货物。',[
      {label:'用 100 灵石买 70 灵木',fn:function(){if(S.res.stone<100){toast('灵石不足');return}S.res.stone-=100;S.res.wood+=70;toast('交易完成')}},
      {label:'用 40 灵木换 90 灵石',fn:function(){if(S.res.wood<40){toast('灵木不足');return}S.res.wood-=40;S.res.stone+=90;toast('交易完成')}},
      {label:'离开',fn:function(){}}])}
}

/* ================= 存档 ================= */
function save(quiet){
  var data={v:1,res:S.res,rep:S.rep,level:S.level,day:S.day,t:S.t,owned:S.owned,nextId:S.nextId,ascended:S.ascended,evT:S.evT,recipe:S.recipe|0,stats:S.stats,wx:S.wx,wxT:S.wxT,exp:S.exp,ach:S.ach,edict:S.edict,sc:S.sc,
    buildings:S.buildings.map(function(b){return{id:b.id,type:b.type,x:b.x,z:b.z,lvl:b.lvl,rot:b.rot||0}}),
    disciples:S.disciples.map(function(d){return{realm:d.realm,xp:d.xp,seed:d.seed,secl:d.secl||0,rank:d.rank|0,peak:d.peak==null?-1:d.peak}})};
  data.v=SAVE_VER;data.app=APP_VER;data.savedAt=Date.now();
  /* v6.4：大世界数据随宗门存档一起保存；世界模块未载入时原样保留，避免丢失 */
  try{if(WH.save)data.world=WH.save();else if(S._world)data.world=S._world}catch(ew){if(S._world)data.world=S._world}
  if(saveBlocked)return;
  try{var js=JSON.stringify(data);localStorage.setItem(SAVE_KEY,js);
    if(Date.now()-lastBak>300000){lastBak=Date.now();try{var o=localStorage.getItem(BAK_KEY);if(o)localStorage.setItem(BAK2_KEY,o);localStorage.setItem(BAK_KEY,js)}catch(e2){}}
    if(!quiet)toast('已存档')}catch(e){if(!quiet)toast('存档失败：本地存储不可用或已满')}}
/* v6.3 存档：v1（6.2.1 及更早）与 v2 均可读；读档失败时保留原始数据并尝试备份槽，绝不静默覆盖 */
var lastBak=Date.now(),saveBlocked=false,loadNote='';
function migrateSave(d){if(!d||typeof d!=='object')return null;var v=d.v|0;if(v<1||v>SAVE_VER)return null;
  if(!Array.isArray(d.buildings)||!d.res||typeof d.res!=='object')return null;
  if(v===1){d.v=2;d.migratedFrom=1}
  if(d.v===2){d.v=3;if(!d.migratedFrom)d.migratedFrom=2}
  /* v6.5：v4 在世界数据里新增 ai（天道性格、推演记录、NPC 记忆、史官卷），缺失时由世界模块补齐；宗门数据不变 */
  if(d.v===3){d.v=4;if(!d.migratedFrom)d.migratedFrom=3}
  if(d.world!=null&&(typeof d.world!=='object'||Array.isArray(d.world)))d.world=null;
  if(!Array.isArray(d.disciples))d.disciples=[];if(!Array.isArray(d.owned))d.owned=[true,false,false,false,false];
  return d}
function parseSave(raw){if(!raw)return null;try{return migrateSave(JSON.parse(raw))}catch(e){return null}}
function loadData(){
  var raw=null;try{raw=localStorage.getItem(SAVE_KEY)}catch(e){return null}
  if(!raw)return null;
  var d=parseSave(raw);
  if(d){try{localStorage.setItem(BAK_KEY,raw)}catch(e){}return d}
  try{localStorage.setItem(SAVE_KEY+'.broken-'+Date.now(),raw)}catch(e){}
  var bk=null;try{bk=parseSave(localStorage.getItem(BAK_KEY))||parseSave(localStorage.getItem(BAK2_KEY))}catch(e){}
  loadNote=bk?'主存档损坏，已从备份恢复（原数据已另存）':'主存档无法读取，原数据已另存，已开新局';
  return bk}
function applyData(d){
  S=newState();
  S.res=d.res;for(var kr in S.res)if(S.res[kr]==null)S.res[kr]=0;if(S.res.herb==null)S.res.herb=0;S.rep=d.rep;S.level=clamp(d.level|0,1,5);S.day=d.day||1;S.t=d.t||0.3;S.owned=d.owned;S.nextId=d.nextId||1;
  S.ascended=!!d.ascended;S.evT=d.evT||75;S.recipe=d.recipe|0;S.stats=d.stats||{built:0,break:0,fail:0};S.stats.orb=S.stats.orb||0;S.stats.exp=S.stats.exp||0;
  S.wx=WX[d.wx]?d.wx:'clear';S.wxT=d.wxT||0;S.exp=d.exp||null;S.ach=d.ach||{};S.edict=d.edict||{mode:'growth',charge:0,buff:'',buffT:0,pulses:0};S.edict.mode=['growth','insight','ward'].indexOf(S.edict.mode)>=0?S.edict.mode:'growth';S.edict.charge=Math.max(0,Math.min(100,+S.edict.charge||0));S.edict.buffT=Math.max(0,+S.edict.buffT||0);S.edict.pulses=Math.max(0,S.edict.pulses|0);S.sc=d.sc||{};S._world=d.world||null;
  d.buildings.forEach(function(b){if(B[b.type])place(b.type,b.x,b.z,true,b.rot||0)});
  (d.disciples||[]).forEach(function(x){var dd=addDisciple(true);if(x.seed!==undefined){dd.seed=x.seed;dd.comp=Math.floor(dd.seed*37)%31;dd.bone=Math.floor(dd.seed*53)%21;dd.name=dname(dd)}
    dd.realm=clamp(x.realm|0,0,REALMS.length-1);dd.xp=x.xp||0;dd.secl=x.secl||0;dd.rank=x.rank==null?1:x.rank;dd.peak=x.peak==null?-1:x.peak;paintDisciple(dd)});
  if(S.exp&&S.exp.ds){S.exp.ds.forEach(function(x){var dd=S.disciples.filter(function(q){return q.seed===x.seed})[0];if(dd){dd.away=true;dd.job='away';if(dd.mesh)dd.mesh.visible=false}})}
}
function resetAll(){
  S.buildings.slice().forEach(function(b){removeBuildingMesh(b)});
  S.disciples.forEach(function(d){if(d.mesh&&d.mesh.parent)d.mesh.parent.remove(d.mesh)});
  S.buildings=[];S.disciples=[];while(orbs.length)removeOrb(0);
  tiles.forEach(function(t){t.b=null;setDeco(t,true)});
  animated.length=0;
  S=newState();undoStack.length=0;selD=null;dring.visible=false;var ub=$('bUndo');if(ub)ub.disabled=true;seedStart();ISLANDS.forEach(paintLabel);if(focus)exitFocus();select(null);refreshAll();save(true);toast('已重置为新宗门')}
function seedStart(){
  place('hall',-1,-1,true);
  [[-4,-2,'tree'],[3,-3,'tree'],[-3,4,'tree'],[4,3,'lamp'],[-4,2,'lamp'],[3,1,'lamp']].forEach(function(p){place(p[2],p[0],p[1],true)});
  for(var i=0;i<3;i++)addDisciple(true).rank=1}

/* ================= 相机与操作 ================= */
var cam={tx:0,tz:2,dist:54,yaw:0.65,pitch:1.02},camVel={x:0,z:0,yaw:0,pitch:0},panDelta={x:0,z:0},rotV={yaw:0,pitch:0},lastPanT=0,lastRotT=0,distGoal=null;
var focus=null,camGoal=null,prevCam=null,spinHold=0,viewMode='god',followD=null,followPos=new THREE.Vector3(0,2,0);
var VIEW_NAME={god:'上帝视角',free:'自由视角',orbit:'环绕仙山',follow:'追随弟子'};
function applyCam(dt){
  if(distGoal!==null){cam.dist+=(distGoal-cam.dist)*(1-Math.exp(-dt*12));if(Math.abs(distGoal-cam.dist)<0.02)distGoal=null}
  if(!ptrs.size&&(camVel.x||camVel.z||camVel.yaw||camVel.pitch)){cam.tx+=camVel.x*dt;cam.tz+=camVel.z*dt;cam.yaw+=camVel.yaw*dt;cam.pitch+=camVel.pitch*dt;
    var dk=Math.exp(-dt*4.5);camVel.x*=dk;camVel.z*=dk;camVel.yaw*=dk;camVel.pitch*=dk;
    if(Math.abs(camVel.x)+Math.abs(camVel.z)<0.02){camVel.x=camVel.z=0}if(Math.abs(camVel.yaw)+Math.abs(camVel.pitch)<0.002){camVel.yaw=camVel.pitch=0}}
  if(camGoal){distGoal=null;camVel.x=camVel.z=camVel.yaw=camVel.pitch=0;var k=1-Math.exp(-dt*4);
    cam.tx+=(camGoal.tx-cam.tx)*k;cam.tz+=(camGoal.tz-cam.tz)*k;cam.dist+=(camGoal.dist-cam.dist)*k;
    cam.pitch+=(camGoal.pitch-cam.pitch)*k;cam.yaw+=(camGoal.yaw-cam.yaw)*k;
    if(Math.abs(camGoal.dist-cam.dist)<0.05&&Math.abs(camGoal.pitch-cam.pitch)<0.004&&Math.abs(camGoal.tx-cam.tx)<0.05&&Math.abs(camGoal.tz-cam.tz)<0.05&&Math.abs(camGoal.yaw-cam.yaw)<0.004)camGoal=null;}
  var lim=viewMode==='god'?[0.95,1.5]:viewMode==='follow'?[0.12,1.25]:[0.06,1.5];
  cam.pitch=clamp(cam.pitch,lim[0],lim[1]);cam.dist=clamp(cam.dist,viewMode==='follow'?3:9,150);
  var ty=2;
  if(viewMode==='follow'&&followD&&followD.mesh&&S.disciples.indexOf(followD)>=0){followD.mesh.getWorldPosition(followPos);
    var k2=1-Math.exp(-dt*6);cam.tx+=(followPos.x-cam.tx)*k2;cam.tz+=(followPos.z-cam.tz)*k2;ty=followPos.y+0.7}
  else if(focus){ty=focus.y+1}
  cam.tx=clamp(cam.tx,-90,90);cam.tz=clamp(cam.tz,-90,90);
  camera.position.set(cam.tx+cam.dist*Math.cos(cam.pitch)*Math.sin(cam.yaw),ty+cam.dist*Math.sin(cam.pitch),cam.tz+cam.dist*Math.cos(cam.pitch)*Math.cos(cam.yaw));
  camera.lookAt(cam.tx,ty,cam.tz);
  sky.position.copy(camera.position);stars.position.copy(camera.position);
  sun.target.position.set(cam.tx,0,cam.tz);sun.position.set(cam.tx+45,70,cam.tz+30);sun.target.updateMatrixWorld();
  bounce.target.position.set(cam.tx,0,cam.tz);bounce.position.set(cam.tx-50,-34,cam.tz+42);bounce.target.updateMatrixWorld();
}
function panBy(dx,dy){
  if(viewMode==='follow')return;
  var sc=2*cam.dist*Math.tan(camera.fov*Math.PI/360)/window.innerHeight;
  var rx=Math.cos(cam.yaw),rz=-Math.sin(cam.yaw),fx=-Math.sin(cam.yaw),fz=-Math.cos(cam.yaw);
  var k=dy*sc/Math.max(0.35,Math.sin(cam.pitch));
  var ox=cam.tx,oz=cam.tz;cam.tx+=-rx*dx*sc+fx*k;cam.tz+=-rz*dx*sc+fz*k;panDelta.x=cam.tx-ox;panDelta.z=cam.tz-oz;
}
function setView(m,silent){
  if(m==='follow'&&!S.disciples.length){toast('宗门暂无弟子，无法追随');m=viewMode}
  if(m==='orbit'&&!focus)focus=ISLANDS[0];
  viewMode=m;followD=null;
  if(m==='orbit')camGoal={tx:focus.cx*T,tz:focus.cz*T,dist:focus.r*T*2.2+8,pitch:clamp(cam.pitch,0.7,1.3),yaw:cam.yaw};
  else if(m==='god'){focus=null;camGoal={tx:cam.tx,tz:cam.tz,dist:Math.max(cam.dist,42),pitch:Math.max(cam.pitch,1.15),yaw:cam.yaw}}
  else if(m==='free'){focus=null;camGoal={tx:cam.tx,tz:cam.tz,dist:clamp(cam.dist,20,70),pitch:clamp(cam.pitch,0.2,0.7),yaw:cam.yaw}}
  else if(m==='follow'){followD=S.disciples[Math.floor(Math.random()*S.disciples.length)];camGoal={tx:cam.tx,tz:cam.tz,dist:7,pitch:0.45,yaw:cam.yaw}}
  document.body.classList.toggle('focus',m==='orbit');
  renderFocus();renderIslands();renderView();
  if(!silent)toast('已切换：'+VIEW_NAME[m]);
}
function renderView(){var el=$('views');if(!el)return;[].forEach.call(el.children,function(b){b.classList.toggle('on',b.getAttribute('data-v')===viewMode)})}
function enterFocus(def){
  if(viewMode!=='orbit')prevCam={tx:cam.tx,tz:cam.tz,dist:cam.dist,yaw:cam.yaw,pitch:cam.pitch};
  focus=def;setView('orbit',true);
  camGoal={tx:def.cx*T,tz:def.cz*T,dist:def.r*T*2.2+8,pitch:clamp(cam.pitch,0.7,1.3),yaw:cam.yaw};
  toast(COARSE?('环绕'+def.name+'：单指拖动旋转仙山，双指缩放，双击空白返回'):('环绕'+def.name+'：拖动旋转仙山，右键转动镜头，滚轮缩放，双击空白返回'));
}
function exitFocus(){setView('god')}
var ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function pick(cx,cy){
  var r=canvas.getBoundingClientRect();
  ndc.set(((cx-r.left)/r.width)*2-1,-((cy-r.top)/r.height)*2+1);
  ray.setFromCamera(ndc,camera);
  var o=ray.ray.origin,dd=ray.ray.direction,best=null;
  if(dd.y>=0)return null;
  for(var i=0;i<ISLANDS.length;i++){var def=ISLANDS[i],g=def.group;
    var th=g.rotation.y,c=Math.cos(th),sn=Math.sin(th);
    var ox=o.x-g.position.x,oy=o.y-g.position.y,oz=o.z-g.position.z;
    var lox=ox*c-oz*sn,loz=ox*sn+oz*c,ldx=dd.x*c-dd.z*sn,ldz=dd.x*sn+dd.z*c;
    var t=(0.25-oy)/dd.y;if(t<=0)continue;
    var lx=(lox+ldx*t)/T,lz=(loz+ldz*t)/T;
    var tile=tiles.get(tkey(Math.round(lx)+def.cx,Math.round(lz)+def.cz));
    if(tile&&tile.isl===i&&(!best||t<best.t))best={t:t,tile:tile};
    else if(!best||t<best.t){if(Math.hypot(lx,lz)<def.r*1.0)best={t:t,isl:def}}
  }
  return best}

var ghost=new THREE.Mesh(GEO.box,new THREE.MeshBasicMaterial({color:0x7dff9a,transparent:true,opacity:0.45,depthWrite:false}));
ghost.visible=false;scene.add(ghost);
var ring=new THREE.Mesh(new THREE.TorusGeometry(1,0.05,8,40),new THREE.MeshBasicMaterial({color:0xffd86b}));
ring.rotation.x=Math.PI/2;ring.visible=false;scene.add(ring);

function updateGhost(){
  ghost.visible=false;
  if(tool&&tool.type==='build'&&hoverTile&&hoverTile.b===null){
    var d=B[tool.id],t=hoverTile,isl=ISLANDS[t.isl],w=d.s*T;
    var ok=S.owned[t.isl]&&footprintOK(t.x,t.z,d.s,t.isl)&&canPay(d.cost);
    ghost.material.color.setHex(ok?0x7dff9a:0xff7a6b);
    ghost.scale.set(w*0.96,0.9,w*0.96);
    if(ghost.parent!==isl.group)isl.group.add(ghost);
    ghost.position.set((t.x-isl.cx)*T+w/2,t.h+0.45,(t.z-isl.cz)*T+w/2);ghost.rotation.y=buildRot*Math.PI/2;ghost.visible=true;
  }else if(drag&&drag.mv&&drag.moving&&hoverTile){var mb=drag.mv,md=B[mb.type],mt=hoverTile,misl=ISLANDS[mt.isl],mw=md.s*T,t0=tiles.get(tkey(mb.x,mb.z));
    var same=mt.x===mb.x&&mt.z===mb.z,mok=!same&&t0&&t0.isl===mt.isl&&(function(){for(var i=0;i<md.s;i++)for(var j=0;j<md.s;j++){var q=tiles.get(tkey(mt.x+i,mt.z+j));if(!q||q.isl!==mt.isl||(q.b!==null&&q.b!==mb.id))return false}return true})();
    ghost.material.color.setHex(mok?0x7dff9a:(same?0xffd86b:0xff7a6b));ghost.scale.set(mw*0.96,0.9,mw*0.96);
    if(ghost.parent!==misl.group)misl.group.add(ghost);
    ghost.position.set((mt.x-misl.cx)*T+mw/2,mt.h+0.45,(mt.z-misl.cz)*T+mw/2);ghost.rotation.y=0;ghost.visible=true}
}
/* v6.3 手势：单指平移 / 双指缩放（扭转超过阈值才旋转）/ 长按建筑 420ms 后拖动搬迁 / 双击空地进入环绕、双击空白回到上帝视角 */
var ptrs=new Map(),drag=null,pinch=null,moved=0,lpTimer=0;
function lpCancel(){if(lpTimer){clearTimeout(lpTimer);lpTimer=0}}
function mkPinch(){var q=Array.from(ptrs.values());return {d:Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y),a:Math.atan2(q[1].y-q[0].y,q[1].x-q[0].x),mx:(q[0].x+q[1].x)/2,my:(q[0].y+q[1].y)/2,acc:0,rotOn:false}}
canvas.addEventListener('contextmenu',function(e){e.preventDefault()});
canvas.addEventListener('pointerdown',function(e){
  try{canvas.setPointerCapture(e.pointerId)}catch(err){}
  if(ptrs.size>=2){ptrs.clear();pinch=null}
  camVel.x=camVel.z=camVel.yaw=camVel.pitch=0;/* 手指按下即“接住”惯性滑动 */
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===1){drag={x:e.clientX,y:e.clientY,rot:e.button===2||e.button===1||e.ctrlKey,id:e.pointerId,t:performance.now(),ts:e.timeStamp};moved=0;lpCancel();
    if(e.button===0&&!tool&&S&&viewMode!=='orbit'&&!DF.active){var hh=pick(e.clientX,e.clientY);
      if(hh&&hh.tile&&hh.tile.b!==null){var bb=findB(hh.tile.b);if(bb){var dref=drag;
        lpTimer=setTimeout(function(){lpTimer=0;if(drag!==dref||moved>8||ptrs.size!==1)return;
          drag.mv=bb;drag.moving=false;moved=0;camVel.x=camVel.z=0;select(bb.id);hap(25);
          toast('拖动可搬迁「'+B[bb.type].name+'」，松手放下',{now:true,dur:1800})},420)}}}}
  else if(ptrs.size===2){lpCancel();hoverTile=null;pinch=mkPinch();drag=null;moved=99}
});
canvas.addEventListener('pointermove',function(e){
  var p=ptrs.get(e.pointerId);
  if(!p){if(e.pointerType==='mouse'){var h=pick(e.clientX,e.clientY);hoverTile=h&&h.tile?h.tile:null}
    else if(e.pointerType==='touch'){ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(ptrs.size===2){lpCancel();pinch=mkPinch();drag=null;moved=99}}
    return}
  var dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(ptrs.size===1&&drag){
    moved+=Math.abs(dx)+Math.abs(dy);
    /* 主线程卡顿时长按计时器可能先于移动事件触发：按事件时间戳判断，按下后 400ms 内就开始移动的视为平移 */
    if(drag.mv&&!drag.moving&&moved>8&&e.timeStamp-drag.ts<400){drag.mv=null;hoverTile=null;select(null)}
    if(drag.mv){var hm=pick(e.clientX,e.clientY);hoverTile=hm&&hm.tile?hm.tile:null;if(moved>6)drag.moving=true;return}
    if(moved>8)lpCancel();
    if(moved>8){
      if(viewMode==='orbit'&&focus&&!drag.rot){focus.group.rotation.y+=dx*0.008;cam.pitch+=dy*0.005;spinHold=2.5}
      else if(viewMode==='follow'||drag.rot){cam.yaw-=dx*0.006;cam.pitch+=dy*0.006;rotV.yaw=-dx*0.006;rotV.pitch=dy*0.006;lastRotT=performance.now()}
      else{panBy(dx,dy);lastPanT=performance.now()}
      camGoal=null;distGoal=null}
  }else if(ptrs.size===2&&pinch){
    var q=Array.from(ptrs.values());
    var d=Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y),a=Math.atan2(q[1].y-q[0].y,q[1].x-q[0].x);
    var mx=(q[0].x+q[1].x)/2,my=(q[0].y+q[1].y)/2;
    if(pinch.d>0){cam.dist*=pinch.d/Math.max(d,1);distGoal=null}
    var da=a-pinch.a;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;
    if(!pinch.rotOn){pinch.acc+=da;if(Math.abs(pinch.acc)>0.14){pinch.rotOn=true;da=pinch.acc}else da=0}
    if(da){if(viewMode==='orbit'&&focus){focus.group.rotation.y-=da;spinHold=2.5}else cam.yaw-=da}
    panBy(mx-pinch.mx,my-pinch.my);
    camGoal=null;
    pinch.d=d;pinch.a=a;pinch.mx=mx;pinch.my=my;
  }
});
function ptrEnd(e){
  var was=ptrs.has(e.pointerId);ptrs.delete(e.pointerId);
  if(!was)return;
  lpCancel();
  if(ptrs.size<2)pinch=null;
  if(ptrs.size===0){
    if(drag&&drag.mv){
      if(drag.moving&&e.type==='pointerup'){var hm=pick(e.clientX,e.clientY),mb=drag.mv;
        if(hm&&hm.tile&&(hm.tile.x!==mb.x||hm.tile.z!==mb.z)){var ox=mb.x,oz=mb.z;
          if(moveBuilding(mb,hm.tile.x,hm.tile.z,true)){pushUndo({k:'move',id:mb.id,x:ox,z:oz});hap(15);toast('「'+B[mb.type].name+'」已搬迁');refreshAll();select(mb.id)}}
        else toast('位置未变')}
      else if(e.type!=='pointerup')toast('已取消搬迁');
      hoverTile=null}
    else if(drag&&moved<=8&&e.type==='pointerup'&&e.button===0)tap(e.clientX,e.clientY,e.pointerType);
    else if(drag&&moved>8){var now=performance.now(),dtp=(now-lastPanT)/1000,dtr=(now-lastRotT)/1000;
      if(!drag.rot&&dtp<0.16){camVel.x=panDelta.x/Math.max(dtp,0.016);camVel.z=panDelta.z/Math.max(dtp,0.016);
        /* 惯性上限：合并触摸事件或卡顿时 dt 失真，会把视野甩飞 */var vm=Math.hypot(camVel.x,camVel.z),vmax=cam.dist*1.6;if(vm>vmax){camVel.x*=vmax/vm;camVel.z*=vmax/vm}}else{camVel.x=camVel.z=0}
      if((drag.rot||viewMode==='follow')&&dtr<0.16){camVel.yaw=rotV.yaw/Math.max(dtr,0.008);camVel.pitch=rotV.pitch/Math.max(dtr,0.008)}else{camVel.yaw=camVel.pitch=0}}
    drag=null}
}
canvas.addEventListener('pointerup',ptrEnd);canvas.addEventListener('pointercancel',ptrEnd);
canvas.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'&&!ptrs.size)hoverTile=null});
canvas.addEventListener('wheel',function(e){e.preventDefault();distGoal=(distGoal||cam.dist)*Math.pow(1.0015,e.deltaY);camGoal=null;camVel.x=camVel.z=0},{passive:false});
var keys={};
window.addEventListener('keydown',function(e){var tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT'||(e.target&&e.target.isContentEditable))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return}
  if(e.key.toLowerCase()==='r'&&tool&&tool.type==='build'){rotBuild();return}keys[e.key.toLowerCase()]=true;var vm={1:'god',2:'free',3:'orbit',4:'follow'}[e.key];if(vm)setView(vm);if(e.key==='Escape'){if($('modal').style.display==='flex')closeModal();else if(tool||selId!==null){setTool(null);select(null)}else exitFocus()}});
window.addEventListener('keyup',function(e){keys[e.key.toLowerCase()]=false});
function keyPan(dt){
  if(keys['q'])cam.yaw+=1.6*dt;if(keys['e'])cam.yaw-=1.6*dt;
  if(viewMode==='orbit'&&focus){if(keys['a']||keys['arrowleft']){focus.group.rotation.y+=1.4*dt;spinHold=2.5}
    if(keys['d']||keys['arrowright']){focus.group.rotation.y-=1.4*dt;spinHold=2.5}return}
  if(viewMode==='follow')return;
  var v=cam.dist*0.9*dt,x=0,y=0;
  if(keys['a']||keys['arrowleft'])x+=1;if(keys['d']||keys['arrowright'])x-=1;
  if(keys['w']||keys['arrowup'])y+=1;if(keys['s']||keys['arrowdown'])y-=1;
  if(x||y){var rx=Math.cos(cam.yaw),rz=-Math.sin(cam.yaw),fx=-Math.sin(cam.yaw),fz=-Math.cos(cam.yaw);
    cam.tx+=(rx*x+fx*y)*v;cam.tz+=(rz*x+fz*y)*v;camGoal=null}
}

var lastTap={t:0,x:0,y:0};
function tap(cx,cy,pt){
  if(collectOrb(cx,cy))return;
  if(DF.active&&DF.tap(cx,cy))return;
  var now=performance.now(),dbl=now-lastTap.t<400&&Math.hypot(cx-lastTap.x,cy-lastTap.y)<48;lastTap={t:dbl?0:now,x:cx,y:cy};
  if(!tool){var dd=pickDisciple(cx,cy);if(dd){selectD(dd);return}}
  var h=pick(cx,cy);
  if(!h){if(dbl&&viewMode!=='god'){setView('god',true);toast('已回到上帝视角')}else if(!tool){select(null);selectD(null)}return}
  if(h.isl){if(!S.owned[h.isl.id]){enterFocus(h.isl);return}
    if(dbl&&focus!==h.isl){enterFocus(h.isl);return}
    if(!tool){select(null);selectD(null)}return}
  var t=h.tile;
  if(!S.owned[t.isl]){enterFocus(ISLANDS[t.isl]);return}
  if(dbl&&!tool&&t.b===null&&focus!==ISLANDS[t.isl]){enterFocus(ISLANDS[t.isl]);return}
  if(!tool&&t.b!==null&&XF.crystalTap(findB(t.b)))return;
  if(tool&&tool.type==='build'){
    if(t.b!==null){toast('此处已有建筑');return}
    if(pt==='touch'&&!(pendTile&&pendTile.isl===t.isl&&pendTile.x===t.x&&pendTile.z===t.z)){pendTile=t;hoverTile=t;showPBar();hap(8);return}
    var b=place(tool.id,t.x,t.z,false,buildRot);
    if(b){XF.onPlace(b);pushUndo({k:'place',id:b.id,name:B[b.type].name});toast(B[b.type].name+' 建成');refreshAll()}
    clearPend();return}
  if(tool&&tool.type==='demolish'){
    if(t.b===null){toast('这里没有建筑');return}
    demolish(findB(t.b));return}
  if(t.b!==null)select(t.b);else{select(null);selectD(null)}
}
function tryBuyIsland(def){
  if(S.owned[def.id])return;
  if(S.level<3){toast('宗门 3 级后方可开拓浮岛');return}
  if(S.rep<def.rep){toast('声望不足：需要 '+def.rep+'（当前 '+Math.floor(S.rep)+'）');return}
  if(!canPay(def.cost)){toast('资源不足：需要 '+costText(def.cost));return}
  modal('🏔 开拓 '+def.name,'将此座悬浮仙山纳入宗门版图？',[
    {label:'支付 '+costText(def.cost)+' 购入',primary:true,fn:function(){pay(def.cost);S.owned[def.id]=true;paintLabel(def);toast(def.name+' 已并入宗门');refreshAll()}},
    {label:'再想想',fn:function(){}}]);
}

/* ================= 界面 ================= */
var $=function(id){return document.getElementById(id)};
var goalDirty=true;
var pendTile=null;
function showPBar(){var e=$('pbar');if(!e)return;$('pname').textContent=B[tool.id].icon+' '+B[tool.id].name;e.style.display='flex'}
function clearPend(){pendTile=null;if(pendTile===null)hoverTile=null;var e=$('pbar');if(e)e.style.display='none'}
function confirmPlace(){if(!pendTile||!tool||tool.type!=='build')return;var t=pendTile;if(t.b!==null){toast('此处已有建筑');clearPend();return}
  var b=place(tool.id,t.x,t.z,false,buildRot);if(b){XF.onPlace(b);pushUndo({k:'place',id:b.id,name:B[b.type].name});toast(B[b.type].name+' 建成');refreshAll()}clearPend()}
function setTool(t){tool=t;clearPend();renderBar()}
var barSig='';
function renderBar(force){
  var sig=[tool?tool.type+':'+(tool.id||''):'none'];ORDER.forEach(function(id){sig.push(id+(unlocked(id)?1:0)+(canPay(B[id].cost)?1:0))});
  sig=sig.join('|');if(!force&&sig===barSig)return;barSig=sig;
  var bar=$('bar');bar.innerHTML='';
  var sel=document.createElement('div');sel.className='card'+(tool?'':' sel');
  sel.innerHTML='<div class="ico">👆</div><div class="nm">选择</div><div class="cost">查看/升级</div>';
  sel.onclick=function(){setTool(null)};bar.appendChild(sel);
  var dm=document.createElement('div');dm.className='card'+(tool&&tool.type==='demolish'?' sel':'');
  dm.innerHTML='<div class="ico">🧹</div><div class="nm">拆除</div><div class="cost">返还一半</div>';
  dm.onclick=function(){setTool(tool&&tool.type==='demolish'?null:{type:'demolish'})};bar.appendChild(dm);
  ORDER.forEach(function(id){var d=B[id];
    var c=document.createElement('div'),lock=!unlocked(id);
    c.className='card'+(tool&&tool.type==='build'&&tool.id===id?' sel':'')+(lock?' lock':'')+(!lock&&!canPay(d.cost)?' no':'');
    c.innerHTML='<div class="ico">'+d.icon+'</div><div class="nm">'+d.name+'</div><div class="cost">'+(lock?'🔒 宗门'+d.lvl+'级':costText(d.cost))+'</div>';
    c.onclick=function(){if(lock){toast(d.name+' 需要宗门 '+d.lvl+' 级');return}setTool(tool&&tool.type==='build'&&tool.id===id?null:{type:'build',id:id})};
    bar.appendChild(c)});
}
function effText(b){
  var d=B[b.type],m=mult(b.lvl),s=[];
  if(d.prod)for(var k in d.prod)s.push(CN[k]+' +'+(d.prod[k]*m).toFixed(2)+'/秒');
  if(d.use)for(var k2 in d.use)s.push(CN[k2]+' -'+(d.use[k2]*m).toFixed(2)+'/秒');
  if(d.cap)s.push('弟子上限 +'+(4+2*(b.lvl-1)));
  if(d.slots)s.push('修炼位 '+ (d.slots+(b.lvl-1)));
  if(d.boost)s.push('修炼速度 +'+Math.round(d.boost*m*100)+'%');
  if(d.prodBoost)s.push('全宗产出 +'+Math.round(d.prodBoost*m*100)+'%');
  if(d.qicap)s.push('灵气上限 +'+Math.round(d.qicap*m));
  if(b.type==='library')s.push('突破成功率 +'+(6*b.lvl)+'%');
  if(d.trade)s.push('每秒用 '+(d.trade.stone*m).toFixed(2)+' 灵石换 '+(d.trade.wood*m).toFixed(2)+' 灵木、'+(d.trade.pill*m).toFixed(2)+' 灵丹、'+(d.trade.qi*m).toFixed(2)+' 灵气');
  if(d.workers)s.push('需弟子 '+d.workers+' 名'+(d.root?'（'+ROOTS.filter(function(r){return r.id===d.root})[0].name+' +50%）':''));
  SC.effExtra(b,s);return s.join('，')||'装饰建筑';
}
function select(id){
  selId=id;selD=null;dring.visible=false;var box=$('info');
  if(id===null){box.style.display='none';ring.visible=false;document.body.classList.remove('hasinfo');return}
  var b=findB(id);if(!b){box.style.display='none';document.body.classList.remove('hasinfo');return}
  var d=B[b.type];
  box.innerHTML='<h3>'+d.icon+' '+d.name+' <span style="font-size:12px;color:#cfd6e4">Lv.'+b.lvl+'</span></h3>'+
    '<p>'+d.desc+'</p><p style="color:#e8c36a" id="ieff">'+effText(b)+'</p><div class="row" id="irow"></div>';
  var row=$('irow');
  if(b.type==='hall'){
    var nx=SECT[S.level+1];
    var bt=document.createElement('button');bt.className='btn primary';
    bt.textContent=nx?('升级宗门（声望'+nx.rep+' · '+costText(nx.cost)+'）'):'宗门已至顶级';
    bt.disabled=!nx||!canPay(nx.cost)||S.rep<nx.rep;bt.onclick=levelUp;bt._can=function(){return !!nx&&canPay(nx.cost)&&S.rep>=nx.rep};row.appendChild(bt);
  }else{
    var up=document.createElement('button');up.className='btn primary';
    up.textContent=b.lvl>=MAXLVL?'已满级':('升级（'+costText(upCost(d,b.lvl))+'）');
    up.disabled=b.lvl>=MAXLVL||!canPay(upCost(d,b.lvl));up.onclick=function(){upgrade(b)};up._can=function(){return b.lvl<MAXLVL&&canPay(upCost(d,b.lvl))};row.appendChild(up);
    var de=document.createElement('button');de.className='btn';de.textContent='拆除';de.onclick=function(){demolish(b)};row.appendChild(de);
  }
  if(b.type==='gate'&&!S.ascended){
    var ab=document.createElement('button');ab.className='btn primary';ab.textContent='举宗飞升（声望5000 · 灵丹300）';
    ab.disabled=S.rep<5000||S.res.pill<300;ab.onclick=tryAscend;ab._can=function(){return S.rep>=5000&&S.res.pill>=300};row.appendChild(ab);
  }
  if(b.type==='alchemy'){RECIPES.forEach(function(rc,i){var bt3=document.createElement('button');bt3.className='btn'+((S.recipe|0)===i?' primary':'');
    bt3.textContent='丹方·'+rc.name;bt3.title=rc.desc;bt3.onclick=function(){S.recipe=i;toast('丹方改为：'+rc.name+'（'+rc.desc+'）');select(b.id);refreshAll()};row.appendChild(bt3)})}
  if(b.type==='tele'){var ti=tiles.get(tkey(b.x,b.z)).isl;ISLANDS.forEach(function(def){if(!S.owned[def.id])return;
    var bt2=document.createElement('button');bt2.className='btn'+(def.id===ti?' primary':'');bt2.textContent='🌀 传送至 '+def.name;bt2.onclick=function(){teleportTo(def)};row.appendChild(bt2)})}
  if(b.type==='resonance'){var er=document.createElement('button');er.className='btn primary';er.textContent='🔮 打开天衍共鸣';er.onclick=resonanceUI;row.appendChild(er)}
  if(b.type==='mystic'){var eb=document.createElement('button');eb.className='btn primary';eb.textContent=S.exp?'探索中（剩余 '+S.exp.t+' 秒）':'派人探索';
    eb.onclick=function(){expUI()};eb._can=function(){return true};eb._txt=function(){return S.exp?'入秘境（云游剩余 '+S.exp.t+' 秒）':'入秘境'};row.appendChild(eb)}
  SC.bButtons(b,row);
  var cl=document.createElement('button');cl.className='btn';cl.textContent='关闭';cl.onclick=function(){select(null)};row.appendChild(cl);
  box._id=id;box.style.display='block';document.body.classList.add('hasinfo');
  var t=tiles.get(tkey(b.x,b.z)),isl=ISLANDS[t.isl];
  var w=d.s*T;if(ring.parent!==isl.group)isl.group.add(ring);
  ring.scale.setScalar(w*0.75);ring.position.set((b.x-isl.cx)*T+w/2,t.h+0.12,(b.z-isl.cz)*T+w/2);ring.visible=true;
}
function refreshInfo(){var box=$('info');if(!box||selId===null||box._id!==selId)return;var b=findB(selId);if(!b)return;
  var e=$('ieff');if(e)e.innerHTML=effText(b);var bs=box.querySelectorAll('#irow .btn');for(var i=0;i<bs.length;i++){if(bs[i]._can)bs[i].disabled=!bs[i]._can();if(bs[i]._txt)bs[i].textContent=bs[i]._txt()}}
var selD=null,dring=new THREE.Mesh(new THREE.TorusGeometry(1,0.05,8,40),new THREE.MeshBasicMaterial({color:0x7dffb0}));
dring.rotation.x=Math.PI/2;dring.visible=false;dring.scale.setScalar(0.34);scene.add(dring);
function pickDisciple(cx,cy){
  var best=null,bd=24,r=canvas.getBoundingClientRect();
  for(var i=0;i<S.disciples.length;i++){var d=S.disciples[i];if(!d.mesh)continue;
    d.mesh.getWorldPosition(followPos);followPos.y+=d.realm>=2?0.72:0.35;var v=followPos.project(camera);if(v.z>1||v.z<-1)continue;
    var sx=r.left+(v.x+1)/2*r.width,sy=r.top+(1-v.y)/2*r.height,dd=Math.hypot(sx-cx,sy-cy);
    if(dd<bd){bd=dd;best=d}}
  return best}
function dbodyHTML(d){
  var job={work:'劳作',cult:'修炼',idle:'闲置',secl:'闭关调息',away:'探索中'}[d.job]||'闲置';
  var need=XP_NEED[d.realm],top=d.realm>=REALMS.length-1,pct=top?100:Math.min(100,d.xp/need*100);
  var pr=top?0:clamp(BREAK_P[d.realm+1]+brkBonus()+d.bone/100+(d.nb||0)*0.1,0.05,0.98),rt=ROOTS[rootOf(d)];
  return SC.rankHTML(d)+'<p>境界：<b style="color:#'+REALM_COL[d.realm].toString(16).padStart(6,'0')+'">'+stageText(d)+'</b>　职责：'+job+(d.secl>0?'（还需 '+d.secl+' 秒）':'')+'</p>'+
    '<div style="height:10px;background:#1b2230;border-radius:5px;overflow:hidden;margin:6px 0"><div style="height:100%;width:'+pct.toFixed(1)+'%;background:linear-gradient(90deg,#5fd38a,#e8c36a)"></div></div>'+
    '<p style="font-size:12px;opacity:.85">修为 '+Math.floor(d.xp)+' / '+need+(top?'（已至此界巅峰）':'')+'</p>'+
    '<p><span style="color:'+rt.col+'">'+rt.name+'</span>'+(rt.id==='yi'?'（任何岗位效率 +30%）':'（对口岗位效率 +50%）')+'</p>'+
    '<p style="color:#e8c36a">悟性 +'+d.comp+'% 修炼速度 · 根骨 +'+d.bone+'% 突破成功率</p>'+
    (d.nb?'<p style="color:#ffb4a8">道基受损：下次突破成功率 +'+Math.min(30,d.nb*10)+'%</p>':'')+
    (top?'<p>已渡过天劫，道果圆满。</p>':'<p>冲击'+REALMS[d.realm+1]+'期成功率 <b>'+Math.round(pr*100)+'%</b>（需 灵丹 '+PILL_NEED[d.realm]+'、灵气 '+QI_NEED[d.realm]+'；库存丹药自动服用，每枚 +8%）</p>')}
function selectD(d,refresh){
  var box=$('info');
  if(!d||S.disciples.indexOf(d)<0){selD=null;dring.visible=false;if(selId===null)box.style.display='none';return}
  selD=d;selId=null;ring.visible=false;
  if(!refresh||!$('dbody')){
    box.innerHTML='<h3>🧑 '+d.name+' <span id="drealm" style="font-size:12px;color:#cfd6e4"></span></h3><div id="dbody"></div><div class="row" id="drow"></div>';
    var row=$('drow'),f=document.createElement('button');f.className='btn primary';f.textContent='🎥 镜头跟随';
    f.onclick=function(){followDisciple(d)};row.appendChild(f);SC.dButtons(d,row);if(WH.dButtons){try{WH.dButtons(d,row)}catch(ew){}}
    var cl=document.createElement('button');cl.className='btn';cl.textContent='关闭';cl.onclick=function(){selectD(null)};row.appendChild(cl)}
  $('dbody').innerHTML=dbodyHTML(d);$('drealm').textContent=stageText(d);
  box.style.display='block'}
function followDisciple(d){
  if(!S.disciples.length)return;
  viewMode='follow';followD=d;focus=null;camGoal={tx:cam.tx,tz:cam.tz,dist:7,pitch:0.45,yaw:cam.yaw};distGoal=null;
  document.body.classList.remove('focus');renderFocus();renderIslands();renderView();toast('跟随 '+d.name)}
function focusOnDisciple(d){if(viewMode==='follow')followD=d;d.mesh.getWorldPosition(followPos);camGoal={tx:followPos.x,tz:followPos.z,dist:Math.min(cam.dist,16),pitch:cam.pitch,yaw:cam.yaw};distGoal=null}
var JOBN={work:'劳作',cult:'修炼',idle:'闲置',secl:'闭关',away:'探索中'};
function roster(){
  var h='<table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="color:#e8c36a;text-align:left"><th>姓名</th><th>身份</th><th>灵根</th><th>境界</th><th>职责</th><th>修为</th></tr>';
  S.disciples.forEach(function(d,i){var need=XP_NEED[d.realm],top=d.realm>=REALMS.length-1,rt=ROOTS[rootOf(d)];
    h+='<tr class="rr" data-i="'+i+'" style="cursor:pointer;border-top:1px solid #ffffff18"><td style="padding:5px 2px">'+d.name+'</td><td>'+SC.rankName(d)+'</td><td style="color:'+rt.col+'">'+rt.name+'</td><td>'+stageText(d)+'</td><td>'+(JOBN[d.job]||'闲置')+'</td><td>'+(top?'圆满':Math.floor(d.xp)+'/'+need)+'</td></tr>'});
  h+='</table><p style="font-size:12px;opacity:.75;margin-top:8px">点击任意一行可在场景中定位该弟子。</p>';
  modal('📋 弟子名册（共 '+S.disciples.length+' 人）',h,[{label:'关闭',primary:true,fn:function(){}}],true);
  var rs=document.querySelectorAll('#mbox .rr');for(var i=0;i<rs.length;i++){rs[i].onclick=function(){var d=S.disciples[+this.getAttribute('data-i')];closeModal();selectD(d);focusOnDisciple(d)}}}
var hq=QL>0,manualQ=false;
function setQuality(q,persist){if(q===true)q=2;else if(q===false)q=0;q=clamp(q|0,0,2);QL=q;hq=q>0;
  renderer.shadowMap.enabled=q>0;renderer.shadowMap.type=q===2?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;sun.castShadow=q>0;
  var ms=q===2?2048:1024;if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  renderer.setPixelRatio(qlPR(q));renderer.setSize(window.innerWidth,window.innerHeight,false);
  scene.traverse(function(o){if(o.material&&o.material.isMeshStandardMaterial)o.material.needsUpdate=true});
  XF.setPost(q===2);var el=$('bQ');if(el)el.textContent='画质：'+QL_NAME[q];perf.low=0;
  if(persist){try{localStorage.setItem('xianxia-q',String(q))}catch(e){}}}
var buildRot=0;
function rotBuild(){buildRot=(buildRot+1)%4;toast('建筑朝向：'+['默认','右转 90°','180°','左转 90°'][buildRot])}
function tryAscend(){
  if(S.rep<5000||S.res.pill<300){toast('飞升需要声望 5000、灵丹 300');return}
  S.res.pill-=300;S.ascended=true;
  modal('🌟 举宗飞升','仙乐齐鸣，全宗弟子随仙山一同升入仙界。飞升之后，全宗产出永久提升 50%，你仍可继续经营这座宗门。',[{label:'善哉',primary:true,fn:function(){toast('飞升成功！全宗产出 +50%')}}]);
  refreshAll();
}
function levelUp(){
  var nx=SECT[S.level+1];if(!nx){toast('宗门已至顶级');return}
  if(S.rep<nx.rep){toast('声望不足：需要 '+nx.rep);return}
  if(!canPay(nx.cost)){toast('升级需要 '+costText(nx.cost));return}
  pay(nx.cost);S.level++;toast('宗门升至 '+S.level+' 级！');refreshAll();if(selId!==null)select(selId);
}
var TUT=[
 {t:'在底部建造栏选择「灵田」，点空地放下，开始产出灵药',f:function(){return S.buildings.some(function(b){return b.type==='field'})}},
 {t:'点击「🧑 招募」按钮，为宗门添几名弟子',f:function(){return S.disciples.length>=4}},
 {t:'建造「弟子舍」，提高弟子上限',f:function(){return S.buildings.some(function(b){return b.type==='dorm'})}},
 {t:'建造「灵石矿」和「灵林」，积累灵石与灵木',f:function(){return S.buildings.some(function(b){return b.type==='mine'})&&S.buildings.some(function(b){return b.type==='wood'})}},
 {t:'建造「练功场」，空闲弟子会前去修炼、突破',f:function(){return S.buildings.some(function(b){return b.type==='train'})}},
 {t:'声望达标后点击「升级宗门」，解锁更多建筑',f:function(){return S.level>=2}},
 {t:'建造「坊市」或「炼器房」，把灵石与灵木换成更多资源',f:function(){return S.buildings.some(function(b){return b.type==='market'||b.type==='forge'})}},
 {t:'建造「炼丹房」，用灵药炼制灵丹（可切换丹方）',f:function(){return S.buildings.some(function(b){return b.type==='alchemy'})}},
 {t:'声望达 '+SECT[3].rep+' 后升到 3 级，再点击云海中的浮岛将其购入',f:function(){return S.owned.filter(Boolean).length>=2}},
 {t:'在两座仙山上各建一座「传送阵」，连通各岛',f:function(){return S.buildings.filter(function(b){return b.type==='tele'}).length>=2}},
 {t:'继续积累声望与灵丹，把宗门升至 5 级',f:function(){return S.level>=5}},
 {t:'筑起「飞升台」，举宗飞升',f:function(){return S.ascended}}];
function goalText(){for(var i=0;i<TUT.length;i++)if(!TUT[i].f())return '📜 宗门指引 第 '+(i+1)+'/'+TUT.length+' 步：'+TUT[i].t;return '仙界已成，尽情建设你的宗门吧。'}
function updateHUD(){
  var r=S.res;
  $('r_stone').textContent=fmt(r.stone);$('r_wood').textContent=fmt(r.wood);$('r_pill').textContent=fmt(r.pill);$('r_qi').textContent=fmt(r.qi)+'/'+fmt(qiCap());
  $('r_herb').textContent=fmt(r.herb||0);var rate=S.rates||{};
  function pr(k){var v=((k==='wood'||k==='herb'||k==='stone')?rate[k+'Net']:rate[k])||0;return (v>=0?'+':'')+v.toFixed(1)+'/秒'}
  $('p_stone').textContent=pr('stoneNet');$('p_wood').textContent=pr('wood');$('p_pill').textContent=pr('pill');$('p_qi').textContent=pr('qi');$('p_herb').textContent=pr('herb');
  $('r_dis').textContent=S.disciples.length+'/'+capOf();
  $('r_rep').textContent=fmt(S.rep);$('r_lvl').textContent=S.level;
  $('clock').textContent='第'+S.day+'天 '+shichen();
  var rc=recruitCost(),br=$('bRecruit');
  if(!document.body.classList.contains('mob'))br.textContent='🧑 招募弟子（'+rc+' 灵石）';br.disabled=S.disciples.length>=capOf()||S.res.stone<rc;
  var nx=SECT[S.level+1],bs=$('bSect');
  if(!document.body.classList.contains('mob'))bs.textContent=nx?('🏯 升级宗门（声望 '+Math.floor(S.rep)+'/'+nx.rep+'）'):'🏯 宗门已至顶级';
  bs.disabled=!nx||S.rep<nx.rep||!canPay(nx.cost);
  var warn=S.need>S.disciples.length?'⚠ 人手不足，产出降至 '+Math.round(S.eff*100)+'%。':(S.cult===0&&S.disciples.length>S.work?'空闲弟子无练功场可修炼。':'');
  $('goalText').innerHTML='<div>'+goalText()+'</div>'+(warn?'<div style="color:#ffb4a8;margin-top:3px">'+warn+'</div>':'')+
    '<div style="opacity:.75;margin-top:3px">劳作 '+S.work+' · 修炼 '+S.cult+' · 闲置 '+(S.disciples.length-S.work-S.cult-(S.exp?S.exp.ds.length:0))+'</div>';
  if(goalDirty){goalDirty=false;renderBar()}
  compactActions();
  hudN++;
  if(selD){if(hudN%2===0)selectD(selD,true)}else if(selId!==null&&hudN%2===0)refreshInfo();
}
function renderFocus(){
  var el=$('fbar');
  if(!focus){el.style.display='none';return}
  el.style.display='flex';el.innerHTML='';
  var bx=document.createElement('button');bx.className='btn';bx.textContent='✕';bx.title='返回全景';bx.onclick=exitFocus;el.appendChild(bx);
  var tt=document.createElement('span');tt.className='ttl';tt.textContent='🏔 '+focus.name+' · 拖动旋转';el.appendChild(tt);
  if(!S.owned[focus.id]){var bt=document.createElement('button');bt.className='btn primary';
    bt.textContent='购入此岛（'+costText(focus.cost)+' · 声望'+focus.rep+'）';bt.onclick=function(){tryBuyIsland(focus)};el.appendChild(bt)}
  var b2=document.createElement('button');b2.className='btn';b2.textContent='返回上帝视角';b2.onclick=exitFocus;el.appendChild(b2);
}
function renderIslands(){
  var el=$('islands');if(!el)return;el.innerHTML='';
  ISLANDS.forEach(function(def){
    var b=document.createElement('button');b.className='btn ichip'+(focus===def?' on':'');
    b.textContent=(S.owned[def.id]?'🏔 ':'🔒 ')+def.name;
    b.onclick=function(){if(focus===def)exitFocus();else enterFocus(def)};el.appendChild(b)});
}
var domes={},bridges=[];
function syncDomes(){ISLANDS.forEach(function(def,i){
  var has=S.buildings.some(function(b){return b.type==='shield'&&tiles.get(tkey(b.x,b.z)).isl===i});
  if(has&&!domes[i]){var g=new THREE.SphereGeometry(def.r*T*1.24,40,14,0,Math.PI*2,0,Math.PI/2);
    var m=new THREE.MeshBasicMaterial({color:0xa8e0ff,transparent:true,opacity:0.1,side:THREE.DoubleSide,depthWrite:false});
    var d=new THREE.Mesh(g,m);d.position.y=-1.2;d.scale.y=0.6;d.renderOrder=2;def.group.add(d);domes[i]=d}
  else if(!has&&domes[i]){def.group.remove(domes[i]);domes[i].geometry.dispose();domes[i].material.dispose();delete domes[i]}})}
function buildBridge(i){var A=ISLANDS[0],Bd=ISLANDS[i];
  var ax=A.group.position.x,az=A.group.position.z,bx=Bd.group.position.x,bz=Bd.group.position.z,ay=A.y,by=Bd.y;
  var dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L;
  var s0=A.r*T*0.8,s1=Bd.r*T*0.8,len=L-s0-s1;if(len<3)return null;
  var g=new THREE.Group();g.position.set(ax+ux*s0,0,az+uz*s0);g.rotation.y=Math.atan2(ux,uz);beginParts();
  var n=Math.max(4,Math.round(len/1.5)),seg=len/n;
  for(var k=0;k<n;k++){var t=(k+0.5)/n,d=(k+0.5)*seg,arc=Math.sin(t*Math.PI)*1.8,y=lerp(ay,by,t)+0.14+arc;
    var sl=Math.atan2((by-ay)/len+Math.cos(t*Math.PI)*Math.PI*1.8/len,1);
    add(g,GEO.box,M.stoneL,0,y,d,1.0,0.12,seg*1.05).rotation.set(-sl,0,0);
    add(g,GEO.box,M.red,0.46,y+0.42,d,0.05,0.05,seg*1.05).rotation.set(-sl,0,0);
    add(g,GEO.box,M.red,-0.46,y+0.42,d,0.05,0.05,seg*1.05).rotation.set(-sl,0,0);
    add(g,GEO.box,M.red,0.46,y+0.24,d,0.07,0.44,0.07);add(g,GEO.box,M.red,-0.46,y+0.24,d,0.07,0.44,0.07);
    if(k%3===0){add(g,GEO.box,M.stoneL,0.46,y+0.5,d,0.13,0.1,0.13);add(g,GEO.box,M.stoneL,-0.46,y+0.5,d,0.13,0.1,0.13)}}
  finishParts(g);scene.add(g);return g}
function syncBridges(){for(var i=1;i<ISLANDS.length;i++){if(!bridges[i])bridges[i]=buildBridge(i);if(bridges[i])bridges[i].visible=!!S.owned[i]}}
function refreshAll(){goalDirty=true;renderBar(true);updateHUD();renderIslands();renderFocus();renderView();syncDomes();syncBridges()}
function modal(title,text,choices,raw){
  var m=$('modal'),box=$('mbox');
  box.innerHTML='<div class="mhead"><h2>'+title+'</h2><button class="btn mclose" id="mclose" title="关闭">✕</button></div><div class="mbody">'+(raw?text:'<p>'+text+'</p>')+'</div><div class="row" id="mrow"></div>';
  $('mclose').onclick=closeModal;
  var row=$('mrow');
  choices.forEach(function(c){var bt=document.createElement('button');bt.className='btn'+(c.primary?' primary':'');bt.textContent=c.label;
    bt.onclick=function(){closeModal();c.fn();refreshAll()};row.appendChild(bt)});
  m.style.display='flex';m.scrollTop=0;
}
function closeModal(){$('modal').style.display='none'}
function helpTouch(){
  modal('📖 玩法说明（v'+APP_VER+'）',
   '<b>① 视角</b><br>单指拖动平移；双指捏合缩放，双指扭转旋转镜头。双击仙山空地进入「环绕」视角，双击天空回到上帝视角。菜单里还有「自由」「追随弟子」视角与镜头按钮。<br>'+
   '<b>② 建造</b><br>底部选建筑卡片 → 点空地出现预览（绿色可建、红色不可）→ 点「✔ 放置」或再点一次同一格。<b>长按建筑约半秒</b>（会震动）后拖动可搬迁。每次建造、拆除、升级、搬迁后，提示条上都有「↩ 撤销」。<br>'+
   '<b>③ 经营</b><br>建筑需要弟子劳作，人手不足时产出下降。空闲弟子在练功场修炼，修为圆满后消耗灵丹与灵气突破境界（可能失败），为宗门赢得声望。声望达标后升级宗门，解锁新建筑；3 级起可购入云海中的其他浮岛。<br>'+
   '<b>④ 五峰与中轴</b><br>东华外门、栖霞丹器、紫霄内门、寒潭后山各有对口建筑（+20%）。主峰中轴齐备即「中轴成势」，菜单「🧭 宗门布局」可一键归位。<br>'+
   '<b>⑤ 天象 · 秘境 · 灵光</b><br>灵雨灵气 +50%、飞雪修炼 +20%、雷暴突破 +6%、薄雾秘境 +30%，点顶部天象可祈天。建成「秘境」后可派弟子探索；山上出现的灵光点一下即可拾取。<br>'+
   '<b>⑥ 守山实战</b><br>灵兽潮来袭时可坐镇：点灵兽附近施放剑气，底部可放天雷、万剑归宗、护山阵；「撤阵」可放弃。<br>'+
   '<b>⑦ 返回键与存档</b><br>系统返回键会依次关闭弹窗、菜单、面板、建造模式和特殊视角，最后才询问是否退出。进度自动保存在本机；换机或重装前请在「菜单 → 💾 存档迁移」导出存档码。<br>'+
   '<b>⑧ 画质</b><br>菜单「画质」可在流畅 / 均衡 / 精致之间切换；帧率偏低时会自动降一档。',
   [{label:'开始修行',primary:true,fn:function(){}}]);
}
function help(){
  if(COARSE){helpTouch();return}
  modal('📖 玩法说明',
   '<b>① 视角（可随时自由切换）</b><br>右上角四个按钮或键盘 1/2/3/4 切换：<b>上帝</b>（高空俯视全宗）、<b>自由</b>（低角度环视，可看到仙山侧面与云海）、<b>环绕</b>（绕当前仙山旋转预览）、<b>追随</b>（跟随一名弟子）。<br>任何视角下：左键拖动平移、右键拖动转动镜头、滚轮缩放；触屏单指平移、双指捏合缩放、双指旋转；键盘 WASD 平移、Q/E 转动镜头。<br>'+
   '<b>② 环绕仙山</b><br>点击任意浮岛山体或左下角岛名进入环绕视角，仙山自动缓缓旋转，拖动可亲手转动；<b>双击空白处</b>或点 ✕ 回到上帝视角。<br>'+
   '<b>③ 建造</b><br>点底部建筑卡片，再点空地即可建造；点已有建筑可升级（最高 5 级）或拆除（返还一半材料）。<br><b>按住建筑拖动</b>可把它移到别处；右上角「↩ 撤销」或 Ctrl+Z 可撤回上一步建造/拆除/移位/升级。<br>'+
   '<b>④ 经营</b><br>建筑需要弟子劳作，弟子不足时产出下降。空闲弟子会在练功场修炼，修为圆满后消耗灵丹与灵气突破境界，为宗门赢得声望。<br>'+
   '<b>⑤ 宗门</b><br>声望达标后可升级宗门解锁新建筑；3 级起可购入云海中的其他浮岛。<br>'+
   '<b>⑥ 突破与境界</b><br>修为圆满后消耗灵丹与灵气冲击下一境界，<b>并非必定成功</b>：失败会倒退修为并闭关调息一段时间。藏经阁与「淬体丹」丹方可提高成功率。境界依次为炼气、筑基、金丹、元婴、化神、渡劫。<br>'+
   '<b>⑦ 新建筑与协同</b><br><b>坊市</b>把灵石换成灵木、灵丹、灵气；<b>灵兽园</b>可无损化解灵兽潮；<b>传送阵</b>可在已购入的仙山间一键跳转，闲置弟子也会经此迁往别的仙山；<b>炼丹房</b>可切换三种丹方；<b>藏经阁</b>同时提高修炼速度与突破成功率。<br>'+
   '<b>⑧ 弟子</b><br>点击任意弟子（或右上角「名册」）可查看其灵根、境界（每境分初期/中期/后期）、修为进度、悟性、根骨与下次突破成功率，并可让镜头跟随他。灵根与岗位相合时效率 +50%（变异灵根任何岗位 +30%）；筑基以上的弟子会御剑飞行。<br>'+
   '<b>⑨ 资源与建筑</b><br>灵田产<b>灵药</b>，炼丹房用灵药炼灵丹；炼器房把灵木与灵石炼成法器出售；坊市把灵石换成稀缺资源。突破时库存丹药会自动服用（每枚 +8%），失败会道基受损、闭关调息，但下次成功率会提高。<br>'+
   '<b>⑩ 画质与操作</b><br>右侧可切换「精致/流畅」画质、旋转建筑朝向（快捷键 R）。<br>'+
   '<b>⑪ 沙盒</b><br>没有失败结局，进度自动保存在本机浏览器。'+
   '<br><b>⑫ 灵气与护山</b><br>灵气有上限：升级宗门、聚灵阵、灵泉、灵树可提高。护山大阵为全宗增产并撑起光罩；购入的浮岛会以灵桥与主峰相连。'+
   '<br><b>⑬ 手机操作</b><br>单指拖动平移，双指捏合缩放、双指扭转旋转；选好建筑后点格子预览，再点「放置」确认。'+
   '<b>⑭ 天象与祈天</b><br>晴、薄雾、灵雨、飞雪、雷暴五种天象轮转：灵雨灵气产出 +50%，飞雪修炼 +20%，雷暴突破成功率 +6%，薄雾秘境收获 +30%。点击顶部天象或菜单「祈天」可耗灵石改换天象。<br>'+
   '<b>⑮ 秘境与灵光</b><br>建成「秘境」后选中它，可派 1~3 名弟子探索 60 秒，带回灵丹、灵药、灵石与声望。仙山上不时出现灵光，点一下即可拾取灵气。<br>'+
   '<b>⑯ 成就与巨鲲</b><br>达成成就可获奖励（菜单「成就」）。云海中有一头巨鲲巡游，远处可见。',
   [{label:'开始修行',primary:true,fn:function(){}}]);
}
$('bHelp').onclick=help;
$('bSave').onclick=function(){save(false)};
$('bUndo').onclick=undo;
$('bRoster').onclick=roster;
(function(){var e=$('bSnd');if(e){e.textContent=localStorage.getItem('xianxia-snd')==='0'?'🔇 音效':'🔊 音效';e.onclick=function(){e.textContent=XF.toggleSnd()?'🔊 音效':'🔇 音效'}}})();
$('bQ').onclick=function(){manualQ=true;setQuality((QL+2)%3,true);toast('画质：'+['流畅（无阴影、低分辨率）','均衡（硬阴影、中分辨率）','精致（柔和阴影、泛光、高分辨率）'][QL])};
$('bRot').onclick=rotBuild;
$('bRoster2').onclick=roster;
$('bMenu').onclick=function(){$('side').classList.toggle('open')};
$('bSideX').onclick=function(){$('side').classList.remove('open')};
$('bPray').onclick=prayUI;var be=$('bEdict');if(be)be.onclick=resonanceUI;(function(){var e=$('bDef');if(e)e.onclick=function(){if(DF.active)return;var now=performance.now();if(window._defT&&now-window._defT<120000){toast('弟子尚在调息，'+Math.ceil((120000-(now-window._defT))/1000)+' 秒后可再开试炼');return}if(S.disciples.length<1){toast('宗门尚无弟子，先招募几名再来试炼');return}window._defT=now;try{$('side').classList.remove('open')}catch(er){}DF.start()}})();$('bAch').onclick=achUI;$('cWx').onclick=prayUI;
$('bHelp2').onclick=function(){help()};
$('bNew').onclick=newUI;$('bNew2').onclick=newUI;
(function(){return;var seen=false;try{seen=!!localStorage.getItem('xianxia-seen-v24')}catch(e){}if(seen)return;var tries=0;
  var iv=setInterval(function(){tries++;var m=$('modal');if(!m||getComputedStyle(m).display==='none'||tries>40){clearInterval(iv);if(tries>40)return;newUI();try{localStorage.setItem('xianxia-seen-v24','1')}catch(e){}}},700)})();
$('bSave2').onclick=function(){save(false)};
$('bUndo2').onclick=undo;
$('goalX').onclick=function(){setGoal(true)};
$('bGoal').onclick=function(){setGoal(false)};
$('pOK').onclick=confirmPlace;$('pRot').onclick=rotBuild;$('pCancel').onclick=clearPend;
$('bStyle').textContent='画风：'+(GF?'国风':'写实');
$('bStyle').onclick=function(){try{localStorage.setItem('xianxia-style',GF?'xieshi':'guofeng')}catch(e){}save(true);setTimeout(function(){location.reload()},150)};
$('cT').onclick=function(){camGoal={tx:cam.tx,tz:cam.tz,dist:cam.dist,yaw:cam.yaw,pitch:cam.pitch>0.7?0.42:1.0}};
$('cH').onclick=function(){camGoal={tx:0,tz:2,dist:54,yaw:0,pitch:1.02};distGoal=null};
$('bReset').onclick=function(){modal('⚠ 重置存档','将清空当前宗门并重新开始，确定吗？',[{label:'确定重置',fn:resetAll},{label:'取消',fn:function(){}}])};
$('bRecruit').onclick=function(){
  var c=recruitCost();
  if(S.disciples.length>=capOf()){toast('弟子舍已满，请先建弟子舍');return}
  if(S.res.stone<c){toast('灵石不足');return}
  S.res.stone-=c;addDisciple(false);refreshAll()};
$('bSect').onclick=levelUp;
[].forEach.call(document.querySelectorAll('.spd'),function(b){b.onclick=function(){setSpeed(+b.getAttribute('data-v'))}});
function setSpeed(v){S.speed=v;[].forEach.call(document.querySelectorAll('.spd'),function(b){b.classList.toggle('on',+b.getAttribute('data-v')===v)});
  var e=$('bSpd');if(e&&!document.body.classList.contains('mob'))e.textContent=(v===0?'⏸ 暂停':'⏩ '+v+'×');if(typeof compactActions==='function'&&S)compactActions()}
$('bSpd').onclick=function(){var o=[1,2,4,0],i=o.indexOf(S.speed);setSpeed(o[(i+1)%4])};
$('cL').onclick=function(){if(viewMode==='orbit'&&focus){focus.group.rotation.y+=0.35;spinHold=2.5}else cam.yaw+=0.35};
$('cR').onclick=function(){if(viewMode==='orbit'&&focus){focus.group.rotation.y-=0.35;spinHold=2.5}else cam.yaw-=0.35};
$('views').addEventListener('click',function(e){var v=e.target&&e.target.getAttribute&&e.target.getAttribute('data-v');if(v)setView(v)});
$('cI').onclick=function(){distGoal=(distGoal||cam.dist)*0.8};$('cO').onclick=function(){distGoal=(distGoal||cam.dist)*1.25};
$('modal').addEventListener('pointerdown',function(e){if(e.target===$('modal'))$('modal').style.display='none'});

/* ================= 主循环 ================= */
var fall=null;
function buildWaterfall(){
  var def=ISLANDS[0],g=def.group;
  var far=0;for(var q=0;q<40;q++){var dd=def.r*q/40;if(tiles.get(tkey(def.cx+Math.round(dd*0.7071),def.cz+Math.round(dd*0.7071))))far=dd}
  far=def.Rw?def.Rw*1.1:(far+1.2)*T;
  var m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,17),new THREE.MeshBasicMaterial({map:fallTex,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false}));
  m.position.set(far*0.7071,-7.9,far*0.7071);m.rotation.y=Math.PI/4;g.add(m);
  var p=new THREE.Mesh(new THREE.PlaneGeometry(0.8,17),new THREE.MeshBasicMaterial({map:fallTex,transparent:true,opacity:0.7,side:THREE.DoubleSide,depthWrite:false}));
  p.position.set(far*0.7071-2.4,-7.9,far*0.7071+2.4);p.rotation.y=Math.PI/4;g.add(p);
  var ms=new THREE.Sprite(new THREE.SpriteMaterial({map:mistTex,transparent:true,opacity:0.55,depthWrite:false,fog:false}));ms.scale.set(9,4.5,1);ms.position.set(far*0.7071-1,-15.5,far*0.7071+1);g.add(ms);
  fall=fallTex;
}
var cTop=new THREE.Color(),cHor=new THREE.Color(),cA=new THREE.Color(),cB=new THREE.Color();
var DAY_TOP=0x4f9fe8,DAY_HOR=0xdff1ff,NIG_TOP=0x070b1e,NIG_HOR=0x232a52;
if(GF){DAY_TOP=0xa9c4de;DAY_HOR=0xf0f3f6;NIG_TOP=0x121a30;NIG_HOR=0x34405c}
var perf={acc:0,n:0,low:0};
var wxK=0;
function updateSky(time){
  var wI=wxInfo();wxK+=((wI.top!==null?1:0)-wxK)*0.03;
  var d=0.5+0.5*Math.cos((S.t-0.25)*Math.PI*2);
  d=clamp(d*1.15,0,1);
  cTop.setHex(NIG_TOP).lerp(cA.setHex(DAY_TOP),d);
  cHor.setHex(NIG_HOR).lerp(cA.setHex(DAY_HOR),d);
  var dusk=clamp(1-Math.abs(d-0.32)/0.30,0,1);cHor.lerp(cB.setHex(0xf2a56b),dusk*0.55);cTop.lerp(cB.setHex(0x4a5aa8),dusk*0.35);
  if(wxK>0.002){cTop.lerp(cA.setHex(wI.top||0xffffff),wxK*0.8);cHor.lerp(cA.setHex(wI.hor||0xffffff),wxK*0.8)}
  var pos=skyGeo.attributes.position,n=pos.count;
  for(var i=0;i<n;i++){var y=pos.getY(i)/500,k=clamp(y*1.6+0.15,0,1);
    skyCols[i*3]=lerp(cHor.r,cTop.r,k);skyCols[i*3+1]=lerp(cHor.g,cTop.g,k);skyCols[i*3+2]=lerp(cHor.b,cTop.b,k)}
  skyGeo.attributes.color.needsUpdate=true;
  scene.fog.color.copy(cHor);
  seaBase.material.color.copy(cHor);sea.material.color.copy(cHor);
  hemi.intensity=0.34+0.5*d;sun.intensity=0.2+1.5*d;bounce.intensity=0.12+0.55*d;
  if(GF){hemi.intensity=0.72+0.55*d;sun.intensity=0.1+1.05*d;bounce.intensity=0.1+0.4*d}
  sun.intensity*=lerp(1,wI.sun,wxK);if(XF&&XF.trib>0)sun.intensity*=1-0.55*Math.min(1,XF.trib);scene.fog.near+=(wI.fog[0]-scene.fog.near)*0.03;scene.fog.far+=(wI.fog[1]-scene.fog.far)*0.03;
  var ei=0.1+0.5*d;for(var mi=0;mi<allMats.length;mi++){var mm=allMats[mi];if(mm)mm.envMapIntensity=(mm.userData.ei||1)*ei}
  sun.color.setHex(0xfff1d6).lerp(cB.setHex(0x8fa8ff),1-d);
  stars.material.opacity=Math.pow(1-d,2)*0.95;
  var a=S.t*Math.PI*2,dir=_v.set(Math.cos(a),Math.sin(a)*0.85+0.12,0.35).normalize();
  if(dir.y<0.05){dir.multiplyScalar(-1);sunOrb.material.color.setHex(0xdfe8ff)}else sunOrb.material.color.setHex(0xfff3c4);
  sunOrb.position.copy(camera.position).addScaledVector(dir,430);
  sunGlow.position.copy(sunOrb.position);sunGlow.material.color.setHex(dir.y<0.05?0x9fb4ff:0xffd9a0);sunGlow.material.opacity=dir.y<0.05?0.35:0.9;
  sunGlow.scale.setScalar(dir.y<0.05?120:210);
  puffMesh.material.color.setHex(0xffffff).lerp(cB.setHex(0x565f8c),1-d);
}
function updateAnim(time,dt){
  for(var i=animated.length-1;i>=0;i--){var a=animated[i];
    if(!a.o.parent){animated.splice(i,1);continue}
    if(a.spinX)a.o.rotation.x+=a.sp*dt;else a.o.rotation.y+=a.sp*dt;a.o.position.y=a.y+Math.sin(time*(a.bob?0.8:1.5)+a.ph)*(a.bob||0.08)}
  for(var dk in domes)domes[dk].material.opacity=0.085+0.03*Math.sin(time*0.8);
  if(!kun)kun=buildKun();
  var ka=time*0.045+1.2;kun.position.set(Math.cos(ka)*90,-8+Math.sin(time*0.3)*1.4,Math.sin(ka)*90);
  kun.rotation.y=-(ka+Math.PI/2);kun.rotation.z=Math.sin(time*0.8)*0.05;kun.userData.tail.rotation.y=Math.sin(time*1.6)*0.45;
  ISLANDS.forEach(function(def,i){def.group.position.y=def.y+Math.sin(time*0.35+def.seed)*0.35;
    var ry=def.group.rotation.y;
    if(def===focus&&viewMode==='orbit'){if(spinHold>0)spinHold-=dt;else ry+=0.16*dt}
    else{var tg=Math.round(ry/6.2831853)*6.2831853;ry+=(tg-ry)*Math.min(1,dt*5);if(Math.abs(tg-ry)<0.002)ry=tg}
    def.group.rotation.y=ry});
  if(fall)fall.offset.y-=dt*0.9;
  seaTex.offset.x+=dt*0.004;seaTex.offset.y+=dt*0.0015;
  if(ring.visible)ring.rotation.z+=dt*0.8;
}
var last=performance.now(),acc=0,saveT=0,hudT=0,hudN=0;
var tagEls=[],_tg=new THREE.Vector3();
function updateTags(){var box=$('tags');if(!box)return;var show=cam.dist<27&&!focus&&viewMode!=='follow'&&!document.body.classList.contains('focus');
  var n=show?S.disciples.length:0;
  while(tagEls.length<n){var d=document.createElement('div');d.className='tag';box.appendChild(d);tagEls.push(d)}
  for(var i=0;i<tagEls.length;i++){var el=tagEls[i];
    if(i>=n){if(el.style.display!=='none')el.style.display='none';continue}
    var d2=S.disciples[i];if(!d2||!d2.mesh){el.style.display='none';continue}
    d2.mesh.getWorldPosition(_tg);_tg.y+=d2.realm>=2?1.08:0.78;_tg.project(camera);
    if(_tg.z>1||_tg.z<-1||Math.abs(_tg.x)>1.05||Math.abs(_tg.y)>1.05){el.style.display='none';continue}
    var txt=d2.name+' <b>'+stageText(d2)+'</b>';if(el._t!==txt){el.innerHTML=txt;el._t=txt}
    el.style.display='block';el.style.transform='translate('+((_tg.x+1)/2*window.innerWidth).toFixed(1)+'px,'+((1-_tg.y)/2*window.innerHeight).toFixed(1)+'px) translate(-50%,-100%)'}
}
/* —— 天象粒子 —— */
var rainGeo,rainLines,snowGeo,snowPts,bolt,boltT=4,mistGeo,mistPts;
(function(){var N=1100,pos=new Float32Array(N*12),sd=new Float32Array(N*12),cr=new Float32Array(N*8),idx=[],i,k;
  /* v6.9.4 雨丝改为 GPU 动画的细长面片（1 次绘制）：顶点着色器按时间下落、随风斜飘、绕镜头循环，不再每帧改顶点 */
  for(i=0;i<N;i++){var x=(Math.random()-0.5)*90,z=(Math.random()-0.5)*90,ph=Math.random();for(k=0;k<4;k++){pos[i*12+k*3]=x;pos[i*12+k*3+1]=0;pos[i*12+k*3+2]=z;sd[i*12+k*3]=ph;sd[i*12+k*3+1]=0.7+Math.random()*0.6;sd[i*12+k*3+2]=Math.random();cr[i*8+k*2]=(k&1)?0.5:-0.5;cr[i*8+k*2+1]=(k&2)?0.5:-0.5}
    var b=i*4;idx.push(b,b+1,b+3,b,b+3,b+2)}
  rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(pos,3));rainGeo.setAttribute('seed',new THREE.BufferAttribute(sd,3));rainGeo.setAttribute('corner',new THREE.BufferAttribute(cr,2));rainGeo.setIndex(idx);
  var rm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:{value:0},uC:{value:new THREE.Vector2()},uV:{value:42},uW:{value:3.5},uA:{value:0},uCol:{value:new THREE.Color(0xd2ecff)}},
    vertexShader:'attribute vec3 seed;attribute vec2 corner;uniform float uT,uV,uW;uniform vec2 uC;varying float vA;void main(){float sp=uV*seed.y;float y=34.0-mod(seed.x*42.0+uT*sp,42.0);vec3 p=position;p.x+=uW*seed.y*(34.0-y)/sp;p.x=uC.x+mod(p.x-uC.x+45.0,90.0)-45.0;p.z=uC.y+mod(p.z-uC.y+45.0,90.0)-45.0;p.y=y;'+
      'vec4 mv=modelViewMatrix*vec4(p,1.0);float d=max(-mv.z,0.5);float len=min(0.9+seed.y*0.8,d*0.05);mv.x+=corner.x*d*0.0018;mv.y+=corner.y*len;vA=(0.55+0.45*seed.z)*(0.5-corner.y)*smoothstep(8.0,20.0,d);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float uA;uniform vec3 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol,uA*vA);}'});
  rainLines=new THREE.Mesh(rainGeo,rm);rainLines.frustumCulled=false;rainLines.visible=false;rainLines.renderOrder=4;scene.add(rainLines);
  var M=520,sp=new Float32Array(M*3);for(i=0;i<M;i++){sp[i*3]=(Math.random()-0.5)*90;sp[i*3+1]=Math.random()*40-6;sp[i*3+2]=(Math.random()-0.5)*90}
  snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(sp,3));
  snowPts=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:0xffffff,size:0.22,transparent:true,opacity:0,depthWrite:false}));snowPts.frustumCulled=false;snowPts.visible=false;scene.add(snowPts);
  bolt=new THREE.DirectionalLight(0xdfe8ff,0);bolt.position.set(30,60,20);scene.add(bolt);
  /* v6.9.4 地面雾：大颗柔光点精灵贴着山体缓缓漂移，雾 / 雨 / 雷暴时显现（1 次绘制） */
  var mc=document.createElement('canvas');mc.width=mc.height=64;var mg=mc.getContext('2d'),gr=mg.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,0.9)');gr.addColorStop(0.5,'rgba(255,255,255,0.35)');gr.addColorStop(1,'rgba(255,255,255,0)');mg.fillStyle=gr;mg.fillRect(0,0,64,64);
  var MN=70,mp=new Float32Array(MN*3);for(i=0;i<MN;i++){mp[i*3]=(Math.random()-0.5)*80;mp[i*3+1]=Math.random()*3.2-0.6;mp[i*3+2]=(Math.random()-0.5)*80}
  mistGeo=new THREE.BufferGeometry();mistGeo.setAttribute('position',new THREE.BufferAttribute(mp,3));
  var mmat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:new THREE.CanvasTexture(mc)},uA:{value:0},uS:{value:window.innerHeight*0.9}},
    vertexShader:'uniform float uS;varying float vF;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);float d=max(-mv.z,1.0);gl_PointSize=min(16.0*uS/d,220.0);vF=smoothstep(10.0,24.0,d);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D map;uniform float uA;varying float vF;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(0.93,0.95,0.97,t.a*uA*vF);}'});
  Object.defineProperty(mmat,'opacity',{get:function(){return this.uniforms.uA.value},set:function(v){if(this.uniforms)this.uniforms.uA.value=v}});mmat.size=16;
  mistPts=new THREE.Points(mistGeo,mmat);mistPts.frustumCulled=false;mistPts.visible=false;mistPts.renderOrder=3;scene.add(mistPts)})();
function updateWx(dt,time){var w=S.wx,cx=cam.tx,cz=cam.tz,as=snowGeo.attributes.position.array,i,nx,nz;
  var rainOn=w==='rain'||w==='storm',snowOn=w==='snow';rainLines.visible=rainOn;snowPts.visible=snowOn;
  var ru=rainLines.material.uniforms;
  if(rainOn){var stm=w==='storm';ru.uV.value=stm?50:40;ru.uW.value=stm?7:3;ru.uT.value=time;ru.uC.value.set(cx,cz);ru.uA.value=Math.min(stm?0.6:0.48,ru.uA.value+dt*0.5)}
  else ru.uA.value=0;
  if(snowOn){snowPts.material.opacity=Math.min(0.9,snowPts.material.opacity+dt*0.6);
    for(i=0;i<as.length;i+=3){as[i+1]-=2.6*dt;as[i]+=Math.sin(time*0.7+i)*0.6*dt;if(as[i+1]<-8){as[i]=cx+(Math.random()-0.5)*90;as[i+1]=34;as[i+2]=cz+(Math.random()-0.5)*90}}
    snowGeo.attributes.position.needsUpdate=true}
  else snowPts.material.opacity=0;
  if(w==='storm'){boltT-=dt;if(boltT<=0){boltT=3+Math.random()*6;bolt.intensity=2.6;var f=$('flash');if(f){f.style.transition='none';f.style.opacity=0.26;requestAnimationFrame(function(){f.style.transition='opacity .5s';f.style.opacity=0})}}}
  var mT=w==='mist'?0.42:(w==='rain'||w==='storm')?0.2:0,mo=mistPts.material;mo.opacity+=(mT-mo.opacity)*Math.min(1,dt*1.2);if(mT===0&&mo.opacity<0.02)mo.opacity=0;mistPts.visible=mo.opacity>0.005;
  if(mistPts.visible){var mpA=mistGeo.attributes.position.array;for(i=0;i<mpA.length;i+=3){mpA[i]+=Math.sin(time*0.13+i)*0.5*dt+0.35*dt;if(mpA[i]-cx>42)mpA[i]-=84;else if(mpA[i]-cx<-42)mpA[i]+=84;if(mpA[i+2]-cz>42)mpA[i+2]-=84;else if(mpA[i+2]-cz<-42)mpA[i+2]+=84}mistGeo.attributes.position.needsUpdate=true}
  bolt.intensity*=Math.max(0,1-dt*9)}
/* —— 巨鲲 —— */
var kun=null;
function buildKun(){var g=new THREE.Group(),body=lam(0x3d5a80,{roughness:0.6}),belly=lam(0xdfe9f2,{roughness:0.8}),fin=lam(0x2f4766,{roughness:0.7}),eye=lam(0x0e1a2b,{});
  beginParts();
  add(g,GEO.sph,body,0,0,0,7.2,2.3,2.6);add(g,GEO.sph,body,4.6,0.3,0,3.6,2.0,2.3);add(g,GEO.sph,belly,1.0,-0.9,0,6.2,1.3,2.1);
  add(g,GEO.cone,body,-8.2,0.2,0,1.9,2.5,1.6).rotation.z=Math.PI/2;
  add(g,GEO.cone,fin,1.2,0.2,3.4,0.5,1.8,1.4).rotation.x=Math.PI/2;add(g,GEO.cone,fin,1.2,0.2,-3.4,0.5,1.8,1.4).rotation.x=-Math.PI/2;
  add(g,GEO.cone,fin,-1.5,2.4,0,0.4,1.1,1.0);
  add(g,GEO.sphLow,eye,6.6,0.9,1.5,0.28);add(g,GEO.sphLow,eye,6.6,0.9,-1.5,0.28);
  finishParts(g);
  var tail=new THREE.Group();tail.position.set(-9.6,0.2,0);beginParts();add(tail,GEO.cone,fin,0,0,0,0.35,2.3,2.6).rotation.z=Math.PI/2;finishParts(tail);g.add(tail);g.userData.tail=tail;
  g.traverse(function(o){if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});
  scene.add(g);return g}
/* —— 灵光 —— */
var orbs=[];
function spawnOrb(){var own=[],i;for(i=0;i<ISLANDS.length;i++)if(S.owned[i])own.push(i);if(!own.length)return;
  var isl=own[(Math.random()*own.length)|0],ts=ISLANDS[isl].tiles.filter(function(t){return t.b===null});if(!ts.length)return;
  var t=ts[(Math.random()*ts.length)|0],g=new THREE.Group(),m=new THREE.Mesh(GEO.sph,M.orb);m.scale.setScalar(0.16);g.add(m);
  var h=new THREE.Mesh(GEO.sph,new THREE.MeshBasicMaterial({color:0xfff3b0,transparent:true,opacity:0.25,depthWrite:false}));h.scale.setScalar(0.34);g.add(h);
  g.position.set((t.x-ISLANDS[isl].cx)*T,0.55,(t.z-ISLANDS[isl].cz)*T);ISLANDS[isl].group.add(g);orbs.push({o:g,h:h,t:75})}
function removeOrb(i){var ob=orbs[i];if(ob.o.parent)ob.o.parent.remove(ob.o);ob.h.material.dispose();orbs.splice(i,1)}
function collectOrb(cx,cy){var r=canvas.getBoundingClientRect(),best=null,bd=30,i;
  for(i=0;i<orbs.length;i++){var ob=orbs[i];ob.o.getWorldPosition(followPos);var v=followPos.project(camera);if(v.z>1||v.z<-1)continue;
    var sx=r.left+(v.x+1)/2*r.width,sy=r.top+(1-v.y)/2*r.height,dd=Math.hypot(sx-cx,sy-cy);if(dd<bd){bd=dd;best=i}}
  if(best===null)return false;XF.orb(orbs[best]);removeOrb(best);
  var q=12+4*S.level;S.res.qi=Math.min(qiCap(),S.res.qi+q);S.stats.orb=(S.stats.orb||0)+1;
  var msg='✨ 拾得灵光：灵气 +'+q;if(Math.random()<0.3){S.res.pill+=1;msg+='、灵丹 +1'}
  toast(msg);return true}
function updateOrbs(dt,time){for(var i=orbs.length-1;i>=0;i--){var ob=orbs[i];ob.t-=dt;if(ob.t<=0){removeOrb(i);continue}
  ob.o.position.y=0.55+Math.sin(time*2+i)*0.12;ob.h.scale.setScalar(0.34+Math.sin(time*3+i)*0.05);ob.o.visible=ob.t>8||Math.floor(ob.t*4)%2===0}}
/* —— 秘境探索 —— */
var EXP_T=60;
function expStart(ds){if(S.exp){toast('已有队伍在探索中');return}
  if(!ds.length){toast('请至少选择一名弟子');return}
  S.exp={t:EXP_T,ds:ds.map(function(d){return{seed:d.seed,name:d.name,realm:d.realm}})};
  ds.forEach(function(d){d.away=true;d.job='away';if(d.mesh)d.mesh.visible=false});
  toast('🧭 探索队出发，'+EXP_T+' 秒后归来');refreshAll()}
function expDone(){var e=S.exp;if(!e)return;S.exp=null;
  var mul=S.wx==='mist'?1.3:1,pill=0,herb=0,stone=0,repv=0,i;
  for(i=0;i<e.ds.length;i++){var r=e.ds[i].realm;pill+=1+Math.floor(r*0.8*(0.6+Math.random()*0.6));herb+=Math.round((6+r*5)*mul);stone+=Math.round((60+r*60)*mul);repv+=5+r*3}
  var hurt=null;if(Math.random()<0.12){var lo=e.ds.slice().sort(function(a,b){return a.realm-b.realm})[0];hurt=lo.name;
    var dd=S.disciples.filter(function(q){return q.seed===lo.seed})[0];if(dd){dd.xp=Math.floor(dd.xp*0.75);dd.secl=SECl_T}}
  S.res.pill+=pill;S.res.herb+=herb;S.res.stone+=stone;S.rep+=repv;S.stats.exp=(S.stats.exp||0)+1;
  e.ds.forEach(function(x){var dd=S.disciples.filter(function(q){return q.seed===x.seed})[0];if(dd){dd.away=false;dd.job='idle';if(dd.mesh)dd.mesh.visible=true}});
  modal('🧭 秘境归来','探索队带回：<b>灵丹 +'+pill+'</b>、<b>灵药 +'+herb+'</b>、<b>灵石 +'+stone+'</b>、<b>声望 +'+repv+'</b>。'+(hurt?'<br><span style="color:#ffb4a8">'+hurt+' 途中受伤，修为倒退并闭关调息。</span>':''),[{label:'收下',primary:true,fn:function(){}}]);
  refreshAll()}
/* v6.9.1：「秘境」建筑与菜单里的「秘境远征」是两种玩法。选中建筑时先让玩家二选一并写清区别（交付书三-5）。 */
function expUI(direct){var R=window.__release;if(!direct&&R&&R.expedition){modal('🧭 秘境','两种入秘境的方式：<br><b>云游探索</b>：派 1~3 名弟子挂机 '+EXP_T+' 秒，自动带回灵丹、灵药、灵石、声望，偶尔受伤。<br><b>秘境远征</b>：五层回合制，逐层选择进退，越深奖励越高，也可能败退负伤。',
    [{label:'🧭 云游探索（'+EXP_T+' 秒）',primary:true,fn:function(){setTimeout(function(){expUI(true)},30)}},{label:'🌀 秘境远征（五层）',fn:function(){setTimeout(function(){R.expedition()},30)}},{label:'取消',fn:function(){}}]);return}
  if(S.exp){modal('🧭 秘境探索','探索队仍在秘境中，剩余 <b>'+S.exp.t+'</b> 秒。',[{label:'知道了',primary:true,fn:function(){}}]);return}
  var h='<p>选择 1~3 名弟子前往秘境（'+EXP_T+' 秒）。境界越高收获越多；小概率受伤。薄雾天气收获 +30%。</p><div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">';
  S.disciples.forEach(function(d,i){if(d.secl>0||d.away)return;h+='<button class="btn exd" data-i="'+i+'" style="text-align:left">'+d.name+' · '+stageText(d)+' · <span style="opacity:.75">'+ROOTS[rootOf(d)].name+'</span></button>'});
  h+='</div>';modal('🧭 秘境探索',h,[{label:'出发（已选 0 人）',primary:true,fn:function(){}},{label:'取消',fn:function(){}}],true);
  var sel=[],bs=document.querySelectorAll('#mbox .exd'),go=document.querySelector('#mrow .btn.primary');
  for(var i=0;i<bs.length;i++){bs[i].onclick=function(){var k=sel.indexOf(this);if(k>=0){sel.splice(k,1);this.classList.remove('primary')}else{if(sel.length>=3){toast('最多 3 人');return}sel.push(this);this.classList.add('primary')}go.textContent='出发（已选 '+sel.length+' 人）'}}
  go.onclick=function(){closeModal();expStart(sel.map(function(b){return S.disciples[+b.getAttribute('data-i')]}))}}
/* —— 祈天 —— */
function prayUI(){var L=S.level,opts=[['clear','祈晴','☀️ 天朗气清',100,0],['mist','唤雾','🌫️ 秘境收获 +30%',150,0],['rain','祈灵雨','🌧️ 灵气产出 +50%',300,5],['snow','祈飞雪','❄️ 修炼速度 +20%',300,5],['storm','引雷劫','⛈️ 突破成功率 +6%',500,10]];
  var h='<p>当前天象：<b>'+wxInfo().icon+' '+wxInfo().name+'</b>　'+wxInfo().desc+'</p><p>以天道之名改换天象，持续约 150 秒（花费随宗门等级提高）。</p><div style="display:flex;flex-direction:column;gap:7px;margin-top:10px">';
  opts.forEach(function(o){var c=Math.round(o[3]*(0.6+0.4*L));h+='<button class="btn pr" data-w="'+o[0]+'" data-s="'+c+'" data-p="'+o[4]+'" style="text-align:left">'+o[1]+'（'+o[2]+'）· '+c+' 灵石'+(o[4]?' + '+o[4]+' 灵丹':'')+'</button>'});
  h+='</div>';modal('🌤️ 祈天',h,[{label:'关闭',fn:function(){}}],true);
  var bs=document.querySelectorAll('#mbox .pr');for(var i=0;i<bs.length;i++){bs[i].onclick=function(){var w=this.getAttribute('data-w'),st=+this.getAttribute('data-s'),pp=+this.getAttribute('data-p');
    if(S.res.stone<st||S.res.pill<pp){toast('资源不足');return}S.res.stone-=st;S.res.pill-=pp;setWx(w,150);closeModal();refreshAll()}}}
/* —— 成就 —— */
var ACH=[
 {id:'ax1',name:'中轴成势',desc:'主峰中轴：山门、钟鼓楼、灵官殿、藏经阁各就其位',test:function(){return SC.axis().full},rew:{stone:800,rep:120}},
 {id:'zc1',name:'真传之选',desc:'首位真传弟子入住洞府',test:function(){return S.disciples.some(function(d){return (d.rank|0)>=3})},rew:{pill:8,rep:60}},
 {id:'bg1',name:'论剑台上',desc:'举办一次宗门大比',test:function(){return (S.stats.big||0)>=1},rew:{stone:300,rep:40}},
 {id:'df1',name:'守山有功',desc:'首次赢下守山之战',test:function(){return (S.stats.def||0)>=1},rew:{stone:300,rep:30}},
 {id:'df10',name:'万兽辟易',desc:'累计斩杀灵兽 100 头',test:function(){return (S.stats.kill||0)>=100},rew:{pill:10,rep:150}},
 {id:'b10',name:'初具规模',desc:'建筑达到 10 座',test:function(){return S.buildings.length>=10},rew:{stone:200,rep:20}},
 {id:'d8',name:'人丁兴旺',desc:'弟子达到 8 人',test:function(){return S.disciples.length>=8},rew:{pill:5}},
 {id:'r2',name:'金丹大道',desc:'有弟子修至金丹',test:function(){return S.disciples.some(function(d){return d.realm>=2})},rew:{stone:500,rep:100}},
 {id:'r5',name:'渡劫飞升',desc:'有弟子修至渡劫',test:function(){return S.disciples.some(function(d){return d.realm>=5})},rew:{pill:30,rep:300}},
 {id:'isl3',name:'开疆拓土',desc:'拥有 3 座浮岛',test:function(){return S.owned.filter(Boolean).length>=3},rew:{stone:1000}},
 {id:'exp3',name:'秘境行者',desc:'完成 3 次秘境探索',test:function(){return (S.stats.exp||0)>=3},rew:{pill:10}},
 {id:'orb10',name:'拾光者',desc:'拾得 10 道灵光',test:function(){return (S.stats.orb||0)>=10},rew:{stone:300}},
 {id:'alc5',name:'丹道大家',desc:'炼丹房升至 5 级',test:function(){return S.buildings.some(function(b){return b.type==='alchemy'&&b.lvl>=5})},rew:{pill:20}},
 {id:'shield',name:'固若金汤',desc:'建成护山大阵',test:function(){return S.buildings.some(function(b){return b.type==='shield'})},rew:{rep:150}},
 {id:'asc',name:'举宗飞升',desc:'全宗飞升',test:function(){return !!S.ascended},rew:{}}];
function checkAch(){if(!S.ach)S.ach={};for(var i=0;i<ACH.length;i++){var a=ACH[i];if(!S.ach[a.id]&&a.test()){S.ach[a.id]=1;var t='';for(var k in a.rew){if(k==='rep')S.rep+=a.rew[k];else S.res[k]=(S.res[k]||0)+a.rew[k];t+=' '+CN[k]+' +'+a.rew[k]}toast('🏆 成就「'+a.name+'」'+t)}}}
function achUI(){if(!S.ach)S.ach={};var h='<div style="display:flex;flex-direction:column;gap:6px">';
  ACH.forEach(function(a){var got=!!S.ach[a.id],t='';for(var k in a.rew)t+=' '+CN[k]+'+'+a.rew[k];
    h+='<div class="panel" style="padding:8px 10px;opacity:'+(got?1:.6)+'"><b style="color:#e8c36a">'+(got?'🏆 ':'⬜ ')+a.name+'</b><br><span style="font-size:12px">'+a.desc+(t?'　奖励：'+t:'')+'</span></div>'});
  h+='</div>';modal('🏆 成就（'+Object.keys(S.ach).length+'/'+ACH.length+'）',h,[{label:'关闭',primary:true,fn:function(){}}],true)}
function newUI(){var h='<div style="display:flex;flex-direction:column;gap:8px">'+
 '<div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🌤️ 天象与祈天</b><br><span style="font-size:12.5px">晴、薄雾、灵雨、飞雪、雷暴轮转。灵雨灵气 +50%，飞雪修炼 +20%，雷暴突破 +6%，薄雾秘境 +30%。</span><br><button class="btn nf" data-a="pray">打开祈天</button></div>'+
 '<div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🧭 秘境探索</b><br><span style="font-size:12.5px">建造「秘境」后，派 1~3 名弟子探索 60 秒，带回灵丹、灵药、灵石与声望（宗门 2 级可建）。</span><br><button class="btn nf" data-a="mystic">前往秘境</button></div>'+
 '<div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">✨ 灵光与巨鲲</b><br><span style="font-size:12.5px">仙山上会刷出发光的灵光，点一下就拾取灵气；云海里有巨鲲巡游。</span></div>'+
 '<div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🏆 成就</b><br><span style="font-size:12.5px">10 项成就，达成即得奖励。</span><br><button class="btn nf" data-a="ach">查看成就</button></div>'+
 '<div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🎨 建模升级</b><br><span style="font-size:12.5px">建筑与山体启用贴图和扫描岩石，松树重做，屋檐加翘角，弟子加细节；菜单里可切换「国风 / 写实」。</span></div></div>';
 h=h.replace('<div style="display:flex;flex-direction:column;gap:8px">','<div style="display:flex;flex-direction:column;gap:8px"><div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🧭 仙门规制 · v5 新</b><br><span style="font-size:12.5px">五峰分工：东华外门、栖霞丹器、紫霄内门、寒潭后山，对口建筑 +20%。主峰中轴：山门牌坊→钟鼓楼→灵官殿→大殿→藏经阁，齐备即「中轴成势」；菜单「🧭 宗门布局」可一键归位。新建筑：山门牌坊、钟鼓楼、灵官殿、演武场（宗门大比）、功德殿（委托）、传功殿、执法堂、祖师堂、真传洞府。弟子分杂役/外门/内门/真传，可任命峰主。</span></div><div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">⚔️ 守山实战</b><br><span style="font-size:12.5px">灵兽潮来袭时可亲自坐镇：灵兽从云海跃上山门，弟子自动御剑迎敌（境界越高出剑越快越狠），护山阵柱自动放电。点击灵兽附近施放剑气，底部可放 ⚡天雷、🗡️万剑归宗、🛡️护山阵。守住所有波次赢取声望、灵石、灵丹，灵兽园提高战利品；第三波会有妖王。菜单里「⚔️ 守山试炼」可随时开战。</span></div><div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🌊 灵潮 · 重制版新玩法</b><br><span style="font-size:12.5px">每隔数分钟灵潮涌动：天现极光，45 秒内修炼速度 ×2，灵光大量涌现；连续拾取灵光可触发连击加成。</span></div><div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🔮 灵晶簇 · ⛩️ 灵纹长廊</b><br><span style="font-size:12.5px">新建筑：轻触灵晶簇立即聚气（30 秒冷却）；长廊产灵气并提升全宗修炼速度。</span></div><div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🎨 画面与特效</b><br><span style="font-size:12.5px">重檐大殿、曲面翘角屋顶、斗拱彩画、平滑草坡、新弟子模型；泛光、调色、八卦法阵、天雷、冲击波、萤火天灯与合成音效。</span></div>');modal('✨ 新玩法（v'+APP_VER+'）',h,[{label:'开始体验',primary:true,fn:function(){}}],true);
 var bs=document.querySelectorAll('#mbox .nf');for(var i=0;i<bs.length;i++)bs[i].onclick=function(){var a=this.getAttribute('data-a');closeModal();
   if(a==='pray')prayUI();else if(a==='ach')achUI();else{var mb=S.buildings.filter(function(b){return b.type==='mystic'})[0];if(mb){select(mb.id);toast('已选中秘境，可在下方面板派人探索')}else toast('先在建造栏找到「秘境」并建造（宗门 2 级）')}}}
function frame(now){
  requestAnimationFrame(frame);
  if(pend>0&&now<4000)return;
  if(!readySent){readySent=true;requestAnimationFrame(function(){requestAnimationFrame(signalReady)})}
  var dt=Math.min(0.25,(now-last)/1000);last=now;var time=now/1000;
  var modalOpen=$('modal').style.display==='flex';
  var sp=modalOpen?0:S.speed;
  if(sp>0){acc+=dt*sp;dayTick(dt*sp);
    while(acc>=1){acc-=1;simTick()}}
  if(WH.frame){try{WH.frame(dt,sp,time)}catch(ew){console.error(ew)}}
  keyPan(dt);applyCam(dt);lodT+=dt;if(lodT>0.3){lodT=0;try{lodUpdate()}catch(el){}}XF.update(dt,time);DF.update(dt,time);SC.update(dt);
  if(selD&&selD.mesh){selD.mesh.getWorldPosition(followPos);dring.position.set(followPos.x,followPos.y+(selD.realm>=2?0.42:0.08),followPos.z);dring.visible=true}
  updateSky(time);updateWx(dt,time);updateOrbs(dt,time);updateAnim(time,dt);updatePuffs(dt*(0.4+0.6*Math.min(sp,2)));updateMotes(dt,time);
  updateDisciples(dt*(sp>0?Math.min(sp,3):0.4),time);
  hudT+=dt;if(hudT>0.25){hudT=0;updateHUD()}
  saveT+=dt;if(saveT>10){saveT=0;save(true)}
  if(WH.active&&WH.active())WH.render(dt,time);else{XF.render();updateTags()}
  perf.acc+=dt;perf.n++;
  if(perf.acc>3){var avg=perf.acc/perf.n;perf.acc=0;perf.n=0;
    if(avg>0.045&&!/shot/.test(location.search)){perf.low++;if(perf.low===2&&QL>0&&!manualQ){setQuality(QL-1);toast('检测到帧率偏低，画质已降为「'+QL_NAME[QL]+'」（菜单可调）')}}
    else perf.low=0}
}
function setMob(){var m=window.innerWidth<=700||COARSE||(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches);document.body.classList.toggle('mob',!!m);
  document.body.classList.toggle('land',!!m&&window.innerWidth>window.innerHeight&&window.innerHeight<=560);document.body.classList.toggle('app',!!HOST);if(S)compactActions()}
function setGoal(off){document.body.classList.toggle('goaloff',!!off);try{localStorage.setItem('xianxia-goaloff',off?'1':'')}catch(e){}}
function layout(){setMob();document.documentElement.style.setProperty('--topH',($('top').offsetHeight+12)+'px')}
try{if(localStorage.getItem('xianxia-goaloff'))document.body.classList.add('goaloff')}catch(e){}
if(GF){var vg=document.getElementById('vig');if(vg)vg.style.display='none'}
window.addEventListener('resize',function(){layout();
  renderer.setSize(window.innerWidth,window.innerHeight,false);
  camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix()});
document.addEventListener('visibilitychange',function(){if(document.hidden)save(true)});
window.addEventListener('beforeunload',function(){save(true)});

/* ================= 特效 / 后期 / 音效 / 新玩法（Hark v3）================= */
var XF=(function(){
var X={tideMul:1,post:false,night:0};
var W=function(){return Math.max(1,renderer.domElement.width)},Hh=function(){return Math.max(1,renderer.domElement.height)};
/* ---------- 后期：HDR + Bloom + 调色 + 暗角 + 冲击波 + 闪光 ---------- */
var rtOpt={type:THREE.HalfFloatType,depthBuffer:true};
var rtMain=null,rtA=null,rtB=null,rtC=null,rtD=null;
var FSQ=new THREE.PlaneGeometry(2,2),qCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),qScene=new THREE.Scene(),quad=new THREE.Mesh(FSQ,null);quad.frustumCulled=false;qScene.add(quad);
var VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
var matBright=new THREE.ShaderMaterial({uniforms:{t:{value:null},thr:{value:0.9}},vertexShader:VS,depthTest:false,depthWrite:false,
  fragmentShader:'uniform sampler2D t;uniform float thr;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;float l=dot(c,vec3(0.2126,0.7152,0.0722));gl_FragColor=vec4(c*smoothstep(thr,thr+0.6,l),1.);}'});
var matBlur=new THREE.ShaderMaterial({uniforms:{t:{value:null},dir:{value:new THREE.Vector2()}},vertexShader:VS,depthTest:false,depthWrite:false,
  fragmentShader:'uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*0.227;c+=texture2D(t,vUv+dir*1.384).rgb*0.316;c+=texture2D(t,vUv-dir*1.384).rgb*0.316;c+=texture2D(t,vUv+dir*3.23).rgb*0.07;c+=texture2D(t,vUv-dir*3.23).rgb*0.07;gl_FragColor=vec4(c,1.);}'});
var U={tCol:{value:null},tB1:{value:null},tB2:{value:null},bloom:{value:0.55},flashC:{value:new THREE.Color(1,1,1)},flash:{value:0},
  shC:{value:new THREE.Vector2(0.5,0.5)},shT:{value:0},shA:{value:0},asp:{value:1},vig:{value:0.55},sat:{value:1.06},tide:{value:0},night:{value:0},time:{value:0}};
var matComp=new THREE.ShaderMaterial({uniforms:U,vertexShader:VS,depthTest:false,depthWrite:false,
  fragmentShader:['uniform sampler2D tCol,tB1,tB2;uniform float bloom,flash,shT,shA,asp,vig,sat,tide,night,time;uniform vec3 flashC;uniform vec2 shC;varying vec2 vUv;',
  'void main(){vec2 uv=vUv;',
  ' if(shT>0.){vec2 d=uv-shC;d.x*=asp;float r=length(d),w=shT*0.85,k=smoothstep(0.07,0.,abs(r-w))*shA*(1.-shT);uv-=normalize(d+1e-5)/vec2(asp,1.)*k*0.035;}',
  ' vec3 c=texture2D(tCol,uv).rgb;vec3 b=texture2D(tB1,uv).rgb*0.6+texture2D(tB2,uv).rgb*0.8;c+=b*bloom;',
  ' float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,sat+tide*0.12);',
  ' c=mix(c,c*vec3(0.92,1.0,1.08),night*0.35);c+=vec3(0.02,0.09,0.08)*tide*(0.4+0.6*smoothstep(0.,1.,vUv.y));',
  ' vec2 q=(vUv-0.5)*vec2(asp*0.85,1.);c*=mix(1.,smoothstep(1.15,0.28,length(q)),vig);',
  ' c+=flashC*flash;gl_FragColor=vec4(c,1.);',
  ' #include <tonemapping_fragment>\n #include <colorspace_fragment>\n}'].join('\n')});
function mkRT(w,h,s){var r=new THREE.WebGLRenderTarget(w,h,rtOpt);if(s)r.samples=s;r.texture.generateMipmaps=false;return r}
function sizeRT(){if(!X.post)return;var w=W(),h=Hh();
  if(!rtMain){rtMain=mkRT(w,h,4);rtA=mkRT(w>>1,h>>1);rtB=mkRT(w>>1,h>>1);rtC=mkRT(w>>2,h>>2);rtD=mkRT(w>>2,h>>2)}
  else{rtMain.setSize(w,h);rtA.setSize(w>>1,h>>1);rtB.setSize(w>>1,h>>1);rtC.setSize(w>>2,h>>2);rtD.setSize(w>>2,h>>2)}U.asp.value=w/h}
function pass(m,target){quad.material=m;renderer.setRenderTarget(target);renderer.render(qScene,qCam)}
var BOOST=[[M.lampOn,2.4],[M.orb,2.2],[M.vein,2.0],[M.glow,1.6],[MAT_EMIS,1.8]];
var boosted=false;
function setBoost(on){if(on===boosted)return;boosted=on;BOOST.forEach(function(b){b[0].color.multiplyScalar(on?b[1]:1/b[1])});M.crystal.emissiveIntensity=on?2.0:1;M.lampRed.emissiveIntensity=on?2.2:0.9}
X.setPost=function(on){X.post=!!on;setBoost(X.post);sizeRT()};
X.render=function(){
  if(!X.post){renderer.setRenderTarget(null);renderer.render(scene,camera);return}
  if(!rtMain)sizeRT();
  var tm=renderer.toneMapping;
  renderer.setRenderTarget(rtMain);renderer.render(scene,camera);
  matBright.uniforms.t.value=rtMain.texture;pass(matBright,rtA);
  matBlur.uniforms.t.value=rtA.texture;matBlur.uniforms.dir.value.set(1/rtA.width,0);pass(matBlur,rtB);
  matBlur.uniforms.t.value=rtB.texture;matBlur.uniforms.dir.value.set(0,1/rtA.height);pass(matBlur,rtA);
  matBlur.uniforms.t.value=rtA.texture;matBlur.uniforms.dir.value.set(2/rtA.width,0);pass(matBlur,rtC);
  matBlur.uniforms.t.value=rtC.texture;matBlur.uniforms.dir.value.set(0,2/rtC.height);pass(matBlur,rtD);
  matBlur.uniforms.t.value=rtD.texture;matBlur.uniforms.dir.value.set(2/rtC.width,0);pass(matBlur,rtC);
  matBlur.uniforms.t.value=rtC.texture;matBlur.uniforms.dir.value.set(0,2/rtC.height);pass(matBlur,rtD);
  U.tCol.value=rtMain.texture;U.tB1.value=rtA.texture;U.tB2.value=rtD.texture;
  pass(matComp,null)};
window.addEventListener('resize',function(){setTimeout(sizeRT,0)});

/* ---------- 粒子池 ---------- */
var NP=2400,pPos=new Float32Array(NP*3),pCol=new Float32Array(NP*3),pSz=new Float32Array(NP),pA=new Float32Array(NP),pVel=new Float32Array(NP*3),pLife=new Float32Array(NP),pMax=new Float32Array(NP),pG=new Float32Array(NP),pS0=new Float32Array(NP),pi=0;
var pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));pGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));pGeo.setAttribute('sz',new THREE.BufferAttribute(pSz,1));pGeo.setAttribute('al',new THREE.BufferAttribute(pA,1));
var pMat=new THREE.ShaderMaterial({uniforms:{sc:{value:600}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:'attribute float sz;attribute float al;attribute vec3 color;varying vec3 vC;varying float vA;uniform float sc;void main(){vC=color;vA=al;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*sc/max(0.5,-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-0.5;float d=length(p);float a=smoothstep(0.5,0.0,d);a=a*a*(0.6+0.4*smoothstep(0.18,0.,d));gl_FragColor=vec4(vC*a*vA*1.6,1.);}'});
var pts=new THREE.Points(pGeo,pMat);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);
var _col=new THREE.Color();
function emit(x,y,z,col,vx,vy,vz,life,size,grav){var i=pi;pi=(pi+1)%NP;_col.set(col);
  pPos[i*3]=x;pPos[i*3+1]=y;pPos[i*3+2]=z;pVel[i*3]=vx;pVel[i*3+1]=vy;pVel[i*3+2]=vz;pCol[i*3]=_col.r;pCol[i*3+1]=_col.g;pCol[i*3+2]=_col.b;
  pLife[i]=life;pMax[i]=life;pS0[i]=size;pSz[i]=size;pG[i]=grav||0;pA[i]=1}
X.burst=function(p,col,n,spd,up,life,size,grav){for(var i=0;i<n;i++){var a=Math.random()*6.283,e=Math.random()*1.4-0.2,s=spd*(0.4+Math.random()*0.8);
  emit(p.x,p.y,p.z,col,Math.cos(a)*Math.cos(e)*s,Math.sin(e)*s+(up||0),Math.sin(a)*Math.cos(e)*s,(life||1)*(0.6+Math.random()*0.6),(size||0.12)*(0.6+Math.random()*0.8),grav)}};
X.rise=function(p,col,n,r,h,life,size){for(var i=0;i<n;i++){var a=Math.random()*6.283,d=Math.sqrt(Math.random())*r;emit(p.x+Math.cos(a)*d,p.y+Math.random()*0.2,p.z+Math.sin(a)*d,col,0,h*(0.5+Math.random()),0,life*(0.6+Math.random()*0.6),size*(0.6+Math.random()*0.8),0)}};
function updParticles(dt){for(var i=0;i<NP;i++){if(pLife[i]<=0){if(pA[i]){pA[i]=0;pSz[i]=0}continue}
  pLife[i]-=dt;var k=Math.max(0,pLife[i]/pMax[i]);pVel[i*3+1]-=pG[i]*dt;var dr=Math.exp(-dt*1.6);pVel[i*3]*=dr;pVel[i*3+1]*=dr;pVel[i*3+2]*=dr;
  pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;pA[i]=Math.min(1,k*2.2);pSz[i]=pS0[i]*(0.4+0.6*Math.sqrt(k))}
  pGeo.attributes.position.needsUpdate=pGeo.attributes.color.needsUpdate=pGeo.attributes.sz.needsUpdate=pGeo.attributes.al.needsUpdate=true}

/* ---------- 法阵 / 光环 / 光柱 / 雷电 ---------- */
function cvTex(sz,draw){var c=document.createElement('canvas');c.width=c.height=sz;draw(c.getContext('2d'),sz);var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
var baguaTex=cvTex(512,function(g,s){var c=s/2;g.translate(c,c);g.strokeStyle='#fff';g.fillStyle='#fff';g.lineCap='round';
  [[0.97,6],[0.9,2],[0.62,4],[0.55,2],[0.3,3]].forEach(function(r){g.lineWidth=r[1];g.beginPath();g.arc(0,0,c*r[0],0,7);g.stroke()});
  var tri=[[1,1,1],[0,0,0],[0,1,0],[1,0,1],[1,1,0],[0,1,1],[1,0,0],[0,0,1]];
  for(var i=0;i<8;i++){g.save();g.rotate(i*Math.PI/4);for(var k=0;k<3;k++){var y=-c*(0.7+k*0.055),w=c*0.15;g.lineWidth=9;if(tri[i][k]){g.beginPath();g.moveTo(-w,y);g.lineTo(w,y);g.stroke()}else{g.beginPath();g.moveTo(-w,y);g.lineTo(-w*0.2,y);g.moveTo(w*0.2,y);g.lineTo(w,y);g.stroke()}}g.restore()}
  g.font='bold '+(c*0.09)+'px serif';g.textAlign='center';g.textBaseline='middle';var rs='乾坤震巽坎离艮兑天地风雷水火山泽';
  for(i=0;i<16;i++){g.save();g.rotate(i*Math.PI/8+0.2);g.fillText(rs[i],0,-c*0.935+c*0.0);g.restore()}
  for(i=0;i<24;i++){g.save();g.rotate(i*Math.PI/12);g.fillRect(-2,-c*0.6,4,c*0.06);g.restore()}
  g.lineWidth=3;g.beginPath();for(i=0;i<6;i++){var a=i/6*Math.PI*2-Math.PI/2;g[i?'lineTo':'moveTo'](Math.cos(a)*c*0.5,Math.sin(a)*c*0.5)}g.closePath();g.stroke();
  g.beginPath();for(i=0;i<6;i++){var a2=i/6*Math.PI*2-Math.PI/2+Math.PI/6;g[i?'lineTo':'moveTo'](Math.cos(a2)*c*0.5,Math.sin(a2)*c*0.5)}g.closePath();g.stroke();
  g.beginPath();g.arc(0,0,c*0.22,0,7);g.fill();});
var ringTex=cvTex(256,function(g,s){var gr=g.createRadialGradient(s/2,s/2,s*0.3,s/2,s/2,s/2);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(0.75,'rgba(255,255,255,0.9)');gr.addColorStop(0.85,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,s,s)});
var beamTex=cvTex(64,function(g,s){var gr=g.createLinearGradient(0,0,s,0);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(0.5,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,s,s)});
var live=[];
/* v6.9.3：同时存在的法阵/光柱等特效最多 FX_MAX 个，超出时提前收掉最早的（一键布局、批量升级时不再瞬间多出上百次绘制） */
var FX_MAX=24;
function addFx(o,life,upd){o.renderOrder=6;while(live.length>=FX_MAX){var L0=live.shift();scene.remove(L0.o);if(L0.o.geometry&&L0.o.geometry.dispose&&L0.o.geometry!==FSQ)L0.o.geometry.dispose();if(L0.o.material&&L0.o.material.dispose)L0.o.material.dispose()}
  scene.add(o);live.push({o:o,t:0,life:life,u:upd})}
function bMat(tex,col,op){return new THREE.MeshBasicMaterial({map:tex,color:new THREE.Color(col).multiplyScalar(X.post?2:1),transparent:true,opacity:op||1,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,toneMapped:!X.post})}
X.circle=function(p,col,r,life,spin){var m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),bMat(baguaTex,col,0));m.rotation.x=-Math.PI/2;m.position.copy(p);m.position.y+=0.06;m.scale.setScalar(r);
  addFx(m,life||2.4,function(o,k,dt){o.material.opacity=Math.min(1,k*6)*Math.min(1,(1-k)*3)*0.95;o.rotation.z+=dt*(spin||1.2);o.scale.setScalar(r*(0.8+0.2*Math.min(1,k*4)))})};
X.ring=function(p,col,r,life){var m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),bMat(ringTex,col,1));m.rotation.x=-Math.PI/2;m.position.copy(p);m.position.y+=0.1;
  addFx(m,life||1,function(o,k){var e=1-Math.pow(1-k,3);o.scale.setScalar(0.2+r*e);o.material.opacity=(1-k)})};
X.pillar=function(p,col,h,life,w){var g=new THREE.CylinderGeometry(1,1,1,24,1,true);g.translate(0,0.5,0);var m=new THREE.Mesh(g,bMat(beamTex,col,0));m.position.copy(p);
  addFx(m,life||2,function(o,k){var a=Math.min(1,k*5)*Math.min(1,(1-k)*2.5);o.material.opacity=a*0.9;o.scale.set((w||0.6)*(0.6+0.4*a),h*Math.min(1,k*4),(w||0.6)*(0.6+0.4*a));o.rotation.y+=0.05})};
var pl=new THREE.PointLight(0xbfe4ff,0,40,1.6);scene.add(pl);var plT=0;
X.lightAt=function(p,col,i){pl.position.copy(p);pl.position.y+=2;pl.color.set(col);pl.intensity=i;plT=1};
X.bolt=function(from,to,col){var segs=14,pts=[],i;for(i=0;i<=segs;i++){var t=i/segs,j=(i&&i<segs)?1:0;pts.push(new THREE.Vector3(lerp(from.x,to.x,t)+(Math.random()-0.5)*1.4*j,lerp(from.y,to.y,t),lerp(from.z,to.z,t)+(Math.random()-0.5)*1.4*j))}
  var all=[pts];for(var b=0;b<3;b++){var s=2+((Math.random()*8)|0),q=[pts[s].clone()];for(i=1;i<5;i++)q.push(q[i-1].clone().add(new THREE.Vector3((Math.random()-0.5)*1.6,-(0.6+Math.random()),(Math.random()-0.5)*1.6)));all.push(q)}
  all.forEach(function(L,k){var g=new THREE.BufferGeometry().setFromPoints(L);var m=new THREE.Line(g,new THREE.LineBasicMaterial({color:new THREE.Color(col).multiplyScalar(X.post?4:1),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:!X.post}));
    addFx(m,0.32+k*0.03,function(o,kk){o.material.opacity=(Math.random()<0.6?1:0.3)*(1-kk)})});
  X.burst(to,'#cfe8ff',30,5,1,0.6,0.18,4);X.lightAt(to,'#bcd8ff',60);X.flash('#dfeaff',0.35);X.shake(0.5)};
X.flash=function(col,a){U.flashC.value.set(col);U.flash.value=Math.max(U.flash.value,a)};
var shk=0;X.shake=function(a){shk=Math.max(shk,a)};
var _sv=new THREE.Vector3();
X.shock=function(p,a){_sv.copy(p).project(camera);if(_sv.z>1)return;U.shC.value.set(_sv.x*0.5+0.5,_sv.y*0.5+0.5);U.shT.value=0.001;U.shA.value=a||1};
/* ---------- 飘字 ---------- */
var txts=[];
X.text=function(p,str,col,big){var el=document.createElement('div');el.textContent=str;el.style.cssText='position:fixed;left:0;top:0;pointer-events:none;z-index:4;font-weight:700;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 10px '+(col||'#fff')+';color:'+(col||'#fff')+';font-size:'+(big?20:14)+'px;transition:none';
  document.body.appendChild(el);txts.push({el:el,p:p.clone(),t:0})};
function updTexts(dt){var r=canvas.getBoundingClientRect();for(var i=txts.length-1;i>=0;i--){var o=txts[i];o.t+=dt;if(o.t>1.6){o.el.remove();txts.splice(i,1);continue}
  _sv.copy(o.p);_sv.y+=o.t*0.9;_sv.project(camera);var x=r.left+(_sv.x+1)/2*r.width,y=r.top+(1-_sv.y)/2*r.height;
  o.el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+(o.t<0.15?0.6+o.t*2.7:1)+')';o.el.style.opacity=o.t>1.1?(1.6-o.t)*2:1}}

/* ---------- 音效（合成，无外部文件）---------- */
var AC=null,master=null,X_snd=true,VOL=0.5;try{var _v=parseFloat(localStorage.getItem('fk-vol'));if(_v>=0&&_v<=1)VOL=_v}catch(e){}try{X_snd=localStorage.getItem('xianxia-snd')!=='0'}catch(e){}
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=VOL;master.connect(AC.destination)}catch(e){AC=null}}if(AC&&AC.state==='suspended')AC.resume();return AC}
function tone(f,t0,dur,type,vol,f2){var a=ac();if(!a||!X_snd)return;var o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,a.currentTime+t0);if(f2)o.frequency.exponentialRampToValueAtTime(f2,a.currentTime+t0+dur);
  g.gain.setValueAtTime(0.0001,a.currentTime+t0);g.gain.exponentialRampToValueAtTime(vol||0.2,a.currentTime+t0+0.012);g.gain.exponentialRampToValueAtTime(0.0001,a.currentTime+t0+dur);o.connect(g);g.connect(master);o.start(a.currentTime+t0);o.stop(a.currentTime+t0+dur+0.05)}
function noise(t0,dur,vol,lp){var a=ac();if(!a||!X_snd)return;var n=a.sampleRate*dur,b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
  var s=a.createBufferSource();s.buffer=b;var f=a.createBiquadFilter();f.type='lowpass';f.frequency.value=lp||900;var g=a.createGain();g.gain.value=vol||0.3;s.connect(f);f.connect(g);g.connect(master);s.start(a.currentTime+t0)}
var PENTA=[523.25,587.33,659.25,783.99,880,1046.5,1174.66];
X.sfx=function(k){if(!X_snd)return;
  if(k==='coin'){tone(1318,0,0.18,'triangle',0.12);tone(1760,0.06,0.22,'triangle',0.1)}
  else if(k==='build'){noise(0,0.25,0.35,500);tone(196,0,0.3,'sine',0.25,98);tone(784,0.08,0.5,'triangle',0.08)}
  else if(k==='up'){[0,1,2,4].forEach(function(n,i){tone(PENTA[n],i*0.07,0.5,'triangle',0.12)})}
  else if(k==='chime'){[2,4,5].forEach(function(n,i){tone(PENTA[n]*(i?1:0.5),i*0.09,1.2,'sine',0.13)})}
  else if(k==='gong'){tone(110,0,2.6,'sine',0.35,98);tone(220.5,0,1.8,'triangle',0.1,200);tone(331,0,1.2,'sine',0.06)}
  else if(k==='thunder'){noise(0,1.6,0.6,380);noise(0.05,0.3,0.4,2600)}
  else if(k==='fail'){tone(220,0,0.5,'sawtooth',0.07,110)}
  else if(k==='break'){[0,2,4,5,6].forEach(function(n,i){tone(PENTA[n],i*0.06,0.9,'triangle',0.11)});tone(130,0,1.4,'sine',0.2,90)}};
var bgmT=2;function bgm(dt){if(!X_snd||!AC)return;bgmT-=dt;if(bgmT>0)return;bgmT=1.6+Math.random()*2.4;var n=PENTA[(Math.random()*5)|0]*(Math.random()<0.5?0.5:1);
  var a=AC,o=a.createOscillator(),g=a.createGain(),f=a.createBiquadFilter();f.type='lowpass';f.frequency.value=1800;o.type='triangle';o.frequency.value=n;g.gain.setValueAtTime(0.0001,a.currentTime);g.gain.exponentialRampToValueAtTime(0.05*(1-X.night*0.4),a.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.0001,a.currentTime+2.2);o.connect(f);f.connect(g);g.connect(master);o.start();o.stop(a.currentTime+2.3)}
window.addEventListener('pointerdown',function(){ac()},{once:false,passive:true});
X.suspend=function(on){try{if(AC){if(on)AC.suspend();else if(X_snd)AC.resume()}}catch(e){}};
X.setVol=function(v){VOL=Math.max(0,Math.min(1,+v||0));try{localStorage.setItem('fk-vol',String(VOL))}catch(e){}if(master)master.gain.value=VOL};X.getVol=function(){return VOL};X.sndOn=function(){return X_snd};
X.toggleSnd=function(){X_snd=!X_snd;try{localStorage.setItem('xianxia-snd',X_snd?'1':'0')}catch(e){}if(X_snd)ac();toast(X_snd?'🔊 音效已开启':'🔇 音效已关闭');return X_snd};

/* ---------- 环境：萤火 / 天灯 / 极光 ---------- */
var FF=140,ffGeo=new THREE.BufferGeometry(),ffP=new Float32Array(FF*3),ffC=new Float32Array(FF*3),ffS=new Float32Array(FF),ffA=new Float32Array(FF),ffSeed=[];
for(var i=0;i<FF;i++){var a=Math.random()*6.28,d=Math.sqrt(Math.random())*18;ffSeed.push([Math.cos(a)*d,0.4+Math.random()*2.2,Math.sin(a)*d,Math.random()*6.28]);_col.set(i%3?'#d8ff7a':'#9ff7ff');ffC[i*3]=_col.r;ffC[i*3+1]=_col.g;ffC[i*3+2]=_col.b;ffS[i]=0.12}
ffGeo.setAttribute('position',new THREE.BufferAttribute(ffP,3));ffGeo.setAttribute('color',new THREE.BufferAttribute(ffC,3));ffGeo.setAttribute('sz',new THREE.BufferAttribute(ffS,1));ffGeo.setAttribute('al',new THREE.BufferAttribute(ffA,1));
var ff=new THREE.Points(ffGeo,pMat);ff.frustumCulled=false;scene.add(ff);
var lanTex=cvTex(64,function(g,s){var gr=g.createRadialGradient(32,30,2,32,32,30);gr.addColorStop(0,'rgba(255,240,190,1)');gr.addColorStop(0.35,'rgba(255,150,60,0.9)');gr.addColorStop(1,'rgba(255,90,30,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);g.fillStyle='rgba(255,200,120,0.95)';g.fillRect(24,16,16,26)});
var lans=[];for(i=0;i<16;i++){var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:lanTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,opacity:0}));sp.scale.set(0.7,0.9,1);scene.add(sp);lans.push({s:sp,a:Math.random()*6.28,r:8+Math.random()*26,y:Math.random()*30,v:0.5+Math.random()*0.5})}
var auMat=new THREE.ShaderMaterial({uniforms:{time:{value:0},k:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.BackSide,fog:false,
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float time,k;varying vec3 vP;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec3 d=normalize(vP);float a=atan(d.z,d.x);float y=d.y;float c=n(vec2(a*6.+time*0.05,time*0.1))*0.6+n(vec2(a*17.-time*0.08,1.3))*0.4;float band=smoothstep(0.15,0.35,y)*smoothstep(0.75,0.4,y);float cur=pow(c,2.2)*band;vec3 col=mix(vec3(0.15,1.,0.65),vec3(0.55,0.35,1.),smoothstep(0.25,0.65,y+c*0.2));gl_FragColor=vec4(col*cur*k*1.4,1.);}'});
var aurora=new THREE.Mesh(new THREE.SphereGeometry(420,48,20,0,Math.PI*2,0,Math.PI*0.5),auMat);aurora.renderOrder=-8;aurora.visible=false;scene.add(aurora);

/* ---------- 灵潮 ---------- */
X.tide={on:0,t:0,next:150,k:0};
X.sim=function(){var td=X.tide;
  if(td.on){td.t--;if((td.t%3)===0&&orbs.length<9)spawnOrb();if(td.t<=0){td.on=0;X.tideMul=1;td.next=240+((Math.random()*120)|0);toast('🌊 灵潮渐退，天地复归平静')}}
  else{td.next--;if(td.next<=0&&S.day>=1){td.on=1;td.t=45;X.tideMul=2;toast('🌊 灵潮涌动！45 秒内修炼速度 ×2，灵光大量涌现，快去拾取');X.sfx('gong');
    var hb=S.buildings.filter(function(b){return b.type==='hall'})[0];if(hb&&hb.mesh){hb.mesh.getWorldPosition(_sv);X.ring(_sv,'#8ff0ff',26,3);X.circle(_sv,'#8ff0ff',7,4,0.4);X.rise(_sv,'#9ff7ff',80,6,3,2.5,0.25)}}}};
/* ---------- 灵光连击 ---------- */
var combo={n:0,t:-9};
X.orb=function(ob){ob.o.getWorldPosition(_sv);var now=performance.now()/1000;combo.n=now-combo.t<3.5?combo.n+1:0;combo.t=now;
  var p=_sv.clone();X.burst(p,'#ffe9a0',34,3.2,0.6,0.9,0.16,0.6);X.ring(p.clone().setY(p.y-0.45),'#ffd76a',2.2,0.7);X.sfx('coin');
  var bonus=combo.n?Math.round((12+4*S.level)*0.25*Math.min(combo.n,8)):0;if(X.tide.on)bonus+=8+2*S.level;if(bonus)S.res.qi=Math.min(qiCap(),S.res.qi+bonus);
  X.text(p,(combo.n?'连击×'+(combo.n+1)+' ':'')+'✨+'+(12+4*S.level+bonus),'#ffe9a0',combo.n>=3);try{navigator.vibrate&&navigator.vibrate(10)}catch(e){}};
/* ---------- 灵晶簇点击聚气 ---------- */
X.crystalTap=function(b){if(!b||b.type!=='crystal')return false;var now=performance.now()/1000;if(b._cd&&now<b._cd)return false;b._cd=now+30;
  var q=Math.round((30+15*S.level)*mult(b.lvl));S.res.qi=Math.min(qiCap(),S.res.qi+q);b.mesh.getWorldPosition(_sv);var p=_sv.clone().setY(_sv.y+0.6);
  X.burst(p,'#9ff3ff',46,3,1.2,1.1,0.16,0.4);X.ring(_sv,'#8fefff',3,0.9);X.pillar(_sv,'#8fefff',4,1.2,0.35);X.sfx('chime');X.text(p,'聚气 +'+q,'#aef4ff',true);toast('🔮 晶簇汇聚灵气 +'+q+'（30 秒后可再聚）');return true};

/* ---------- 事件挂钩 ---------- */
function bpos(b){if(!b||!b.mesh)return null;b.mesh.getWorldPosition(_sv);return _sv.clone()}
X.onPlace=function(b){var p=bpos(b);if(!p)return;var s=B[b.type].s;X.ring(p,'#ffe6a0',2.2*s,0.9);X.burst(p,'#d9c7a0',26*s,2.4,0.8,0.8,0.18,2);X.rise(p,'#ffe9b0',18*s,0.9*s,1.6,1.2,0.12);X.circle(p,'#ffd98a',1.1*s,1.4,2);X.sfx('build');
  b.mesh.scale.set(1,0.01,1);b._grow=0};
X.onUp=function(b){var p=bpos(b);if(!p)return;var s=B[b.type].s;X.circle(p,'#ffe08a',1.4*s,2.2);X.pillar(p,'#ffe08a',6,1.6,0.5*s);X.rise(p,'#fff0b8',40,1.0*s,2.6,1.6,0.16);X.text(p.clone().setY(p.y+2),B[b.type].name+' Lv'+b.lvl,'#ffe08a',true);X.sfx('up')};
X.onDemo=function(p){if(!p)return;X.burst(p,'#a08a70',40,2.6,1,1,0.22,3);X.ring(p,'#d0c0a0',2,0.8);X.shake(0.2);X.sfx('build')};
X.onBreak=function(d,ok){if(!d.mesh)return;d.mesh.getWorldPosition(_sv);var p=_sv.clone(),c='#'+new THREE.Color(REALM_COL[d.realm]).getHexString();
  if(ok){X.circle(p,c,1.6,2.6,1.8);X.pillar(p,c,9,2.2,0.45);X.rise(p,c,60,0.8,3,1.8,0.18);X.ring(p,c,4,1.2);X.shock(p,0.7);X.flash(c,0.12);X.sfx('break');X.text(p.clone().setY(p.y+1.4),'突破 · '+REALMS[d.realm],'#fff3c0',true);
    if(d.realm>=2)X.tribulation(p,d.realm)}
  else{X.burst(p,'#ff5a4a',30,2,0.4,0.9,0.14,1.5);X.ring(p,'#ff6a55',1.6,0.8);X.shake(0.25);X.sfx('fail')}};
/* v6.9.4 雷劫：金丹起突破引动劫云——旋转乌云、逐道落雷（2+境界，最多 6 道），每道雷在地面炸出光斑与电光，天色压暗 */
X.trib=0;
X.tribulation=function(p,realm){var n=Math.min(6,2+realm),top=p.clone();top.y+=15;X.trib=Math.max(X.trib,1.4+n*0.32);
  var c=document.createElement('canvas');c.width=c.height=128;var q=c.getContext('2d'),g=q.createRadialGradient(64,64,6,64,64,64);g.addColorStop(0,'rgba(20,24,40,0.95)');g.addColorStop(0.55,'rgba(40,46,70,0.8)');g.addColorStop(1,'rgba(60,66,90,0)');q.fillStyle=g;q.fillRect(0,0,128,128);
  q.strokeStyle='rgba(150,170,230,0.35)';q.lineWidth=3;for(var a=0;a<5;a++){q.beginPath();for(var t=0;t<40;t++){var r=8+t*1.4,ang=a*1.256+t*0.16;q.lineTo(64+Math.cos(ang)*r,64+Math.sin(ang)*r)}q.stroke()}
  var cl=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:0,depthWrite:false,fog:false,side:THREE.DoubleSide}));cl.rotation.x=-Math.PI/2;cl.position.copy(top);
  var life=1.2+n*0.34;addFx(cl,life,function(o,k,dt){o.material.opacity=Math.min(1,k*5)*Math.min(1,(1-k)*4)*0.92;o.rotation.z+=dt*1.6;o.scale.setScalar(9*(0.6+0.4*Math.min(1,k*3)))});
  for(var i=0;i<n;i++)(function(i){setTimeout(function(){var to=p.clone().add(new THREE.Vector3((Math.random()-0.5)*1.4*(i?1:0),0,(Math.random()-0.5)*1.4*(i?1:0)));var fr=top.clone().add(new THREE.Vector3((Math.random()-0.5)*4,0,(Math.random()-0.5)*4));
      X.bolt(fr,to,i===n-1?'#e8d8ff':'#cfe4ff');X.sfx('thunder');bolt.intensity=3;
      var gl=new THREE.Mesh(new THREE.PlaneGeometry(2,2),bMat(ringTex,i===n-1?'#d9c4ff':'#bfe0ff',1));gl.rotation.x=-Math.PI/2;gl.position.copy(to);gl.position.y+=0.08;
      addFx(gl,0.9,function(o,k){o.scale.setScalar(0.6+2.6*(1-Math.pow(1-k,3)));o.material.opacity=(1-k)});if(i===n-1){X.shake(1);X.ring(to,'#e8d8ff',5,1.2)}},320+i*300)})(i)};
X.onLevel=function(){var hb=S.buildings.filter(function(b){return b.type==='hall'})[0],p=bpos(hb)||new THREE.Vector3();
  X.circle(p,'#ffd36a',6,3.2,0.7);X.ring(p,'#ffd36a',16,1.8);X.pillar(p,'#ffe8a0',16,2.6,1.4);X.rise(p,'#ffe9b0',120,5,3,2.4,0.24);X.flash('#fff0c0',0.3);X.shock(p,1.2);X.sfx('gong')};
X.onAscend=function(){var hb=S.buildings.filter(function(b){return b.type==='gate'})[0]||S.buildings.filter(function(b){return b.type==='hall'})[0],p=bpos(hb)||new THREE.Vector3();
  X.pillar(p,'#ffffff',60,4.5,2.2);X.circle(p,'#fff3c0',9,4.5,0.5);X.ring(p,'#ffffff',40,2.5);X.flash('#ffffff',0.6);X.shock(p,1.5);X.rise(p,'#fff6d0',220,10,5,3.5,0.3);X.sfx('gong');setTimeout(function(){X.sfx('break')},600)};
X.onIsland=function(def){var p=def.group.position.clone();X.circle(p,'#9ff0ff',def.r*1.2,3.4,0.5);X.ring(p,'#9ff0ff',def.r*4,2);X.rise(p,'#c8fbff',120,def.r*1.6,3,2.6,0.25);X.flash('#e8fbff',0.2);X.sfx('chime')};
X.onToast=function(msg){
  if(/击退|退散|饱食/.test(msg)){var hb=S.buildings.filter(function(b){return b.type==='shield'||b.type==='hall'})[0],p=bpos(hb)||new THREE.Vector3();
    if(/护山大阵/.test(msg)){X.ring(p,'#8fd8ff',18,1.6);X.circle(p,'#8fd8ff',8,2.6,1);X.flash('#cfefff',0.25);X.shock(p,1);X.sfx('gong')}
    else{for(var k=0;k<2;k++){var q=p.clone().add(new THREE.Vector3((Math.random()-0.5)*8,0,(Math.random()-0.5)*8));X.burst(q,'#ffb070',40,4,1,0.9,0.2,2)}X.shake(0.5);X.sfx('thunder')}}
  else if(/灵石自天而降|收下灵石|获得灵石/.test(msg)){var hb2=S.buildings.filter(function(b){return b.type==='hall'})[0],p2=bpos(hb2);if(p2){for(var i=0;i<60;i++)emit(p2.x+(Math.random()-0.5)*10,p2.y+8+Math.random()*6,p2.z+(Math.random()-0.5)*10,'#9ff3ff',0,-4,0,1.6,0.18,2);X.sfx('coin')}}
  else if(/秘境归来|探索队带回|秘境现世/.test(msg)){var mb=S.buildings.filter(function(b){return b.type==='mystic'})[0],p3=bpos(mb);if(p3){X.pillar(p3,'#c7a6ff',7,1.8,0.5);X.circle(p3,'#c7a6ff',1.5,2)}X.sfx('chime')}
  else if(/天象转为/.test(msg)&&S.wx==='storm'){X.sfx('thunder');X.flash('#dfe8ff',0.2)}};

/* ---------- 每帧 ---------- */
var owned0=null,lvl0=null,asc0=null,boltT=6;X.resetWatch=function(){owned0=null};
X.update=function(dt,time){if(X.trib>0)X.trib=Math.max(0,X.trib-dt);
  if(!owned0){owned0=S.owned.slice();lvl0=S.level;asc0=S.ascended}
  for(var i=0;i<S.owned.length;i++)if(S.owned[i]&&!owned0[i]){X.onIsland(ISLANDS[i])}owned0=S.owned.slice();
  if(S.level>lvl0)X.onLevel();lvl0=S.level;if(S.ascended&&!asc0)X.onAscend();asc0=S.ascended;
  var d=clamp((0.5+0.5*Math.cos((S.t-0.25)*Math.PI*2))*1.15,0,1);X.night=1-d;U.night.value=X.night;
  latticeMat.emissiveIntensity=X.night*(X.post?1.4:0.7);
  updParticles(dt);U.time.value=time;
  for(i=live.length-1;i>=0;i--){var L=live[i];L.t+=dt;var k=L.t/L.life;if(k>=1){scene.remove(L.o);L.o.geometry.dispose&&L.o.geometry!==FSQ&&L.o.geometry.dispose();L.o.material.dispose();live.splice(i,1);continue}L.u(L.o,k,dt)}
  updTexts(dt);
  if(U.flash.value>0)U.flash.value=Math.max(0,U.flash.value-dt*1.8);
  if(U.shT.value>0){U.shT.value+=dt*1.2;if(U.shT.value>=1)U.shT.value=0}
  if(plT>0){plT-=dt*3;pl.intensity*=Math.max(0,plT);if(plT<=0)pl.intensity=0}
  if(shk>0){camera.position.x+=(Math.random()-0.5)*shk*0.5;camera.position.y+=(Math.random()-0.5)*shk*0.5;shk=Math.max(0,shk-dt*1.6)}
  // 建造生长
  S.buildings.forEach(function(b){if(b._grow!==undefined&&b.mesh){b._grow+=dt*2.2;var e=Math.min(1,b._grow),s=e<1?1-Math.pow(1-e,3)*1.0+Math.sin(e*Math.PI)*0.08:1;b.mesh.scale.set(1,Math.max(0.01,s),1);if(e>=1){b.mesh.scale.set(1,1,1);delete b._grow}}});
  // 萤火（夜）
  var nk=clamp((X.night-0.45)*2.5,0,1);ff.visible=nk>0.01;if(ff.visible){var g0=ISLANDS[0].group.position;for(i=0;i<FF;i++){var s=ffSeed[i];ffP[i*3]=g0.x+s[0]+Math.sin(time*0.4+s[3])*0.8;ffP[i*3+1]=g0.y+s[1]+Math.sin(time*0.9+s[3]*2)*0.3;ffP[i*3+2]=g0.z+s[2]+Math.cos(time*0.35+s[3])*0.8;ffA[i]=nk*(0.4+0.6*Math.max(0,Math.sin(time*2.2+s[3]*5)))}
    ffGeo.attributes.position.needsUpdate=ffGeo.attributes.al.needsUpdate=true}
  // 天灯
  lans.forEach(function(l){l.y+=dt*l.v;if(l.y>42){l.y=0;l.a=Math.random()*6.28}var r=l.r;l.s.position.set(Math.cos(l.a+time*0.01)*r,-2+l.y,Math.sin(l.a+time*0.01)*r);l.s.material.opacity=nk*Math.min(1,l.y/4)*Math.min(1,(42-l.y)/6)});
  // 灵潮
  var td=X.tide;td.k+=((td.on?1:0)-td.k)*Math.min(1,dt*0.8);U.tide.value=td.k;aurora.visible=td.k>0.01;auMat.uniforms.k.value=td.k*(0.55+X.night*0.6);auMat.uniforms.time.value=time;aurora.position.copy(camera.position);
  if(td.on&&Math.random()<dt*5){var I=ISLANDS[(Math.random()*ISLANDS.length)|0];if(S.owned[I.id]){var a=Math.random()*6.28,rr=Math.random()*I.Rw*0.8;emit(I.group.position.x+Math.cos(a)*rr,I.group.position.y+0.3,I.group.position.z+Math.sin(a)*rr,'#9ff7ff',0,1.4,0,2.4,0.22,0)}}
  // 雷暴天象偶发落雷
  if(S.wx==='storm'){boltT-=dt;if(boltT<=0){boltT=4+Math.random()*7;var a2=Math.random()*6.28,r2=30+Math.random()*50,to=new THREE.Vector3(cam.tx+Math.cos(a2)*r2,-12,cam.tz+Math.sin(a2)*r2);X.bolt(to.clone().setY(40),to,'#d8e6ff');X.sfx('thunder')}}
  // 晶簇冷却光环
  S.buildings.forEach(function(b){if(b.type==='crystal'&&b.mesh){var rdy=!b._cd||performance.now()/1000>=b._cd;b.mesh.traverse(function(o){if(o.userData.cring){o.visible=rdy;o.rotation.z+=dt;o.scale.setScalar(0.42*(1+Math.sin(time*3)*0.06))}})}});
  bgm(dt);
};
return X})();

/* ================= 守山实战（Hark v4）================= */
var DF=(function(){
var D={active:false};
var I0=function(){return ISLANDS[0]};
/* ---------- 灵兽模型 ---------- */
var furM=new THREE.MeshStandardMaterial({color:0x3a4256,roughness:0.85,metalness:0.0});
var furM2=new THREE.MeshStandardMaterial({color:0x232838,roughness:0.9});
var bossM=new THREE.MeshStandardMaterial({color:0x5a2320,roughness:0.75,emissive:0x2a0500,emissiveIntensity:0.6});
var bossM2=new THREE.MeshStandardMaterial({color:0x2a0e0c,roughness:0.8});
var stripeM=new THREE.MeshStandardMaterial({color:0x101418,emissive:0x52e0ff,emissiveIntensity:1.6,roughness:0.5});
var stripeB=new THREE.MeshStandardMaterial({color:0x100604,emissive:0xff6a2a,emissiveIntensity:2.0,roughness:0.5});
var eyeM=new THREE.MeshBasicMaterial({color:new THREE.Color(0x9ff8ff).multiplyScalar(2.2),toneMapped:false});
var eyeB=new THREE.MeshBasicMaterial({color:new THREE.Color(0xffc040).multiplyScalar(2.6),toneMapped:false});
var hornM=new THREE.MeshStandardMaterial({color:0xe8dcc0,roughness:0.4,metalness:0.1});
var swordM=new THREE.MeshBasicMaterial({color:new THREE.Color(0xbfefff).multiplyScalar(2.4),toneMapped:false});
var swordGold=new THREE.MeshBasicMaterial({color:new THREE.Color(0xffe08a).multiplyScalar(2.6),toneMapped:false});
var G={body:new THREE.CapsuleGeometry(0.28,0.62,6,12),head:new THREE.SphereGeometry(0.22,14,10),snout:new THREE.ConeGeometry(0.11,0.3,10),
  ear:new THREE.ConeGeometry(0.07,0.2,6),leg:new THREE.CylinderGeometry(0.06,0.045,0.42,8),paw:new THREE.SphereGeometry(0.065,8,6),
  tail:new THREE.ConeGeometry(0.09,0.62,8),eye:new THREE.SphereGeometry(0.035,8,6),stripe:new THREE.TorusGeometry(0.29,0.022,6,20,Math.PI),
  mane:new THREE.ConeGeometry(0.06,0.24,5),horn:new THREE.ConeGeometry(0.045,0.36,8),sword:new THREE.BoxGeometry(0.05,0.03,0.7),hilt:new THREE.BoxGeometry(0.16,0.04,0.05)};
G.leg.translate(0,-0.21,0);G.tail.translate(0,0.31,0);G.body.rotateX(Math.PI/2);G.snout.rotateX(Math.PI/2);G.horn.translate(0,0.18,0);
function part(p,geo,mat,x,y,z,sx,sy,sz){var m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(sx!==undefined)m.scale.set(sx,sy===undefined?sx:sy,sz===undefined?sx:sz);m.castShadow=true;p.add(m);return m}
function makeBeast(boss){var g=new THREE.Group(),b=new THREE.Group();g.add(b);
  var fm=boss?bossM:furM,dm=boss?bossM2:furM2,st=boss?stripeB:stripeM,em=boss?eyeB:eyeM;
  var body=part(b,G.body,fm,0,0.62,0,1,0.92,1);
  for(var i=0;i<3;i++){var s=part(b,G.stripe,st,0,0.62,-0.22+i*0.22,1,1,1);s.rotation.y=Math.PI/2;s.rotation.z=Math.PI/2;s.castShadow=false}
  var neck=new THREE.Group();neck.position.set(0,0.78,0.5);b.add(neck);
  part(neck,G.head,fm,0,0.06,0.06,1,0.92,1.1);part(neck,G.snout,dm,0,0.0,0.3,1,0.8,1);
  part(neck,G.eye,em,0.09,0.11,0.21);part(neck,G.eye,em,-0.09,0.11,0.21);
  var e1=part(neck,G.ear,dm,0.11,0.27,0.0);e1.rotation.z=-0.3;var e2=part(neck,G.ear,dm,-0.11,0.27,0.0);e2.rotation.z=0.3;
  for(i=0;i<7;i++){var mn=part(b,G.mane,dm,0,0.86+Math.sin(i*0.5)*0.05,0.38-i*0.13);mn.rotation.x=-1.0-i*0.05}
  if(boss){var h1=part(neck,G.horn,hornM,0.1,0.22,-0.02);h1.rotation.set(-0.7,0,-0.35);var h2=part(neck,G.horn,hornM,-0.1,0.22,-0.02);h2.rotation.set(-0.7,0,0.35)}
  var legs=[];[[0.16,0.38],[-0.16,0.38],[0.16,-0.36],[-0.16,-0.36]].forEach(function(q){var L=new THREE.Group();L.position.set(q[0],0.46,q[1]);b.add(L);part(L,G.leg,dm,0,0,0);part(L,G.paw,dm,0,-0.42,0.03,1,0.7,1.3);legs.push(L)});
  var tail=new THREE.Group();tail.position.set(0,0.72,-0.6);b.add(tail);var tm=part(tail,G.tail,dm,0,0,0);tail.rotation.x=-2.2;
  // 血条
  var hb=new THREE.Sprite(new THREE.SpriteMaterial({color:0x000000,transparent:true,opacity:0.55,depthTest:false,fog:false}));hb.scale.set(0.9,0.08,1);hb.position.y=1.35;hb.renderOrder=20;g.add(hb);
  var hf=new THREE.Sprite(new THREE.SpriteMaterial({color:boss?0xff7a3a:0xff4a4a,depthTest:false,fog:false}));hf.scale.set(0.86,0.05,1);hf.position.y=1.35;hf.renderOrder=21;hf.center.set(0,0.5);hf.position.x=-0.43;g.add(hf);
  hb.visible=hf.visible=false;
  return {g:g,b:b,neck:neck,legs:legs,tail:tail,hb:hb,hf:hf}}

/* ---------- HUD ---------- */
var css=document.createElement('style');css.textContent=
 '#dfHud{position:fixed;left:50%;top:calc(58px + var(--sat));transform:translateX(-50%);z-index:12;padding:7px 12px;min-width:220px;text-align:center;display:none}'+
 '#dfHud .t{font-weight:700;color:#ffd98a;font-size:14px}#dfHud .s{font-size:12px;opacity:.85;margin-top:2px}'+
 '#dfHp{height:9px;border-radius:5px;background:rgba(0,0,0,.5);margin-top:5px;overflow:hidden;border:1px solid rgba(255,255,255,.15)}#dfHp i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#4fd1ff,#9ff7ff);transition:width .2s}'+
 '#dfBar{position:fixed;left:0;right:0;bottom:0;z-index:12;display:none;justify-content:center;gap:8px;padding:10px 8px calc(10px + var(--sab));background:linear-gradient(transparent,rgba(5,10,20,.75))}'+
 '#dfBar .sk{position:relative;width:74px;height:74px;border-radius:16px;font-size:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;overflow:hidden;padding:0}'+
 '#dfBar .sk b{font-size:24px;line-height:1}#dfBar .sk small{font-size:10.5px;opacity:.75}#dfBar .sk i{position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.6);pointer-events:none}'+
 '#dfBar .sk:disabled{opacity:.5}#dfTip{position:fixed;left:50%;bottom:calc(104px + var(--sab));transform:translateX(-50%);z-index:12;font-size:12.5px;color:#cfe8ff;text-shadow:0 1px 3px #000;display:none;pointer-events:none;white-space:nowrap}'+
 'body.dfOn #bar,body.dfOn #actions,body.dfOn #goal,body.dfOn #bGoal,body.dfOn #islands,body.dfOn #fbar,body.dfOn #info,body.dfOn #pbar{visibility:hidden!important}';
document.head.appendChild(css);
var hud=document.createElement('div');hud.id='dfHud';hud.className='panel';hud.innerHTML='<div class="t" id="dfT"></div><div class="s" id="dfS"></div><div id="dfHp"><i id="dfHpI"></i></div>';document.body.appendChild(hud);
var bar=document.createElement('div');bar.id='dfBar';document.body.appendChild(bar);
var tip=document.createElement('div');tip.id='dfTip';tip.textContent='点击灵兽附近施放剑气 · 弟子会自动御剑迎敌';document.body.appendChild(tip);
var SK=[
 {id:'thunder',ic:'⚡',nm:'天雷',qi:30,cd:8},
 {id:'swords',ic:'🗡️',nm:'万剑归宗',qi:80,cd:20},
 {id:'array',ic:'🛡️',nm:'护山阵',qi:0,cd:25,need:function(){return S.buildings.some(function(b){return b.type==='pillar'||b.type==='shield'})}},
 {id:'flee',ic:'🏳️',nm:'撤阵',qi:0,cd:0}];
var skEl={},skCd={};
SK.forEach(function(s){var b=document.createElement('button');b.className='btn sk';b.innerHTML='<b>'+s.ic+'</b>'+s.nm+'<small>'+(s.qi?s.qi+' 灵气':s.id==='array'?'需阵柱':s.id==='flee'?'放弃':'')+'</small><i></i>';
  b.onclick=function(e){e.stopPropagation();cast(s.id)};bar.appendChild(b);skEl[s.id]=b;skCd[s.id]=0});

/* ---------- 状态 ---------- */
var beasts=[],projs=[],wave=0,waves=3,toSpawn=0,spawnT=0,gateHP=100,gateMax=100,kills=0,swingT=0,tapCd=0,pillarT=0,dT=[],tgt=new THREE.Vector3(),tmp=new THREE.Vector3(),tmp2=new THREE.Vector3(),endT=0,boss=false,result=null;
function target(){var hb=S.buildings.filter(function(b){return b.type==='hall'})[0];if(hb&&hb.mesh){hb.mesh.getWorldPosition(tgt)}else tgt.copy(I0().group.position);tgt.y=I0().group.position.y+0.25;return tgt}
function groundY(x,z){var g=I0().group.position;return g.y+0.25+topH(I0(),(x-g.x)/T,(z-g.z)/T)}
function lvl(){return S.level||1}
D.start=function(){if(D.active)return;D.active=true;result=null;wave=0;kills=0;boss=false;
  var pil=S.buildings.filter(function(b){return b.type==='pillar'}).length,sh=S.buildings.some(function(b){return b.type==='shield'});
  gateMax=Math.round((100+10*lvl()+40*pil+(sh?120:0))*SC.gateMul());gateHP=gateMax;waves=lvl()>=3?3:2;
  try{setTool(null);select(null)}catch(e){}
  if(viewMode==='follow'||viewMode==='orbit')setView('free',true);
  var t=target();camGoal={tx:t.x,tz:t.z,dist:27,pitch:0.78,yaw:cam.yaw};
  document.body.classList.add('dfOn');hud.style.display='block';bar.style.display='flex';tip.style.display='block';setTimeout(function(){tip.style.display='none'},6000);
  for(var k in skCd)skCd[k]=0;nextWave();XF.sfx('gong');XF.flash('#ff6a4a',0.18);XF.shake(0.4)};
function nextWave(){wave++;var n=Math.min(14,2+lvl()+wave*2);toSpawn=n;spawnT=0.6;
  if(wave===waves&&lvl()>=2){boss=true}
  toast('🐺 第 '+wave+'/'+waves+' 波灵兽自云海杀来'+(wave===waves&&lvl()>=2?'，妖王亲至！':''));XF.sfx('thunder')}
function spawn(isBoss){var o=makeBeast(isBoss),a=Math.random()*Math.PI*2,g=I0().group.position,R=I0().r*T;
  var sc=isBoss?2.4:1.15+Math.random()*0.3;o.g.scale.setScalar(sc);
  var e={o:o,boss:isBoss,sc:sc,hp:0,mh:0,sp:(isBoss?1.5:2.3+Math.random()*0.8)*(1+wave*0.06),dmg:isBoss?20:4+lvl(),atk:0,st:0,ph:Math.random()*6,stage:0,t:0,
    from:new THREE.Vector3(g.x+Math.cos(a)*(R+9),g.y-9,g.z+Math.sin(a)*(R+9)),land:new THREE.Vector3(g.x+Math.cos(a)*(R-2.5),0,g.z+Math.sin(a)*(R-2.5)),off:(Math.random()-0.5)*1.6,kb:new THREE.Vector3()};
  e.land.y=groundY(e.land.x,e.land.z);e.mh=e.hp=Math.round((isBoss?320:34)*(1+0.32*(lvl()-1))*(1+wave*0.18));
  o.g.position.copy(e.from);scene.add(o.g);beasts.push(e);
  XF.ring(e.land,isBoss?'#ff7a3a':'#b07cff',isBoss?5:2.2,1.1);XF.rise(e.from,isBoss?'#ff8a4a':'#a07aff',isBoss?40:12,1.2,4,1.2,0.22);
  if(isBoss){XF.flash('#ff7040',0.25);XF.shake(0.7);XF.sfx('thunder');XF.text(e.land.clone().setY(e.land.y+3),'妖王 · 赤焰狼','#ff9a5a',true)}}
function hurt(e,dmg,col,silent){if(e.hp<=0)return;e.hp-=dmg;e.flash=0.12;e.o.hb.visible=e.o.hf.visible=true;
  e.o.g.getWorldPosition(tmp);tmp.y+=1.2*e.sc;if(!silent)XF.text(tmp,'-'+Math.round(dmg),col||'#ffe9a0',dmg>=60);
  if(e.hp<=0){die(e)}}
function die(e){kills++;e.o.g.getWorldPosition(tmp);var p=tmp.clone();p.y+=0.5*e.sc;
  XF.burst(p,e.boss?'#ff9a5a':'#8fe8ff',e.boss?120:36,e.boss?6:3.2,1.2,1.1,e.boss?0.3:0.18,1.5);XF.ring(p.clone().setY(p.y-0.4),e.boss?'#ffb070':'#9ff3ff',e.boss?8:2.6,0.9);
  XF.rise(p,'#c8fbff',e.boss?60:10,0.6*e.sc,2.5,1.6,0.16);XF.sfx(e.boss?'break':'coin');
  var q=e.boss?60+20*lvl():4+lvl();S.res.qi=Math.min(qiCap(),S.res.qi+q);
  if(e.boss){XF.shock(p,1.2);XF.flash('#fff0c0',0.3);XF.shake(0.8)}
  e.dead=0.0001}
function remove(e){scene.remove(e.o.g);e.o.hb.material.dispose();e.o.hf.material.dispose()}

/* ---------- 飞剑 ---------- */
function fire(from,e,dmg,gold,spd){var g=new THREE.Group(),s=new THREE.Mesh(G.sword,gold?swordGold:swordM);g.add(s);var h=new THREE.Mesh(G.hilt,gold?swordGold:swordM);h.position.z=-0.3;g.add(h);
  g.position.copy(from);scene.add(g);projs.push({g:g,e:e,dmg:dmg,gold:gold,sp:spd||16,t:0})}
function updProjs(dt){for(var i=projs.length-1;i>=0;i--){var p=projs[i];p.t+=dt;
  if(!p.e||p.e.hp<=0){var alt=nearest(p.g.position,99);if(alt)p.e=alt;else{scene.remove(p.g);projs.splice(i,1);continue}}
  p.e.o.g.getWorldPosition(tmp);tmp.y+=0.6*p.e.sc;tmp2.subVectors(tmp,p.g.position);var d=tmp2.length();
  if(d<0.35+0.2*p.e.sc||p.t>3){hurt(p.e,p.dmg,p.gold?'#ffe08a':'#bff0ff');XF.burst(p.g.position,p.gold?'#ffe08a':'#bff3ff',10,2.4,0.3,0.4,0.12,0);scene.remove(p.g);projs.splice(i,1);continue}
  var mv=Math.min(d,p.sp*dt);p.g.position.addScaledVector(tmp2,mv/d);p.g.lookAt(tmp);
  if(Math.random()<0.7)XF.burst(p.g.position,p.gold?'#ffd98a':'#9fe6ff',1,0.2,0,0.35,0.1,0)}}
function nearest(p,maxd){var best=null,bd=maxd*maxd;beasts.forEach(function(e){if(e.hp<=0||e.stage<1)return;e.o.g.getWorldPosition(tmp2);var d=tmp2.distanceToSquared(p);if(d<bd){bd=d;best=e}});return best}

/* ---------- 技能 ---------- */
function front(){var t=target(),best=null,bd=1e9;beasts.forEach(function(e){if(e.hp<=0||e.stage<1)return;var d=e.o.g.position.distanceToSquared(t);if(d<bd){bd=d;best=e}});return best}
function aoe(p,r,dmg,col){var n=0;beasts.forEach(function(e){if(e.hp<=0)return;var d=Math.hypot(e.o.g.position.x-p.x,e.o.g.position.z-p.z);if(d<r+0.3*e.sc){hurt(e,dmg*(d<r*0.5?1:0.7),col);n++}});return n}
function cast(id){if(!D.active)return;var s=SK.filter(function(q){return q.id===id})[0];
  if(id==='flee'){finish(false,true);return}
  if(skCd[id]>0)return;if(s.need&&!s.need()){toast('需先建造护山阵柱或护山大阵');return}
  if(s.qi&&S.res.qi<s.qi){toast('灵气不足（需 '+s.qi+'）');return}
  if(s.qi)S.res.qi-=s.qi;skCd[id]=s.cd;
  if(id==='thunder'){var e=front();if(!e){skCd[id]=0;S.res.qi+=s.qi;toast('暂无灵兽');return}
    var p=e.o.g.position.clone();p.y=groundY(p.x,p.z);XF.bolt(p.clone().add(new THREE.Vector3(0,22,0)),p,'#cfe4ff');XF.sfx('thunder');XF.circle(p,'#bcd8ff',2.6,1.4,2);
    setTimeout(function(){var q=p.clone().add(new THREE.Vector3((Math.random()-0.5)*2,0,(Math.random()-0.5)*2));XF.bolt(q.clone().setY(q.y+20),q,'#e0ecff')},160);
    aoe(p,3.6,70+25*lvl(),'#d8ecff')}
  else if(id==='swords'){var t=target();XF.circle(t,'#ffe08a',5,2.2,1.5);XF.pillar(t,'#ffe08a',14,1.6,1);XF.sfx('break');XF.flash('#fff3c0',0.18);
    beasts.forEach(function(e){if(e.hp<=0||e.stage<1)return;for(var k=0;k<4;k++)(function(k){setTimeout(function(){if(!D.active)return;var from=e.o.g.position.clone().add(new THREE.Vector3((Math.random()-0.5)*3,9+k*1.5,(Math.random()-0.5)*3));fire(from,e,30+12*lvl(),true,22)},k*110)})(k)})}
  else if(id==='array'){var t2=target();XF.ring(t2,'#8fd8ff',30,1.6);XF.circle(t2,'#8fd8ff',10,3,0.8);XF.flash('#cfefff',0.25);XF.shock(t2,1.2);XF.sfx('gong');XF.shake(0.5);
    beasts.forEach(function(e){if(e.hp<=0||e.stage<1)return;var dx=e.o.g.position.x-t2.x,dz=e.o.g.position.z-t2.z,d=Math.hypot(dx,dz)||1;if(d<16){e.kb.set(dx/d*9,0,dz/d*9);e.st=3;hurt(e,25+8*lvl(),'#bfe8ff')}});
    gateHP=Math.min(gateMax,gateHP+gateMax*0.15)}
  updBar()}
D.tap=function(cx,cy){if(!D.active)return false;if(tapCd>0)return true;
  var r=canvas.getBoundingClientRect();ndc.set(((cx-r.left)/r.width)*2-1,-((cy-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);
  var o=ray.ray.origin,d=ray.ray.direction;if(d.y>=0)return true;var gy=I0().group.position.y+0.3,t=(gy-o.y)/d.y;var p=o.clone().addScaledVector(d,t);
  tapCd=0.3;var hitN=0;
  // 屏幕距离也算命中
  beasts.forEach(function(e){if(e.hp<=0||e.stage<1)return;e.o.g.getWorldPosition(tmp);tmp.y+=0.5*e.sc;var v=tmp.clone().project(camera);var sx=r.left+(v.x+1)/2*r.width,sy=r.top+(1-v.y)/2*r.height;
    var dd=Math.min(Math.hypot(sx-cx,sy-cy)/40,Math.hypot(e.o.g.position.x-p.x,e.o.g.position.z-p.z)/2.4);if(dd<1){hurt(e,(16+7*lvl())*(dd<0.5?1.3:1),'#fff3c0');hitN++}});
  XF.ring(p,'#fff0c0',2.4,0.5);XF.burst(p,'#fff0c0',hitN?24:10,2.6,1,0.5,0.14,1);
  var sw=new THREE.Group();sw.add(new THREE.Mesh(G.sword,swordGold));sw.children[0].scale.set(2,2,2);sw.position.copy(p).add(new THREE.Vector3(0,6,0));sw.rotation.x=Math.PI/2;scene.add(sw);dT.push({g:sw,y:p.y,t:0});
  XF.sfx(hitN?'coin':'fail');try{navigator.vibrate&&navigator.vibrate(hitN?18:6)}catch(e){}return true};

/* ---------- 结算 ---------- */
function finish(win,fled){if(!D.active)return;D.active=false;
  var left=beasts.filter(function(e){return e.hp>0}).length;
  beasts.forEach(function(e){if(e.hp>0){e.o.g.getWorldPosition(tmp);XF.burst(tmp,'#a07aff',20,2,1,0.8,0.18,0)}remove(e)});beasts=[];projs.forEach(function(p){scene.remove(p.g)});projs=[];
  document.body.classList.remove('dfOn');hud.style.display='none';bar.style.display='none';tip.style.display='none';
  var n=S.disciples.length,gard=S.buildings.filter(function(b){return b.type==='beast'}).length,mul=1+0.25*gard;
  if(win){var rep=Math.round((25+12*lvl())*mul*(boss?1.4:1)),st=Math.round((120+70*lvl()+kills*8)*mul),pl=1+lvl()+(boss?2:0);
    S.rep+=rep;S.res.stone+=st;S.res.pill+=pl;S.stats.def=(S.stats.def||0)+1;S.stats.kill=(S.stats.kill||0)+kills;
    var t=target();XF.pillar(t,'#ffe8a0',18,2.6,1.4);XF.circle(t,'#ffd36a',6,3,0.7);XF.rise(t,'#ffe9b0',120,6,3,2.4,0.24);XF.sfx('gong');
    modal('🏆 守山大捷','斩杀灵兽 <b>'+kills+'</b> 头'+(boss?'，妖王伏诛':'')+'，山门剩余 '+Math.round(gateHP/gateMax*100)+'%。<br>声望 +'+rep+' · 灵石 +'+st+' · 灵丹 +'+pl+(gard?'<br>（灵兽园驯兽加成 +'+gard*25+'%）':''),[{label:'收下战利品',primary:true,fn:function(){}}],true)}
  else{var ls=Math.round(n*14+left*10),lw=Math.round(n*7+left*5);S.res.stone=Math.max(0,S.res.stone-ls);S.res.wood=Math.max(0,S.res.wood-lw);S.stats.kill=(S.stats.kill||0)+kills;
    modal(fled?'🏳️ 撤阵避战':'💥 山门失守',(fled?'弟子退守内殿，':'灵兽冲破山门，')+'宗门损失灵石 '+ls+'、灵木 '+lw+'。斩杀灵兽 '+kills+' 头。<br>提示：多建护山阵柱、提升弟子境界，下次更易守住。',[{label:'重整旗鼓',primary:true,fn:function(){}}],true)}
  refreshAll()}
function updBar(){SK.forEach(function(s){var b=skEl[s.id],c=skCd[s.id],m=s.cd||1;b.querySelector('i').style.height=(c>0?c/m*100:0)+'%';b.disabled=(s.need&&!s.need())||(s.qi&&S.res.qi<s.qi)})}
function updHud(){var left=beasts.filter(function(e){return e.hp>0}).length+toSpawn;
  $('dfT').textContent='🐺 守山之战 · 第 '+wave+'/'+waves+' 波';$('dfS').textContent='剩余灵兽 '+left+' · 已斩 '+kills+' · 山门 '+Math.max(0,Math.round(gateHP))+'/'+gateMax+' · 灵气 '+Math.floor(S.res.qi);
  var k=Math.max(0,gateHP/gateMax),el=$('dfHpI');el.style.width=(k*100)+'%';el.style.background=k>0.5?'linear-gradient(90deg,#4fd1ff,#9ff7ff)':k>0.25?'linear-gradient(90deg,#ffb04a,#ffd98a)':'linear-gradient(90deg,#ff4a4a,#ff8a6a)'}

/* ---------- 每帧 ---------- */
var hudT=0;
D.update=function(dt,time){
  for(var i=dT.length-1;i>=0;i--){var s=dT[i];s.t+=dt;s.g.position.y-=dt*40;if(s.g.position.y<=s.y+0.3||s.t>0.5){scene.remove(s.g);dT.splice(i,1)}}
  if(!D.active)return;
  if($('modal').style.display==='flex')return;
  tapCd-=dt;for(var k in skCd)if(skCd[k]>0)skCd[k]=Math.max(0,skCd[k]-dt);
  // 生成
  if(toSpawn>0){spawnT-=dt;if(spawnT<=0){spawnT=0.7+Math.random()*0.6;toSpawn--;spawn(boss&&toSpawn===0&&wave===waves)}}
  var t=target();
  beasts.forEach(function(e){var g=e.o.g;e.t+=dt;
    if(e.dead){e.dead+=dt;g.scale.setScalar(e.sc*Math.max(0.01,1-e.dead*2.5));g.position.y-=dt*0.5;return}
    if(e.flash>0){e.flash-=dt;e.o.b.position.x=(Math.random()-0.5)*0.06}else e.o.b.position.x=0;
    e.o.hf.scale.x=0.86*Math.max(0,e.hp/e.mh);
    var run=0;
    if(e.stage===0){var k=Math.min(1,e.t/1.3);g.position.lerpVectors(e.from,e.land,k);g.position.y=lerp(e.from.y,e.land.y,k)+Math.sin(k*Math.PI)*7;g.lookAt(e.land.x,g.position.y,e.land.z);run=1;
      if(k>=1){e.stage=1;XF.burst(e.land,'#c0b090',14,2,0.6,0.6,0.16,2);XF.ring(e.land,'#a090ff',1.6,0.5)}}
    else{
      if(e.kb.lengthSq()>0.01){g.position.addScaledVector(e.kb,dt);e.kb.multiplyScalar(Math.exp(-dt*4))}
      if(e.st>0){e.st-=dt}
      else{var dx=t.x-g.position.x,dz=t.z-g.position.z,d=Math.hypot(dx,dz),stopR=e.boss?4.2:3.2+Math.abs(e.off);
        var ang=Math.atan2(dx,dz)+e.off*0.35*Math.min(1,d/10);
        if(d>stopR){var mv=e.sp*dt;g.position.x+=Math.sin(ang)*mv;g.position.z+=Math.cos(ang)*mv;g.rotation.y=ang;run=1}
        else{g.rotation.y=Math.atan2(dx,dz);e.atk-=dt;if(e.atk<=0){e.atk=e.boss?1.6:1.2;e.lunge=0.35;gateHP-=e.dmg;
          XF.burst(tmp.set(g.position.x+dx/d*1.2,g.position.y+0.6,g.position.z+dz/d*1.2),'#ff6a4a',12,2,0.5,0.5,0.14,1);XF.flash('#ff3a2a',0.08);XF.shake(e.boss?0.4:0.15);
          if(gateHP<=0){finish(false);return}}}}
      g.position.y=groundY(g.position.x,g.position.z)}
    // 动画
    var w=time*(run?11:3)*(e.boss?0.7:1)+e.ph,amp=run?0.7:0.08;
    e.o.legs[0].rotation.x=Math.sin(w)*amp;e.o.legs[3].rotation.x=Math.sin(w)*amp;e.o.legs[1].rotation.x=-Math.sin(w)*amp;e.o.legs[2].rotation.x=-Math.sin(w)*amp;
    e.o.b.position.y=run?Math.abs(Math.sin(w))*0.06:0;e.o.b.rotation.x=run?Math.sin(w*2)*0.04:0;e.o.tail.rotation.z=Math.sin(time*6+e.ph)*0.4;
    if(e.lunge>0){e.lunge-=dt;e.o.neck.position.z=0.5+Math.sin((0.35-e.lunge)/0.35*Math.PI)*0.25;e.o.neck.rotation.x=0.2}else{e.o.neck.position.z=0.5;e.o.neck.rotation.x=Math.sin(time*2+e.ph)*0.05}
  });
  if(!D.active)return;
  for(i=beasts.length-1;i>=0;i--)if(beasts[i].dead&&beasts[i].dead>0.45){remove(beasts[i]);beasts.splice(i,1)}
  // 弟子御剑
  S.disciples.forEach(function(d){if(d.away||d.isl!==0||!d.mesh)return;d._fc=(d._fc||Math.random())-dt;if(d._fc>0)return;
    d.mesh.getWorldPosition(tmp);tmp.y+=0.6;var e=nearest(tmp,26);if(!e){d._fc=0.5;return}
    d._fc=Math.max(0.55,1.9-d.realm*0.25)*(0.8+Math.random()*0.4);fire(tmp.clone(),e,(9+d.realm*7)*(1+0.1*lvl()),d.realm>=3,14+d.realm*2)});
  // 阵柱放电
  pillarT-=dt;if(pillarT<=0){pillarT=1.8;S.buildings.forEach(function(b){if(b.type!=='pillar'||!b.mesh)return;b.mesh.getWorldPosition(tmp);tmp.y+=2.2;var e=nearest(tmp,13);if(!e)return;
    e.o.g.getWorldPosition(tmp2);tmp2.y+=0.5*e.sc;beam(tmp.clone(),tmp2.clone());hurt(e,(20+6*lvl())*mult(b.lvl),'#9fe0ff')})}
  updProjs(dt);
  hudT+=dt;if(hudT>0.15){hudT=0;updHud();updBar()}
  // 波次推进
  if(toSpawn===0&&!beasts.some(function(e){return e.hp>0})){if(wave>=waves){if(!beasts.length&&!projs.length)finish(true)}else if(!beasts.length){nextWave()}}
};
function beam(a,b){var g=new THREE.BufferGeometry().setFromPoints([a,b]);var m=new THREE.Line(g,new THREE.LineBasicMaterial({color:new THREE.Color(0x9fe8ff).multiplyScalar(3),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));
  scene.add(m);var t0=performance.now();(function f(){var k=(performance.now()-t0)/300;if(k>=1){scene.remove(m);g.dispose();m.material.dispose();return}m.material.opacity=1-k;requestAnimationFrame(f)})();XF.burst(b,'#bfefff',8,1.6,0.3,0.4,0.12,0)}
D.debug=function(){return{beasts:beasts.length,wave:wave,gate:gateHP,kills:kills,projs:projs.length}};
return D})();

/* ================= v5 · 仙门规制：五峰分工 / 中轴 / 新建筑 / 弟子晋升 / 一键布局 ================= */
var SC=(function(){
var C={};
/* ---------- 建筑模型 ---------- */
function offParts(g,dx,dz,fn){
  var lens={},nk=g.children.length;if(PB)for(var k in PB)lens[k]=PB[k].length;
  fn(g);
  if(PB)for(var k2 in PB)for(var i=lens[k2];i<PB[k2].length;i++){PB[k2][i].x+=dx;PB[k2][i].z+=dz}
  for(var j=nk;j<g.children.length;j++){g.children[j].position.x+=dx;g.children[j].position.z+=dz}}
function sHall(g,o){
  var y0=o.y0||0.28,w=o.w,d=o.d,h=o.h;
  xumi(g,w+0.42,d+0.46,0,y0,M.marble,M.stoneL);
  for(var st=0;st<3;st++)add(g,GEO.box,M.marble,0,0.05+st*(y0/3),d/2+0.42-st*0.09,0.56,y0/3,0.16);
  add(g,GEO.box,o.wall||M.wall,0,y0+h/2,-0.04,w-0.08,h,d-0.14);
  var n=o.cols||4,xs=[];for(var i=0;i<n;i++)xs.push(-w/2+w*i/(n-1));
  xs.forEach(function(x){colR(g,x,d/2+0.04,y0,h,0.045);colR(g,x,-d/2-0.04,y0,h,0.045)});
  for(i=0;i<n-1;i++){var cx=(xs[i]+xs[i+1])/2;if(i===((n-1)>>1)&&o.door){add(g,GEO.box,M.dark,cx,y0+h*0.42,d/2-0.06,(xs[1]-xs[0])*0.62,h*0.84,0.04)}else lattice(g,cx,y0+h*0.47,d/2-0.06+0.001,(xs[1]-xs[0])*0.82,h*0.86,0)}
  beam(g,0,y0+h-0.03,d/2+0.05,w+0.12,0.08,0);beam(g,0,y0+h-0.03,-d/2-0.05,w+0.12,0.08,0);
  add(g,GEO.box,M.lacq,0,y0+h+0.02,0,w+0.16,0.04,d+0.16);
  dougong(g,w+0.1,d+0.1,y0+h+0.05,0.72);
  roof(g,w+0.6,d+0.62,o.rh||0.42,o.roof||M.tile,y0+h+0.12);
  if(o.plaque)plaque(g,o.plaque,0,y0+h*0.86,d/2+0.1,o.pw||0.56,0.17);
  if(o.lant!==false){hangLantern(g,-w/2+0.12,y0+h-0.16,d/2+0.08,0.8);hangLantern(g,w/2-0.12,y0+h-0.16,d/2+0.08,0.8)}
  return y0}
function banner(g,x,z,h,col){add(g,GEO.cyl8,M.woodD,x,h/2,z,0.022,h,0.022);add(g,GEO.sphLow,M.gold,x,h+0.03,z,0.04);
  add(g,GEO.box,col||M.red,x+(x<0?0.1:-0.1),h-0.36,z,0.18,0.6,0.012);add(g,GEO.box,M.gold,x+(x<0?0.1:-0.1),h-0.05,z,0.22,0.03,0.02)}
function stele(g,x,z,s){add(g,GEO.box,M.stoneL,x,0.06*s,z,0.34*s,0.12*s,0.18*s);add(g,GEO.box,M.marble,x,0.36*s,z,0.26*s,0.5*s,0.07*s);add(g,GEO.box,M.dark,x,0.36*s,z+0.036*s,0.16*s,0.36*s,0.004);roof(g,0.32*s,0.12*s,0.06*s,M.dark,0.62*s)}
function pine(g,x,z,s){add(g,GEO.cyl8,M.bark,x,0.4*s,z,0.05*s,0.8*s,0.06*s);for(var i=0;i<3;i++)add(g,GEO.cone,M.leafD,x,(0.6+i*0.28)*s,z,(0.42-i*0.11)*s,0.42*s,(0.42-i*0.11)*s)}

B.shanmen={name:'山门牌坊',icon:'⛩️',s:2,lvl:1,unique:true,cost:{stone:200,wood:80},desc:'四柱三间的仙门牌坊，宗门门面。招募弟子费用 -20%；每 20 秒声望 +等级；守山之战山门血量 +15%。建在主峰中轴最前端可成中轴之势。'};
BM.shanmen=function(g){
  add(g,GEO.box,M.marble,0,0.02,0,0.9,0.04,3.9);add(g,GEO.box,M.stoneL,0,0.045,0,0.7,0.02,3.9);
  [-1.65,-0.55,0.55,1.65].forEach(function(x){add(g,GEO.box,M.marble,x,0.16,0.2,0.3,0.32,0.36);add(g,GEO.box,M.stoneL,x,0.06,0.2,0.36,0.12,0.42);colR(g,x,0.2,0.32,x*x<1?1.85:1.5,0.075)});
  beam(g,0,2.05,0.2,1.3,0.16,0);beam(g,0,1.62,0.2,1.3,0.1,0);beam(g,-1.1,1.68,0.2,1.2,0.13,0);beam(g,1.1,1.68,0.2,1.2,0.13,0);
  offParts(g,0,0.2,function(g){dougong(g,1.3,0.22,2.14,0.6);roof(g,1.75,0.62,0.34,M.tileBlue,2.2)});
  [-1.1,1.1].forEach(function(x){offParts(g,x,0.2,function(g){roof(g,1.3,0.55,0.26,M.tileBlue,1.78)})});
  plaque(g,'浮空仙门',0,1.84,0.29,0.9,0.26);
  lion(g,-1.15,0,1.05,0.75,0);lion(g,1.15,0,1.05,0.75,0);
  [-1.85,1.85].forEach(function(x){add(g,GEO.box,M.marble,x,0.1,1.55,0.3,0.2,0.3);add(g,GEO.cyl8,M.marble,x,0.95,1.55,0.075,1.5,0.075);var c=add(g,GEO.box,M.marble,x,1.45,1.55,0.42,0.1,0.05);add(g,GEO.sphLow,M.marble,x,1.75,1.55,0.1,0.08,0.1)});
  stoneLamp(g,-0.7,0,-1.3,0.8);stoneLamp(g,0.7,0,-1.3,0.8);
};
B.bell={name:'钟鼓楼',icon:'🔔',s:1,lvl:2,cost:{stone:150,wood:80},prod:{qi:0.5},desc:'东钟西鼓，晨钟暮鼓。灵气 +0.5/秒；每逢新的一日，钟鼓齐鸣，全宗弟子修为 +3%（最多计两座）。左右对称立于大殿之前可成中轴之势。'};
BM.bell=function(g){
  var b=findB(g.userData.bid),drum=b&&(b.x+0.5)<0&&tiles.get(tkey(b.x,b.z))&&tiles.get(tkey(b.x,b.z)).isl===0;
  xumi(g,1.5,1.5,0,0.36,M.marble,M.stoneL);
  add(g,GEO.box,M.wall,0,0.36+0.3,0,1.1,0.6,1.1);add(g,GEO.box,M.dark,0,0.36+0.22,0.552,0.3,0.44,0.02);
  add(g,GEO.cylHi,M.dark,0,0.36+0.44,0.552,0.15,0.02,0.15).rotation.x=Math.PI/2;
  beam(g,0,0.92,0.57,1.16,0.07,0);
  add(g,GEO.box,M.woodD,0,1.0,0,1.36,0.06,1.36);var bw=0.64;balus(g,-bw,bw,bw,bw,1.03,0.1,M.lacq);balus(g,-bw,-bw,bw,-bw,1.03,0.1,M.lacq);balus(g,-bw,-bw,-bw,bw,1.03,0.1,M.lacq);balus(g,bw,-bw,bw,bw,1.03,0.1,M.lacq);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(c){colR(g,c[0]*0.44,c[1]*0.44,1.03,0.6,0.04)});
  beam(g,0,1.6,0.46,0.98,0.06,0);beam(g,0,1.6,-0.46,0.98,0.06,0);beam(g,0.46,1.6,0,0.98,0.06,Math.PI/2);beam(g,-0.46,1.6,0,0.98,0.06,Math.PI/2);
  if(drum){var dr=add(g,GEO.cylHi,M.red,0,1.3,0,0.26,0.34,0.26);dr.rotation.x=Math.PI/2;[-0.17,0.17].forEach(function(z){var r=add(g,GEO.cylHi,M.gold,0,1.3,z,0.27,0.02,0.27);r.rotation.x=Math.PI/2});add(g,GEO.box,M.woodD,0,1.1,0,0.5,0.05,0.08)}
  else{add(g,GEO.cyl8,M.woodD,0,1.6,0,0.02,0.1,0.02);add(g,GEO.sphHi,M.bronze,0,1.42,0,0.19,0.16,0.19);add(g,GEO.cylHi,M.bronze,0,1.3,0,0.2,0.2,0.2);add(g,GEO.cylHi,M.bronze,0,1.2,0,0.23,0.04,0.23)}
  dougong(g,1.0,1.0,1.65,0.6);roof(g,1.45,1.45,0.55,M.tile,1.7);
  plaque(g,drum?'鼓楼':'钟楼',0,0.84,0.58,0.36,0.12);
};
B.lingguan={name:'灵官殿',icon:'👺',s:2,lvl:2,unique:true,cost:{stone:300,wood:150},desc:'供奉护法灵官，镇守山门。守山之战山门血量 +35%；灵兽潮时可请灵官显圣无损退敌。立于大殿与山门之间可成中轴之势。'};
BM.lingguan=function(g){
  var y0=sHall(g,{w:2.5,d:1.45,h:0.95,y0:0.34,roof:M.tile,rh:0.52,plaque:'灵官殿',pw:0.7,cols:6,door:true,wall:M.red});
  add(g,GEO.box,M.lacq,0,y0+0.18,0.3,0.5,0.3,0.3);var st=add(g,GEO.sphHi,M.gold,0,y0+0.48,0.3,0.12,0.18,0.12);add(g,GEO.sphLow,M.lampOn,0,y0+0.66,0.38,0.035);
  ding(g,0,0,1.55,0.95);banner(g,-1.75,1.5,2.0,M.red);banner(g,1.75,1.5,2.0,M.red);stoneLamp(g,-1.1,0,1.7,0.8);stoneLamp(g,1.1,0,1.7,0.8);
};
B.arena={name:'演武场',icon:'🥋',s:2,lvl:3,unique:true,cost:{stone:500,wood:250},slots:2,desc:'宗门大比之地。提供 2 个修炼位（每级 +1）；每 3 分钟可举办一次宗门大比，前三名获修为与声望，魁首可破格晋升。'};
BM.arena=function(g){
  add(g,GEO.box,M.marble,0,0.12,0,3.8,0.24,3.8);add(g,GEO.box,M.stoneL,0,0.25,0,3.5,0.03,3.5);
  add(g,GEO.cylHi,M.marble,0,0.275,0,1.05,0.02,1.05);var t=add(g,GEO.tor,M.gold,0,0.29,0,1.0,1.0,0.25);t.rotation.x=Math.PI/2;
  add(g,GEO.cylHi,M.dark,0,0.29,0,0.32,0.012,0.32);add(g,GEO.sphHi,M.white,0.14,0.295,0,0.12,0.006,0.12);add(g,GEO.sphHi,M.dark,-0.14,0.296,0,0.12,0.006,0.12);
  for(var i=0;i<8;i++){var a=i*Math.PI/4;for(var k=0;k<3;k++){var r=0.62+k*0.11,br=((i*5+k*3)%3===0);
    if(br){[-1,1].forEach(function(s){var p=add(g,GEO.box,M.dark,Math.cos(a)*r+Math.sin(a)*s*0.09,0.295,Math.sin(a)*r-Math.cos(a)*s*0.09,0.13,0.01,0.05);p.rotation.y=-a+Math.PI/2})}
    else{var p2=add(g,GEO.box,M.dark,Math.cos(a)*r,0.295,Math.sin(a)*r,0.32,0.01,0.05);p2.rotation.y=-a+Math.PI/2}}}
  balus(g,-1.8,-1.8,1.8,-1.8,0.25,0.16,M.lacq);balus(g,-1.8,-1.8,-1.8,1.8,0.25,0.16,M.lacq);balus(g,1.8,-1.8,1.8,1.8,0.25,0.16,M.lacq);
  balus(g,-1.8,1.8,-0.5,1.8,0.25,0.16,M.lacq);balus(g,0.5,1.8,1.8,1.8,0.25,0.16,M.lacq);
  for(var s2=0;s2<3;s2++)add(g,GEO.box,M.marble,0,0.04+s2*0.08,2.0-s2*0.1,0.9,0.08,0.14);
  [-1.25,1.25].forEach(function(x){add(g,GEO.box,M.woodD,x,0.75,-1.55,0.9,0.05,0.06);add(g,GEO.box,M.woodD,x,0.45,-1.55,0.9,0.05,0.06);add(g,GEO.box,M.woodD,x-0.45,0.6,-1.55,0.05,0.7,0.06);add(g,GEO.box,M.woodD,x+0.45,0.6,-1.55,0.05,0.7,0.06);
    for(var j=0;j<5;j++){var sx=x-0.32+j*0.16;add(g,GEO.cyl6,M.iron,sx,0.85,-1.52,0.012,1.2,0.012);add(g,GEO.cone,M.iron,sx,1.5,-1.52,0.025,0.1,0.025)}});
  var dr=add(g,GEO.cylHi,M.red,0,0.9,-1.45,0.26,0.24,0.26);dr.rotation.x=Math.PI/2;add(g,GEO.box,M.woodD,0,0.55,-1.45,0.06,0.6,0.06);
  [[-1.75,-1.75],[1.75,-1.75],[-1.75,1.75],[1.75,1.75]].forEach(function(c,i){add(g,GEO.cyl8,M.woodD,c[0],1.1,c[1],0.025,2.2,0.025);add(g,GEO.box,[M.red,M.silk,M.red,M.silk][i],c[0]+(c[0]<0?0.16:-0.16),1.95,c[1],0.3,0.4,0.012)});
};
B.merit={name:'功德殿',icon:'📋',s:1,lvl:2,unique:true,cost:{stone:250,wood:120},desc:'发布宗门委托：每 3 日刷新 3 件（3 级起 4 件），交付物资换取声望与稀缺资源。'};
BM.merit=function(g){sHall(g,{w:1.45,d:0.95,h:0.6,roof:M.tileGreen,rh:0.36,plaque:'功德殿'});
  [-0.42,0.42].forEach(function(x){add(g,GEO.box,M.woodD,x,0.42,0.86,0.05,0.84,0.05)});add(g,GEO.box,M.woodD,0,0.62,0.86,0.9,0.46,0.04);
  for(var i=0;i<4;i++)add(g,GEO.box,M.white,-0.3+i*0.2,0.62+(i%2?0.06:-0.04),0.885,0.14,0.18,0.005);roof(g,1.0,0.16,0.08,M.dark,0.86)};
B.chuangong={name:'传功殿',icon:'📖',s:1,lvl:3,cost:{stone:450,wood:200},boost:0.15,desc:'长老在此传授功法。全宗修炼速度 +15%（可叠加）；建成后可将筑基以上外门弟子晋升为内门弟子。'};
BM.chuangong=function(g){sHall(g,{w:1.45,d:1.0,h:0.62,roof:M.tileBlue,rh:0.38,plaque:'传功殿'});stele(g,-0.72,0.82,0.8);stele(g,0.72,0.82,0.8);ding(g,0,0,0.86,0.6)};
B.law={name:'执法堂',icon:'⚖️',s:1,lvl:3,unique:true,cost:{stone:400,wood:200},prodBoost:0.05,desc:'执掌门规，赏罚分明。全宗产出 +5%（每级 +5%）；弟子突破失败的闭关时间减半。'};
BM.law=function(g){sHall(g,{w:1.45,d:0.95,h:0.62,roof:M.tile,rh:0.38,plaque:'执法堂',wall:M.woodD});
  add(g,GEO.box,M.stoneL,0,0.08,0.84,0.5,0.16,0.2);var t=add(g,GEO.box,M.bronze,0,0.5,0.84,0.4,0.66,0.06);plaque(g,'戒',0,0.56,0.875,0.22,0.22);
  [-0.7,0.7].forEach(function(x){add(g,GEO.cyl8,M.iron,x,0.5,0.82,0.035,1.0,0.035);add(g,GEO.sphLow,M.iron,x,1.02,0.82,0.06)})};
B.ancestor={name:'祖师堂',icon:'🕯️',s:1,lvl:4,unique:true,cost:{stone:1200,wood:500,pill:20},desc:'供奉历代祖师，长明魂灯。突破失败损失的修为减半；每 15 秒声望 +等级。建于寒潭峰（后山）另享峰脉加成。'};
BM.ancestor=function(g){sHall(g,{w:1.45,d:1.0,h:0.64,roof:M.roofGold,rh:0.4,plaque:'祖师堂',door:true,cols:4});
  for(var r=0;r<3;r++){add(g,GEO.box,M.woodD,0,0.08+r*0.1,0.98-r*0.12,1.2-r*0.1,0.1,0.12);for(var i=0;i<5;i++)add(g,GEO.sphLow,M.lampOn,-0.48+i*0.24-r*0.0,0.17+r*0.1,0.98-r*0.12,0.035,0.045,0.035)}
  pine(g,-0.8,0.7,0.7);pine(g,0.8,0.7,0.7)};
B.cave={name:'真传洞府',icon:'🏔️',s:1,lvl:3,cost:{stone:350,wood:120,pill:3},desc:'依山开凿的洞府，每座可供 1 名真传弟子闭关（真传修炼速度 ×1.6）。建于紫霄峰（内门）另享峰脉加成。'};
BM.cave=function(g){
  var R=SCAN.rocks.length?function(i){return SCAN.rocks[i%SCAN.rocks.length].geo}:function(){return GEO.dode},MR=SCAN.rocks.length?M.scan:M.rock;
  [[0,0.4,-0.3,0.95,0.75,0.8],[-0.5,0.3,-0.1,0.55,0.5,0.6],[0.52,0.28,-0.05,0.5,0.45,0.55],[0.1,0.85,-0.45,0.6,0.45,0.55],[-0.3,0.15,0.35,0.3,0.2,0.3]].forEach(function(p,i){add(g,R(i),MR,p[0],p[1],p[2],p[3],p[4],p[5]).rotation.y=i*1.3});
  var m=add(g,GEO.cylHi,M.dark,0,0.32,0.38,0.26,0.1,0.32);m.rotation.x=Math.PI/2;add(g,GEO.box,M.dark,0,0.16,0.4,0.52,0.32,0.1);
  add(g,GEO.box,M.marble,-0.32,0.32,0.5,0.08,0.64,0.08);add(g,GEO.box,M.marble,0.32,0.32,0.5,0.08,0.64,0.08);add(g,GEO.box,M.marble,0,0.68,0.5,0.78,0.08,0.1);plaque(g,'洞府',0,0.8,0.56,0.32,0.11);
  var rg=mk(g,GEO.tor,M.glow,0,0.03,0.72,0.26,0.26,0.05);rg.rotation.x=Math.PI/2;rg.castShadow=false;
  pine(g,0.75,0.6,0.6);add(g,GEO.cyl,M.water,-0.62,0.02,0.62,0.22,0.02,0.18)};
function ins(after,ids){var i=ORDER.indexOf(after);if(i<0)i=ORDER.length-1;ORDER.splice.apply(ORDER,[i+1,0].concat(ids))}
ins('lamp',['shanmen']);ins('dorm',['bell','merit','lingguan']);ins('train',['arena']);ins('library',['chuangong','law','cave','ancestor']);

/* ---------- 峰脉分工 ---------- */
var ZONES=[{name:'中枢',t:['hall','shanmen','bell','lingguan','merit','law']},
 {name:'外门',t:['field','wood','mine','dorm','market']},
 {name:'丹器',t:['alchemy','forge','crystal','beast']},
 {name:'内门',t:['train','library','chuangong','cave','array','corridor','arena']},
 {name:'后山',t:['ancestor','mystic','pond','tele']}];
C.ZONES=ZONES;
function islOf(b){var t=tiles.get(tkey(b.x,b.z));return t?t.isl:0}
function zoneMul(b){var z=ZONES[islOf(b)];return z&&z.t.indexOf(b.type)>=0?1.2:1}
function lordOf(i){for(var k=0;k<S.disciples.length;k++){var d=S.disciples[k];if(d.peak===i&&(d.rank|0)>=2)return d}return null}
C.zoneMul=zoneMul;
C.bMul=function(b){var i=islOf(b);return zoneMul(b)*(lordOf(i)?1.15:1)};
C.zoneLabel=function(def){return (def.id?'已并入宗门':'宗门所在')+' · '+ZONES[def.id].name+(lordOf(def.id)?' · 峰主 '+lordOf(def.id).name:'')};

/* ---------- 中轴 ---------- */
var TPL=[{type:'hall',x:-1,z:-1,n:'宗门大殿居中'},{type:'shanmen',x:-1,z:6,n:'山门牌坊在最前'},{type:'bell',x:-4,z:4,n:'鼓楼（西）'},{type:'bell',x:3,z:4,n:'钟楼（东）'},{type:'lingguan',x:-1,z:3,n:'灵官殿在殿前'},{type:'library',x:-1,z:-4,n:'藏经阁在殿后'}];
function ctr(b){var s=B[b.type].s;return {x:b.x+s/2,z:b.z+s/2}}
function axis(){
  var m=S.buildings.filter(function(b){return islOf(b)===0}),r={hall:0,shanmen:0,lingguan:0,library:0,bell:0,score:0,full:false};
  var h=m.filter(function(b){return b.type==='hall'})[0];if(!h)return r;var hc=ctr(h);if(Math.abs(hc.x)>1.01)return r;r.hall=1;
  function on(t,test){return m.some(function(b){if(b.type!==t)return false;var c=ctr(b);return Math.abs(c.x)<=1.01&&test(c)})}
  var lg=m.filter(function(b){return b.type==='lingguan'})[0],lgz=lg?ctr(lg).z:hc.z;
  r.lingguan=on('lingguan',function(c){return c.z>hc.z+1})?1:0;
  r.shanmen=on('shanmen',function(c){return c.z>hc.z+1&&c.z>lgz})?1:0;
  r.library=on('library',function(c){return c.z<hc.z-1})?1:0;
  var bl=m.filter(function(b){return b.type==='bell'}).map(ctr),L=bl.filter(function(c){return c.x<0&&c.z>hc.z}),Rr=bl.filter(function(c){return c.x>0&&c.z>hc.z});
  r.bell=L.some(function(a){return Rr.some(function(c){return Math.abs(a.x+c.x)<=1.01&&Math.abs(a.z-c.z)<=1.01})})?1:0;
  r.score=r.shanmen+r.lingguan+r.library+r.bell;r.full=r.score===4;return r}
C.axis=axis;
var axC=null;function ax(){if(!axC||S.tickN!==axC.n){axC=axis();axC.n=S.tickN}return axC}
C.pbBonus=function(){var a=ax();return a.score*0.03+(a.full?0.05:0)};
C.cultBonus=function(){return ax().full?0.1:0};

/* ---------- 弟子身份 ---------- */
var RANKS=['杂役','外门','内门','真传'],RCOL=['#a9b1bd','#cfe3ff','#9ee6b0','#ffd36a'],RCULT=[0.85,1,1.25,1.6];
C.rankName=function(d){return '<span style="color:'+RCOL[d.rank|0]+'">'+RANKS[d.rank|0]+'</span>'+(d.peak>=0&&(d.rank|0)>=2?'·峰主':'')};
C.rankMul=function(d){return RCULT[d.rank|0]};
C.workMul=function(d){return (d.rank|0)===0?1.15:1};
function cnt(t){return S.buildings.filter(function(b){return b.type===t}).length}
function seats(){return cnt('cave')-S.disciples.filter(function(d){return (d.rank|0)===3}).length}
function promo(d){var r=d.rank|0;
  if(r===0)return {cost:{stone:60},ok:true,why:''};
  if(r===1)return {cost:{stone:200,pill:2},ok:d.realm>=1&&cnt('chuangong')>0,why:d.realm<1?'需筑基期':(cnt('chuangong')?'':'需先建传功殿')};
  if(r===2)return {cost:{stone:500,pill:6},ok:d.realm>=2&&seats()>0,why:d.realm<2?'需金丹期':(seats()>0?'':'需空闲的真传洞府')};
  return null}
C.rankHTML=function(d){var p=promo(d);return '<p>身份：<b>'+C.rankName(d)+'</b>　修炼 ×'+RCULT[d.rank|0]+((d.rank|0)===0?'　劳作效率 +15%':'')+(d.peak>=0&&(d.rank|0)>=2?'　<span style="color:#e8c36a">'+ISLANDS[d.peak].name+'峰主（该峰产出 +15%）</span>':'')+'</p>'+(p&&!p.ok?'<p style="font-size:12px;opacity:.8">晋升'+RANKS[(d.rank|0)+1]+'：'+p.why+'</p>':'')};
C.dButtons=function(d,row){
  var p=promo(d);
  if(p){var b=document.createElement('button');b.className='btn primary';b.textContent='⬆ 晋升'+RANKS[(d.rank|0)+1]+'（'+costText(p.cost)+'）';
    b._can=function(){var q=promo(d);return q&&q.ok&&canPay(q.cost)};b.disabled=!b._can();
    b.onclick=function(){var q=promo(d);if(!q)return;if(!q.ok){toast(q.why);return}if(!canPay(q.cost)){toast('需要 '+costText(q.cost));return}
      pay(q.cost);d.rank=(d.rank|0)+1;S.rep+=[0,3,10,30][d.rank];paintDisciple(d);
      try{var wp=d.mesh.getWorldPosition(new THREE.Vector3());XF.pillar(wp,'#ffe9a0',3,1.1,0.25);XF.ring(wp,'#ffd76a',1.2,0.8);XF.text(wp.clone().setY(wp.y+1),RANKS[d.rank]+'弟子','#ffe9a0',true);XF.sfx('chime')}catch(e){}
      toast('🎉 '+d.name+' 晋升为'+RANKS[d.rank]+'弟子');selectD(d);refreshAll()};
    row.insertBefore(b,row.firstChild)}
  if((d.rank|0)>=2){var l=document.createElement('button');l.className='btn';l.textContent=d.peak>=0?'🏔 卸任峰主':'🏔 任命峰主';
    l.onclick=function(){if(d.peak>=0){d.peak=-1;toast(d.name+' 卸任峰主');selectD(d);refreshAll();ISLANDS.forEach(paintLabel);return}
      var ch=[];ISLANDS.forEach(function(def){if(!S.owned[def.id])return;var cur=lordOf(def.id);ch.push({label:def.name+' · '+ZONES[def.id].name+(cur?'（现任：'+cur.name+'）':''),fn:function(){if(cur)cur.peak=-1;d.peak=def.id;toast(d.name+' 出任'+def.name+'峰主，该峰产出 +15%');selectD(d);refreshAll();ISLANDS.forEach(paintLabel)}})});
      ch.push({label:'取消',fn:function(){}});modal('🏔 任命峰主','选择 '+d.name+' 执掌的仙山（需内门以上）：',ch)};
    row.insertBefore(l,row.children[1]||null)}};

/* ---------- 建筑面板 ---------- */
C.effExtra=function(b,s){var z=zoneMul(b);if(z>1)s.push('峰脉相合（'+ZONES[islOf(b)].name+'）+20%');if(lordOf(islOf(b))&&(B[b.type].prod||B[b.type].trade))s.push('峰主坐镇 +15%');
  if(b.type==='hall'){var a=ax();s.push('中轴 '+a.score+'/4'+(a.full?'（成势：产出 +17%、修炼 +10%）':'（产出 +'+a.score*3+'%）'))}
  if(b.type==='cave')s.push('真传席位 '+(cnt('cave')-seats())+'/'+cnt('cave'))};
C.bButtons=function(b,row){
  if(b.type==='arena'){var e=document.createElement('button');e.className='btn primary';
    e._txt=function(){var t=S.sc.bigT|0;return t>0?'宗门大比（'+t+' 秒后）':'🏆 举办宗门大比'};e._can=function(){return !(S.sc.bigT>0)};e.textContent=e._txt();e.disabled=!e._can();e.onclick=bigComp;row.appendChild(e)}
  if(b.type==='merit'){var m=document.createElement('button');m.className='btn primary';m.textContent='📋 宗门委托';m.onclick=commUI;row.appendChild(m)}
  if(b.type==='hall'){var l=document.createElement('button');l.className='btn';l.textContent='🧭 宗门布局';l.onclick=C.layoutUI;row.appendChild(l)}};

/* ---------- 宗门大比 ---------- */
function bigComp(){
  if(S.sc.bigT>0)return;var ds=S.disciples.filter(function(d){return !d.away});if(ds.length<2){toast('至少需要 2 名弟子才能举办大比');return}
  var sc=ds.map(function(d){return {d:d,v:d.realm*100+Math.min(99,d.xp/XP_NEED[d.realm]*60)+d.comp*0.6+d.bone*0.6+Math.random()*45}}).sort(function(a,b){return b.v-a.v});
  var L=S.level,rw=[0.4,0.25,0.15],rp=[30*L,15*L,8*L],h='<p>'+ds.length+' 名弟子登台切磋，诸峰长老观战。</p><table style="width:100%;font-size:13px;border-collapse:collapse">',pro='';
  sc.forEach(function(o,i){var d=o.d,top=d.realm>=REALMS.length-1;if(!top)d.xp=Math.min(XP_NEED[d.realm],d.xp+XP_NEED[d.realm]*(i<3?rw[i]:0.05));
    if(i<3){S.rep+=rp[i];h+='<tr style="border-top:1px solid #ffffff18"><td style="padding:4px">'+['🥇','🥈','🥉'][i]+'</td><td>'+d.name+'</td><td>'+stageText(d)+'</td><td style="color:#e8c36a">修为 +'+Math.round(rw[i]*100)+'% · 声望 +'+rp[i]+'</td></tr>'}});
  var w=sc[0].d;if((w.rank|0)===0||((w.rank|0)===1&&w.realm>=1)){w.rank=(w.rank|0)+1;pro='<p style="color:#ffd36a">魁首 '+w.name+' 破格晋升为'+RANKS[w.rank]+'弟子！</p>';paintDisciple(w)}
  h+='</table><p style="font-size:12px;opacity:.8">其余弟子观摩所得，修为 +5%。</p>'+pro;
  S.sc.bigT=180;S.stats.big=(S.stats.big||0)+1;
  var ar=S.buildings.filter(function(b){return b.type==='arena'})[0];try{var p=ar.mesh.getWorldPosition(new THREE.Vector3());XF.circle(p,'#ffd98a',3.4,2.2,2);XF.burst(p.clone().setY(p.y+1),'#ffe9a0',60,4,1.5,1.2,0.16,0.6);XF.sfx('gong')}catch(e){}
  modal('🏆 宗门大比',h,[{label:'散会',primary:true,fn:function(){}}],true);refreshAll()}

/* ---------- 宗门委托 ---------- */
var RN={stone:'灵石',wood:'灵木',herb:'灵药',pill:'灵丹',qi:'灵气'};
function genComm(){var L=S.level,r=mulberry32((S.day*977+S.level*31)|0),n=cnt('merit')&&S.buildings.filter(function(b){return b.type==='merit'})[0].lvl>=3?4:3,pool=['stone','wood','herb','qi','pill'],list=[];
  var base={stone:150,wood:70,herb:25,qi:80,pill:2};
  for(var i=0;i<n;i++){var k=pool[(r()*pool.length)|0],a=Math.round(base[k]*L*(0.8+r()*0.6)),rew={rep:8+6*L};
    if(k==='stone')rew.pill=1+L;else if(k==='pill')rew.stone=a*90;else rew.stone=Math.round(a*(k==='herb'?6:k==='wood'?2.4:2));
    if(r()<0.35)rew.pill=(rew.pill||0)+1;
    list.push({k:k,a:a,rew:rew,done:false,name:['护送商队','修缮山道','收服山魈','采办灵材','巡视灵脉','救济山民','镇压水患','赴会论道'][(r()*8)|0]})}
  S.sc.comm={day:S.day,list:list}}
function commUI(){
  if(!cnt('merit')){toast('需先建造功德殿');return}
  if(!S.sc.comm||S.day-S.sc.comm.day>=3)genComm();
  var c=S.sc.comm,left=3-(S.day-c.day),h='<p style="font-size:12.5px;opacity:.85">交付物资即可完成，'+left+' 日后刷新。</p>';
  modal('📋 宗门委托',h+'<div id="cml" style="display:flex;flex-direction:column;gap:8px"></div>',[{label:'关闭',primary:true,fn:function(){}}],true);
  var box=document.getElementById('cml');
  c.list.forEach(function(q){var el=document.createElement('div');el.className='panel';el.style.padding='8px 10px';
    var rt=[];for(var k in q.rew)rt.push((k==='rep'?'声望':RN[k])+' +'+fmt(q.rew[k]));
    el.innerHTML='<b style="color:#e8c36a">'+q.name+'</b>　需交付 '+RN[q.k]+' '+fmt(q.a)+'<br><span style="font-size:12px">报酬：'+rt.join('，')+'</span> ';
    var bt=document.createElement('button');bt.className='btn'+(q.done?'':' primary');bt.style.marginTop='6px';bt.textContent=q.done?'✔ 已完成':'交付';bt.disabled=q.done;
    bt.onclick=function(){if(q.done)return;if(S.res[q.k]<q.a){toast(RN[q.k]+'不足');return}S.res[q.k]-=q.a;for(var k in q.rew){if(k==='rep')S.rep+=q.rew[k];else S.res[k]+=q.rew[k]}q.done=true;S.stats.comm=(S.stats.comm||0)+1;
      bt.textContent='✔ 已完成';bt.disabled=true;bt.className='btn';XF.sfx('coin');toast('✅ 委托「'+q.name+'」完成');refreshAll()};
    el.appendChild(bt);box.appendChild(el)})}
C.commUI=commUI;

/* ---------- 每秒逻辑 ---------- */
C.tick=function(){
  var sc=S.sc;if(sc.bigT>0)sc.bigT--;
  var a=ax();if(a.full&&!sc.axFull){sc.axFull=1;toast('🧭 中轴成势！山门、钟鼓、灵官、大殿、藏经一线贯通：全宗产出 +17%，修炼 +10%');try{var h=S.buildings.filter(function(b){return b.type==='hall'})[0];var p=h.mesh.getWorldPosition(new THREE.Vector3());XF.pillar(p,'#ffe6a0',14,2.4,0.6);XF.circle(p,'#ffd98a',5,2.5,1.5);XF.sfx('gong')}catch(e){}}
  if(!a.full)sc.axFull=0;
  var n=S.tickN|0;
  S.buildings.forEach(function(b){if(b.type==='shanmen'&&n%20===0)S.rep+=b.lvl;if(b.type==='ancestor'&&n%15===0)S.rep+=b.lvl});
  if(a.full&&n%10===0)S.rep+=1;
  if(sc.day!==S.day){var first=sc.day==null;sc.day=S.day;var bells=Math.min(2,cnt('bell'));
    if(!first&&bells){var k=0.03*bells;S.disciples.forEach(function(d){if(!d.away&&d.realm<REALMS.length-1)d.xp=Math.min(XP_NEED[d.realm],d.xp+XP_NEED[d.realm]*k)});toast('🔔 晨钟暮鼓响彻山门，全宗弟子修为 +'+Math.round(k*100)+'%');try{XF.sfx('gong')}catch(e){}}}
};
C.failMul=function(){return cnt('ancestor')?0.5:1};
C.seclMul=function(){return cnt('law')?0.5:1};
C.gateMul=function(){return 1+(cnt('lingguan')?0.35:0)+(cnt('shanmen')?0.15:0)};
C.recruitMul=function(){return cnt('shanmen')?0.8:1};
C.beastChoice=function(ch){if(cnt('lingguan'))ch.unshift({label:'👺 请灵官显圣（无损击退，声望 +12）',fn:function(){S.rep+=12;toast('灵官金身显圣，三目怒视，灵兽四散奔逃');try{var b=S.buildings.filter(function(x){return x.type==='lingguan'})[0];var p=b.mesh.getWorldPosition(new THREE.Vector3());XF.pillar(p,'#ffcf6a',8,1.6,0.5);XF.flash('#ffe0a0',0.4);XF.sfx('gong')}catch(e){}}})};

/* ---------- 布局指引 / 一键布局 ---------- */
var guide=null,guideT=0;
function clearGuide(){if(guide){guide.parent.remove(guide);guide.traverse(function(o){if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}});guide=null}}
function labelSprite(txt,col){var c=document.createElement('canvas');c.width=256;c.height=64;var q=c.getContext('2d');q.fillStyle='rgba(14,20,34,0.75)';q.fillRect(0,0,256,64);q.strokeStyle=col;q.lineWidth=3;q.strokeRect(2,2,252,60);
  q.fillStyle=col;q.font='600 30px "PingFang SC","Microsoft YaHei",sans-serif';q.textAlign='center';q.fillText(txt,128,43);var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(2.6,0.65,1);s.renderOrder=9;return s}
function showGuide(){
  clearGuide();var isl=ISLANDS[0];guide=new THREE.Group();isl.group.add(guide);guideT=40;
  var ln=new THREE.Mesh(new THREE.PlaneGeometry(0.18,16*T),new THREE.MeshBasicMaterial({color:0xffd98a,transparent:true,opacity:0.45,depthWrite:false}));ln.rotation.x=-Math.PI/2;ln.position.set(0,0.12,1*T);guide.add(ln);
  TPL.forEach(function(s){var d=B[s.type],w=d.s*T,t=tiles.get(tkey(s.x,s.z));if(!t)return;
    var ok=S.buildings.some(function(b){return b.type===s.type&&islOf(b)===0&&b.x===s.x&&b.z===s.z}),col=ok?'#8ff0a8':'#ffd98a';
    var p=new THREE.Mesh(new THREE.PlaneGeometry(w*0.94,w*0.94),new THREE.MeshBasicMaterial({color:new THREE.Color(col),transparent:true,opacity:ok?0.18:0.32,depthWrite:false}));p.rotation.x=-Math.PI/2;
    p.position.set((s.x-isl.cx)*T+w/2,t.h+0.1,(s.z-isl.cz)*T+w/2);guide.add(p);
    var lb=labelSprite((ok?'✔ ':'')+d.name,col);lb.position.set(p.position.x,t.h+2.6,p.position.z);guide.add(lb)});
  toast('🧭 金色方格为中轴推荐位，绿色为已就位（40 秒后隐去）')}
C.update=function(dt){if(guide){guideT-=dt;if(guideT<=0)clearGuide();else guide.children.forEach(function(o){if(o.material)o.material.opacity=o.isSprite?Math.min(1,guideT):o.material.opacity})}};
function fp(b){var s=B[b.type].s,r=[];for(var i=0;i<s;i++)for(var j=0;j<s;j++)r.push(tiles.get(tkey(b.x+i,b.z+j)));return r}
function autoLayout(){
  var isl=0,used=[],plan=[];
  TPL.forEach(function(s){var b=S.buildings.filter(function(x){return x.type===s.type&&islOf(x)===isl&&used.indexOf(x)<0})[0];if(b){used.push(b);plan.push({b:b,s:s})}});
  if(!plan.length){toast('主峰上还没有可归位的中轴建筑');return}
  var res={};plan.forEach(function(p){var d=B[p.s.type];for(var i=0;i<d.s;i++)for(var j=0;j<d.s;j++)res[tkey(p.s.x+i,p.s.z+j)]=1});
  for(var k in res){var tt=tiles.get(k);if(!tt||tt.isl!==isl){toast('布局失败：主峰地形不足');return}}
  var touched=[];
  function free(b){fp(b).forEach(function(t){if(t){t.b=null;touched.push(t)}})}
  function occ(b){fp(b).forEach(function(t){t.b=b.id;touched.push(t)})}
  plan.forEach(function(p){free(p.b)});
  var blockers=S.buildings.filter(function(b){return used.indexOf(b)<0&&islOf(b)===isl&&fp(b).some(function(t){return t&&res[t.key]})});
  blockers.forEach(free);
  plan.forEach(function(p){p.ox=p.b.x;p.oz=p.b.z;p.b.x=p.s.x;p.b.z=p.s.z;p.b.rot=0;occ(p.b)});
  var moved=0,lost=[];
  blockers.forEach(function(b){var s=B[b.type].s,ox=b.x,oz=b.z,cand=ISLANDS[isl].tiles.slice().sort(function(a,c){return Math.hypot(a.x-ox,a.z-oz)-Math.hypot(c.x-ox,c.z-oz)}),ok=false;
    for(var i=0;i<cand.length&&!ok;i++){var t=cand[i];var good=true;for(var a=0;a<s&&good;a++)for(var c=0;c<s&&good;c++){var q=tiles.get(tkey(t.x+a,t.z+c));if(!q||q.isl!==isl||q.b!==null||res[q.key])good=false}
      if(good){b.x=t.x;b.z=t.z;occ(b);ok=true}}
    if(ok)moved++;else{lost.push(b);var d=B[b.type];if(d.cost)for(var k2 in d.cost)S.res[k2]+=d.cost[k2]}});
  if(lost.length){S.buildings=S.buildings.filter(function(b){return lost.indexOf(b)<0});lost.forEach(removeBuildingMesh)}
  touched.forEach(function(t){setDeco(t,t.b===null)});
  plan.concat(blockers.filter(function(b){return lost.indexOf(b)<0}).map(function(b){return{b:b}})).forEach(function(p){removeBuildingMesh(p.b);makeBuilding(p.b)});
  undoStack.length=0;var ub=$('bUndo');if(ub)ub.disabled=true;select(null);
  try{var h=S.buildings.filter(function(b){return b.type==='hall'})[0];var pp=h.mesh.getWorldPosition(new THREE.Vector3());XF.circle(pp,'#ffd98a',6,2.4,1.2);XF.flash('#fff3cf',0.35);XF.sfx('gong');
    plan.forEach(function(p){XF.onPlace(p.b)})}catch(e){}
  axC=null;var a=axis();
  toast('🧭 已按中轴归位 '+plan.length+' 座建筑'+(moved?'，让出位置的 '+moved+' 座就近安置':'')+(lost.length?'，'+lost.length+' 座无处安置已全额退还材料':'')+'。中轴 '+a.score+'/4');
  showGuide();refreshAll();save(true)}
C.layoutUI=function(){
  var a=axis(),ck=function(v,t){return '<div>'+(v?'✅':'⬜')+' '+t+'</div>'};
  var h='<div class="panel" style="padding:9px 11px"><b style="color:#e8c36a">🧭 主峰中轴（坐北朝南，自前向后）</b><div style="font-size:12.5px;margin-top:4px;line-height:1.7">'+
    ck(a.hall,'宗门大殿居于中轴')+ck(a.shanmen,'山门牌坊立于最前')+ck(a.bell,'钟鼓楼左右对称')+ck(a.lingguan,'灵官殿居殿前')+ck(a.library,'藏经阁居殿后')+
    '<div style="margin-top:4px;color:#e8c36a">当前 '+a.score+'/4：全宗产出 +'+(a.score*3+(a.full?5:0))+'%'+(a.full?'，修炼 +10%，声望缓增（中轴成势）':'；四项齐备即「中轴成势」')+'</div></div></div>'+
    '<div class="panel" style="padding:9px 11px;margin-top:8px"><b style="color:#e8c36a">🏔 五峰分工（对口建筑产出与加成 +20%）</b><div style="font-size:12.5px;margin-top:4px;line-height:1.7">';
  ISLANDS.forEach(function(def){var z=ZONES[def.id],lord=lordOf(def.id);h+='<div><b>'+def.name+' · '+z.name+'</b>'+(S.owned[def.id]?'':'（未购入）')+(lord?' · 峰主 '+lord.name:'')+'<br><span style="opacity:.8">'+z.t.map(function(t){return B[t]?B[t].icon+B[t].name:''}).join(' ')+'</span></div>'});
  h+='</div></div><div class="panel" style="padding:9px 11px;margin-top:8px;font-size:12.5px"><b style="color:#e8c36a">👥 弟子身份</b><br>杂役（修炼 ×0.85，劳作 +15%）→ 外门 → 内门（需筑基 + 传功殿，×1.25）→ 真传（需金丹 + 真传洞府，×1.6）。内门以上可任命为峰主，该峰产出 +15%。在弟子面板中晋升。</div>';
  modal('🧭 宗门布局',h,[{label:'🧭 一键布局（主峰中轴归位）',primary:true,fn:function(){setTimeout(function(){modal('一键布局','将主峰上已建的大殿、山门、钟鼓楼、灵官殿、藏经阁移到中轴推荐位，挡路的建筑会就近挪开。此操作无法撤销，确定吗？',[{label:'确定归位',primary:true,fn:autoLayout},{label:'取消',fn:function(){}}])},30)}},
    {label:'👁 显示布局指引',fn:function(){setTimeout(function(){showGuide();if(focus)exitFocus();camGoal={tx:0,tz:2*T,dist:34,pitch:1.0,yaw:0.2}},30)}},{label:'关闭',fn:function(){}}],true)};
C.init=function(){if(!S.sc)S.sc={};var e=document.getElementById('bLay');if(e)e.onclick=function(){try{$('side').classList.remove('open')}catch(er){}C.layoutUI()}};
return C})();

/* ================= v6.3：返回键 / 新手引导 / 存档迁移 / 设置 / 前后台 ================= */
function isOpen(id){var e=$(id);return !!e&&getComputedStyle(e).display!=='none'}
/* 返回键分层：弹窗 → 菜单 → 建筑/弟子面板 → 放置预览 → 建造/拆除模式 → 守山 → 追随/环绕/自由视角。返回 false 表示没有可关的东西，由外壳弹退出确认 */
function back(){
  if($('modal').style.display==='flex'){closeModal();return true}
  if(window.__AIUI&&window.__AIUI.back())return true;
  if($('side').classList.contains('open')){$('side').classList.remove('open');return true}
  if(WH.back&&WH.back())return true;
  if(drag&&drag.mv){drag=null;hoverTile=null;toast('已取消搬迁');return true}
  if(selD){selectD(null);return true}
  if(selId!==null){select(null);return true}
  if(pendTile){clearPend();return true}
  if(tool){var tt=tool.type;setTool(null);toast('已退出'+(tt==='demolish'?'拆除':'建造')+'模式');return true}
  if(DF.active){toast('守山进行中：点底部「🏳️ 撤阵」可放弃');return true}
  if(viewMode!=='god'||focus){setView('god',true);toast('已回到上帝视角');return true}
  return false}
var ONB_KEY='xianxia-onboard-v63';
function onboard(){
  var L=[['👆','单指拖动','平移视野；松手有惯性'],['🤏','双指捏合','缩放；双指扭转可旋转镜头'],['🏗️','建造','底部选建筑 → 点空地预览 → 点「✔ 放置」'],['✋','长按建筑','约半秒后震动，即可拖动搬迁'],['🔄','双击空地','进入环绕视角；双击天空回到上帝视角'],['↩️','撤销 / 返回','操作后提示条上可「撤销」；系统返回键先关闭面板'],['📜','宗门指引','左上角指引卡一步步告诉你下一步做什么'],['🗺️','云海九州','点右侧「九州」或双指拉到最远，进入大地图：派弟子跑商、历练，与各方势力往来'],['❗','天道事件','世界会降下劫难与机缘，选项不同后果不同；善恶皆记入业力'],['🤖','云端天道（可选）','菜单 →「AI 天道设置」填入你自己的模型 API，天道推演、NPC 对话、史官即由大模型执掌；不填也能玩']];
  var h='<div class="onb">'+L.map(function(r){return '<div class="onbr"><span class="oi">'+r[0]+'</span><div><b>'+r[1]+'</b><br><span>'+r[2]+'</span></div></div>'}).join('')+'</div><p style="opacity:.7;font-size:12px;margin-top:8px">进度每 10 秒自动保存在本机。完整说明见「菜单 → 帮助」。</p>';
  modal('🏯 欢迎来到浮空仙门',h,[{label:'开始修行',primary:true,fn:function(){}}],true);
  try{localStorage.setItem(ONB_KEY,'1');localStorage.setItem('xianxia-seen-v24','1')}catch(e){}}
function whatsNew(){
  var h='<p><b>🔮 v6.9.6 · AI 天道</b></p><p>• NPC 会分类记住与你的往事、承诺和恩怨，对话时只想起相关的那几件。</p><p>• 贵客来访有了求援、挑衅、求亲、交易四种诉求；启用云端 AI 后可以请来访者入殿当面谈。</p><p>• 新增「瘟神过境」「万妖朝宗」两部剧本；云端天道可挑选剧本、换主角势力和改写文案。</p><p>• NPC 对话逐字显示、可随时停止；每次调用都显示 token 和费用。</p>'+
'<p><b>🔧 v6.9.1 · 修缮</b></p><p>• 大地图更流畅：行军、旗帜、围城环与分舵合并绘制；竖屏能看全九州。</p><p>• 修复大殿搬走后地面露出黑色六边形；提示条不再被折行或盖住面板文字。</p><p>• 选中「秘境」建筑时可选云游探索或五层远征；AI 预设模型更新为 Claude Sonnet 5.5、Gemini 4 Hydrogen。</p>'+
'<p><b>🏯 v6.9 · 九州霸业</b></p><p>• 菜单新增「九州霸业」分组：占领领地、开设分舵、迫敌称臣；大地图上可看到行军、围城、分舵与各州地标。</p><p>• 每三十日一届宗门大比与天骄榜；五层秘境远征（力战 / 智取 / 绕行 / 撤退）；弟子有了性格、出身、师承与羁绊。</p><p>• 贵客来访与多幕天道剧本；成就与图鉴、3 个存档位、离线收益（最多 8 小时）、设置（字体、色弱配色、音量、难度）与错误日志。</p><p>• AI 天道新增 Anthropic、Gemini、Ollama 本地，支持费用估算与省钱模式。建筑 2 级起有脊兽檐灯，4 级起有灵纹。灵药有了仓储上限。</p>'+'<p><b>🤖 云端天道 · 第二期</b></p><p>• 菜单 →「🤖 AI 天道设置」：填入你自己的大模型 API（DeepSeek、通义千问、Kimi、智谱 GLM、硅基流动或任何 OpenAI 兼容服务），点「测试连接」即可启用。Key 只存在本机，不进存档。</p><p>• 天道推演：每隔若干天把九州大势交给模型推演，降下大事与天机谶语；可选「太上无情 / 劫数天道 / 慈悲天道」三种性格。</p><p>• NPC 对话：与各派掌门、传功长老、行商、本宗弟子当面交谈；他们记得你，谈判、劝降、收徒、讨价还价都能谈出结果（每日有上限，话术刷不了数值）。</p><p>• 史官：把《九州编年史》撰成篇章，随时翻阅。</p><p>• 不填 API、断网或模型出错时，自动退回离线规则版，游戏照常运行。</p><p style="opacity:.75;font-size:12px">旧存档已自动升级到 v4，宗门与九州进度不变。</p>';
  modal('✨ 已更新到 v'+APP_VER,h,[{label:'去设置 AI',fn:function(){setTimeout(function(){try{window.__AIUI.openSettings()}catch(e){}},30)}},{label:'知道了',primary:true,fn:function(){}}],true)}
/* —— 存档导出 / 导入 —— */
var EXP_PREFIX='FKXM1:';
function b64enc(str){return btoa(unescape(encodeURIComponent(str)))}
function b64dec(str){return decodeURIComponent(escape(atob(str)))}
function exportCode(){save(true);var o={};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('xianxia-')===0&&k.indexOf('.bak')<0&&k.indexOf('.broken')<0&&!/key|fkai/i.test(k))o[k]=localStorage.getItem(k)}}catch(e){}
  /* v6.5：API Key 不进导出码（Key 本就不存在 xianxia-* 键里，这里再按原文擦一遍） */
  try{if(window.__AI&&window.__AI.scrub)o=window.__AI.scrub(o)}catch(e){}
  return EXP_PREFIX+b64enc(JSON.stringify({fmt:1,app:APP_VER,at:Date.now(),keys:o}))}
function parseImport(txt){txt=(txt||'').trim();if(!txt)return {err:'内容为空'};
  var pack=null;
  if(txt.indexOf(EXP_PREFIX)===0){try{pack=JSON.parse(b64dec(txt.slice(EXP_PREFIX.length).replace(/\s+/g,'')))}catch(e){return {err:'存档码已损坏或不完整'}}}
  else if(txt.charAt(0)==='{'){try{var j=JSON.parse(txt);if(j&&j.keys)pack=j;else if(j&&j.buildings){pack={keys:{}};pack.keys[SAVE_KEY]=txt}}catch(e){return {err:'不是有效的存档 JSON'}}}
  else return {err:'无法识别：存档码应以 '+EXP_PREFIX+' 开头'};
  if(!pack||!pack.keys||!pack.keys[SAVE_KEY])return {err:'其中没有宗门存档'};
  var d=parseSave(pack.keys[SAVE_KEY]);if(!d)return {err:'存档版本不受支持或数据不完整'};
  return {pack:pack,d:d}}
function applyImport(pack){
  try{var cur=localStorage.getItem(SAVE_KEY);if(cur)localStorage.setItem(SAVE_KEY+'.before-import',cur)}catch(e){}
  saveBlocked=true;
  try{for(var k in pack.keys){if(k.indexOf('xianxia-')===0&&typeof pack.keys[k]==='string')localStorage.setItem(k,pack.keys[k])}}catch(e){saveBlocked=false;toast('写入失败：'+e.message);return}
  toast('导入成功，正在重新载入…',{now:true});setTimeout(function(){location.reload()},600)}
function copyText(t){try{if(HOST&&HOST.copyText){HOST.copyText(t);return true}}catch(e){}
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t);return true}}catch(e){}
  var ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();var ok=false;try{ok=document.execCommand('copy')}catch(e){}ta.remove();return ok}
function saveIO(){
  var code=exportCode(),d=S,sum='宗门 '+d.level+' 级 · 声望 '+fmt(d.rep)+' · 建筑 '+d.buildings.length+' · 弟子 '+d.disciples.length;
  var h='<p><b>导出</b>：把下面的存档码复制或分享出去保存（例如发到自己的聊天窗口）。换手机、重装或更换安装包签名前请先导出。</p>'+
    '<p style="font-size:12px;opacity:.8">'+sum+' · 约 '+Math.ceil(code.length/1024)+' KB</p>'+
    '<textarea id="ioOut" readonly class="iota">'+code+'</textarea>'+
    '<div class="iorow"><button class="btn primary" id="ioCopy">📋 复制存档码</button>'+(HOST&&HOST.shareText?'<button class="btn" id="ioShare">📤 分享</button>':'')+'</div>'+
    '<p style="margin-top:12px"><b>导入</b>：粘贴存档码，或选择导出的 .txt 文件。导入会覆盖当前进度（当前进度会自动另存一份）。</p>'+
    '<textarea id="ioIn" class="iota" placeholder="在此粘贴以 '+EXP_PREFIX+' 开头的存档码"></textarea>'+
    '<div class="iorow"><button class="btn primary" id="ioImp">📥 导入</button><label class="btn" id="ioFileL">📂 选择文件<input type="file" id="ioFile" accept=".txt,.json,text/plain,application/json" style="display:none"></label></div><p id="ioMsg" style="color:#ffb4a8;font-size:12.5px"></p>';
  modal('💾 存档迁移',h,[{label:'关闭',fn:function(){}}],true);
  $('ioCopy').onclick=function(){var ok=copyText(code);toast(ok?'存档码已复制':'复制失败，请长按文本框手动复制',{now:true});hap(10)};
  if($('ioShare'))$('ioShare').onclick=function(){try{HOST.shareText(code,'浮空仙门存档 '+new Date().toLocaleString())}catch(e){toast('分享失败')}};
  function tryImp(txt){var r=parseImport(txt);if(r.err){$('ioMsg').textContent='✗ '+r.err;hap(30);return}
    var d2=r.d;modal('📥 确认导入','将用导入的存档覆盖当前进度：<br><b>宗门 '+(d2.level|0)+' 级 · 声望 '+fmt(d2.rep||0)+' · 建筑 '+d2.buildings.length+' · 弟子 '+d2.disciples.length+'</b><br>当前进度会另存为备份。',[{label:'确认导入',primary:true,fn:function(){applyImport(r.pack)}},{label:'取消',fn:function(){}}],true)}
  $('ioImp').onclick=function(){tryImp($('ioIn').value)};
  $('ioFile').onchange=function(){var f=this.files&&this.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){tryImp(String(rd.result||''))};rd.onerror=function(){$('ioMsg').textContent='✗ 读取文件失败'};rd.readAsText(f)}}
window.__saveIO={exportCode:exportCode,parseImport:parseImport,applyImport:applyImport};
/* —— 菜单新增项 —— */
(function(){var side=$('side');if(!side)return;
  var sh=side.querySelector('.shead');if(sh&&sh.firstChild&&sh.firstChild.nodeType===3)sh.firstChild.nodeValue='菜单 · v'+APP_VER+' ';
  function addBtn(id,txt,fn,before){var b=document.createElement('button');b.className='btn';b.id=id;b.textContent=txt;b.onclick=fn;var ref=before?$(before):null;if(ref)side.insertBefore(b,ref);else side.appendChild(b);return b}
  addBtn('bIO','💾 存档迁移',function(){side.classList.remove('open');saveIO()},'bReset');
  var vb=addBtn('bVib',VIB?'📳 振动：开':'📴 振动：关',function(){VIB=!VIB;try{localStorage.setItem('xianxia-vib',VIB?'1':'0')}catch(e){}vb.textContent=VIB?'📳 振动：开':'📴 振动：关';if(VIB)hap(20);toast(VIB?'振动反馈已开启':'振动反馈已关闭')},'bStyle');
  if(!COARSE)vb.style.display='none';
  var nb=$('bNew2');if(nb)nb.textContent='✨ 新玩法';
  [['views','视角'],['cam','镜头'],['bRot','宗门'],['bQ','设置'],['bNew2','存档与帮助']].forEach(function(g){var ref=$(g[0]);if(!ref)return;var h=document.createElement('div');h.className='sgrp';h.textContent=g[1];side.insertBefore(h,ref)});
  var rs=$('bReset');if(rs)rs.classList.add('danger');
  [].forEach.call(side.querySelectorAll('.btn'),function(b){if(b.id&&b.id!=='bSideX'&&!/^(cL|cR|cI|cO|cT|cH)$/.test(b.id)&&!b.closest('#views')){b.addEventListener('click',function(){if(document.body.classList.contains('mob')&&['bQ','bSnd','bVib','bRot','cL','cR','cI','cO'].indexOf(b.id)<0)side.classList.remove('open')})}})})();
/* —— 竖屏右侧操作列：图标 + 短标签，避免长文字被截断 —— */
function setH(el,h){if(el&&el._h!==h){el._h=h;el.innerHTML=h}}
function compactActions(){var mob=document.body.classList.contains('mob');var br=$('bRecruit'),bs=$('bSect');if(!br||!bs||!S)return;
  var rc=recruitCost(),nx=SECT[S.level+1];
  if(mob){setH(br,'<i>🧑</i><span>招募</span><small>'+rc+' 灵石</small>');setH(bs,'<i>🏯</i><span>'+(nx?'升级':'满级')+'</span><small>'+(nx?fmt(S.rep)+'/'+fmt(nx.rep):'宗门')+'</small>')}
  var sp=$('bSpd');if(sp&&mob){var v=S.speed;setH(sp,'<i>'+(v===0?'⏸':'⏩')+'</i><span>'+(v===0?'暂停':v+'×')+'</span>')}
  var rb=$('bRoster2');if(rb&&mob&&!rb._c){rb._c=1;rb.innerHTML='<i>📋</i><span>名册</span>'}
  var mb=$('bMenu');if(mb&&mob&&!mb._c){mb._c=1;mb.innerHTML='<i>☰</i><span>菜单</span>'}
  var nw=$('bNew');if(nw)nw.style.display=mob?'none':''}
/* —— 指引卡：竖屏默认两行，点按展开 —— */
(function(){var g=$('goal');if(!g)return;g.addEventListener('click',function(e){if(e.target&&e.target.id==='goalX')return;g.classList.toggle('exp')})})();
/* —— 前后台：暂停音频、立即存档 —— */
var readySent=false;
function signalReady(){var bt=document.getElementById('boot');if(bt){bt.classList.add('gone');setTimeout(function(){bt.remove()},500)}
  window.__ready=performance.now();try{if(HOST&&HOST.ready)HOST.ready()}catch(e){}}
var paused=false;
function setPaused(p){paused=!!p;try{XF.suspend(paused)}catch(e){}if(paused)save(true);else{last=performance.now()}}
document.addEventListener('visibilitychange',function(){setPaused(document.hidden)});
/* —— 触感反馈挂钩 —— */
(function(){var H={onPlace:18,onUp:22,onBreak:40,onLevel:45,onAscend:60};Object.keys(H).forEach(function(k){var f=XF[k];if(typeof f!=='function')return;XF[k]=function(){hap(H[k]);return f.apply(this,arguments)}})})();

/* ================= 启动 ================= */
buildIslands();buildWaterfall();
/* 旧版 file:// 存档（同签名覆盖安装时由外壳读出）：本源还没有存档才导入，原样写回各键 */
(function(){try{if(!HOST||!HOST.legacySave)return;var js=HOST.legacySave();if(!js)return;var o=JSON.parse(js);if(!o||!o[SAVE_KEY])return;
  if(localStorage.getItem(SAVE_KEY))return;for(var k in o)if(k.indexOf('xianxia-')===0&&typeof o[k]==='string')localStorage.setItem(k,o[k]);loadNote='已从旧版本迁移存档'}catch(e){}})();
var loaded=loadData();var OFFLINE_FROM=loaded&&+loaded.savedAt||0;
if(loaded){try{applyData(loaded)}catch(err){try{localStorage.setItem(SAVE_KEY+'.broken-'+Date.now(),JSON.stringify(loaded))}catch(e){}
  if(S){S.buildings.slice().forEach(function(b){removeBuildingMesh(b)});S.disciples.forEach(function(d){if(d.mesh&&d.mesh.parent)d.mesh.parent.remove(d.mesh)});tiles.forEach(function(t){t.b=null;setDeco(t,true)})}
  S=null;loaded=null;loadNote='存档读取出错，原数据已另存，已开新局（可在「存档迁移」导入备份）'}}
if(!S){S=newState();seedStart()}
ISLANDS.forEach(paintLabel);
renderBar();renderWx();setSpeed(1);applyCam(0.016);updateHUD();renderIslands();syncDomes();syncBridges();layout();setTimeout(layout,300);
if(!loaded){var seenOnb=false;try{seenOnb=!!localStorage.getItem(ONB_KEY)}catch(e){}if(!seenOnb)onboard()}
else{var seenV=null;try{seenV=localStorage.getItem('xianxia-ver')}catch(e){}if(seenV!==APP_VER)setTimeout(whatsNew,600)}
try{localStorage.setItem('xianxia-ver',APP_VER);localStorage.setItem(ONB_KEY,'1')}catch(e){}
if(loadNote)setTimeout(function(){toast(loadNote,{now:true,dur:5000})},800);
if(loaded&&loaded.migratedFrom)save(true);
window.__game={get offlineFrom(){return OFFLINE_FROM},lod:{update:lodUpdate,radius:lodRadius,set:function(on){LOD_OFF=!on;lodUpdate()},cam:function(){return cam}},herbCap:herbCap,resCap:resCap,addDisciple:addDisciple,zoomTo:function(d){distGoal=d;camGoal=null},WH:WH,paint:paintDisciple,dname:dname,modal:modal,closeModal:closeModal,stageText:stageText,fmt:fmt,hap:hap,setSpeed:setSpeed,isOpen:isOpen,get APP_VER(){return APP_VER},layout:layout,back:back,pause:setPaused,version:APP_VER,saveIO:saveIO,onboard:onboard,get QL(){return QL},setQuality:setQuality,toast:toast,get view(){return viewMode},setView:setView,stopCam:function(){camGoal=null;camVel.x=camVel.z=camVel.yaw=camVel.pitch=0},XP_NEED:XP_NEED,REALMS:REALMS,refresh:refreshAll,randomEvent:randomEvent,sim:simTick,get distGoal(){return distGoal},get focus(){return focus},get follow(){return followD},get S(){return S},B:B,ISLANDS:ISLANDS,tiles:tiles,cam:cam,place:place,tap:tap,pick:pick,simTick:simTick,select:select,setTool:setTool,
  levelUp:levelUp,addDisciple:addDisciple,newUI:newUI,setWx:setWx,expUI:expUI,prayUI:prayUI,achUI:achUI,spawnOrb:spawnOrb,collectOrb:collectOrb,checkAch:checkAch,save:function(){save(true)},select:function(id){select(id)},demolish:demolish,upgrade:upgrade,capOf:capOf,renderer:renderer,scene:scene,camera:camera};
XF.setPost(QL===2);(function(){var el=$('bQ');if(el)el.textContent='画质：'+QL_NAME[QL]})();SC.init();window.__XF=XF;window.__SC=SC;SC._t={place:place,select:select,selectD:selectD,save:save,applyData:applyData,loadData:loadData,setLevel:function(l){S.level=l},own:function(){S.owned=[true,true,true,true,true];ISLANDS.forEach(paintLabel);refreshAll()},cam:cam};window.__DF=DF;
requestAnimationFrame(frame);
})();

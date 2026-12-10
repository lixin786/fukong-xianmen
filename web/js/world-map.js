/* 浮空仙门 v6.4 · 云海九州：弟子任务 / 3D 大地图 / 进出切换 / 与宗门主循环的钩子 */
(function(){
'use strict';
var X=window.__XWI,WH=window.__WH,THREE=window.THREE;
var G=function(){return window.__game};
function S(){return G().S}
var REG=X.REG,FAC=X.FAC,GOODS=X.GOODS,clamp=X.clamp;
var inited=false,active=false,lastS=null,zoomHold=0;
function W(){return X.W()}

/* ================= 弟子任务 ================= */
var SPEED=70;// 地图单位 / 天
/* v6.9 扩展钩子：world-ext.js 在大地图上绘制行军、围城、分舵与地标（build 一次 / sync 每帧数据同步 / anim 每帧动画） */
X.mapHooks=X.mapHooks||{build:[],sync:[],anim:[]};
X.mapHook=function(k,a,b,c){(X.mapHooks[k]||[]).forEach(function(f){try{f(a,b,c)}catch(e){console.warn('[地图扩展]',e&&e.message)}})};
function regPos(r){var R=REG[r];return R.home?{x:9,z:7}:{x:R.x,z:R.z}}
function oneWay(r){var p=regPos(r);return Math.max(0.35,Math.hypot(p.x,p.z)/SPEED)}
X.oneWay=oneWay;
function freeDisciples(){return S().disciples.filter(function(d){return !d.away&&!(d.secl>0)})}
X.freeDisciples=freeDisciples;
function dBySeed(seed){var a=S().disciples;for(var i=0;i<a.length;i++)if(a[i].seed===seed)return a[i];return null}
function setAway(d,on){d.away=!!on;d.job=on?'away':'idle';if(d.mesh)d.mesh.visible=!on}
function canKind(k,r){var w=W(),R=w.regions[r],sites=REG[r].sites;
  if(k==='trade'){if(r===4)return '豫州是本宗所在，可直接在「坊市」买卖';if(sites.indexOf('market')<0&&sites.indexOf('city')<0&&sites.indexOf('auction')<0)return '此地没有坊市';if(R.own!=='P'&&R.own!==-1&&X.warOf('P',R.own))return '正与'+X.fname(R.own)+'交战，商路断绝';return ''}
  if(k==='train')return r===4?'历练须远行他州':'';
  if(k==='explore')return sites.indexOf('secret')<0?'此地没有秘境':'';
  if(k==='garrison'){if(sites.indexOf('vein')<0)return '此地没有灵脉';if(W().missions.some(function(m){return m.k==='garrison'&&m.r===r}))return '已有弟子驻守';if(R.own!=='P'&&R.own!==-1&&X.warOf('P',R.own))return '交战中无法驻守';return ''}
  if(k==='envoy'||k==='hostage'){if(typeof R.own!=='number'||R.own<0)return '此地没有可出使的势力';if(!w.fac[R.own].alive)return '该势力已名存实亡';if(X.warOf('P',R.own)&&k==='hostage')return '交战中无法互换质子';if(k==='hostage'&&X.rel(R.own,'P')<20)return '好感需 ≥20 才肯交换质子';if(k==='hostage'&&X.treaty('hostage','P',R.own))return '质子尚在';return ''}
  if(k==='support')return X.canSupport?X.canSupport(r):'未知任务';
  return '未知任务'}
X.canKind=canKind;
function tradeEst(r,g,qty){var cost=GOODS[g].res?X.quote(4,g,qty,true):X.quote(4,g,qty,false);var rev=X.quote(r,g,qty,true);return {cost:cost,rev:rev,profit:rev-cost}}
X.tradeEst=tradeEst;
/* 派遣：返回 {ok,m} 或 {err} */
function dispatch(k,r,o){o=o||{};var w=W(),why=canKind(k,r);if(why)return {err:why};
  var d=o.seed!=null?dBySeed(o.seed):freeDisciples()[0];if(!d||d.away||d.secl>0)return {err:'没有空闲的弟子可派'};
  var m={id:w.nid++,k:k,r:r,seed:d.seed,dn:d.name,realm:d.realm,ph:'go',p:0,dur:oneWay(r),st:0,enc:0,hurt:0,earn:0};
  if(k==='trade'){var g=o.good,q=Math.max(1,Math.floor(o.qty||0));if(!GOODS[g])return {err:'请选择货物'};
    if(GOODS[g].res){if(X.have(g)<q)return {err:GOODS[g].n+'不足'};m.cost=X.quote(4,g,q,true);X.addGood(g,-q)}
    else{var c=X.quote(4,g,q,false);if(S().res.stone<c)return {err:'灵石不足（需 '+c+'）'};S().res.stone-=c;X.trade(4,g,q,false);m.cost=c}
    m.good=g;m.qty=q;m.st=0.15}
  else if(k==='train')m.st=1;else if(k==='explore')m.st=0.8;else if(k==='garrison')m.st=1e9;else if(k==='envoy'){m.st=0.3;m.f=w.regions[r].own}
  else if(k==='hostage'){m.st=20;m.f=w.regions[r].own}
  else if(k==='support'&&X.onSupportDispatch){var e0=X.onSupportDispatch(m);if(e0)return {err:e0}}
  w.missions.push(m);setAway(d,true);
  return {ok:true,m:m}}
X.dispatch=dispatch;
function recall(id,quiet){var m=X.mById(id);if(!m)return false;if(m.ph!=='back'&&m.k!=='garrison')m.recalled=1;if(m.ph==='go'){m.ph='back';m.p=1-m.p}else if(m.ph==='stay'){m.ph='back';m.p=0;stayEnd(m,true)}if(!quiet)X.toast(m.dn+'已启程返回');return true}
X.recall=recall;
function arrive(m){var w=W();
  if(m.k==='trade'){var rev=X.trade(m.r,m.good,m.qty,true);S().res.stone+=rev;var pf=rev-m.cost;m.earn=pf;w.stats.trades++;w.stats.profit+=pf;
    X.toast('💰 '+m.dn+'在'+REG[m.r].name+'卖出'+GOODS[m.good].n+'×'+m.qty+'，得灵石 '+rev+'（'+(pf>=0?'赚 ':'亏 ')+Math.abs(pf)+'）');
    if(pf>=300)X.chron('💰 浮空仙门商队往'+REG[m.r].name+'贩运'+GOODS[m.good].n+'，获利 '+pf+' 灵石。','trade')}
  else if(m.k==='envoy'){var f=m.f;if(typeof f==='number'&&w.fac[f].alive){var dl=X.ri(9,15)+(FAC[f].trait==='ren'?4:0)-(FAC[f].camp==='mo'?3:0);X.act('faction.relation',{a:f,b:'P',delta:dl},'player');m.dl=dl;
    X.toast('📜 '+m.dn+'出使'+FAC[f].name+'，'+FAC[f].title+FAC[f].leader+'以礼相待（好感 +'+dl+'）')}}
  else if(m.k==='hostage'){var f2=m.f;w.treaties.push({t:'hostage',a:'P',b:f2,until:w.d+20});X.act('faction.relation',{a:f2,b:'P',delta:25},'player');
    X.chron('🤝 浮空仙门与'+FAC[f2].name+'互换质子，二十日内互不攻伐。','ally');X.toast('🤝 '+m.dn+'入'+FAC[f2].name+'为质，好感 +25')}
  else if(m.k==='garrison')X.toast('💠 '+m.dn+'已在'+REG[m.r].name+'灵脉驻守，每 1/4 天产出灵石与灵气')}
function stayEnd(m,early){var w=W(),R=REG[m.r],d=dBySeed(m.seed),out=[];if(early&&m.k!=='garrison')return;
  if(m.k==='train'){var hurt=Math.random()<R.danger*0.07;if(hurt)m.hurt=1;if(d){var need=G().XP_NEED[d.realm];d.xp=Math.min(need,d.xp+need*(hurt?0.3:0.65))}
    X.toast('⚔️ '+m.dn+'在'+R.name+'历练归来'+(hurt?'，负伤需调养':'，修为大进'))}
  else if(m.k==='explore'){var bonus=w.caveBonus===m.r?2:1;if(bonus>1)w.caveBonus=null;var st=X.ri(150,380)*bonus;S().res.stone+=st;out.push('灵石 '+st);
    var g=X.pickOne(['core','talis','iron']),n=X.ri(1,4)*bonus;X.addGood(g,n);out.push(GOODS[g].n+' '+n);
    if(Math.random()<0.15*bonus){X.act('player.buff',{k:'cult',amt:5,days:8},'event');out.push('秘法感悟（修炼 +5%）')}
    if(Math.random()<R.danger*0.08){m.hurt=1;out.push('弟子负伤')}
    m.out=out.join('、');X.toast('🌀 '+m.dn+'探得'+R.name+'秘境：'+out.join('、'));if(bonus>1)X.chron('🌀 浮空仙门弟子'+m.dn+'探得'+R.name+'上古洞府传承。','ev')}
  else if(m.k==='hostage'){if(d){d.xp=Math.min(G().XP_NEED[d.realm],d.xp+G().XP_NEED[d.realm]*0.5)}X.toast('🤝 '+m.dn+'为质期满，带着对方的修炼心得归来')}
  else if(m.k==='garrison'&&m.earn)X.toast('💠 '+m.dn+'结束驻守，共产出灵石 '+m.earn)}
function home(m){var w=W(),d=dBySeed(m.seed);w.missions.splice(w.missions.indexOf(m),1);w.stats.missions++;
  if(d&&X.onMissionHome)try{X.onMissionHome(m,d)}catch(e){console.warn('[小传]',e&&e.message)}
  if(d){setAway(d,false);if(m.hurt){d.secl=180;d.job='secl'}}
  X.toast('🏯 '+m.dn+'已回到宗门')}
function encounter(m){var R=REG[m.r],w=W();var ch=0.22+R.danger*0.06+(w.regions[m.r].war?0.15:0);if(Math.random()>ch)return;
  var id=X.pickOne(R.danger>=3?['road_bandit','road_bandit','road_help','road_luck']:['road_bandit','road_help','road_luck','road_luck']);X.queueEvent(id,{m:m.id,r:m.r})}
X.travelEvent=function(m,id){X.queueEvent(id,{m:m.id,r:m.r})};
function missionsStep(dd){var w=W();w.missions.slice().forEach(function(m){
  if(m.ph==='go'){m.p+=dd/m.dur;if(!m.enc&&m.p>=0.5){m.enc=1;encounter(m)}if(m.p>=1){m.p=1;m.ph='stay';arrive(m)}}
  else if(m.ph==='stay'){m.st-=dd;if(m.st<=0){stayEnd(m);m.ph='back';m.p=0}}
  else if(m.ph==='back'){m.p+=dd/m.dur;if(m.p>=1)home(m)}})}
X.missionsStep=missionsStep;
X.mPos=function(m){var a=regPos(m.r),t=m.ph==='go'?m.p:m.ph==='stay'?1:1-m.p;var e=t*t*(3-2*t);
  var x=a.x*e,z=a.z*e,arc=Math.sin(Math.PI*e)*6;if(m.ph==='stay'){var k=m.id*1.7;x+=Math.cos(k)*6;z+=Math.sin(k)*6}return {x:x,y:3.2+arc,z:z}};

/* ================= 时间推进 ================= */
function advanceDays(dd){var w=W();while(dd>1e-6){var st=Math.min(0.05,dd);dd-=st;w.d+=st;w.acc+=st;missionsStep(st);while(w.acc>=X.TICK){w.acc-=X.TICK;X.worldTick();X.storyteller()}}}
X.advanceDays=advanceDays;

/* ================= 3D 大地图 ================= */
var scene2=null,cam2=null,wc={tx:0,tz:6,dist:175,pitch:1.0,yaw:0,goal:null},rings=[],labels=[],warS=[],tokens={},lines={},cloud=null,sect=null,built=false;
function geoAdd(list,geo,col,mx){var g=geo.index?geo.toNonIndexed():geo.clone();if(mx)g.applyMatrix4(mx);var n=g.attributes.position.count,c=new Float32Array(n*3),cc=new THREE.Color(col);
  for(var i=0;i<n;i++){var j=0.93+((i*7919)%13)/13*0.14;c[i*3]=cc.r*j;c[i*3+1]=cc.g*j;c[i*3+2]=cc.b*j}g.setAttribute('color',new THREE.BufferAttribute(c,3));if(g.attributes.uv)g.deleteAttribute('uv');list.push(g)}
function mergeAll(list){var tot=0;list.forEach(function(g){tot+=g.attributes.position.count});var P=new Float32Array(tot*3),C=new Float32Array(tot*3),o=0;
  list.forEach(function(g){P.set(g.attributes.position.array,o*3);C.set(g.attributes.color.array,o*3);o+=g.attributes.position.count});
  var m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(P,3));m.setAttribute('color',new THREE.BufferAttribute(C,3));m.computeVertexNormals();return m}
function M4(x,y,z,sx,sy,sz,ry,rx){var m=new THREE.Matrix4(),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,0));m.compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(sx||1,sy||1,sz||1));return m}
function jitter(geo,amt,seed){var p=geo.attributes.position;var s=seed;for(var i=0;i<p.count;i++){var x=p.getX(i),z=p.getZ(i);var a=Math.atan2(z,x);var k=1+Math.sin(a*3+seed)*amt+Math.sin(a*5+seed*2)*amt*0.6;if(Math.hypot(x,z)>0.5){p.setX(i,x*k);p.setZ(i,z*k)}}return geo}
var sprites=[];
/* 文字标签固定屏幕尺寸：竖屏视口高，按比例缩小，保证约 26px 字高 */
function spriteK(){var a=window.innerWidth/window.innerHeight;return a<1?0.042:0.068}
function fitSprite(s){var k=spriteK()*s.userData.k;s.scale.set(k*s.userData.ar,k,1)}
function txtSprite(lines2,col,w,h){var c=document.createElement('canvas');c.width=w||256;c.height=h||96;var g=c.getContext('2d');
  g.fillStyle='rgba(12,18,28,.72)';var r=18;g.beginPath();g.moveTo(r,4);g.arcTo(c.width-4,4,c.width-4,c.height-4,r);g.arcTo(c.width-4,c.height-4,4,c.height-4,r);g.arcTo(4,c.height-4,4,4,r);g.arcTo(4,4,c.width-4,4,r);g.fill();
  g.strokeStyle=col||'#e8c36a';g.lineWidth=4;g.stroke();g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#fff3d6';g.font='bold 38px sans-serif';g.fillText(lines2[0],c.width/2,lines2[1]?c.height*0.36:c.height/2);
  if(lines2[1]){g.fillStyle=col||'#e8c36a';g.font='26px sans-serif';g.fillText(lines2[1],c.width/2,c.height*0.74)}
  var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,depthTest:false,sizeAttenuation:false}));s.renderOrder=5;s.userData.ar=c.width/c.height;s.userData.k=1;fitSprite(s);sprites.push(s);return s}
function emoSprite(e,sz){var c=document.createElement('canvas');c.width=c.height=64;var g=c.getContext('2d');g.font='48px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(e,32,36);
  var t=new THREE.CanvasTexture(c);var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,depthTest:false,sizeAttenuation:false}));s.renderOrder=6;s.userData.ar=1;s.userData.k=(sz||6)/7;fitSprite(s);sprites.push(s);return s}

/* v6.9.4 任务 1-4：山脉与河流（顶点色，全部并入九州地块网格，不增加绘制次数） */
function geoAddV(list,geo,colFn,mx){var g=geo.index?geo.toNonIndexed():geo.clone();if(mx)g.applyMatrix4(mx);var a=g.attributes.position,n=a.count,c=new Float32Array(n*3),cc=new THREE.Color();
  for(var i=0;i<n;i++){colFn(a.getX(i),a.getY(i),a.getZ(i),cc,i);c[i*3]=cc.r;c[i*3+1]=cc.g;c[i*3+2]=cc.b}g.setAttribute('color',new THREE.BufferAttribute(c,3));if(g.attributes.uv)g.deleteAttribute('uv');if(g.attributes.normal)g.deleteAttribute('normal');list.push(g)}
var _rock=new THREE.Color(0x7a7366),_rock2=new THREE.Color(0x9a958c),_snow=new THREE.Color(0xf4f6f8),_moss=new THREE.Color(0x5f7f4f);
function peakGeo(r,h,seed){var g=new THREE.ConeGeometry(r,h,9,5),p=g.attributes.position;
  for(var i=0;i<p.count;i++){var x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),t=(y+h/2)/h;if(t<0.999){var k=1+0.18*Math.sin(a*3+seed)+0.12*Math.sin(a*7+seed*2.3)+0.1*Math.sin(t*9+a*2);p.setX(i,x*k);p.setZ(i,z*k);p.setY(i,y+Math.sin(a*5+seed)*h*0.04*(1-t))}}
  g.computeVertexNormals();return g}
function mountainRange(L,R,rad,sr,ri){var n=3+((sr()*3)|0),base=-Math.PI/2+(sr()-0.5)*1.2,span=1.5+sr()*0.7;
  for(var k=0;k<n;k++){var a=base-span/2+span*k/(n-1)+(sr()-0.5)*0.2,d=rad-6.5-sr()*3,h=(k===((n/2)|0)?11:6.5)+sr()*4,r=3.4+sr()*2.4,y0=2,top=2+h,snowY=y0+h*0.68;
    (function(h,snowY,y0){geoAddV(L,peakGeo(r,h,ri*3.1+k),function(x,y,z,c,i){var t=(y-y0)/h,j=0.93+((i*7919)%13)/13*0.14;
      if(h>9&&y>snowY+((i*31)%7)*0.12)c.copy(_snow);else if(t<0.18)c.copy(_moss).lerp(_rock,t/0.18);else c.copy(_rock).lerp(_rock2,Math.min(1,(t-0.18)/0.5));c.multiplyScalar(j)},M4(R.x+Math.cos(a)*d,y0+h/2-0.3,R.z+Math.sin(a)*d,1,1,1,sr()*3))})(h,snowY,y0)}}
var _water=new THREE.Color(0x3f9fd6),_water2=new THREE.Color(0x8fd6f0),_fall=new THREE.Color(0xe6f6fb);
function riverOf(L,R,rad,sr,ri){if(R.home&&false)return;var a0=-Math.PI/2+(sr()-0.5)*0.8,a1=a0+Math.PI*(0.75+sr()*0.5)*(sr()<0.5?-1:1),pts=[],N=16,i;
  for(i=0;i<=N;i++){var t=i/N,a=a0+(a1-a0)*t,d=(rad-9)*(1-t)+(rad+0.2)*t,w=Math.sin(t*Math.PI*2.2+ri)*2.4*(1-t*0.6);pts.push([R.x+Math.cos(a)*d+Math.cos(a+1.57)*w,R.z+Math.sin(a)*d+Math.sin(a+1.57)*w])}
  var P=[],C=[];function quad(a,b,c,d,ca,cb){P.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],a[0],a[1],a[2],c[0],c[1],c[2],d[0],d[1],d[2]);[ca,ca,cb,ca,cb,cb].forEach(function(q){C.push(q.r,q.g,q.b)})}
  var prevL=null,prevR=null,prevC=null;
  for(i=0;i<=N;i++){var q=pts[Math.min(N,i+1)],o=pts[Math.max(0,i-1)],dx=q[0]-o[0],dz=q[1]-o[1],l=Math.hypot(dx,dz)||1,wd=1.0+1.6*i/N,nx=-dz/l*wd,nz=dx/l*wd,y=2.06;
    var Lp=[pts[i][0]+nx,y,pts[i][1]+nz],Rp=[pts[i][0]-nx,y,pts[i][1]-nz],cc=_water.clone().lerp(_water2,((i*37)%5)/10);
    if(prevL)quad(prevL,prevR,Rp,Lp,prevC,cc);prevL=Lp;prevR=Rp;prevC=cc}
  /* 瀑布：从地块边缘垂落到云海 */
  var e=pts[N],ex=e[0]-R.x,ez=e[1]-R.z,el=Math.hypot(ex,ez),ux=ex/el,uz=ez/el,tx=-uz*1.9,tz=ux*1.9,ox=ux*0.4,oz=uz*0.4;
  quad([e[0]+tx,2.06,e[1]+tz],[e[0]-tx,2.06,e[1]-tz],[e[0]-tx*0.8+ox*3,-12,e[1]-tz*0.8+oz*3],[e[0]+tx*0.8+ox*3,-12,e[1]+tz*0.8+oz*3],_fall,_water2);
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));L.push(g)}
function buildMap(){if(built)return;built=true;
  scene2=new THREE.Scene();scene2.background=new THREE.Color(0xb7cde0);scene2.fog=new THREE.Fog(0xb7cde0,380,900);
  cam2=new THREE.PerspectiveCamera(45,window.innerWidth/window.innerHeight,1,1500);
  scene2.add(new THREE.HemisphereLight(0xf2f6ff,0x8a8070,1.15));var dl=new THREE.DirectionalLight(0xfff0d8,1.1);dl.position.set(60,120,40);scene2.add(dl);
  // 云海
  var cc=document.createElement('canvas');cc.width=cc.height=256;var g=cc.getContext('2d');g.fillStyle='#dfe9f3';g.fillRect(0,0,256,256);
  for(var i=0;i<140;i++){var x=Math.random()*256,y=Math.random()*256,r=10+Math.random()*34;var gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.75)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
  var ct=new THREE.CanvasTexture(cc);ct.wrapS=ct.wrapT=THREE.RepeatWrapping;ct.repeat.set(5,5);ct.colorSpace=THREE.SRGBColorSpace;
  cloud=new THREE.Mesh(new THREE.PlaneGeometry(1400,1400),new THREE.MeshBasicMaterial({map:ct,fog:true}));cloud.rotation.x=-Math.PI/2;cloud.position.y=-16;scene2.add(cloud);
  // 九州：地块 + 地标合并为一个网格（1 次绘制）
  var L=[];
  REG.forEach(function(R,ri){var rad=R.home?20:23;
    geoAdd(L,jitter(new THREE.CylinderGeometry(rad,rad*0.92,4,14,1),0.09,ri*1.3),R.ter,M4(R.x,0,R.z));
    geoAdd(L,jitter(new THREE.ConeGeometry(rad*0.9,18,10,1),0.12,ri*2.1),0x6e655a,M4(R.x,-11,R.z,1,1,1,0,Math.PI));
    var rs=ri*97+13;function sr(){rs=(rs*9301+49297)%233280;return rs/233280}
    for(var t=0;t<9;t++){var a=sr()*6.28,d=7+sr()*(rad-9);var h=2+sr()*2.5;geoAdd(L,new THREE.ConeGeometry(1.2+sr()*0.6,h,6),0x3f6e3a,M4(R.x+Math.cos(a)*d,2+h/2,R.z+Math.sin(a)*d))}
    mountainRange(L,R,rad,sr,ri);riverOf(L,R,rad,sr,ri);
    R.sites.forEach(function(st,k){var a=k/R.sites.length*6.28+0.6,x=R.x+Math.cos(a)*10,z=R.z+Math.sin(a)*10;
      if(st==='market'||st==='auction'){geoAdd(L,new THREE.BoxGeometry(5,3,4),st==='auction'?0xe8c36a:0xb8402f,M4(x,3.5,z));geoAdd(L,new THREE.ConeGeometry(4.2,2.6,4),0x2f4f4f,M4(x,6.3,z,1,1,1,Math.PI/4))}
      else if(st==='vein'){geoAdd(L,new THREE.OctahedronGeometry(2.4),0x6ff0ff,M4(x,5,z,1,1.6,1))}
      else if(st==='secret'){geoAdd(L,new THREE.TorusGeometry(2.4,0.6,6,12),0x9b6bff,M4(x,4.6,z));geoAdd(L,new THREE.CylinderGeometry(3,3.4,1,8),0x5c5468,M4(x,2.4,z))}
      else if(st==='city'){for(var q=0;q<4;q++){var qa=q*Math.PI/2;geoAdd(L,new THREE.BoxGeometry(7,1.6,0.8),0xd9cfb8,M4(x+Math.cos(qa)*3.5,2.8,z+Math.sin(qa)*3.5,1,1,1,qa+Math.PI/2))}geoAdd(L,new THREE.BoxGeometry(2,4,2),0xc9b48a,M4(x,4,z));geoAdd(L,new THREE.ConeGeometry(1.9,1.8,4),0x7a2e22,M4(x,6.9,z,1,1,1,Math.PI/4))}
      else if(st==='beast'){for(var q2=0;q2<3;q2++)geoAdd(L,new THREE.ConeGeometry(1,4.5,5),0x4a3a2a,M4(x+Math.cos(q2*2.1)*1.8,4.2,z+Math.sin(q2*2.1)*1.8,1,1,1,0,(q2-1)*0.25))}
      else if(st==='black'){geoAdd(L,new THREE.BoxGeometry(4,2.4,3.4),0x2a2230,M4(x,3.2,z));geoAdd(L,new THREE.SphereGeometry(0.8,6,4),0xff4433,M4(x+2.4,4.4,z))}})});
  var land=new THREE.Mesh(mergeAll(L),new THREE.MeshLambertMaterial({vertexColors:true}));scene2.add(land);
  // 归属环 / 标签 / 战火标记
  REG.forEach(function(R,ri){var rad=R.home?20:23;var rg=new THREE.Mesh(new THREE.RingGeometry(rad+0.6,rad+2.4,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false}));
    rg.rotation.x=-Math.PI/2;rg.position.set(R.x,2.15,R.z);scene2.add(rg);rings.push(rg);labels.push(null);
    var ws=emoSprite('⚔️',8);ws.position.set(R.x,18,R.z);ws.visible=false;scene2.add(ws);warS.push(ws)});
  // 本宗：浮空小山门（点按回宗）
  sect=new THREE.Group();var gm=new THREE.MeshLambertMaterial({color:0xf3efe4}),rm=new THREE.MeshLambertMaterial({color:0x2f5a5a}),gold=new THREE.MeshBasicMaterial({color:0xffd86b,transparent:true,opacity:0.8});
  var base=new THREE.Mesh(new THREE.CylinderGeometry(6,3,4,8),new THREE.MeshLambertMaterial({color:0x7fa36a}));sect.add(base);
  var b1=new THREE.Mesh(new THREE.BoxGeometry(5,2.4,4),gm);b1.position.y=3.2;sect.add(b1);var r1=new THREE.Mesh(new THREE.ConeGeometry(4.6,2.4,4),rm);r1.position.y=5.6;r1.rotation.y=Math.PI/4;sect.add(r1);
  var b2=new THREE.Mesh(new THREE.BoxGeometry(3,1.8,2.6),gm);b2.position.y=7.4;sect.add(b2);var r2=new THREE.Mesh(new THREE.ConeGeometry(3,2,4),rm);r2.position.y=9.2;r2.rotation.y=Math.PI/4;sect.add(r2);
  var halo=new THREE.Mesh(new THREE.TorusGeometry(7.5,0.35,6,40),gold);halo.rotation.x=Math.PI/2;halo.position.y=0.5;sect.add(halo);sect.userData.halo=halo;
  sect.position.set(0,9,0);scene2.add(sect);
  var sl=txtSprite(['🏯 浮空仙门','点按回宗'],'#ffd86b',300,96);sl.position.set(0,24,0);scene2.add(sl);
  X.mapHook('build',scene2);
  syncMap(true)}
var labKey=[];
function syncMap(force){if(!built)return;var w=W();
  w.regions.forEach(function(R,i){var o=R.own,col=o==='P'?'#ffd86b':(o===-1?'#c9c9c9':FAC[o].col);rings[i].material.color.set(col);rings[i].material.opacity=o===-1?0.4:0.85;
    var key=o+'|'+(o!=='P'&&o!==-1&&!w.fac[o].alive);if(labKey[i]!==key||force){labKey[i]=key;if(labels[i]){scene2.remove(labels[i]);labels[i].material.map.dispose();labels[i].material.dispose()}
      if(!REG[i].home){var s=txtSprite([REG[i].name,o===-1?'无主之地':X.fname(o)],col,256,96);s.position.set(REG[i].x,15,REG[i].z);scene2.add(s);labels[i]=s}else labels[i]=null}
    warS[i].visible=!!R.war});
  // 任务标记
  var seen={};w.missions.forEach(function(m){seen[m.id]=1;var tk=tokens[m.id];if(!tk){tk=new THREE.Group();var kc={trade:0xffc94a,train:0xff7a5c,explore:0xb48cff,garrison:0x6ff0ff,envoy:0xffffff,hostage:0xf6a6d0}[m.k]||0xffffff;
      var body=new THREE.Mesh(new THREE.ConeGeometry(1.3,3.2,6),new THREE.MeshLambertMaterial({color:kc}));body.position.y=1.6;tk.add(body);var hd=new THREE.Mesh(new THREE.SphereGeometry(0.8,8,6),new THREE.MeshLambertMaterial({color:0xf2d6b8}));hd.position.y=3.7;tk.add(hd);
      var ic=emoSprite(X.MKIND[m.k].ic,4.5);ic.position.y=7.2;tk.add(ic);scene2.add(tk);tokens[m.id]=tk;
      var pa=regPos(m.r);var lg=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,3,0),new THREE.Vector3(pa.x/2,8,pa.z/2),new THREE.Vector3(pa.x,3,pa.z)]);
      var ln=new THREE.Line(lg,new THREE.LineDashedMaterial({color:kc,dashSize:3,gapSize:2,transparent:true,opacity:0.8}));ln.computeLineDistances();scene2.add(ln);lines[m.id]=ln}});
  Object.keys(tokens).forEach(function(id){if(!seen[id]){scene2.remove(tokens[id]);scene2.remove(lines[id]);delete tokens[id];delete lines[id]}});
  X.mapHook('sync',scene2,force)}
X.syncMap=syncMap;
function animMap(dt,time){var w=W();w.missions.forEach(function(m){var tk=tokens[m.id];if(!tk)return;var p=X.mPos(m);tk.position.set(p.x,p.y+Math.sin(time*3+m.id)*0.3,p.z);
    var a=regPos(m.r);tk.rotation.y=Math.atan2(m.ph==='back'?-a.x:a.x,m.ph==='back'?-a.z:a.z)});
  if(cloud)cloud.material.map.offset.x=(time*0.004)%1;if(sect){sect.position.y=9+Math.sin(time*0.9)*0.6;sect.userData.halo.rotation.z=time*0.4}
  warS.forEach(function(s){if(s.visible)s.position.y=18+Math.sin(time*4)*0.5});
  X.mapHook('anim',dt,time)}
function applyWC(dt){if(wc.goal){var k=1-Math.exp(-dt*5);wc.dist+=(wc.goal.dist-wc.dist)*k;wc.tx+=(wc.goal.tx-wc.tx)*k;wc.tz+=(wc.goal.tz-wc.tz)*k;if(Math.abs(wc.goal.dist-wc.dist)<0.3&&Math.abs(wc.goal.tx-wc.tx)<0.2&&Math.abs(wc.goal.tz-wc.tz)<0.2)wc.goal=null}
  wc.dist=clamp(wc.dist,55,540);if(scene2&&scene2.fog){scene2.fog.near=Math.max(380,wc.dist*0.9+60);scene2.fog.far=scene2.fog.near+520}wc.tx=clamp(wc.tx,-95,95);wc.tz=clamp(wc.tz,-90,100);var pt=clamp(0.82+(wc.dist-55)/385*0.36,0.8,1.18);
  cam2.position.set(wc.tx+wc.dist*Math.cos(pt)*Math.sin(wc.yaw),wc.dist*Math.sin(pt),wc.tz+wc.dist*Math.cos(pt)*Math.cos(wc.yaw));cam2.lookAt(wc.tx,0,wc.tz)}
X.wc=wc;

/* ================= 地图输入（独立的透明层，不干扰宗门手势）================= */
var lay=null,ptr=new Map(),wd=null,pin=null;
function setupInput(){lay=document.createElement('div');lay.id='wlay';document.body.appendChild(lay);
  lay.addEventListener('pointerdown',function(e){try{lay.setPointerCapture(e.pointerId)}catch(er){}ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});wc.goal=null;
    if(ptr.size===1)wd={x:e.clientX,y:e.clientY,mv:0};else if(ptr.size===2){var q=Array.from(ptr.values());pin={d:Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y)};wd=null}});
  lay.addEventListener('pointermove',function(e){var p=ptr.get(e.pointerId);if(!p)return;var dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(ptr.size===1&&wd){wd.mv+=Math.abs(dx)+Math.abs(dy);if(wd.mv>8){var sc=2*wc.dist*Math.tan(22.5*Math.PI/180)/window.innerHeight;wc.tx-=dx*sc;wc.tz-=dy*sc*1.15}}
    else if(ptr.size===2&&pin){var q=Array.from(ptr.values()),d=Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y);if(pin.d>0)wc.dist*=pin.d/Math.max(d,1);pin.d=d}});
  function end(e){if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);if(ptr.size<2)pin=null;if(ptr.size===0){if(wd&&wd.mv<=8&&e.type==='pointerup')tapAt(e.clientX,e.clientY);wd=null}}
  lay.addEventListener('pointerup',end);lay.addEventListener('pointercancel',end);
  lay.addEventListener('wheel',function(e){e.preventDefault();wc.goal=null;wc.dist*=Math.pow(1.0015,e.deltaY)},{passive:false});
  lay.addEventListener('contextmenu',function(e){e.preventDefault()})}
var ray=new THREE.Raycaster(),v2=new THREE.Vector2(),pl=new THREE.Plane(new THREE.Vector3(0,1,0),-2),hit=new THREE.Vector3();
function scr(p){var v=new THREE.Vector3(p.x,p.y,p.z).project(cam2);return {x:(v.x+1)/2*window.innerWidth,y:(1-v.y)/2*window.innerHeight}}
X.scr=function(p){return scr(p)};
function tapAt(x,y){var w=W();
  var best=null,bd=30;w.missions.forEach(function(m){var s=scr(X.mPos(m));var d=Math.hypot(s.x-x,s.y-y);if(d<bd){bd=d;best=m}});if(best){X.ui.mission(best.id);G().hap(8);return}
  var ss=scr({x:0,y:12,z:0});if(Math.hypot(ss.x-x,ss.y-y)<44){exit();return}
  v2.set(x/window.innerWidth*2-1,-(y/window.innerHeight)*2+1);ray.setFromCamera(v2,cam2);if(!ray.ray.intersectPlane(pl,hit))return;
  if(Math.hypot(hit.x,hit.z)<9){exit();return}
  var br=null,bdd=27;REG.forEach(function(R){var d=Math.hypot(hit.x-R.x,hit.z-R.z);if(d<bdd){bdd=d;br=R.id}});if(br!==null){X.ui.region(br);G().hap(8)}}
X.tapAt=tapAt;

/* ================= 进出大地图 ================= */
var fadeEl=null,busy=false;
function fade(on,cb){if(!fadeEl){fadeEl=document.createElement('div');fadeEl.id='wfade';document.body.appendChild(fadeEl)}fadeEl.style.opacity=on?1:0;setTimeout(cb||function(){},on?260:0)}
function enter(quick){if(active||busy||!inited)return false;busy=true;buildMap();try{G().back&&G().closeModal&&0}catch(e){}
  var go=function(){active=true;document.body.classList.add('world');resize();wc.tx=0;wc.tz=6;wc.dist=90;wc.goal={tx:0,tz:4,dist:fitDist()};syncMap(true);X.ui.hud();fade(false);busy=false;G().hap(12)};
  if(quick){go();return true}fade(true,go);return true}
function exit(quick){if(!active||busy)return false;busy=true;X.ui.close();
  var go=function(){active=false;document.body.classList.remove('world');var c=G().cam;c.dist=140;c.tx=0;c.tz=2;G().zoomTo(54);G().layout();fade(false);busy=false};
  if(quick){go();return true}wc.goal={tx:0,tz:2,dist:58};setTimeout(function(){fade(true,go)},quick?0:220);return true}
X.enter=enter;X.exit=exit;X.isActive=function(){return active};
/* v6.9.1：按宽、高两个方向分别求能装下九州（半宽约 92、半深约 92）的距离，取大者。
   竖屏原来被 420 截断，左右两列州被裁掉；横屏原来只按宽算，上下被顶栏和底栏挡住。 */
function fitDist(){var a=window.innerWidth/window.innerHeight,dW=92/(0.414*a)*1.05,dH=92/0.414*0.89/0.74;return clamp(Math.max(dW,dH),180,520)}
X.fitDist=fitDist;
function resize(){if(!cam2)return;sprites=sprites.filter(function(s){return !!s.parent});sprites.forEach(fitSprite);cam2.aspect=window.innerWidth/window.innerHeight;cam2.updateProjectionMatrix()}
window.addEventListener('resize',resize);

/* ================= 与宗门主循环的钩子 ================= */
X.toast=function(m,o){try{G().toast(m,o)}catch(e){}};
function initWorld(){var s=S();lastS=s;X.init(s._world||null);var w=W();
  w.missions=w.missions.filter(function(m){var d=dBySeed(m.seed);if(!d)return false;setAway(d,true);return true});
  if(!inited){inited=true;setupInput();X.ui.init()}
  if(X.loadNote){var n=X.loadNote;X.loadNote='';setTimeout(function(){X.toast(n,{now:true,dur:5000})},1500)}
  if(built)syncMap(true)}
WH.frame=function(dt,sp,time){var g=G();if(!g||!g.S)return;if(!inited||g.S!==lastS){initWorld()}
  var w=W(),dd=dt*sp/90;if(dd>0){w.d+=dd;w.acc+=dd;missionsStep(dd);while(w.acc>=X.TICK){w.acc-=X.TICK;X.worldTick();X.storyteller()}}
  X.ui.frame(dt);
  if(active){applyWC(dt);syncMap(false);animMap(dt,time)}
  else{var c=g.cam;if(g.view==='god'&&c.dist>=149&&!g.isOpen('modal')&&!document.getElementById('side').classList.contains('open')){zoomHold+=dt;if(zoomHold>0.35){zoomHold=0;c.dist=120;enter()}}else zoomHold=0}};
WH.active=function(){return active};
WH.render=function(){var r=G().renderer;r.setRenderTarget(null);r.render(scene2,cam2)};
WH.back=function(){if(!inited)return false;if(X.ui.back())return true;if(active){exit();return true}return false};
WH.save=function(){return inited?X.serialize():(S()._world||null)};
/* 测试与第二期接入用的公开接口 */
window.__XW={get W(){return W()},act:X.act,summary:X.summary,schema:X.actionSchema,Providers:X.Providers,advance:advanceDays,enter:enter,exit:exit,get active(){return active},
  dispatch:dispatch,recall:recall,price:X.price,tradeEst:tradeEst,queueEvent:X.queueEvent,resolveEvent:X.resolveEvent,auctionOpen:X.auctionOpen,aucBid:X.aucBid,aucClose:X.aucClose,
  blackBuy:X.blackBuy,contractOffer:X.contractOffer,signContract:X.signContract,playerPower:X.playerPower,tapAt:tapAt,scr:X.scr,wc:wc,get ui(){return X.ui}};
})();

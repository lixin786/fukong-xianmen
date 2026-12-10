/* v6.9.4 任务 1-3：长老与八方首领（CC0 人物模型，见 cc0-char.js）
   宗门：大殿、传功殿、执法堂门前各一位长老（骨骼动画：待机 / 施法），弟子突破时最近的长老施法护法；远处隐藏，最多 3 次绘制。
   大地图：八方首领烘焙为施法姿势、按势力配色，站在各自首府（据有的第一块领地），并入地标合并网格（0 次新增绘制）；势力覆灭或失去全部领地后移除。 */
(function(){'use strict';
if(!window.CC0||!window.__game)return;var G=window.__game,T=THREE,XF=window.__XF;
var POSTS=[{t:'hall',name:'大长老',dz:2.05,dx:0.75},{t:'chuangong',name:'传功长老',dz:1.05},{t:'law',name:'执法长老',dz:1.05}];
var _o=new T.Vector3(),_dn=new T.Vector3(0,-1,0),_rc=new T.Raycaster(),EL=[],H=1.0,mat=new T.MeshStandardMaterial({vertexColors:true,roughness:0.78,metalness:0.02});
function findB(t){var a=G.S.buildings;for(var i=0;i<a.length;i++)if(a[i].type===t&&a[i].mesh&&a[i].mesh.parent)return a[i];return null}
function place(e){var b=e.b,m=b.mesh,ry=m.rotation.y,s=Math.max(0.6,Math.min(1.3,m.scale.x||1));
  if(e.ch.group.parent!==m.parent){if(e.ch.group.parent)e.ch.group.parent.remove(e.ch.group);m.parent.add(e.ch.group)}
  var dx=e.dx||0,px=m.position.x+(Math.sin(ry)*e.dz+Math.cos(ry)*dx)*s,pz=m.position.z+(Math.cos(ry)*e.dz-Math.sin(ry)*dx)*s,py=m.position.y;
  /* 站到台基顶面：自上而下射线命中建筑本体 */
  m.parent.updateMatrixWorld(true);_o.set(px,py+3,pz).applyMatrix4(m.parent.matrixWorld);_rc.set(_o,_dn);_rc.far=3.2;var hit=_rc.intersectObject(m,true).filter(function(h){return h.face&&h.face.normal.y>0.3})[0];
  if(hit){_o.copy(hit.point);m.parent.worldToLocal(_o);if(_o.y-py<0.9)py=_o.y}
  e.ch.group.position.set(px,py,pz);e.ch.group.rotation.y=ry;e.ch.group.scale.setScalar(H)}
function sync(){POSTS.forEach(function(p,i){var b=findB(p.t),e=EL[i];
  if(!b){if(e){if(e.ch.group.parent)e.ch.group.parent.remove(e.ch.group);e.b=null}return}
  if(!e){e=EL[i]={ch:CC0.skinned('elder',null,{material:mat}),dz:p.dz,dx:p.dx,name:p.name,b:null,cast:0};e.ch.group.userData.elder=p.name}
  e.b=b;place(e)})}
var _v=new T.Vector3(),_c=new T.Vector3(),st=0,fst=0;
function frame(dt){st+=dt;if(st>2){st=0;try{sync()}catch(er){}}
  var cam=G.lod&&G.lod.cam&&G.lod.cam(),R=(G.lod&&G.lod.radius)||34;if(typeof R==='function')R=34;
  EL.forEach(function(e){if(!e||!e.b)return;var g=e.ch.group;g.getWorldPosition(_v);var far=cam&&Math.hypot(_v.x-cam.tx,_v.z-cam.tz)>R;g.visible=!far&&!G.S._inWorld;
    if(g.visible)e.ch.update(dt);if(e.cast>0)e.cast-=dt})}
function nearest(p){var best=null,bd=1e9;EL.forEach(function(e){if(!e||!e.b||!e.ch.group.parent)return;e.ch.group.getWorldPosition(_v);var d=_v.distanceTo(p);if(d<bd){bd=d;best=e}});return best}
function cast(e){if(!e||e.cast>0)return;e.cast=3;e.ch.play('Spell1',true)}
if(XF&&XF.onBreak){var ob=XF.onBreak;XF.onBreak=function(d,ok){var r=ob.apply(this,arguments);try{if(d&&d.mesh){d.mesh.getWorldPosition(_c);cast(nearest(_c));if(d.realm>=4)EL.forEach(cast)}}catch(er){}return r}}
var WH=G.WH;if(WH){var of=WH.frame;WH.frame=function(dt,sp,time){if(of)of.apply(this,arguments);frame(dt)}}
sync();
/* —— 大地图：八方首领 —— */
var X=window.__XWI,LM=null,BASE=null,ALIVE='';
var FEM={1:1,3:1};
function leaders(){var w=X.W(),out=[];X.FAC.forEach(function(F,i){if(!w||!w.fac[i]||!w.fac[i].alive)return;var rs=X.regionsOf?X.regionsOf(i):[];if(!rs.length)return;var R=X.REG[rs[0].id];
  var g=CC0.baked('leader',F.col,{noBeard:!!FEM[i]}),m=new T.Matrix4().compose(new T.Vector3(R.x+4,2,R.z+11),new T.Quaternion().setFromEuler(new T.Euler(0,0.25*Math.sin(i*1.7),0)),new T.Vector3(15,15,15));g.applyMatrix4(m);out.push(g)});return out}
function rebuild(){if(!LM)return;var key=X.FAC.map(function(F,i){var w=X.W();if(!(w&&w.fac[i]&&w.fac[i].alive))return '-';var rs=X.regionsOf?X.regionsOf(i):[];return rs.length?rs[0].id:'-'}).join(',');if(key===ALIVE)return;ALIVE=key;
  var parts=leaders(),n=BASE.p.length;parts.forEach(function(g){n+=g.attributes.position.array.length});
  var P=new Float32Array(n),C=new Float32Array(n),N=new Float32Array(n),o=BASE.p.length;P.set(BASE.p);C.set(BASE.c);N.set(BASE.n);
  parts.forEach(function(g){P.set(g.attributes.position.array,o);C.set(g.attributes.color.array,o);N.set(g.attributes.normal.array,o);o+=g.attributes.position.array.length;g.dispose()});
  var geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(P,3));geo.setAttribute('color',new T.BufferAttribute(C,3));geo.setAttribute('normal',new T.BufferAttribute(N,3));geo.computeBoundingSphere();
  var old=LM.geometry;LM.geometry=geo;if(old!==BASE.geo)old.dispose();LM.userData.leaders=parts.length}
function onBuild(scene){LM=scene.getObjectByName('landmarks');if(!LM)return;var g=LM.geometry;BASE={geo:g,p:g.attributes.position.array,c:g.attributes.color.array,n:g.attributes.normal.array};ALIVE='';rebuild()}
if(X&&X.mapHooks){X.mapHooks.build.push(onBuild);X.mapHooks.sync.push(function(){try{rebuild()}catch(er){}})}
window.__elders={list:function(){return EL.filter(function(e){return e&&e.b}).map(function(e){return {name:e.name,visible:e.ch.group.visible,b:e.b.type}})},cast:function(i){cast(EL[i||0])},_raw:function(i){return EL[i].ch.group},_mixer:function(i){return EL[i].ch.mixer},sync:sync,
  mapLeaders:function(){return LM?LM.userData.leaders|0:-1},credit:CC0.credit};
})();

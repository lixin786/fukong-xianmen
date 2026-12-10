/* CC0 人物运行时：骨骼蒙皮（宗门长老，施法动作）与烘焙静态姿势（大地图首领，可合并进地标网格） */
(function(){'use strict';var D=window.CC0_CHAR;if(!D||!window.THREE)return;var T=THREE;
function b64(s,C){var bin=atob(s),n=bin.length,u=new Uint8Array(n);for(var i=0;i<n;i++)u[i]=bin.charCodeAt(i);return new C(u.buffer)}
var POS=b64(D.pos,Int16Array),NRM=b64(D.nrm,Int8Array),JI=b64(D.ji,Uint8Array),JW=b64(D.jw,Uint8Array),IDX=b64(D.idx,Uint16Array),REG=b64(D.reg,Uint8Array),BPOS=b64(D.bpos,Int16Array),BNRM=b64(D.bnrm,Int8Array);
var NV=REG.length;
/* 区域：0 肤 1 袍 2 下摆 3 发 4 须 5 金饰 6 靴 7 杖 8 玉 9 囊 */
var PAL={elder:['#f0d2b4','#34507e','#24385c','#d8d8d8','#f4f4f0','#d9b45a','#3a3434','#6b4a2a','#8fe0c8','#a0703a']};
function pal(kind,col){if(kind==='elder')return PAL.elder;var c=new T.Color(col),d=c.clone().multiplyScalar(0.62);
  return ['#f0d2b4','#'+c.getHexString(),'#'+d.getHexString(),'#2a2420','#3a302a','#d9b45a','#2c2626','#5a3c22','#'+c.clone().lerp(new T.Color('#ffffff'),0.4).getHexString(),'#8a5a2a']}
function colors(p){var C=p.map(function(h){return new T.Color(h)}),a=new Float32Array(NV*3);for(var i=0;i<NV;i++){var c=C[REG[i]],j=0.94+((i*7919)%11)/11*0.1;a[i*3]=c.r*j;a[i*3+1]=c.g*j;a[i*3+2]=c.b*j}return a}
function keepIdx(noBeard){if(!noBeard)return IDX;var o=[];for(var i=0;i<IDX.length;i+=3){if(REG[IDX[i]]===4&&REG[IDX[i+1]]===4&&REG[IDX[i+2]]===4)continue;o.push(IDX[i],IDX[i+1],IDX[i+2])}return new Uint16Array(o)}
function deq(A,q,s){var o=new Float32Array(A.length);for(var i=0;i<A.length;i++)o[i]=A[i]/32767*q*s;return o}
function nrm(A){var o=new Float32Array(A.length);for(var i=0;i<A.length;i++)o[i]=A[i]/127;return o}
var S=D.s;
/* 骨骼动画人物。返回 {group,mesh,play(name),update(dt)} */
function skinned(kind,col,opt){opt=opt||{};var g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(deq(POS,D.q,1),3));g.setAttribute('normal',new T.BufferAttribute(nrm(NRM),3));
  var si=new Uint16Array(NV*4),sw=new Float32Array(NV*4);for(var i=0;i<NV*4;i++){si[i]=JI[i];sw[i]=JW[i]/255}
  for(i=0;i<NV;i++){var t=sw[i*4]+sw[i*4+1]+sw[i*4+2]+sw[i*4+3]||1;for(var k=0;k<4;k++)sw[i*4+k]/=t}
  g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));g.setAttribute('color',new T.BufferAttribute(colors(pal(kind,col)),3));
  g.setIndex(new T.BufferAttribute(keepIdx(opt.noBeard),1));g.computeBoundingSphere();
  var bones=D.nodes.map(function(n){var b=new T.Bone();b.name=n.n;b.position.fromArray(n.t);b.quaternion.fromArray(n.r);b.scale.fromArray(n.s);return b});
  var root=new T.Group();D.nodes.forEach(function(n,i){if(n.p<0)root.add(bones[i]);else bones[n.p].add(bones[i])});
  var ibm=D.joints.map(function(j,k){return new T.Matrix4().fromArray(D.ibm.slice(k*16,k*16+16))});
  var mat=opt.material||new T.MeshStandardMaterial({vertexColors:true,roughness:0.78,metalness:0.02});
  var m=new T.SkinnedMesh(g,mat);m.castShadow=true;m.frustumCulled=false;
  var grp=new T.Group(),inner=new T.Group();inner.scale.setScalar(S);inner.add(root);inner.add(m);grp.add(inner);
  grp.updateMatrixWorld(true);var inv=m.matrixWorld.clone().invert();ibm.forEach(function(x){x.multiply(inv)});m.bind(new T.Skeleton(D.joints.map(function(j){return bones[j]}),ibm),m.matrixWorld);
  var mixer=new T.AnimationMixer(root),acts={};
  Object.keys(D.anims).forEach(function(nm){var tr=D.anims[nm].map(function(c){var bn=D.nodes[c.b].n;
      if(c.p==='rotation')return new T.QuaternionKeyframeTrack(bn+'.quaternion',c.t,c.v);return new T.VectorKeyframeTrack(bn+(c.p==='translation'?'.position':'.scale'),c.t,c.v)});
    acts[nm]=mixer.clipAction(new T.AnimationClip(nm,-1,tr))});
  var cur=null;
  function play(nm,once){var a=acts[nm];if(!a)return;if(cur===a&&!once)return;a.reset();a.setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity);a.clampWhenFinished=!!once;
    if(cur&&cur!==a)a.crossFadeFrom(cur,0.25,false);a.play();cur=a;
    if(once){var done=function(e){if(e.action!==a)return;mixer.removeEventListener('finished',done);play('Idle')};mixer.addEventListener('finished',done)}}
  play('Idle');
  return {group:grp,mesh:m,mixer:mixer,play:play,update:function(dt){mixer.update(dt)},clips:Object.keys(acts)}}
/* 烘焙的施法姿势：非索引几何（position/color/normal），可直接并入合并网格 */
function baked(kind,col,opt){opt=opt||{};var P=deq(BPOS,D.bq,S),N=nrm(BNRM),C=colors(pal(kind,col)),I=keepIdx(opt.noBeard),n=I.length;
  var p=new Float32Array(n*3),c=new Float32Array(n*3),q=new Float32Array(n*3);
  for(var i=0;i<n;i++){var v=I[i];for(var k=0;k<3;k++){p[i*3+k]=P[v*3+k];c[i*3+k]=C[v*3+k];q[i*3+k]=N[v*3+k]}}
  var g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('normal',new T.BufferAttribute(q,3));return g}
window.CC0={skinned:skinned,baked:baked,tris:IDX.length/3,credit:'人物模型：Quaternius「RPG Character Pack」Wizard（CC0 1.0）'};
})();

/* 浮空仙门 v6.4 启动器：先取扫描模型（GLB 二进制），再载入游戏脚本。贴图由游戏按路径直接加载。 */
(function(){
'use strict';
var msg=document.getElementById('bootMsg');
function fail(t){if(msg){msg.textContent=t;msg.style.color='#ffb4a8'}try{if(window.AndroidHost&&AndroidHost.ready)AndroidHost.ready()}catch(e){}}
/* v6.9 本地错误日志：最近 30 条，只存本机（fk-errlog），不含 Key；设置页可查看与复制 */
var ELOG='fk-errlog';function elog(m){try{m=String(m||'').replace(/(sk-|key=|Bearer\s+)[A-Za-z0-9_\-]{6,}/gi,'$1***').slice(0,300);var a=JSON.parse(localStorage.getItem(ELOG)||'[]');if(!Array.isArray(a))a=[];a.push({t:Date.now(),m:m});localStorage.setItem(ELOG,JSON.stringify(a.slice(-30)))}catch(e){}}
window.__elog=elog;
window.addEventListener('unhandledrejection',function(e){var r=e&&e.reason;elog('Promise：'+(r&&r.message||r))});
window.addEventListener('error',function(e){elog((e.message||e)+(e.filename?' @'+e.filename.split('/').pop()+':'+e.lineno:''));var el=document.getElementById('err');if(el)el.textContent='脚本错误：'+(e.message||e)+(e.filename?' @'+e.filename.split('/').pop()+':'+e.lineno:'');});
if(!window.THREE){fail('3D 引擎载入失败，请重启应用');return}
var F=window.__ASSET_FILES||{tex:{},glb:{}};
var gf=true;try{gf=localStorage.getItem('xianxia-style')!=='xieshi'}catch(e){}
var A={tex:F.tex||{},glb:{},credit:F.credit||''};
window.__ASSETS=A;
var names=Object.keys(F.glb||{}).filter(function(k){return !(gf&&k==='lantern')});
var t0=performance.now();
function get(url){return fetch(url).then(function(r){if(!r.ok)throw new Error(url+' '+r.status);return r.arrayBuffer()})}
Promise.all(names.map(function(k){return get(F.glb[k]).then(function(b){A.glb[k]=b},function(e){console.warn('GLB 载入失败，改用程序化模型：'+k)})})).then(function(){
  window.__bootGlbMs=Math.round(performance.now()-t0);
  /* v6.4：先载入大世界模块（只注册钩子，不依赖宗门），再载入宗门主程序 */
  var Q=['js/world-core.js','js/world-map.js','js/world-ui.js','js/world-ext.js','js/world-war.js','js/ai.js','js/ai-ui.js','js/cc0-char.js','js/game.js','js/elders.js','js/release-features.js'];
  (function next(){var f=Q.shift();if(!f)return;var s=document.createElement('script');s.src=f;s.onload=next;s.onerror=function(){if(f==='js/game.js')fail('游戏脚本载入失败，请重启应用');else{console.error('大世界模块载入失败：'+f);next()}};document.body.appendChild(s)})();
});
})();

// Whiteboard overlay for education pages: draw over the page, clear, close.
(function(){
var btn=document.createElement('button');
btn.id='boardBtn';btn.textContent='✏️';
btn.style.cssText='position:fixed;right:16px;bottom:16px;z-index:9998;width:54px;height:54px;border-radius:50%;border:1px solid rgba(94,234,212,.5);background:rgba(15,118,110,.92);color:#fff;font-size:24px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.4)';
document.body.appendChild(btn);
var wrap=null,cv=null,ctx=null,drawing=false,color='#fbbf24',last=null;
function open(){
 if(wrap){wrap.style.display='block';resize();return;}
 wrap=document.createElement('div');
 wrap.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(8,15,26,.55)';
 cv=document.createElement('canvas');
 cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;touch-action:none';
 wrap.appendChild(cv);
 var bar=document.createElement('div');
 bar.style.cssText='position:absolute;top:12px;right:12px;display:flex;gap:8px;align-items:center;background:rgba(13,27,42,.92);border:1px solid rgba(94,234,212,.4);border-radius:14px;padding:8px 10px';
 var colors=['#fbbf24','#f472b6','#5eead4','#ffffff','#111111'];
 colors.forEach(function(c){
  var dot=document.createElement('button');
  dot.style.cssText='width:30px;height:30px;border-radius:50%;border:2px solid '+(c===color?'#fff':'rgba(255,255,255,.3)')+';background:'+c+';cursor:pointer;padding:0';
  dot.onclick=function(){color=c;bar.querySelectorAll('button').forEach(function(b){b.style.borderColor='rgba(255,255,255,.3)';});dot.style.borderColor='#fff';};
  bar.appendChild(dot);});
 function mkBtn(txt,fn){var b=document.createElement('button');b.textContent=txt;
  b.style.cssText='border:0;border-radius:9px;padding:8px 12px;font-size:15px;background:#334155;color:#fff;cursor:pointer';
  b.onclick=fn;bar.appendChild(b);return b;}
 mkBtn('🗑',function(){ctx.clearRect(0,0,cv.width,cv.height);});
 mkBtn('✕',function(){wrap.style.display='none';});
 wrap.appendChild(bar);
 document.body.appendChild(wrap);
 ctx=cv.getContext('2d');
 resize();
 function pos(e){var r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*(cv.width/r.width),y:(e.clientY-r.top)*(cv.height/r.height)};}
 cv.addEventListener('pointerdown',function(e){drawing=true;last=pos(e);cv.setPointerCapture(e.pointerId);e.preventDefault();});
 cv.addEventListener('pointermove',function(e){if(!drawing)return;var p=pos(e);
  ctx.strokeStyle=color;ctx.lineWidth=4*(devicePixelRatio||1);ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p;e.preventDefault();});
 ['pointerup','pointercancel'].forEach(function(ev){cv.addEventListener(ev,function(){drawing=false;});});
}
function resize(){if(!cv)return;var img=null;
 if(cv.width>0){img=document.createElement('canvas');img.width=cv.width;img.height=cv.height;img.getContext('2d').drawImage(cv,0,0);}
 cv.width=innerWidth*(devicePixelRatio||1);cv.height=innerHeight*(devicePixelRatio||1);
 if(img)ctx.drawImage(img,0,0);}
window.addEventListener('resize',function(){if(wrap&&wrap.style.display!=='none')resize();});
btn.onclick=open;
})();

// Random practice questions: overrides the fixed quiz on education pages.
(function(){
function R(a,b){return a+Math.floor(Math.random()*(b-a+1));}
function pick(x){return x[Math.floor(Math.random()*x.length)];}
var GEN={
'p2-numberline.html':function(){var a=R(3,15),b=R(2,9);return{q:'✏️ 练一练：'+a+' + '+b+' = ?',e:'✏️ Try it: '+a+' + '+b+' = ?',ans:a+b};},
'p2-placevalue.html':function(){var a=R(21,98);return{q:'✏️ 练一练：'+a+' 里面有几个十？',e:'✏️ Try it: how many tens in '+a+'?',ans:Math.floor(a/10)};},
'p2-fractions.html':function(){var d=R(2,8);return{q:'✏️ 练一练：一块蛋糕平均分 '+d+' 份拿 1 份，是几分之几？填分母',e:'✏️ Try it: cake split in '+d+', take 1. Denominator?',ans:d};},
'p2-shapes.html':function(){var n=R(3,8),names={3:'三角形',4:'四边形',5:'五边形',6:'六边形',7:'七边形',8:'八边形'};return{q:'✏️ 练一练：'+names[n]+'有几个角？',e:'✏️ Try it: how many corners does a '+n+'-sided shape have?',ans:n};},
'p3-multiply.html':function(){var a=R(2,9),b=R(2,9);return{q:'✏️ 练一练：'+a+' × '+b+' = ?',e:'✏️ Try it: '+a+' × '+b+' = ?',ans:a*b};},
'p3-divide.html':function(){var b=R(2,9),q=R(2,9);return{q:'✏️ 练一练：'+(b*q)+' ÷ '+b+' = ?',e:'✏️ Try it: '+(b*q)+' ÷ '+b+' = ?',ans:q};},
'p3-perimeter.html':function(){var a=R(3,15),b=R(2,12);return{q:'✏️ 练一练：长 '+a+' 宽 '+b+' 的长方形，周长是多少？',e:'✏️ Try it: rectangle '+a+' by '+b+', perimeter?',ans:2*(a+b)};},
'p3-fraccompare.html':function(){var d=pick([6,8,10]),a=R(1,d-1),b=R(1,d-1);if(a===b)b=a%d+1;return{q:'✏️ 练一练：'+a+'/'+d+' 和 '+b+'/'+d+' 哪个大？填分子',e:'✏️ Try it: '+a+'/'+d+' or '+b+'/'+d+', which is bigger? Numerator?',ans:Math.max(a,b)};},
'p4-area.html':function(){var a=R(3,15),b=R(2,12);return{q:'✏️ 练一练：长 '+a+' 宽 '+b+'，面积是多少？',e:'✏️ Try it: '+a+' by '+b+', area?',ans:a*b};},
'p4-decimals.html':function(){var a=pick([10,20,25,30,40,50,60,75,80,90]);return{q:'✏️ 练一练：'+(a/100)+' 等于百分之几？填分子',e:'✏️ Try it: '+(a/100)+' as a percent? Numerator?',ans:a};},
'p4-angles.html':function(){var a=pick([[90,'直角','right angle'],[180,'平角','straight angle'],[360,'周角','full turn']]);return{q:'✏️ 练一练：'+a[1]+'是多少度？',e:'✏️ Try it: how many degrees is a '+a[2]+'?',ans:a[0]};},
'p4-bigmultiply.html':function(){var a=R(12,39),b=R(11,29);return{q:'✏️ 练一练：'+a+' × '+b+' = ?',e:'✏️ Try it: '+a+' × '+b+' = ?',ans:a*b};},
'p4-verticalmultiply.html':function(){var a=R(13,89),b=R(3,9);return{q:'✏️ 练一练：'+a+' × '+b+' = ?',e:'✏️ Try it: '+a+' × '+b+' = ?',ans:a*b};},
'p4-verticaldivide.html':function(){var b=R(3,9),q=R(11,49);return{q:'✏️ 练一练：'+(b*q)+' ÷ '+b+' = ?',e:'✏️ Try it: '+(b*q)+' ÷ '+b+' = ?',ans:q};},
'p5-fracadd.html':function(){var a=R(1,5),b=R(1,5);return{q:'✏️ 练一练：'+a+'/6 + '+b+'/6 = ?/6（填分子）',e:'✏️ Try it: '+a+'/6 + '+b+'/6 = ?/6 (numerator)',ans:a+b};},
'p5-volume.html':function(){var a=R(2,9),b=R(2,8),c=R(2,7);return{q:'✏️ 练一练：长 '+a+' 宽 '+b+' 高 '+c+'，体积是多少？',e:'✏️ Try it: '+a+'×'+b+'×'+c+' box, volume?',ans:a*b*c};},
'p5-coordinates.html':function(){var a=R(-6,6);return{q:'✏️ 练一练：点 ('+a+', 0) 在 x 轴上，y 是多少？',e:'✏️ Try it: point ('+a+', 0) is on the x-axis, y = ?',ans:0};},
'p5-trianglearea.html':function(){var a=R(4,16),b=R(3,12);if((a*b)%2)b++;return{q:'✏️ 练一练：底 '+a+' 高 '+b+'，面积是多少？',e:'✏️ Try it: base '+a+', height '+b+', area?',ans:a*b/2};},
'p5-mixedops.html':function(){var a=R(2,9),b=R(2,9),c=R(2,9);return{q:'✏️ 练一练：'+a+' + '+b+' × '+c+' = ?',e:'✏️ Try it: '+a+' + '+b+' × '+c+' = ?',ans:a+b*c};},
'p6-percent.html':function(){var a=pick([100,200,300,400,500]),p=pick([10,20,25,50,75]);return{q:'✏️ 练一练：'+a+' 的 '+p+'% 是多少？',e:'✏️ Try it: '+p+'% of '+a+' = ?',ans:a*p/100};},
'p6-ratio.html':function(){var a=R(2,5),b=R(3,7),k=R(2,6);return{q:'✏️ 练一练：'+a+':'+b+' 放大 '+k+' 倍是 '+(a*k)+':?',e:'✏️ Try it: '+a+':'+b+' scaled ×'+k+' is '+(a*k)+':?',ans:b*k};},
'p6-negatives.html':function(){var a=-R(2,12),b=R(2,15);return{q:'✏️ 练一练：'+a+' + '+b+' = ?',e:'✏️ Try it: '+a+' + '+b+' = ?',ans:a+b};},
'p6-circle.html':function(){var r=R(2,12);return{q:'✏️ 练一练：半径 '+r+' 的圆，面积约是多少？（π≈3.14，取整）',e:'✏️ Try it: circle radius '+r+', area ≈ ? (π≈3.14, round)',ans:Math.round(3.14*r*r),tol:2};},
'p6-gcdlcm.html':function(){var g=R(2,9),a=g*R(2,6),b=g*R(2,6);function gcd(x,y){return y?gcd(y,x%y):x;}return{q:'✏️ 练一练：'+a+' 和 '+b+' 的最大公约数是？',e:'✏️ Try it: GCD of '+a+' and '+b+'?',ans:gcd(a,b)};},
'pythagoras.html':function(){var t=pick([[3,4,5],[5,12,13],[6,8,10],[8,15,17],[9,12,15]]);return{q:'✏️ 练一练：直角边 '+t[0]+' 和 '+t[1]+'，斜边是多少？',e:'✏️ Try it: legs '+t[0]+' and '+t[1]+', hypotenuse?',ans:t[2]};},
'similar.html':function(){var k=R(2,5),a=R(3,9);return{q:'✏️ 练一练：相似比 k='+k+'，小边 '+a+'，对应大边是多少？',e:'✏️ Try it: ratio k='+k+', small side '+a+', big side?',ans:a*k};},
'trig.html':function(){var a=pick([[30,0.5],[90,1],[0,0]]);return{q:'✏️ 练一练：sin '+a[0]+'° = ?（填小数）',e:'✏️ Try it: sin '+a[0]+'° = ? (decimal)',ans:a[1],tol:0.01};},
'solids.html':function(){var r=R(2,6);return{q:'✏️ 练一练：r='+r+' 的球，体积约是多少？（π≈3.14，取整）',e:'✏️ Try it: sphere r='+r+', volume ≈ ? (round)',ans:Math.round(4/3*3.14*r*r*r),tol:3};},
'transforms.html':function(){var a=R(-6,6)||3,b=R(-5,5);return{q:'✏️ 练一练：点 ('+a+', '+b+') 关于 y 轴反射后是 (?, '+b+')，填第一个数',e:'✏️ Try it: ('+a+', '+b+') reflected in y-axis is (?, '+b+')',ans:-a};},
'circle.html':function(){var a=pick([60,80,100,120,140,160]);return{q:'✏️ 练一练：圆心角 '+a+'°，同弧的圆周角是多少度？',e:'✏️ Try it: central angle '+a+'°, inscribed angle?',ans:a/2};},
'lines.html':function(){var t=pick([[3,4,5],[6,8,10],[5,12,13]]);return{q:'✏️ 练一练：点 (0,0) 到 ('+t[0]+','+t[1]+') 的距离是多少？',e:'✏️ Try it: distance (0,0) to ('+t[0]+','+t[1]+')?',ans:t[2]};},
'balance.html':function(){var x=R(2,12),a=R(2,5),b=R(1,9);return{q:'✏️ 练一练：'+a+'x + '+b+' = '+(a*x+b)+'，x = ?',e:'✏️ Try it: '+a+'x + '+b+' = '+(a*x+b)+', x = ?',ans:x};},
'system.html':function(){var x=R(1,8),b=R(2,9);return{q:'✏️ 练一练：y=x+1 与 y=−x+'+(2*x+1)+' 的交点 x = ?',e:'✏️ Try it: y=x+1 and y=−x+'+(2*x+1)+' meet at x = ?',ans:x};},
'inequality.html':function(){var a=R(2,6),x=-R(1,6);return{q:'✏️ 练一练：−'+a+'x < '+(-a*x)+'，解是 x > ?（填数）',e:'✏️ Try it: −'+a+'x < '+(-a*x)+', so x > ?',ans:x};},
'exponents.html':function(){var a=R(2,6),b=R(2,6);return{q:'✏️ 练一练：2^'+a+' × 2^'+b+' = 2^?（填指数）',e:'✏️ Try it: 2^'+a+' × 2^'+b+' = 2^?',ans:a+b};},
'sinecos.html':function(){var t=pick([[3,4,5],[6,8,10],[5,12,13]]);return{q:'✏️ 练一练：a='+t[0]+', b='+t[1]+', 夹角 90°，c 是多少？',e:'✏️ Try it: a='+t[0]+', b='+t[1]+', angle 90°, c = ?',ans:t[2]};},
'quadratic.html':function(){var h=R(-5,5),k=-R(1,9);return{q:'✏️ 练一练：f(x)=(x−'+h+')²'+k+' 的顶点 x 坐标是多少？',e:'✏️ Try it: vertex x of f(x)=(x−'+h+')²'+k+'?',ans:h};},
'circleeq.html':function(){var r=R(2,9);return{q:'✏️ 练一练：(x−2)²+(y+1)²='+(r*r)+' 的半径是多少？',e:'✏️ Try it: radius of (x−2)²+(y+1)²='+(r*r)+'?',ans:r};},
'explog.html':function(){var a=R(2,7);return{q:'✏️ 练一练：log₂('+(Math.pow(2,a))+') = ?',e:'✏️ Try it: log₂('+(Math.pow(2,a))+') = ?',ans:a};},
'factor.html':function(){var p=R(2,8),q=R(2,8);return{q:'✏️ 练一练：x²+'+(p+q)+'x+'+(p*q)+' = (x+'+p+')(x+?)，填 ?',e:'✏️ Try it: x²+'+(p+q)+'x+'+(p*q)+' = (x+'+p+')(x+?)',ans:q};},
'discriminant.html':function(){var p=R(1,6),q=R(1,6);return{q:'✏️ 练一练：x²−'+(p+q)+'x+'+(p*q)+'=0 的两个根之和是多少？',e:'✏️ Try it: sum of roots of x²−'+(p+q)+'x+'+(p*q)+'=0?',ans:p+q};},
'completing.html':function(){var b=pick([4,6,8,10,12]);return{q:'✏️ 练一练：x²+'+b+'x+? 是完全平方，? =',e:'✏️ Try it: x²+'+b+'x+? perfect square, ? =',ans:(b/2)*(b/2)};},
'radicals.html':function(){var k=R(2,9),m=pick([2,3,5,6,7]);return{q:'✏️ 练一练：√'+(k*k*m)+' = ?√'+m+'（填系数）',e:'✏️ Try it: √'+(k*k*m)+' = ?√'+m,ans:k};},
'absolute.html':function(){var c=R(-3,5),d=R(2,8);return{q:'✏️ 练一练：|x−'+c+'| = '+d+' 的较大解是多少？',e:'✏️ Try it: larger solution of |x−'+c+'| = '+d+'?',ans:c+d};},
'powers.html':function(){var a=R(2,6);return{q:'✏️ 练一练：'+(a*a*a)+'^(1/3) = ?',e:'✏️ Try it: '+(a*a*a)+'^(1/3) = ?',ans:a};},
'unitcircle.html':function(){return{q:'✏️ 练一练：sin²θ + cos²θ = ?',e:'✏️ Try it: sin²θ + cos²θ = ?',ans:1};},
'sinewave.html':function(){var b=R(2,6);return{q:'✏️ 练一练：y=sin('+b+'x) 的周期是多少度？',e:'✏️ Try it: period of y=sin('+b+'x) in degrees?',ans:360/b};},
'doubleangle.html':function(){var a=pick([[15,0.5],[30,0.87],[45,1]]);return{q:'✏️ 练一练：α='+a[0]+'°，sin2α ≈ ?（填小数）',e:'✏️ Try it: α='+a[0]+'°, sin2α ≈ ?',ans:a[1],tol:0.02};},
'sequences.html':function(){var a=R(1,9),d=R(2,7),n=R(6,12);return{q:'✏️ 练一练：等差数列 '+a+', '+(a+d)+', '+(a+2*d)+' … 第 '+n+' 项是多少？',e:'✏️ Try it: '+a+', '+(a+d)+', '+(a+2*d)+' … term '+n+'?',ans:a+(n-1)*d};},
'shifts.html':function(){var h=R(1,6),left=Math.random()<0.5;return{q:'✏️ 练一练：y=(x'+(left?'+':'−')+h+')² 是 y=x² 向左还是右移？填 −'+h+' 表示左移，填 '+h+' 表示右移',e:'✏️ Try it: y=(x'+(left?'+':'−')+h+')² shift? Enter −'+h+' for left, '+h+' for right',ans:left?-h:h};},
'ph-motion.html':function(){var a=R(2,6),t=R(2,8);return{q:'✏️ 练一练：从静止以 '+a+' m/s² 加速 '+t+' 秒，速度是多少 m/s？',e:'✏️ Try it: from rest, '+a+' m/s² for '+t+' s, speed?',ans:a*t};},
'ph-projectile.html':function(){return{q:'✏️ 练一练：哪个角度射程最远？填度数',e:'✏️ Try it: which angle gives max range? Degrees?',ans:45};},
'ph-newton.html':function(){var m=R(2,15),a=R(2,9);return{q:'✏️ 练一练：F='+(m*a)+' N，m='+m+' kg，a 是多少 m/s²？',e:'✏️ Try it: F='+(m*a)+' N, m='+m+' kg, a = ?',ans:a};},
'ph-energy.html':function(){var h=pick([1.25,5,11.25,20]);return{q:'✏️ 练一练：从 '+h+' m 高滑下（g≈10），最低点速度约多少 m/s？',e:'✏️ Try it: slide from '+h+' m (g≈10), bottom speed?',ans:Math.sqrt(20*h),tol:0.2};},
'ph-waves.html':function(){var f=pick([85,170,340]),v=340;return{q:'✏️ 练一练：v=340 m/s，f='+f+' Hz，波长 λ 是多少 m？',e:'✏️ Try it: v=340, f='+f+' Hz, wavelength?',ans:v/f,tol:0.01};},
'ph-optics.html':function(){return{q:'✏️ 练一练：光垂直射入水面（入射角 0°），折射角是多少度？',e:'✏️ Try it: light hits water at 0°, refraction angle?',ans:0};},
'ph-friction.html':function(){var m=R(5,20),mu=pick([0.2,0.3,0.5]);return{q:'✏️ 练一练：m='+m+' kg，μ='+mu+'，最大摩擦约多少 N？（g≈10）',e:'✏️ Try it: m='+m+', μ='+mu+', max friction ≈ ? (g≈10)',ans:m*mu*10,tol:1};},
'ph-momentum.html':function(){var m=R(1,6),v=R(2,10);return{q:'✏️ 练一练：'+m+' kg 以 '+v+' m/s 撞粘 '+m+' kg 静止球，撞后速度？',e:'✏️ Try it: '+m+' kg at '+v+' m/s sticks to '+m+' kg at rest, speed?',ans:v/2,tol:0.01};},
'ph-work.html':function(){var f=R(2,20)*10,d=R(2,10);return{q:'✏️ 练一练：F='+f+' N 推 '+d+' m，功是多少 J？',e:'✏️ Try it: '+f+' N over '+d+' m, work in J?',ans:f*d};},
'ph-pressure.html':function(){var v=R(4,20),m=R(1,v-1);return{q:'✏️ 练一练：'+m+' kg、体积 '+v+' L，密度多少 kg/L？',e:'✏️ Try it: '+m+' kg, '+v+' L, density kg/L?',ans:Math.round(m/v*100)/100,tol:0.02};},
'ph-lens.html':function(){var f=pick([10,15,20]);return{q:'✏️ 练一练：f='+f+' cm，物距 '+(2*f)+' cm，像距多少 cm？',e:'✏️ Try it: f='+f+', object at '+(2*f)+' cm, image distance?',ans:2*f};},
'ph-heat.html':function(){var m=R(1,5),dt=pick([10,20,50]);return{q:'✏️ 练一练：'+m+' kg 水升 '+dt+'°C 约需多少 kJ？（c≈4.2 kJ）',e:'✏️ Try it: '+m+' kg water +'+dt+'°C, about how many kJ?',ans:m*4.2*dt,tol:2};},
'ph-magnet.html':function(){var k=R(2,4);return{q:'✏️ 练一练：匝数变成 '+k+' 倍、电流不变，磁性变成几倍？',e:'✏️ Try it: turns ×'+k+', same current, strength ×?',ans:k};},
'ph-series.html':function(){var r=pick([4,6,8,10,12,20]);return{q:'✏️ 练一练：两个 '+r+' Ω 并联，总电阻多少 Ω？',e:'✏️ Try it: two '+r+' Ω in parallel, total Ω?',ans:r/2};},
'ph-newton1.html':function(){return{q:'✏️ 练一练：μ=0 时运动的小车会自己停下吗？会填1不会填0',e:'✏️ Try it: μ=0, does a moving cart stop by itself? 1=yes 0=no',ans:0};},
'ph-newton3.html':function(){var f=R(2,20)*10;return{q:'✏️ 练一练：你用 '+f+' N 推墙，墙推你多少 N？',e:'✏️ Try it: you push wall with '+f+' N, wall pushes back ? N',ans:f};},
'ph-circuits.html':function(){var r=R(2,12),i=R(1,6);return{q:'✏️ 练一练：V='+(r*i)+' V，R='+r+' Ω，电流 I 是多少 A？',e:'✏️ Try it: V='+(r*i)+' V, R='+r+' Ω, current?',ans:i};}
};
var file=location.pathname.split('/').pop();
if(!GEN[file])return;
var cur=null;
function lang(){return localStorage.getItem('mtlToolsLang')||'zh';}
function show(){var q=document.getElementById('quizQ');if(q&&cur)q.textContent=lang()==='en'?cur.e:cur.q;}
document.addEventListener('DOMContentLoaded',function(){
var btn=document.getElementById('quizNew'),chk=document.getElementById('quizBtn'),inp=document.getElementById('quizIn'),msg=document.getElementById('quizMsg');
if(!btn||!chk)return;
cur=GEN[file]();show();
btn.onclick=function(){cur=GEN[file]();show();inp.value='';msg.textContent='';inp.focus();};
chk.onclick=function(){if(!cur)return;var v=parseFloat(inp.value),tol=cur.tol||0.001;
msg.textContent=Math.abs(v-cur.ans)<=tol?(lang()==='en'?'✅ Correct!':'✅ 对了！'):(lang()==='en'?'❌ Answer is '+cur.ans:'❌ 答案是 '+cur.ans);};
['langZh','langEn'].forEach(function(id){var e=document.getElementById(id);if(e)e.addEventListener('click',function(){setTimeout(show,50);});});
});
})();

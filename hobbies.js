/* Hobbies. Twelve things drift on the page; point at a name (or tap it) and its three gather round it. */
{
document.documentElement.classList.add('js');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,off=document.querySelector('#off'),box=document.querySelector('#things');
const rows=[...document.querySelectorAll('#names section')],names=rows.map(r=>r.querySelector('button'));
/* hobby, picture, height/width, size; where it drifts on a wide screen, on a tall one; tilt */
const THINGS=[
  [0,'pictures/cut-hightops',592/620,.2,.125,.2,.16,.13,-7],[0,'pictures/cut-bluesneak',281/620,.23,.8,.78,.82,.82,6],[0,'pictures/cut-paisley',339/620,.18,.285,.13,.5,.065,-9],
  [1,'pictures/cut-golfpencil',94/620,.2,.72,.115,.8,.045,-14],[1,'pictures/cut-zinnia',1000/880,.22,.9,.2,.83,.17,8],[1,'pictures/cut-pentstemon',1100/778,.17,.06,.53,.12,.74,-8],
  [2,'pictures/cut-mug',776/728,.13,.165,.48,.5,.17,-6],[2,'pictures/cut-grinder',620/554,.19,.93,.66,.88,.71,5],[2,'pictures/cut-bowl',900/1348,.2,.075,.82,.34,.695,-4],
  [3,'pictures/cut-leica',439/620,.19,.84,.42,.6,.7,7],[3,'pictures/cut-harris',620/618,.2,.215,.83,.34,.82,-5],[3,'pictures/cut-cam35',589/620,.16,.94,.89,.57,.82,9],
].map(([h,src,r,k,x,y,tx,ty,a],i)=>{const e=new Image;e.alt='';e.src=src+'.webp';e.draggable=false;box.append(e);return{e,h,r,k,x,y,tx,ty,a,i,n:i%3,px:0,py:0,vx:0,vy:0,s:1,o:1,rot:a}});
let W,H,U,tall,on=-1,t=0,then=0,raf=0,mx=0,my=0,ex=0,ey=0;
function size(){W=off.clientWidth;H=off.clientHeight;tall=W<H*1.08;U=tall?Math.min(W*1.25,H*.72):Math.min(H*1.02,W*.62);
  for(const o of THINGS){o.w=o.k*U;o.e.style.width=o.w+'px'}
  const b=off.getBoundingClientRect();names.forEach((n,i)=>{const r=n.getBoundingClientRect();rows[i].at={l:r.left-b.left,r:r.right-b.left,y:(r.top+r.bottom)/2-b.top}})}
/* where a thing wants to be: x, y, scale, opacity, tilt */
function goal(o){
  const d=still?0:1,sx=Math.sin(t*.42+o.i*2.1)*.016*U*d,sy=Math.cos(t*.53+o.i*1.7)*.022*U*d,near=.5+(o.i*7%5)/5;
  const x=W*(tall?o.tx:o.x)+sx+ex*near,y=H*(tall?o.ty:o.y)+sy+ey*near,a=o.a+Math.sin(t*.37+o.i)*4*d;
  if(on<0)return[x,y,1,1,a];
  if(o.h!==on)return tall?[x,y<H/2?y-H*.03:y+H*.03,.86,.1,a]:[x+(x-W/2)*.1,y+(y-H/2)*.1,.86,.13,a];
  const c=rows[on].at,mine=THINGS.filter(q=>q.h===on);
  if(tall){const up=on>1;return[W*[.2,.5,.8][o.n]+sx*.5,H*(up?.13:.77)+(o.n===1?-.012*H:.012*H)+sy*.4,Math.min(1.45,W*.29/o.w,H*.165/(o.w*o.r)),1,o.a*.7]}
  /* one to the left, one to the right, the third beyond whichever side has room */
  const g=Math.min(1.3,(c.l-W*.035)/(mine[0].w+mine[2].w+.05*U)),gap=.035*U,w=o.w*g;
  const X=o.n===0?c.l-gap-w/2:o.n===1?c.r+gap+w/2:c.l-gap*1.5-mine[0].w*g-w/2,Y=c.y+(o.n===2?-.05:.015)*U;
  return[X+sx*.4,Math.min(H-w*o.r/2-H*.1,Math.max(w*o.r/2+6,Y))+sy*.4,g,1,o.a*.6];
}
function draw(dt){
  const f=dt===null?1:1-Math.exp(-dt*7);
  ex+=(mx-ex)*(dt===null?1:1-Math.exp(-dt*3));ey+=(my-ey)*(dt===null?1:1-Math.exp(-dt*3));
  for(const o of THINGS){const[x,y,s,a,r]=goal(o);
    if(dt===null){o.px=x;o.py=y;o.vx=o.vy=0}
    else{const K=on>=0&&o.h===on?62:34,D=on>=0&&o.h===on?11.5:9.5;o.vx+=((x-o.px)*K-o.vx*D)*dt;o.vy+=((y-o.py)*K-o.vy*D)*dt;o.px+=o.vx*dt;o.py+=o.vy*dt}
    o.s+=(s-o.s)*f;o.o+=(a-o.o)*f;o.rot+=(r-o.rot)*f;
    o.e.style.transform=`translate3d(${(o.px-o.w/2).toFixed(1)}px,${(o.py-o.w*o.r/2).toFixed(1)}px,0) rotate(${(o.rot+o.vx*.008).toFixed(2)}deg) scale(${o.s.toFixed(3)})`;o.e.style.opacity=o.o.toFixed(3)}
}
function tick(now){raf=0;const dt=Math.min(.033,(now-then)/1000||.016);then=now;t+=dt;draw(dt);raf=requestAnimationFrame(tick)}
function pick(i){if(i===on)return;on=i;rows.forEach((r,k)=>r.classList.toggle('on',k===i));if(still)draw(null)}
let touch=false;
names.forEach((n,i)=>{
  n.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')pick(i)});
  n.addEventListener('pointerdown',e=>touch=e.pointerType!=='mouse');
  n.addEventListener('click',()=>pick(touch&&on===i?-1:i));
  n.addEventListener('focus',()=>{if(n.matches(':focus-visible')&&!touch)pick(i)});n.addEventListener('blur',()=>{if(!touch)pick(-1)});
});
document.querySelector('#names').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')pick(-1)});
off.addEventListener('click',e=>{if(!e.target.closest('button'))pick(-1)});
/* everything leans a little away from the mouse */
if(!still)off.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const b=off.getBoundingClientRect();mx=-((e.clientX-b.left)/W-.5)*.05*U;my=-((e.clientY-b.top)/H-.5)*.04*U});
size();draw(null);
/* they float in from the edges */
if(!still){for(const o of THINGS){o.px+=(o.px-W/2)*.7;o.py+=(o.py-H/2)*.7;o.o=0}raf=requestAnimationFrame(tick)}
const fit=()=>{size();if(still)draw(null)};new ResizeObserver(fit).observe(off);document.fonts.ready.then(fit);
}

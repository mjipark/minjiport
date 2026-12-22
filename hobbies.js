/* Hobbies: four small toys. Each plays by itself, and livens up when you point at it or tap it. */
{
const $=s=>document.querySelector(s),day=$('#day'),clock=$('#clock'),hobs=['run','draw','coffee','photo'].map(i=>$('#'+i));
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const box={},pt={};let live=0,lastMove=-1e9,mouse=[0,0],dpr=1,stacked=false;
const fit=(c,w,h)=>{c.width=w*dpr;c.height=h*dpr;const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);return g};

/* running: laps around the clock */
const rc=$('#run canvas'),km=$('#km');let rg,R0,R1,dist=0,push=0;
const LANES=5,mates=[[0,.9,.1],[1,1.12,.7],[3,.8,.35],[4,1,.9]];
function track(){
  const{w,h}=box.run,s=$('#run .say').getBoundingClientRect(),o=$('#run').getBoundingClientRect();rg=fit(rc,w,h);
  R1=Math.min(h-14,Math.hypot(Math.max(0,o.right-s.right),o.bottom-s.bottom)-16);if(stacked)R1=Math.min(R1,w-112);R0=stacked?R1*.34:Math.min(R1*.6,clock.offsetWidth/2+26);
}
function run(t,dt,k){
  const{w,h}=box.run,g=rg,lw=(R1-R0)/LANES,A=Math.PI/2;push*=Math.exp(-dt*1.6);
  const v=.22+.3*k+push;dist=(dist+v*dt*.42)%5.4;g.clearRect(0,0,w,h);
  g.lineCap='butt';g.lineWidth=R1-R0;g.strokeStyle='#cf5236';g.beginPath();g.arc(w,h,(R0+R1)/2,Math.PI,Math.PI*1.5);g.stroke();
  g.strokeStyle='rgba(255,248,236,.62)';g.lineWidth=1.5;for(let i=0;i<=LANES;i++){g.beginPath();g.arc(w,h,R0+i*lw,Math.PI,Math.PI*1.5);g.stroke()}
  const go=(lane,at,col,r,tail)=>{const q=R0+(lane+.5)*lw,a=Math.PI+at*A;g.lineCap='round';
    if(tail)for(let i=0;i<16;i++){g.globalAlpha=(1-i/16)**2*.8;g.strokeStyle=col;g.lineWidth=r*2*(1-i/20);g.beginPath();g.arc(w,h,q,a-tail*(i+1)/16,a-tail*i/16);g.stroke()}
    g.globalAlpha=1;g.fillStyle=col;const bob=Math.sin(at*60)*2;g.beginPath();g.arc(w+Math.cos(a)*(q+bob),h+Math.sin(a)*(q+bob),r,0,7);g.fill()};
  for(const m of mates){m[2]=(m[2]+dt*.13*m[1])%1.3;go(m[0],m[2]-.15,'rgba(255,248,236,.85)',lw*.17)}
  go(2,(dist*2.6)%1.35-.12,'#ffe04a',lw*.32,.25+.5*clamp(v));
  const n=Math.min(5,dist).toFixed(1)+' km';if(km._t!==n)km.textContent=km._t=n;
}

/* drawing: a pencil sketch, and a crayon that finds its colour */
const pc=$('.pencil'),cc=$('.colour'),crayon=$('#crayon'),art=document.createElement('canvas'),mask=document.createElement('canvas');
const PLANTS=[['mary',632/1100,.3,.84],['zinnia',.88,.63,.52],['pentstemon',778/1100,.46,.54],['mary',632/1100,.8,.47],['pentstemon',778/1100,.93,.5]];
const TALL=[['mary',632/1100,.16,.56],['pentstemon',778/1100,.42,.6],['zinnia',.88,.72,.54],['mary',632/1100,.95,.5]];
const seeds={};let cg,mg,ready=false,yours=false,wipe=0,scrib=0,pen=null;
for(const n of ['mary','pentstemon','zinnia']){const i=seeds[n]=new Image;i.src=`story/${n}.webp`}
function sketch(){
  const{w,h}=box.draw,a=fit(art,w,h),p=fit(pc,w,h);cg=fit(cc,w,h);mg=fit(mask,w,h);
  for(const[n,r,x,t]of(stacked?TALL:PLANTS)){let H=h*t,X=w*x;const i=seeds[n];
    /* the tall one stands between the clock and the words */
    if(t>.8&&!stacked){const l=w*.17;H=Math.min(H,(box.draw.left-10-l)/r);X=l+H*r/2}else if(!stacked)H=Math.min(H,(h-box.draw.say-6)/.985);
    for(const g of[a,p])g.drawImage(i,X-H*r/2,h-H*.985,H*r,H)}
  mg.lineCap=mg.lineJoin='round';scrib=0;pen=null;ready=true;if(still){mg.fillRect(0,0,w,h);ink()}
}
function ink(){const{w,h}=box.draw;cg.globalCompositeOperation='copy';cg.drawImage(mask,0,0,w,h);cg.globalCompositeOperation='source-in';cg.drawImage(art,0,0,w,h)}
function rub(x,y,wd){const n=pen?Math.ceil(Math.hypot(x-pen[0],y-pen[1])/7):1,[a,b]=pen||[x,y];
  /* a few loose lines side by side, so the edge looks like crayon */
  for(let i=0;i<5;i++){const o=(i-2)*wd*.21,j=()=>(Math.random()-.5)*wd*.16;mg.globalAlpha=.5;mg.lineWidth=wd*.24;mg.beginPath();mg.moveTo(a+o+j(),b-o*.5+j());for(let q=1;q<=n;q++)mg.lineTo(mix(a,x,q/n)+o+j(),mix(b,y,q/n)-o*.5+j());mg.stroke()}
  mg.globalAlpha=1;pen=[x,y]}
function draw(t,dt,k){
  if(!ready)return;const{w,h}=box.draw,wd=clamp(w*.1,44,74);
  if(!yours){
    if(wipe>0){wipe-=dt;mg.globalCompositeOperation='destination-out';mg.globalAlpha=clamp(dt*4);mg.fillRect(0,0,w,h);mg.globalAlpha=1;mg.globalCompositeOperation='source-over';if(wipe<=0){mg.clearRect(0,0,w,h);scrib=0;pen=null}}
    else{scrib+=dt*(.045+.035*k);const s=scrib,x=w*mix(stacked?.02:.2,1,clamp(s))+Math.sin(s*150)*w*.018,top=stacked?.42:x<box.draw.left-20?.14:(box.draw.say+84)/h,y=h*mix(top,.98,.5-.5*Math.cos(s*105));
      if(s<1){rub(x,y,wd);crayon.style.transform=`translate(${x}px,${y}px) rotate(${-34+Math.sin(s*105)*9}deg)`}else if(s>1.18)wipe=1.6}
  }
  ink();
}
$('#draw').addEventListener('pointermove',e=>{if(!ready)return;const[x,y]=spot('draw',e);if(!yours){yours=true;pen=null}rub(x,y,clamp(box.draw.w*.1,44,74));crayon.style.transform=`translate(${x}px,${y}px) rotate(-34deg)`;if(still)ink()});
$('#draw').addEventListener('pointerleave',()=>pen=null);$('#draw').addEventListener('pointerdown',()=>pen=null);

/* coffee: ideas bounced from cup to cup */
const cups=$('#cups'),TINT=['','-coral','-sky'],INK=['#ee6640','#fbf7ee','#7fd3b4','#ffc2cf','#ffe04a','#b9a5ff'];
const pic=n=>{const i=new Image;i.alt='';i.src=`story/${n}.webp`;cups.append(i);return i};
const mugs=TINT.map(c=>({b:pic('mug'+c),dip:0}));mugs.forEach((m,i)=>m.f=pic('mug-front'+TINT[i]));
let balls=[],mw=0;
function toss(first){const e=document.createElement('i');e.style.background=INK[(toss.n=(toss.n||0)+1)%INK.length];cups.insertBefore(e,mugs[0].f);balls.push({e,a:first??Math.random()*3|0,z:0,t:first===undefined?-.35:Math.random(),hi:.7+Math.random()*.3,sp:.85+Math.random()*.3});const l=balls.at(-1);l.z=(l.a+1+(Math.random()*2|0))%3;if(balls.length>8)balls.shift().e.remove()}
function table(){const{w,h}=box.coffee;mw=Math.min(w*.17,h*.27);mugs.forEach((m,i)=>{m.x=w*(stacked?[.16,.47,.78]:[.14,.41,.68])[i];m.y=h*.95;for(const e of[m.b,m.f])e.style.width=mw+'px'})}
/* where a panel's words end */
const under=i=>box[i].say;
function pour(t,dt,k){
  const{h}=box.coffee,mh=mw*776/728,lip=h*.95-mh*.88,s=mw*.27,room=Math.max(mw*.5,lip-under('coffee')-s*.6);
  for(const b of balls){
    if(!still)b.t+=dt*b.sp*(.55+.5*k);if(b.t>=1.22){b.t=0;b.a=b.z;b.z=(b.a+1+(Math.random()*2|0))%3;mugs[b.a].dip=-.6}
    const A=mugs[b.a],Z=mugs[b.z],q=clamp(b.t),x=mix(A.x,Z.x,q)+mw*.4,arc=4*q*(1-q)*room*b.hi;
    if(b.t>=.97&&!b.in){b.in=1;Z.dip=1}if(b.t<.9)b.in=0;
    const y=lip+mh*.34*(1-clamp(4*q*(1-q)*3))-arc;b.e.style.width=b.e.style.height=s+'px';b.e.style.transform=`translate(${(x-s/2).toFixed(1)}px,${(y-s/2).toFixed(1)}px)`;
  }
  mugs.forEach((m,i)=>{m.v=(m.v||0)+((-m.dip)*260-(m.v||0)*13)*dt;m.dip=clamp(m.dip+m.v*dt,-1.2,1.2);const f=`translate(${m.x.toFixed(1)}px,${(m.y-mh).toFixed(1)}px) rotate(${(Math.sin(t*1.3+i*2)*(1+k)).toFixed(2)}deg) scale(${(1+m.dip*.05).toFixed(4)},${(1-m.dip*.09).toFixed(4)})`;m.b.style.transform=m.f.style.transform=f});
}
$('#coffee button').addEventListener('click',()=>{toss();if(still){balls.at(-1).t=.2+Math.random()*.6;pour(0,0,0)}});

/* photography: find something in the dark, and keep it */
const finder=$('#finder'),prints=$('#prints'),ph=$('#photo');let fx=.5,fy=.6,fw,fh,flash=0,wait=2.2,shots=[],taken=0;
function dark(){const{w,h}=box.photo,r=2000/1176,W=Math.max(w,h*r),H=W/r;fw=Math.round(clamp(w*.3,130,220));fh=Math.round(fw*.68);box.photo.ox=(w-W)/2;box.photo.oy=(h-H)/2;
  ph.style.setProperty('--fw',fw+'px');ph.style.setProperty('--fh',fh+'px');ph.style.setProperty('--bg-size',`${W}px ${H}px`);prints.replaceChildren();shots=[]}
const at=(x,y)=>`${(box.photo.ox-x).toFixed(1)}px ${(box.photo.oy-y).toFixed(1)}px`;
/* keep the viewfinder off the words */
const roof=()=>{const b=box.photo;return Math.min(1-fh/2/b.h,(stacked||fx*b.w+fw/2>b.left-14?b.say+14:0)/b.h+fh/2/b.h)};
function snap(){
  const{w,h}=box.photo,x=fx*w-fw/2,y=fy*h-fh/2,e=document.createElement('div');e.className='print';e.style.setProperty('--at',at(x,y));prints.append(e);flash=1;wait=3.6;
  const n=taken++%4,tx=w*(stacked?[.2,.46,.72,.9]:[.3,.5,.7,.9])[n]-fw/2,ty=h*(stacked?.86:.87)-fh/2+(n%2)*12,rot=[-9,5,-4,8][n],end=`translate(${tx}px,${ty}px) rotate(${rot}deg) scale(.62)`;
  e.style.transform=end;if(!still)e.animate([{transform:`translate(${x}px,${y}px) scale(1)`},{transform:`translate(${mix(x,tx,.3)}px,${y-26}px) rotate(${-rot}deg) scale(.86)`,offset:.35,easing:'cubic-bezier(.5,0,.8,.5)'},{transform:end}],{duration:900,easing:'ease-out'});
  shots.push(e);if(shots.length>4){const o=shots.shift();still?o.remove():o.animate({opacity:0},400).finished.then(()=>o.remove())}
}
function look(t,dt,k){
  const{w,h}=box.photo,p=pt.photo,f=1-Math.exp(-dt*(p?14:2.2));
  const gx=p?p[0]/w:(stacked?.5:.52)+Math.sin(t*.55)*.3,gy=p?p[1]/h:(stacked?.6:.55)+Math.sin(t*.83+1)*.1;
  fx=mix(fx,clamp(gx,fw/2/w,1-fw/2/w),f);fy=mix(fy,clamp(gy,roof(),1-fh/2/h),f);const x=fx*w-fw/2,y=fy*h-fh/2;
  finder.style.setProperty('--at',at(x,y));finder.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  flash=Math.max(0,flash-dt*3.4);finder.style.setProperty('--flash',flash.toFixed(3));
  if(!p&&!still){wait-=dt*(.45+.55*k);if(wait<0)snap()}
}
$('#photo button').addEventListener('click',e=>{if(e.detail){const[x,y]=spot('photo',e),{w,h}=box.photo;fx=clamp(x/w,fw/2/w,1-fw/2/w);fy=clamp(y/h,roof(),1-fh/2/h);look(0,0,0)}snap()});

/* pointing at things */
function spot(id,e){const r=$('#'+id).getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
hobs.forEach((s,i)=>{
  s.addEventListener('pointermove',e=>{pt[s.id]=spot(s.id,e);live=i;if(s.id==='run')push=Math.min(1.1,push+Math.hypot(e.movementX,e.movementY)*.004)});
  s.addEventListener('pointerdown',()=>{live=i;if(s.id==='run')push=1.1});
  for(const n of ['pointerleave','pointercancel'])s.addEventListener(n,()=>delete pt[s.id]);
});
day.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const r=clock.getBoundingClientRect();mouse=[e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2];lastMove=performance.now()});
day.addEventListener('pointerleave',()=>lastMove=-1e9);

const pow=[0,0,0,0],step=[run,draw,pour,look],seen=new Set;let turn=-45,then=0,raf=0,T=0;
new IntersectionObserver(l=>{l.forEach(x=>x.isIntersecting?seen.add(x.target):seen.delete(x.target));wake()}).observe(clock);
const io=new IntersectionObserver(l=>{l.forEach(x=>x.isIntersecting?seen.add(x.target):seen.delete(x.target));wake()});hobs.forEach(h=>io.observe(h));
function tick(now){
  raf=0;const dt=Math.min(.05,(now-then)/1000||.016);then=now;T+=dt;
  /* the hand follows you round, or goes round by itself */
  const led=!stacked&&now-lastMove<4000;
  let want=led?Math.atan2(mouse[0],-mouse[1])*180/Math.PI:turn+dt*(stacked?60:22);
  if(led){const d=((want-turn)%360+540)%360-180;turn+=d*(1-Math.exp(-dt*9))}else turn=want;
  clock.style.setProperty('--turn',turn.toFixed(2)+'deg');
  if(!led)live=stacked?live:[1,3,2,0][Math.floor(((turn%360)+360)%360/90)];
  hobs.forEach((h,i)=>{if(!seen.has(h))return;pow[i]+=((stacked||live===i?1:0)-pow[i])*(1-Math.exp(-dt*4));step[i](T,dt,pow[i])});
  if(seen.size)raf=requestAnimationFrame(tick);
}
function wake(){if(!raf&&!still&&seen.size){then=performance.now();raf=requestAnimationFrame(tick)}}
function size(){
  dpr=Math.min(2,devicePixelRatio||1);stacked=getComputedStyle(clock).position==='relative';
  for(const h of hobs){const s=h.querySelector('.say');box[h.id]={w:h.clientWidth,h:h.clientHeight,say:s.offsetTop+s.offsetHeight,left:s.offsetLeft}};
  track();table();dark();if(ready)sketch();
  if(still){dist=3.2;run(0,0,0);pour(0,0,0);look(9,1,0)}
}
size();[0,2].forEach(toss);if(still){balls.forEach((b,i)=>b.t=.3+i*.35);pour(0,0,0);crayon.hidden=true;for(let i=0;i<3;i++){fx=.3+i*.2;snap()}flash=0;look(9,1,0)}
Promise.all([...Object.values(seeds).map(i=>i.decode()),document.fonts.ready]).then(()=>{track();sketch();if(still)run(0,0,0)}).catch(()=>{});
let bw=day.offsetWidth,bh=day.offsetHeight;
new ResizeObserver(()=>{if(day.offsetWidth!==bw||Math.abs(day.offsetHeight-bh)>2){bw=day.offsetWidth;bh=day.offsetHeight;size()}}).observe(day);
}

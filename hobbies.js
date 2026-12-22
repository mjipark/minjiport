/* Hobbies: a day goes by over the sea of the opening voyage. The sun climbs and sets, and each hobby's word
   comes up out of the water while its part of the day lasts. Choosing one stops the day there. */
{
document.documentElement.classList.add('js');
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],film=$('#film'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),mod=(a,n)=>((a%n)+n)%n;
const STAY=7;                       /* seconds each hobby gets */
const SUN=[158,112,58,30,-202];     /* where the sun stands for each, in degrees over the horizon; then round under the sea */
const words=$$('#s-trip b'),says=$$('.trip'),skies=$$('#sky i'),picks=$$('#pick button'),sun=$('#sun'),finder=$('#finder');
const [w1,w2]=$$('#s-trip .wave'),w3=$('#s-wave .wave'),box=$('#s-mug');
const R=728/776,Z=.88;
function img(name,cls=''){const e=new Image;e.alt='';e.src=`story/${name}.webp`;e.className=cls;box.append(e);return e}
function put(e,r,ax,ay,x,y,w,rot,s){e.style.width=w+'px';e.style.transformOrigin=`${ax*100}% ${ay*100}%`;e.style.transform=`translate3d(${(x-ax*w).toFixed(1)}px,${(y-ay*w/r).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(4)})`}
const mug=img('mug'),grey=img('zinnia','pencil'),bloom=img('zinnia'),front=img('mug-front'),pals=[img('mug-coral'),img('mug-sky')];

let vw,vh,tall,U,day=0,to=0,t=0,here=0,roll=0,auto=!still,then=0,raf=0;
function size(){vw=film.clientWidth;vh=film.clientHeight;tall=vw<vh;U=tall?Math.min(vw*1.02,vh*.6):Math.min(vh*.98,vw*.58);
  /* each word as wide as its space allows */
  for(const e of words){e.style.fontSize='100px';const k=e.offsetWidth/100;e._f=Math.round(Math.min(vw*(tall?.86:.55)/k,vh*(tall?.15:.36)));e.style.fontSize=e._f+'px'}}
function draw(dt){
  const near=i=>{const d=Math.abs(mod(day-i+2,4)-2);return clamp(1-d)},W=[0,1,2,3].map(near),up=W.map(w=>ease(clamp(w*2-1)));
  const wl=vh*(tall?.6:.66),[run,dra,cof,pho]=W.map(ease);
  const lo=skies.findIndex((e,i)=>W[i]>0);skies.forEach((e,i)=>e.style.opacity=i===lo?1:W[i]);
  const a=Math.floor(mod(day,4)),deg=mix(SUN[a],SUN[a+1],mod(day,4)-a)*Math.PI/180,sd=.36*U;
  const sx=vw*(tall?.5:.6)+Math.cos(deg)*vw*(tall?.2:.235),sy=wl-Math.sin(deg)*vh*(tall?.4:.42);
  sun.style.width=sun.style.height=sd+'px';sun.style.transform=`translate3d(${(sx-sd/2).toFixed(1)}px,${(sy-sd/2).toFixed(1)}px,0)`;
  words.forEach((e,i)=>{const on=up[i]>0;e.style.visibility=on?'visible':'hidden';if(on){const f=e._f,y=tall?vh*.21-f*.6+30:wl-vh*.035-f*(i===2?1.16:1.3);
    e.style.transform=`translate3d(${vw*(tall?.5:i===2?.69:.65)}px,${(y+(1-up[i])*(wl-y+vh*.12)).toFixed(1)}px,0) translateX(-50%)`}});
  says.forEach((e,i)=>{e.style.visibility=up[i]>.01?'visible':'hidden';e.style.opacity=up[i];e.style.transform=`translateY(${((1-up[i])*22).toFixed(1)}px)`});
  /* the sea runs faster when we do */
  roll+=dt*vw*(.03+.17*run);
  const wave=(e,y,k)=>{e.style.transform=`translate3d(0,${y.toFixed(1)}px,0)`;e.firstElementChild.style.transform=`translate3d(${(-(roll*k)%(vw*.5)).toFixed(1)}px,0,0)`};
  wave(w1,wl-vh*.05,.7);wave(w2,wl-vh*.005,.85);wave(w3,wl+vh*.045,1);
  /* the mug: it runs, holds still for a drawing, and has company for coffee */
  const s0=tall?(vw>560?.62:.82):.74,s=mix(s0,tall?s0*.68:.46,cof),stride=t*7.2,hop=Math.abs(Math.sin(stride))*run*.075*U,clink=Math.sin(t*2.4)*cof;
  const x=vw*mix(tall?.47:.185,tall?.17:.085,cof),y=wl-.25*U*s-hop+Math.sin(t*1.5)*.012*U*(1-run),rot=run*(6+Math.sin(stride*2)*4)+Math.sin(t*1.1)*2.2*(1-run)+clink*3,mw=.4*U;
  put(mug,R,.405,.125,x,y,mw,rot,s);put(front,R,.405,.125,x,y,mw,rot,s);
  const bx=x-.006*U*s,by=y+.14*U*s,ba=-13*(1-cof*.7)+rot+Math.sin(t*1.5-.9)*2+Math.sin(stride*2-.9)*3*run;
  for(const e of[bloom,grey])put(e,Z,.48,1,bx,by,.62*U*Z,ba,s);
  /* the drawing: the flower turns to pencil, then is colored in from the stem up */
  const q=here%STAY,col=dra<.6||still?1:q<1.1?1-ease(q/1.1):ease(clamp((q-1.3)/3.2));
  grey.style.visibility=col<1?'visible':'hidden';bloom.style.clipPath=col<1?`inset(${((1-col)*100).toFixed(1)}% -5% -5% -5%)`:'none';
  pals.forEach((e,i)=>{const c=ease(clamp(cof*1.5-i*.25-.1));e.style.visibility=c>0?'visible':'hidden';put(e,R,.405,.125,vw*(tall?[.45,.73]:[.2,.315])[i],wl-.25*U*s+(1-c)*.55*U+Math.sin(t*1.5+1.4*(i+1))*.014*U,mw,Math.sin(t*2.4+(i+1)*2.2)*4,s)});
  /* the camera: finds the sun, and takes it */
  const f=ease(clamp(pho*2-1)),c=here%4.5,lock=still?1:ease(clamp((c-.3)/1.2)),fw=sd*1.34,fh=sd*1.2;
  finder.style.visibility=f>0?'visible':'hidden';finder.style.opacity=f;finder.style.width=fw+'px';finder.style.height=fh+'px';
  finder.style.transform=`translate3d(${(sx-fw/2+(1-lock)*-.12*vw).toFixed(1)}px,${(sy-fh/2-(1-lock)*.08*vh).toFixed(1)}px,0) scale(${mix(1.18,1,lock).toFixed(3)})`;
  finder.style.setProperty('--flash',c>1.9&&!still?(.75*Math.exp(-(c-1.9)*4.5)).toFixed(3):0);
  picks.forEach((b,i)=>{const v=String(i===mod(to,4));if(b._v!==v)b.setAttribute('aria-pressed',b._v=v)});
}
function tick(now){
  raf=0;const dt=Math.min(.05,(now-then)/1000||.016);then=now;t+=dt;
  const gap=to-day;if(Math.abs(gap)>.0015){const v=Math.sign(gap)*Math.min(Math.abs(gap),dt*Math.max(.62,Math.abs(from-to)*.5)*clamp(Math.min(Math.abs(gap),Math.abs(day-from)+.04)*5,.12,1));day+=v;here=0}
  else{day=to;here+=dt;if(auto&&here>STAY)go(to+1)}
  draw(dt);raf=requestAnimationFrame(tick);
}
let from=0;
function go(n){from=day;to=n;if(still){day=to;draw(0)}}
const choose=i=>{auto=false;let d=mod(i-to,4);if(d===3)d=-1;go(to+d)};
picks.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
/* a tap on the scene moves the day along */
film.addEventListener('click',e=>{if(!e.target.closest('button'))choose(mod(to+1,4))});
const fit=()=>{size();draw(0)};fit();new ResizeObserver(fit).observe(film);document.fonts.ready.then(fit);
if(!still)raf=requestAnimationFrame(tick);
}

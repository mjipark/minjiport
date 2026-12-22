/* The opening story. Everything on screen is worked out from p, how far you have scrolled (0 to 1),
   so it plays backwards too. Pictures are in story/; words are in index.html. */
{
const $=s=>document.querySelector(s),story=$('#story'),film=$('#film'),top_=$('.top');
const still=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
const seg=(p,a,b)=>clamp((p-a)/(b-a)),ease=t=>t*t*(3-2*t),out=t=>1-(1-t)**3,grow=(a,b,t)=>a*(b/a)**t;
/* a little overshoot, for things that spring up */
const pop=t=>t<=0?0:t>=1?1:1+2.2*(t-1)**3+1.2*(t-1)**2;

/* where each chapter rests: [id, words come in, words leave, resting point] */
const BEATS=[['open',-1,.045,0],['hug',.15,.262,.23],['ohm',.4,.497,.465],['carrot',.555,.672,.64],['play',.752,.858,.8],['sea',.888,.94,.93],['land',.976,2,1]];
const REST=BEATS.map(b=>b[3]);
const G=Object.fromEntries(['open','hug','ohm','carrot','play','drape','land','sea'].map(n=>[n,$('#s-'+n)]));

function img(box,name,ratio,ax,ay,cls=''){
  const e=new Image;e.alt='';e.decoding='async';e.src=`story/${name}.webp`;e.className=cls;e.style.transformOrigin=`${ax*100}% ${ay*100}%`;box.append(e);
  return{e,r:ratio,ax,ay};
}
/* x,y: where the anchor point goes. w: width in pixels */
function put(o,x,y,w,rot=0,s=1,flip=1){
  if(o.w!==w){o.w=w;o.e.style.width=w+'px'}
  o.e.style.transform=`translate3d(${(x-o.ax*w).toFixed(1)}px,${(y-o.ay*w/o.r).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${(s*flip).toFixed(4)},${s.toFixed(4)})`;
}
const C=v=>v?'#151617':'#fbf7ee';
const on=(e,v)=>{const s=v?'visible':'hidden';if(e._v!==s)e.style.visibility=e._v=s;return v};
const R={mug:728/776,bowl:1348/900,pitcher:833/1200,whale:1418/620,zinnia:880/1000,pentstemon:778/1100,mary:632/1100};
const stem={zinnia:[.48,1],pentstemon:[.47,1],mary:[.6,1]};

/* opening: objects drifting past. x, y in screens; w in units; d is how near they are */
const DRIFT=[['mary',.09,.71,.27,1.1],['whale',.31,.7,.5,.7],['bowl',.86,.93,.42,1.5],['pentstemon',.68,.74,.3,.9],['zinnia',.93,.6,.32,1.25]]
  .map(([n,x,y,w,d],i)=>{const s=document.createElement('span');s.style.cssText=`--from:${20+d*30}vw;animation-delay:${i*.09}s`;G.open.append(s);const o=img(s,n,R[n],.5,.5,'bob');o.e.style.animationDelay=-i*1.3+'s';return{...o,x,y,k:w,d}});

/* H.U.G: five flowers from five directions, one mug */
const mug=img(G.hug,'mug',R.mug,.405,.125);
const POSY=[['mary',-30,.62,-1.1,-.3,1],['pentstemon',29,.55,1.1,-.5,1],['zinnia',-13,.62,-.5,-1.3,1],['mary',11,.68,.5,-1.4,-1],['zinnia',35,.48,1.2,.5,-1],['pentstemon',-41,.38,-1.2,.5,-1]]
  .map(([n,a,h,fx,fy,f])=>({...img(G.hug,n,R[n],...stem[n]),a,h,fx,fy,f}));
const mugF=img(G.hug,'mug-front',R.mug,.405,.125);

/* Ohm */
const storm=$('#storm'),bowl=img(G.ohm,'bowl',R.bowl,.5,.104),stormI=storm.firstElementChild,bowlF=img(G.ohm,'bowl-front',R.bowl,.5,.104);
G.ohm.prepend(bowl.e); /* bowl, then the storm inside it, then the front of the bowl */
/* ELIGERE */
const light=$('#light'),beam=$('#beam'),pitcher=img(G.play,'pitcher',R.pitcher,.5,1);
const [dl,dr]=G.drape.children;
/* LUMA REEF: x, height, back row? */
const sea=G.sea.firstElementChild;
const REEF=[['mary',.41,.3,1],['pentstemon',.5,.42,1],['zinnia',.93,.36,1],['pentstemon',.6,.52,0],['zinnia',.74,.4,0],['mary',.86,.56,0],['pentstemon',.985,.44,0],['zinnia',.49,.24,0]]
  .map(([n,x,h,back],i)=>{const s=document.createElement('span');s.className='fit';sea.append(s);const o=img(s,n,R[n],...stem[n],'sway');o.e.style.animationDelay=-i*.9+'s';if(back)o.e.style.opacity=.45;return{...o,x,h,back,i}});
const whale=img(sea,'whale',R.whale,.5,.5);

let vw,vh,tall,U,cx,cy,links=[...document.querySelectorAll('#stops a')];
function size(){vw=film.clientWidth;vh=film.clientHeight;tall=vw<vh;U=tall?Math.min(vw*1.02,vh*.6):Math.min(vh*.98,vw*.58);cx=vw*(tall?.5:.7);cy=vh*(tall?.66:.52)}

function render(p){
  /* text colour for the name, the menu and the chapter links: dark or light, whichever the scene behind each needs */
  let L=1,M=1,B=1;const all=v=>L=M=B=v,diag=Math.hypot(vw,vh);
  const under=(r,x,y)=>{if(r>Math.hypot(x-60,y-36))L=0;if(r>Math.hypot(x-vw*(tall?.75:.86),y-36))M=0;if(r>Math.hypot(x-vw*.18,y-vh+30))B=0};
  /* 1. the opening drifts by; the mug stays and carries us in */
  if(on(G.open,p<.15)){
    const t=seg(p,0,.15);
    for(const o of DRIFT){const w=o.k*U*(tall?.72:.82);put(o,vw*o.x-(t**1.15)*o.d*vw*1.5,vh*(tall?mix(.52,.93,(o.y-.6)/.33*.9+.05):o.y)-t*o.d*vh*.12,w,o===DRIFT[1]?0:-t*18*o.d)}
  }
  if(on(G.hug,p<.335)){
    const m=ease(seg(p,.02,.12)),iris=ease(seg(p,.07,.145)),mw=.4*U,sink=0;
    const x=mix(vw*(tall?.55:.5),cx,m),y=mix(vh*(tall?.68:.72),cy+.08*U,m),s=mix(.46,1,m);
    put(mug,x,y,mw,mix(-9,0,m),s);put(mugF,x,y,mw,mix(-9,0,m),s);
    const gnd=G.hug.firstElementChild;on(gnd,iris>0);gnd.style.clipPath=iris<1?`circle(${(iris*Math.hypot(vw,vh)).toFixed(0)}px at ${x.toFixed(0)}px ${(y+.12*U).toFixed(0)}px)`:'none';
    POSY.forEach((f,i)=>{
      const a=seg(p,.128+i*.014,.186+i*.014),e=out(a);if(!on(f.e,a>0))return;
      const bx=cx+(i-2.5)*.012*U,by=cy+.22*U,h=f.h*U;
      /* fly in turning, then settle at an angle in the mug */
      const fx=tall?Math.sign(f.fx)*1.3:f.fx,fy=tall?.15:f.fy;
      put(f,mix(bx+fx*vw*.75,bx,e),mix(by+fy*vh*.75,by,e)-Math.sin(e*Math.PI)*.16*U,h*f.r,mix(f.a+f.fx*150,f.a,e)+seg(p,.186,.33)*f.a*.12,1,f.f);
    });
    if(iris>0)under(iris*diag,x,y+.12*U);
  }
  /* 2. a storm blows in, then settles inside a bowl */
  if(on(G.ohm,p>.262&&p<.575)){
    const w=ease(seg(p,.262,.315)),e=vw*(1-w)*1.35;
    G.ohm.style.clipPath=w<1?`polygon(${e.toFixed(0)}px 0,100% 0,100% 100%,${(e-vw*.35).toFixed(0)}px 100%)`:'none';
    const q=seg(p,.335,.425),z=ease(q),bw=.86*U,my=cy-.13*U;
    const rise=mix(vh*1.15-my,0,out(seg(p,.335,.42)));
    put(bowl,cx,my+rise,bw);put(bowlF,cx,my+rise,bw);
    const D=Math.hypot(vw,vh)*.6,rx=grow(D,.478*bw,z),ry=grow(D,.0555*bw,z**1.15);
    storm.style.clipPath=q>0?`ellipse(${rx.toFixed(1)}px ${ry.toFixed(1)}px at ${mix(vw/2,cx,z**.55).toFixed(1)}px ${mix(vh/2,my+rise,z).toFixed(1)}px)`:'none';
    stormI.style.transform=`translate3d(${(-seg(p,.262,.42)*.05*vw+(cx-vw/2)*z**.55).toFixed(1)}px,${((my-vh/2)*z).toFixed(1)}px,0) scale(${mix(1.12,tall?1.12:.62,z).toFixed(4)})`;
    storm.lastElementChild.style.opacity=.42*z;
    storm.style.opacity=1-.95*seg(p,.468,.5);
    if(e<vw*.72)M=1;if(e<20)L=1;if(e-vw*.35<vw*.12)B=1;
  }
  /* 3. something simple multiplies, then someone asks why and it is simple again */
  if(on(G.carrot,p>.5&&p<.725)){
    const o=ease(seg(p,.5,.56));
    G.carrot.style.clipPath=o<1?`circle(${(o*Math.hypot(vw,vh)).toFixed(0)}px at ${cx.toFixed(0)}px ${(cy-.13*U).toFixed(0)}px)`:'none';
    const pw=Math.round(.4*U*(tall?1.2:1)),ph=Math.round(pw*(tall?1.72:1.96)),up=out(seg(p,.515,.575)),n=seg(p,.575,.632),back=ease(seg(p,.648,.676)),k=n*(1-back);
    const ph0=$('#phone'),b=pw*.035,ts=pw*grow(1.75,.11,ease(k)),shake=Math.sin(p*2600)*k**3*pw*.006;
    if(ph0._w!==pw){ph0._w=pw;Object.assign(ph0.style,{width:pw+'px',height:ph+'px',borderWidth:b+'px',borderRadius:pw*.14+'px'})}
    ph0.style.backgroundSize=`${ts.toFixed(1)}px auto`;const iw=pw-2*b,ih=ph-2*b;
    ph0.style.backgroundPosition=`${(iw/2-.18*ts).toFixed(1)}px ${(ih/2-.565*ts*1.465).toFixed(1)}px`;
    ph0.style.transform=`translate3d(${(cx-pw/2+shake).toFixed(1)}px,${(cy-ph/2+(tall?.03*U:0)+(1-up)*vh).toFixed(1)}px,0) rotate(${(mix(14,5,up)+k*4).toFixed(2)}deg)`;
    if(o>0)under(o*diag,cx,cy-.13*U);
  }
  /* 4. curtains close on that, and open on a stage */
  const shut=ease(seg(p,.685,.724)),part=ease(seg(p,.732,.785));
  if(on(G.drape,p>.685&&p<.915)){
    const w=part?mix(1,tall?.07:.09,part):1;
    dl.style.transform=`translate3d(${(-(1-shut)*101).toFixed(2)}%,0,0) scaleX(${w.toFixed(4)})`;
    dr.style.transform=`translate3d(${((1-shut)*101).toFixed(2)}%,0,0) scaleX(${w.toFixed(4)})`;
  }
  if(on(G.play,p>.724&&p<.915)){
    const t=seg(p,.724,.915),lit=ease(seg(p,.765,.795)),gone=ease(seg(p,.826,.85)),h=(tall?.74:.78)*U,by=cy+.41*U;
    G.play.firstElementChild.style.transform=`scale(${mix(1.14,1.02,t).toFixed(4)})`;
    put(pitcher,cx,by,h*R.pitcher);pitcher.e.style.opacity=(lit*.9+.1)*(1-gone);
    const lw=.92*U,lh=.2*U;Object.assign(light.style,{width:lw+'px',height:lh+'px',opacity:lit,transform:`translate3d(${cx-lw/2}px,${by-lh*.56}px,0)`});
    Object.assign(beam.style,{width:lw*.86+'px',height:by+'px',opacity:lit,transform:`translate3d(${cx-lw*.43}px,0,0)`});
    all(0);
  }
  /* 5. the water comes up, a reef grows, then we surface */
  const up=ease(seg(p,.862,.9)),down=ease(seg(p,.956,.988));
  on(G.land,p>.915);
  if(on(G.sea,p>.862&&p<.992)){
    sea.style.transform=`translate3d(0,${(mix(1.12,-.1,up)*vh+down*1.25*vh).toFixed(1)}px,0)`;
    const floor=vh*1.1+(tall?-46:.012*vh);
    for(const o of REEF){const g=seg(p,.89+o.i*.0035,.915+o.i*.0035);if(on(o.e,g>0)){const h=o.h*(tall?.42*vh/.56:vh*(o.back?.8:.92));put(o,vw*(tall&&!o.back?mix(.04,.97,(o.i*.37)%1):o.x),floor-(o.back?.035:-.01)*vh,h*o.r,(o.x-.5)*10,pop(g))}}
    const s=seg(p,.893,.962);put(whale,mix(vw*1.35,-.4*vw,s),vh*((tall?.53:.33)+.1)+Math.sin(s*9)*.03*vh,(tall?.62:.62)*U,18+Math.cos(s*9)*4);
    all(down>.1?1:0);
  }

  let at=0;
  BEATS.forEach(([id,a,b],i)=>{
    const e=$('#b-'+id),i1=a<0?1:seg(p,a,a+.016),o1=seg(p,b,b+.016),v=i1*(1-o1);if(p>=a)at=i;
    if(on(e,v>.01)){e.style.opacity=v.toFixed(3);e.style.transform=`translate3d(0,${((1-ease(i1))*30-ease(o1)*30).toFixed(1)}px,0)`}
  });
  links.forEach((l,i)=>{const c=i+1===at;if(l._c!==c){l._c=c;c?l.setAttribute('aria-current','true'):l.removeAttribute('aria-current')}});
  on($('#stops'),p<.957);
  document.documentElement.style.setProperty('--on',C(L));top_.style.setProperty('--on2',C(M));$('#stops').style.setProperty('--on',C(B));
}

const len=()=>story.offsetHeight-film.offsetHeight,aim=()=>{const p=clamp((scrollY-story.offsetTop)/len());return still.matches?REST.reduce((a,b)=>Math.abs(b-p)<Math.abs(a-p)?b:a):p};
let cur=aim0(),last=-1,then=0,raf=0;
function aim0(){size();return aim()}
function tick(now){
  raf=0;const dt=Math.min(50,now-then||16);then=now;const t=aim();
  cur=still.matches||Math.abs(t-cur)<4e-5||Math.abs(t-cur)>.3?t:cur+(t-cur)*(1-Math.exp(-dt/90));
  if(cur!==last){render(cur);last=cur}
  top_.classList.toggle('over',scrollY<story.offsetTop+story.offsetHeight-top_.offsetHeight);
  if(cur!==t)raf=requestAnimationFrame(tick);
}
const wake=()=>{if(!raf){then=performance.now();raf=requestAnimationFrame(tick)}};
addEventListener('scroll',wake,{passive:true});
new ResizeObserver(()=>{const w=vw,h=vh;size();if(w!==vw||h!==vh){last=-1;wake()}}).observe(film);
/* long jumps go straight there; the film shouldn't race past */
document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href^="#"]');if(!a||e.metaKey||e.ctrlKey)return;
  const i=BEATS.findIndex(b=>'#b-'+b[0]===a.getAttribute('href')),el=$(a.getAttribute('href'));if(!el)return;
  e.preventDefault();
  if(i>=0)scrollTo({top:story.offsetTop+REST[i]*len(),behavior:'instant'});
  else{el.scrollIntoView({behavior:Math.abs(el.getBoundingClientRect().top)>innerHeight*2?'instant':'auto'});history.replaceState(null,'',a.getAttribute('href'))}
});
render(cur);wake();
}

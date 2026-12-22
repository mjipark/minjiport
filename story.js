/* The opening story. Everything on screen is worked out from how far you have scrolled,
   so it plays backwards too. Pictures are in story/; words are in index.html. */
{
const $=s=>document.querySelector(s),story=$('#story'),film=$('#film'),top_=$('.top');
const still=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
const seg=(p,a,b)=>clamp((p-a)/(b-a)),ease=t=>t*t*(3-2*t),out=t=>1-(1-t)**3;
/* The film is LEN screens long: the opening line, a voyage about Minji (from screen SAIL, for VOY
   screens), then the line that hands over to the map. */
const LEN=6.1,SAIL=.45,VOY=4.5;
/* the words: [id, screen they come in, screen they leave, screen to rest on] */
const BEATS=[['open',-1,.4,0],['me',1.1,2.05,1.62],['me2',2.5,3.5,3.03],['me3',3.86,4.78,4.36],['land',5.45,99,LEN]];
const REST=BEATS.map(b=>b[3]/LEN);
const G=Object.fromEntries(['open','trip','mug','wave'].map(n=>[n,$('#s-'+n)]));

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
const R={mug:728/776,bowl:1348/900,whale:1418/620,zinnia:880/1000,pentstemon:778/1100,mary:632/1100,stewartia:774/1100};
const stem={zinnia:[.48,1],pentstemon:[.47,1],mary:[.6,1],stewartia:[.62,1]};

/* opening: objects drifting past. x, y in screens; w in units; d is how near they are */
const DRIFT=[['mary',.09,.71,.27,1.1],['whale',.31,.7,.5,.7],['bowl',.86,.93,.42,1.5],['pentstemon',.68,.74,.3,.9],['zinnia',.93,.6,.32,1.25]]
  .map(([n,x,y,w,d],i)=>{const s=document.createElement('span');s.style.cssText=`--from:${20+d*30}vw;animation-delay:${i*.09}s`;G.open.append(s);const o=img(s,n,R[n],.5,.5,'bob');o.e.style.animationDelay=-i*1.3+'s';return{...o,x,y,k:w,d}});

/* The voyage: the mug sails past three hellos. at: when each is centred; then its size on wide and tall screens, and a lift for low letters */
const tripW=G.trip.querySelectorAll('b'),HELLO=[[.26,.24,.33,0],[.573,.145,.195,.1],[.87,.275,.38,0]],sun=$('#sun'),dusk=$('#dusk');
const [w1,w2]=G.trip.querySelectorAll('.wave'),w3=G.wave.firstElementChild,shores=G.trip.querySelectorAll('.shore');
const leap=img($('#leap'),'whale',R.whale,.5,.5);
const BANK=[[0,'pentstemon',-.1,.5,-8],[0,'mary',.12,.56,5],[0,'zinnia',.27,.34,12],[1,'mary',-.27,.44,-10],[1,'zinnia',.2,.4,8],[1,'stewartia',-.04,.62,-4]]
  .map(([b,n,x,h,a],i)=>{const o=img(shores[b],n,R[n],...stem[n],'sway');o.e.style.animationDelay=-i*1.1+'s';return{...o,b,x,h,a}});

/* the mug: a boat with one flower in it */
const mug=img(G.mug,'mug',R.mug,.405,.125);
const bloom=img(G.mug,'zinnia',R.zinnia,...stem.zinnia);
const mugF=img(G.mug,'mug-front',R.mug,.405,.125);

let vw,vh,tall,U,links=[...document.querySelectorAll('#stops a')];
function size(){vw=film.clientWidth;vh=film.clientHeight;tall=vw<vh;U=tall?Math.min(vw*1.02,vh*.6):Math.min(vh*.98,vw*.58)}

function render(n){
  /* n: screens scrolled. v: how far along the voyage */
  const v=seg(n,SAIL,SAIL+VOY);
  /* B: are the chapter link's letters dark? They sit on the sea during the voyage */
  let B=1;
  if(on(G.open,n<1.35)){
    const t=seg(n,0,1.35);
    for(const o of DRIFT){const w=o.k*U*(tall?.72:.82);put(o,vw*o.x-(t**1.15)*o.d*vw*1.5,vh*(tall?mix(.52,.93,(o.y-.6)/.33*.9+.05):o.y)-t*o.d*vh*.12,w,o===DRIFT[1]?0:-t*18*o.d)}
  }
  /* the voyage: one long shot, from one shore to the other */
  const wl=vh*(tall?.6:.66),tide=ease(seg(n,.3,1)),sink=ease(seg(n,4.8,5.4)),K=3.4*vw;
  if(on(G.trip,n>.28&&n<5.75)){
    G.trip.firstElementChild.style.opacity=seg(n,.32,.95);dusk.style.opacity=ease(v);
    const sd=.36*U;sun.style.width=sun.style.height=sd+'px';
    sun.style.transform=`translate3d(${(vw*mix(.16,.86,v)-sd/2).toFixed(1)}px,${(wl-Math.sin(Math.PI*mix(.06,.9,v))*wl*.62-sd/2+(1-tide)*vh*.7).toFixed(1)}px,0)`;
    HELLO.forEach(([c,k,kt,lift],i)=>{const e=tripW[i],x=vw*(tall?.5:.615)+(c-v)*K,fs=Math.round(Math.min(vw*(tall?kt:k),vh*(tall?.165:.44)));if(e._f!==fs){e._f=fs;e.style.fontSize=fs+'px'}
      if(on(e,Math.abs(x-vw/2)<vw*1.05))e.style.transform=`translate3d(${x.toFixed(1)}px,${((tall?vh*.2-fs*.6+30:wl-vh*.035-fs*(1.12+lift))+(1-tide)*vh*.5).toFixed(1)}px,0) translateX(-50%)`});
    const roll=(e,y,sp)=>{e.style.transform=`translate3d(0,${(y+(1-tide)*vh*.75).toFixed(1)}px,0)`;e.firstElementChild.style.transform=`translate3d(${(-((v*K*sp)%(vw*.5))).toFixed(1)}px,0,0)`};
    roll(w1,wl-vh*.05,.8);roll(w2,wl-vh*.005,1);
    shores.forEach((e,b)=>{const x=b?vw*(tall?.9:.93)+(1-v)*K:vw*.06-v*K;if(on(e,Math.abs(x-vw/2)<vw))e.style.transform=`translate3d(${x.toFixed(1)}px,${(wl+(1-tide)*vh*.75).toFixed(1)}px,0)`});
    for(const o of BANK){const z=tall?.6:1;put(o,o.x*vw*(tall?1.1:.62),-.07*vh,o.h*vh*z*.82*o.r,o.a)}
    const lt=seg(v,.36,.52);if(on(leap.e,lt>0&&lt<1))put(leap,vw*mix(1.02,.2,lt),wl+vh*(.1-.36*Math.sin(Math.PI*lt)),.55*U,22+mix(30,-36,lt));
    if(tide>.7)B=0;
  }
  if(on(G.wave,n>.28&&n<5.4)){
    w3.style.transform=`translate3d(0,${(wl+vh*.045+((1-tide)*.75+sink*.5)*vh).toFixed(1)}px,0)`;w3.firstElementChild.style.transform=`translate3d(${(-((v*K*1.25)%(vw*.5))).toFixed(1)}px,0,0)`;
  }
  /* the mug: from the opening line, across the sea, to its place under the last line */
  const j=ease(seg(n,.1,1)),m=ease(seg(n,4.85,5.65)),iris=ease(seg(n,5.08,5.7)),mw=.4*U,sail=tall?(vw>560?.62:.82):.74,sea=j*(1-m),end=tall?.6:.46;
  const s=mix(mix(.46,sail,j),end,m),x=mix(mix(vw*(tall?.55:.5),vw*mix(tall?.44:.185,tall?.54:.2,ease(v)),j),vw*.5,m);
  const y=mix(mix(vh*(tall?.68:.72),wl-.25*U*sail,j),vh*.77,m)+Math.sin(v*31)*.012*U*sea,tilt=mix(-9,0,j)+Math.sin(v*23)*5*sea;
  put(mug,x,y,mw,tilt,s);put(mugF,x,y,mw,tilt,s);
  const gnd=G.mug.firstElementChild,rad=iris*Math.hypot(vw,vh),gy=y+.12*U*s;on(gnd,iris>0);gnd.style.clipPath=iris<1?`circle(${rad.toFixed(0)}px at ${x.toFixed(0)}px ${gy.toFixed(0)}px)`:'none';
  if(rad>Math.hypot(x-vw*.08,gy-vh+30))B=1;
  const a=seg(n,.85,1.45),e=out(a),bx=x-.006*U*s,by=y+.14*U*s;
  if(on(bloom.e,a>0))put(bloom,mix(bx+.225*vw,bx,e),mix(by-.9*vh,by,e)-Math.sin(e*Math.PI)*.16*U,.62*U*R.zinnia,mix(-88,-13,e)+tilt+Math.sin(v*23-.9)*4*sea,s);

  let now='';
  BEATS.forEach(([id,a,b])=>{
    const e=$('#b-'+id),i1=a<0?1:seg(n,a,a+.144),o1=seg(n,b,b+.144),k=i1*(1-o1);if(n>=a)now=id;
    if(on(e,k>.01)){e.style.opacity=k.toFixed(3);e.style.transform=`translate3d(0,${((1-ease(i1))*30-ease(o1)*30).toFixed(1)}px,0)`}
  });
  now='#b-'+now.replace(/\d/,'');
  links.forEach(l=>{const c=l.getAttribute('href')===now;if(l._c!==c){l._c=c;c?l.setAttribute('aria-current','true'):l.removeAttribute('aria-current')}});
  on($('#stops'),n<5.5);
  $('#stops').style.setProperty('--on',C(B));
}

const len=()=>story.offsetHeight-film.offsetHeight,aim=()=>{const p=clamp((scrollY-story.offsetTop)/len());return still.matches?REST.reduce((a,b)=>Math.abs(b-p)<Math.abs(a-p)?b:a):p};
let cur=aim0(),last=-1,then=0,raf=0;
function aim0(){size();return aim()}
function tick(now){
  raf=0;const dt=Math.min(50,now-then||16);then=now;const t=aim();
  cur=still.matches||Math.abs(t-cur)<4e-5||Math.abs(t-cur)>.3?t:cur+(t-cur)*(1-Math.exp(-dt/90));
  if(cur!==last){render(cur*LEN);last=cur}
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
render(cur*LEN);wake();
}

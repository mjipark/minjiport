/* The work board. Data: pictures.js. Styles: board.css. */
{
/* The projects and pictures live in pictures.js. */
const PICS=SET.pics,JOBS=SET.projects,job=p=>JOBS.find(j=>j.id===p.project),LOOK=SET.look,FEEL=SET.feel;
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const $=s=>document.querySelector(s),el=(n,c,t)=>{const e=document.createElement(n);if(c)e.className=c;if(t!=null)e.textContent=t;return e};
const board=$('.board'),stage=$('#stage'),world=$('#world'),pics=$('#pics'),marks=$('#marks'),wires=$('#wires'),panel=$('#panel'),q=$('#q');
const still=matchMedia('(prefers-reduced-motion:reduce)');
const S={view:'map',tags:new Set,q:'',open:null};
let long=false,cam={x:0,y:0,k:1},fitK=1,box=null,order=[],vw=1,vh=1,links=[],free=false,moveT;

PICS.forEach(p=>{
  p.tags=[...p.look,...p.feel];
  const [d]=p.at.split(' ');[p.y4,p.mo,p.da]=d.split('-').map(Number);
  p.date=`${p.da} ${MON[p.mo-1]} ${p.y4}`;
  p.hay=[[job(p).name+' '+job(p).line+' '+job(p).role,5],[p.t,3],[p.tags.join(' '),4],[p.words,2],[p.n+' '+p.date,1]].map(([s,w])=>[s.toLowerCase().split(/[^\p{L}\p{N}]+/u),w]);
  const b=el('button','pic'),i=el('img');i.src='pictures/'+p.id+'.webp';i.alt=p.n;i.width=p.w;i.height=p.h;i.draggable=false;
  b.append(i,el('b','',job(p).name));b.setAttribute('aria-label',job(p).name+': '+p.t);b.dataset.id=p.id;p.el=b;pics.append(b);
});
const by=Object.fromEntries(PICS.map(p=>[p.id,p]));

/* Similarity: cosine over tags, with rarer tags counting for more. */
const weight=t=>Math.log(1+PICS.length/PICS.filter(p=>p.tags.includes(t)).length);
const W=Object.fromEntries([...LOOK,...FEEL].map(t=>[t,weight(t)]));
const shared=(a,b)=>a.tags.filter(t=>b.tags.includes(t)),sum=ts=>ts.reduce((n,t)=>n+W[t]**2,0);
const like=(a,b)=>sum(shared(a,b))/(Math.sqrt(sum(a.tags)*sum(b.tags))||1);
/* On the map, a shared project makes the cluster; shared tags decide which clusters sit side by side. */
const same=(a,b)=>a.project===b.project,pull=(a,b)=>same(a,b)?1:.25*like(a,b);
const nearest=(p,n)=>PICS.filter(o=>o!==p&&shared(p,o).length).sort((a,b)=>like(p,b)-like(p,a)).slice(0,n);

function score(p){
  let total=0;
  for(const w of S.q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)){
    const s=Math.max(0,...p.hay.map(([ws,k])=>ws.includes(w)?k*2:ws.some(x=>x.startsWith(w))?k:0));
    if(!s)return 0;total+=s;
  }
  return total||1;
}
const hasTags=p=>[...S.tags].every(t=>p.tags.includes(t));
const active=()=>S.tags.size>0||S.q.trim()!=='';

/* ---------- layouts: each sets p.X, p.Y (top left), p.S (width) ---------- */
const areaSize=(p,a)=>{const r=p.w/p.h;p.S=Math.sqrt(a*r);p.T=p.S/r};
function rnd(s){return()=>(s=(s*16807)%2147483647)/2147483647}

let names=[];
function layMap(shown,off){
  /* each project's name is laid out like one more picture in its cluster, so it always has room */
  names=JOBS.filter(j=>shown.some(p=>p.project===j.id)).map(j=>({job:j,project:j.id,tags:[],S:j.name.length*37+24,T:70}));
  const on=[...shown,...names];
  const asp=Math.min(1.7,Math.max(.62,vw/vh)),ax=Math.sqrt(asp),n=on.length;
  shown.forEach(p=>areaSize(p,205*205));
  let best=null;
  for(let run=1;run<=14;run++){
    const r=rnd(run*7919),P=on.map(()=>({x:(r()-.5)*900,y:(r()-.5)*900}));
    for(let it=0;it<420;it++){
      const f=.1*(1-it/440);
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        const kin=same(on[i],on[j]),s=like(on[i],on[j]),want=kin?200:560+420*(1-s),dx=P[j].x-P[i].x,dy=P[j].y-P[i].y,d=Math.hypot(dx,dy)||1,m=(d-want)/d*f*(kin?1.6:.22);
        P[i].x+=dx*m;P[i].y+=dy*m;P[j].x-=dx*m;P[j].y-=dy*m;
      }
    }
    P.forEach(o=>{o.x*=ax;o.y/=ax});
    const before=P.map(o=>({...o}));
    for(let it=0;it<500;it++){
      let hit=false;
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        const a=on[i],b=on[j],dx=P[j].x-P[i].x,dy=P[j].y-P[i].y,room=same(a,b)?18:vw<600?64:84,ox=(a.S+b.S)/2+room-Math.abs(dx),oy=(a.T+b.T)/2+room-Math.abs(dy);
        if(ox>0&&oy>0){hit=true;if(ox<oy){const m=(dx<0?-1:1)*ox*.5;P[i].x-=m;P[j].x+=m}else{const m=(dy<0?-1:1)*oy*.5;P[i].y-=m;P[j].y+=m}}
      }
      if(!hit)break;
      P.forEach(o=>{o.x*=.997;o.y*=.997});
    }
    /* keep the arrangement whose distances best match the tags */
    let e=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const s=pull(on[i],on[j])**2;e+=Math.hypot((P[j].x-P[i].x)/ax,(P[j].y-P[i].y)*ax)*s}
    const xs=on.flatMap((p,i)=>[P[i].x-p.S/2,P[i].x+p.S/2]),ys=on.flatMap((p,i)=>[P[i].y-p.T/2,P[i].y+p.T/2]);
    const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
    e*=1+.6*Math.max(w/vw,h/vh)/Math.sqrt(w*h/(vw*vh));
    if(!best||e<best.e)best={e,P};
  }
  on.forEach((p,i)=>{p.X=best.P[i].x-p.S/2;p.Y=best.P[i].y-p.T/2});
  const b=bounds(on);
  /* everything else steps back to a ring around the matches */
  const cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,rx=(b.x1-b.x0)/2+300,ry=(b.y1-b.y0)/2+300;
  off.forEach((p,i)=>{areaSize(p,120*120);const a=i/off.length*Math.PI*2-1.2;p.X=cx+Math.cos(a)*rx*1.15-p.S/2;p.Y=cy+Math.sin(a)*ry*1.05-p.T/2});
  return b;
}
const bounds=l=>({x0:Math.min(...l.map(p=>p.X)),y0:Math.min(...l.map(p=>p.Y)),x1:Math.max(...l.map(p=>p.X+p.S)),y1:Math.max(...l.map(p=>p.Y+p.T))});

/* Project names on the map. Click one to read the case study. */
function words(k){
  for(const n of names){
    const e=el('a','mark word',n.job.name);e.href=n.job.page;e.draggable=false;
    e.style.cssText=`left:${n.X+n.S/2}px;top:${n.Y+n.T/2}px;font-size:${Math.min(60,36/k)}px`;marks.append(e);
  }
}

function layGrid(on,off){
  const most=vw<600?2:vw<1000?4:7,cols=vw<600?2:Math.max(3,Math.ceil(on.length/Math.ceil(on.length/most))),cw=230,ch=220,gx=52,gy=86;
  const put=(l,y,k)=>{l.forEach((p,i)=>{
    const r=Math.min(cw/p.w,ch/p.h)*k;p.S=p.w*r;p.T=p.h*r;
    p.X=(i%cols)*(cw+gx);p.Y=y+Math.floor(i/cols)*(ch+gy)+(ch-p.T)});return y+Math.ceil(l.length/cols)*(ch+gy)};
  const w=cols*(cw+gx)-gx;let y=put(on,0,1);
  if(off.length&&on.length){const r=el('div','rule');r.style.cssText=`left:0;top:${y-6}px;width:${w}px`;marks.append(r);y+=34}
  put(off,y,.7);
  return{x0:0,y0:0,x1:w,y1:put(on,0,1)-gy+34};
}

function layCal(on,off){
  const small=vw<700,months=[...new Set(on.map(p=>p.y4*12+p.mo-1))].sort((a,b)=>a-b),free=small?34:42,iw=small?86:112,per=small?1:3,gap=14;
  let ox=0,oy=0,X1=0,Y1=0,low=0,nth=0;const row=vw<1000?2:6;
  const mark=(c,t,x,y,s='')=>{const e=el('div','mark '+c,t);e.style.cssText=`left:${x}px;top:${y}px;${s}`;marks.append(e);return e};
  for(const m of months){
    const y=Math.floor(m/12),mo=m%12,first=(new Date(y,mo,1).getDay()+6)%7,days=new Date(y,mo+1,0).getDate(),rows=Math.ceil((first+days)/7);
    const at={};on.filter(p=>p.y4===y&&p.mo-1===mo).sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:0).forEach(p=>(at[p.da]??=[]).push(p));
    const cw=Array(7).fill(free),rh=Array(rows).fill(free);
    for(const d in at){
      const i=first+ +d-1,c=i%7,r=Math.floor(i/7),l=at[d],n=Math.min(per+(small&&l.length>3?1:0),l.length),hs=Array(n).fill(0);
      l.forEach(p=>{const big=l.length===1?1.35:1;p.S=iw*big*(p.h>p.w*1.8?.62:1);p.T=p.S*p.h/p.w;const k=hs.indexOf(Math.min(...hs));p.cx=k*(iw+gap);p.cy=hs[k];p.col=c;p.row=r;hs[k]+=p.T+gap});
      cw[c]=Math.max(cw[c],n*(iw*(l.length===1?1.35:1)+gap)+gap);rh[r]=Math.max(rh[r],Math.max(...hs)+56);
    }
    const xs=[0],ys=[0];cw.forEach((v,i)=>xs.push(xs[i]+v));rh.forEach((v,i)=>ys.push(ys[i]+v));
    const top=oy+104;
    mark('month',`${MON[mo]} ${y}`,ox,oy,`font-size:44px`);
    'MTWTFSS'.split('').forEach((d,i)=>mark('dow',d,ox+xs[i],oy+78));
    for(let r=0;r<rows;r++){const e=el('div','rule');e.style.cssText=`left:${ox}px;top:${top+ys[r]}px;width:${xs[7]}px`;marks.append(e)}
    for(let d=1;d<=days;d++){const i=first+d-1;mark('day'+(at[d]?' on':''),d,ox+xs[i%7],top+ys[Math.floor(i/7)]+10)}
    Object.values(at).flat().forEach(p=>{p.X=ox+xs[p.col]+p.cx;p.Y=top+ys[p.row]+48+p.cy});
    X1=Math.max(X1,ox+xs[7]);Y1=Math.max(Y1,top+ys[rows]);
    low=Math.max(low,top+ys[rows]);if(small||++nth%row===0){oy=low+80;ox=0}else ox+=xs[7]+110;
  }
  off.forEach(p=>{p.X??=0;p.Y??=0;p.S??=80;p.T??=80});
  return{x0:0,y0:0,x1:X1,y1:Y1};
}

/* ---------- drawing ---------- */
function arrange(refit=true){
  const hit=PICS.map(p=>({p,s:hasTags(p)?score(p):0}));
  const on=hit.filter(o=>o.s>0).sort((a,b)=>S.q.trim()?b.s-a.s:0).map(o=>o.p),off=PICS.filter(p=>!on.includes(p));
  order=on;marks.textContent='';wires.textContent='';links=[];
  stage.className=S.view==='calendar'?'cal':S.view;
  $('#none').hidden=on.length>0;
  if(on.length){
    box={map:layMap,grid:layGrid,calendar:layCal}[S.view](on,off);
    /* on a phone the grid and calendar grow to full height, so one finger scrolls through them */
    long=vw<600&&S.view!=='map';board.style.height=long?Math.ceil((box.y1-box.y0)*fitCam().k+100)+'px':'';measure();
    fitK=fitCam().k;
    if(S.view==='map'){
      words(fitK);
      wire();
    }
    PICS.forEach(p=>{p.el.classList.toggle('off',!on.includes(p));p.el.style.width=p.S+'px';p.el.style.transform=`translate(${p.X}px,${p.Y}px)`;p.el.tabIndex=on.includes(p)?0:-1});
    [...on,...off].forEach((p,i)=>{if(pics.children[i]!==p.el)pics.insertBefore(p.el,pics.children[i])});
    stage.classList.add('moving');clearTimeout(moveT);moveT=setTimeout(()=>stage.classList.remove('moving'),still.matches?0:850);
    if(refit){free=false;S.open&&on.includes(by[S.open])?look(by[S.open]):fly(fitCam())}
  }
  if(S.open&&!on.includes(by[S.open]))close();
  stage.classList.toggle('zoomed',!!S.open);
  chrome(on);keep();
}
function wire(p){
  wires.textContent='';
  const l=p?order.filter(o=>o!==p&&o.project===p.project).map(o=>[p,o,1]):links;
  for(const[a,b,h]of l){const e=document.createElementNS('http://www.w3.org/2000/svg','line');
    e.setAttribute('x1',a.X+a.S/2);e.setAttribute('y1',a.Y+a.T/2);e.setAttribute('x2',b.X+b.S/2);e.setAttribute('y2',b.Y+b.T/2);if(h)e.setAttribute('class','hot');wires.append(e)}
  stage.classList.toggle('lit',!!p);
  PICS.forEach(o=>o.el.classList.toggle('near',!!p&&(o===p||l.some(x=>x[1]===o))));
}
function chrome(on){
  document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.view));
  document.querySelectorAll('#tags button').forEach(b=>{const t=b.dataset.t,n=on.filter(p=>p.tags.includes(t)).length,sel=S.tags.has(t);b.setAttribute('aria-pressed',sel);b.disabled=!n&&!sel;b.lastChild.textContent=n});
  $('#count').textContent=(active()?`${on.length} of ${PICS.length} pictures`:`${JOBS.length} projects`)+(SET.note?' · '+SET.note+(S.view==='calendar'?', sample dates':''):'');
  $('#clear').hidden=!active();
  $('#none span').textContent=S.q.trim()?`Nothing here looks like “${S.q.trim()}”${S.tags.size?' with those tags':''}`:'No picture has all of those tags';
  document.querySelectorAll('.t').forEach(b=>b.setAttribute('aria-pressed',S.tags.has(b.dataset.t)));
}

/* ---------- camera ---------- */
let raf;
const clampK=k=>Math.min(6,Math.max(Math.min(.12,fitK*.5),k));
function paint(){world.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.k})`;world.style.setProperty('--k',cam.k)}
function fly(to){
  cancelAnimationFrame(raf);const from={...cam},t0=performance.now(),ms=still.matches?0:850;
  const step=t=>{const u=ms?Math.min(1,Math.max(0,(t-t0)/ms)):1,e=1-(1-u)**3;
    /* scale geometrically, so zooming feels even */
    cam={k:from.k*(to.k/from.k)**e,x:from.x+(to.x-from.x)*e,y:from.y+(to.y-from.y)*e};paint();if(u<1)raf=requestAnimationFrame(step)};
  ms?raf=requestAnimationFrame(step):step(t0);
}
function fitCam(){
  const small=vw<600,pad=S.view==='map'?(small?20:44):small?16:40,foot=small?16:40,w=box.x1-box.x0,h=box.y1-box.y0,sheet=small&&!long&&!panel.hidden?.4:1;
  let k=Math.min((vw-pad*2)/w,(vh*sheet-pad-foot)/h,S.view==='map'?1.5:1.25);
  /* long boards on a phone fit the width and scroll down */
  if(small&&S.view!=='map')k=Math.min((vw-pad*2)/w,1.25);
  const tall=h*k>vh*sheet-pad-foot+1;
  return{k,x:(vw-w*k)/2-box.x0*k,y:tall?pad+8-box.y0*k:(pad+(vh*sheet-pad-foot-h*k)/2)-box.y0*k};
}
function look(p){
  if(long)return;
  const sheet=!panel.hidden&&getComputedStyle(panel).position==='fixed',vis=sheet?Math.max(120,panel.getBoundingClientRect().top-stage.getBoundingClientRect().top):vh;
  const k=Math.min(vw*.62/p.S,vis*(sheet?.8:.66)/p.T,2.6);free=true;
  fly({k,x:vw/2-(p.X+p.S/2)*k,y:vis/2-(p.Y+p.T/2)*k});
}
function zoom(f,x=vw/2,y=vh/2,smooth){
  const k=clampK(cam.k*f),r=k/cam.k,to={k,x:x-(x-cam.x)*r,y:y-(y-cam.y)*r};free=true;
  if(smooth)fly(to);else{cancelAnimationFrame(raf);cam=to;paint()}
}
function pan(dx,dy,smooth){const to={k:cam.k,x:cam.x+dx,y:cam.y+dy};free=true;if(smooth)fly(to);else{cancelAnimationFrame(raf);cam=to;paint()}}
stage.addEventListener('wheel',e=>{
  /* the board sits in a scrolling page: plain scrolling scrolls the page, pinch or Ctrl/Cmd + scroll zooms */
  if(!e.ctrlKey&&!e.metaKey)return;
  e.preventDefault();const r=stage.getBoundingClientRect();
  zoom(Math.exp(-Math.max(-120,Math.min(120,e.deltaMode===1?e.deltaY*30:e.deltaY))*(Math.abs(e.deltaY)>=100?.002:.01)),e.clientX-r.left,e.clientY-r.top);
},{passive:false});
const pts=new Map;let moved=0,gap0=0,pinched=false;
stage.addEventListener('pointerdown',e=>{if(e.target.closest('#none')||e.button)return;if(!pts.size){moved=0;pinched=false}pts.set(e.pointerId,[e.clientX,e.clientY]);gap0=0});
addEventListener('pointermove',e=>{
  const o=pts.get(e.pointerId);if(!o)return;
  if(pts.size===1){
    const dx=e.clientX-o[0],dy=e.clientY-o[1];moved+=Math.abs(dx)+Math.abs(dy);
    if(moved>5){stage.classList.add('drag');pan(dx,dy)}
    pts.set(e.pointerId,[e.clientX,e.clientY]);
  }else{
    const a0=[...pts.values()],mid0=[(a0[0][0]+a0[1][0])/2,(a0[0][1]+a0[1][1])/2];pts.set(e.pointerId,[e.clientX,e.clientY]);pinched=true;moved=99;
    const a=[...pts.values()],g=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]),r=stage.getBoundingClientRect(),mid=[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2];
    pan(mid[0]-mid0[0],mid[1]-mid0[1]);if(gap0)zoom(g/gap0,mid[0]-r.left,mid[1]-r.top);gap0=g;
  }
});
const lift=e=>{pts.delete(e.pointerId);gap0=0;if(!pts.size)stage.classList.remove('drag')};
addEventListener('pointerup',lift);addEventListener('pointercancel',lift);
stage.addEventListener('click',e=>{
  if(e.detail&&moved>5){e.preventDefault();return}
  if(e.target.closest('.word'))return;
  const b=e.target.closest('.pic');
  if(b){const p=by[b.dataset.id];if(b.classList.contains('off')){S.tags.clear();S.q=q.value='';S.open=null;arrange()}open(p)}
  else if(!e.target.closest('#none')&&S.open)close(true);
});
const hoverOn=e=>{const b=e.target.closest?.('.pic');if(S.view==='map'&&b&&!b.classList.contains('off')&&!pts.size)wire(by[b.dataset.id])};
const hoverOff=()=>{if(S.view==='map')wire(S.open?by[S.open]:null)};
pics.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')hoverOn(e)});pics.addEventListener('pointerout',hoverOff);
pics.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible')){hoverOn(e);const p=by[e.target.dataset.id],r=p.el.getBoundingClientRect(),s=stage.getBoundingClientRect();
  if(r.left<s.left||r.right>s.right||r.top<s.top||r.bottom>s.bottom)fly({k:cam.k,x:vw/2-(p.X+p.S/2)*cam.k,y:vh/2-(p.Y+p.T/2)*cam.k})}});
pics.addEventListener('focusout',hoverOff);

/* ---------- details ---------- */
const btn=(t,f)=>{const b=el('button','',t);b.onclick=f;return b};
const tagBtn=t=>{const b=el('button','t',t);b.dataset.t=t;b.onclick=()=>toggle(t);return b};
function open(p,keepFocus){
  S.open=p.id;panel.hidden=false;PICS.forEach(o=>o.el.classList.toggle('open',o===p));
  panel.textContent='';panel.scrollTop=0;
  const nav=el('nav');nav.append(btn('Previous',()=>step(-1)),btn('Next',()=>step(1)),btn('Close',()=>close(true)));
  const J=job(p),go=el('a','go','Read the case study');go.href=J.page;
  const pal=el('div');pal.id='pal';pal.setAttribute('role','img');pal.setAttribute('aria-label','Palette: '+p.pal.join(', '));p.pal.forEach(c=>{const i=el('i');i.style.background=c;i.title=c;pal.append(i)});
  const dl=el('dl'),row=(k,...v)=>{const d=el('dd');d.append(...v);dl.append(el('dt','',k),d)};
  row('Role',J.role);if(J.when)row('When',J.when);row('Looks',...p.look.map(tagBtn));row('Feels',...p.feel.map(tagBtn));
  if(p.link){const a=el('a','',p.from);a.href=p.link;a.target='_blank';a.rel='noopener';row('Picture',p.t+(p.by?', '+p.by:'')+'. ',a)}
  const near=el('div');near.id='near';near.append(el('h3','','Looks like'));
  nearest(p,3).forEach(o=>{const b=el('button'),i=el('img'),s=el('span');i.src='pictures/'+o.id+'.webp';i.alt='';s.append(job(o).name,el('small','',shared(p,o).join(', ')));b.append(i,s);b.onclick=()=>{if(!order.includes(o)){S.tags.clear();S.q=q.value='';arrange(false)}open(o)};near.append(b)});
  panel.append(nav,el('h2','',J.name),el('p','',J.line),go,pal,dl,near);
  measure();stage.classList.add('zoomed');look(p);if(S.view==='map')wire(p);chrome(order);keep();
  if(!keepFocus)nav.lastChild.focus({preventScroll:true});
}
function close(refit){
  const p=by[S.open];S.open=null;panel.hidden=true;stage.classList.remove('zoomed');PICS.forEach(o=>o.el.classList.remove('open'));measure();if(S.view==='map')wire();
  if(refit){free=false;fly(fitCam());p?.el.focus({preventScroll:true})}keep();
}
function step(d){const i=order.indexOf(by[S.open]);open(order[(i+d+order.length)%order.length]);panel.querySelectorAll('nav button')[d<0?0:1].focus({preventScroll:true})}

/* ---------- controls ---------- */
const tagBox=$('#tags');
[['Looks',LOOK],['Feels',FEEL]].forEach(([h,l])=>{const d=el('div');l.forEach(t=>{const b=el('button');b.dataset.t=t;b.append(el('i','',t),el('span'));b.onclick=()=>toggle(t);d.append(b)});tagBox.append(el('h2','',h),d)});
function toggle(t){S.tags.has(t)?S.tags.delete(t):S.tags.add(t);if(S.open)close();arrange()}
function reset(){S.tags.clear();S.q=q.value='';arrange()}
function view(v){if(v===S.view)return;S.view=v;wire();arrange()}
document.querySelectorAll('#views button').forEach(b=>b.onclick=()=>view(b.dataset.v));
let wait;q.oninput=()=>{clearTimeout(wait);wait=setTimeout(()=>{S.q=q.value;if(S.open)close();arrange()},140)};
$('#clear').onclick=reset;
$('#filter').onclick=()=>side(tagBox.hidden);
function side(on){tagBox.hidden=!on;$('#filter').setAttribute('aria-expanded',on);if(on&&matchMedia('(hover:hover)').matches)q.focus({preventScroll:true})}
$('#none button').onclick=reset;
$('#zoom').onclick=e=>{const z=e.target.dataset.z;if(z==='fit'){free=false;fly(fitCam())}else if(z)zoom(z==='in'?1.5:1/1.5,vw/2,vh/2,true)};
board.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(S.open)close(true);else if(active())reset();else side(false);return}
  if(e.target===q||e.ctrlKey||e.metaKey||e.altKey)return;
  const d={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(d){if(S.open&&d[0]){e.preventDefault();step(-d[0])}else if(!panel.contains(e.target)&&stage.contains(e.target)){e.preventDefault();pan(d[0]*140,d[1]*140,true)}}
  else if(e.key==='/'){e.preventDefault();side(true);q.focus()}
  else if(e.key==='+'||e.key==='=')zoom(1.5,vw/2,vh/2,true);else if(e.key==='-')zoom(1/1.5,vw/2,vh/2,true);else if(e.key==='0'){free=false;fly(fitCam())}
});

function measure(){vw=stage.clientWidth||1;vh=stage.clientHeight||1}
const state=()=>({view:S.view,tags:[...S.tags],q:q.value,open:S.open});
function keep(){window.claude?.hot?.snapshot?.(state)}
let sizeT,lastW=0,lastH=0;
const ro=new ResizeObserver(()=>{measure();if(vw===lastW&&vh===lastH)return;const first=!lastW,wide=Math.abs(vw-lastW);lastW=vw;lastH=vh;if(first||(wide&&wide<=328&&panel.offsetWidth&&!free))return;clearTimeout(sizeT);sizeT=setTimeout(()=>{if(S.open)look(by[S.open]);else if(!free)arrange()},120)});
function start(d){
  if(d?.view)S.view=d.view;
  (d?.tags||[]).forEach(t=>W[t]&&S.tags.add(t));if(d?.q)S.q=q.value=d.q;
  measure();
  /* open with the pictures together, then let them drift to their places */
  PICS.forEach((p,i)=>{p.el.style.width='120px';p.el.style.transform=`translate(${(i%5)*24-110}px,${(i%3)*24-80}px)`});
  cam={x:vw/2,y:vh/2,k:.8};paint();pics.getBoundingClientRect();
  arrange();if(d?.open&&by[d.open])open(by[d.open],true);ro.observe(stage);
}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
}

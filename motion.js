/* Motion on every page: case study openings move as you scroll, big statements ink in word by word, numbers count up. */
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
const all=(s,r=document)=>[...r.querySelectorAll(s)],clamp=v=>Math.min(1,Math.max(0,v));
const scene=document.querySelector('.scene'),moving=scene?all('[data-r],[data-x],[data-y],[data-o],[data-g],[data-n]',scene):[];
const inks=all('.part.big p,.about>h2,.contact>h2').map(e=>{
  e.classList.add('ink');
  for(const n of [...e.childNodes]){if(n.nodeType!==3)continue;const f=document.createDocumentFragment();
    n.textContent.split(/(\s+)/).forEach(w=>{if(w.trim()){const s=document.createElement('span');s.textContent=w;f.append(s)}else f.append(w)});n.replaceWith(f)}
  return{e,w:all('span',e)};
});
const pics=all('.pics div');
let came=0,t0=performance.now();
function draw(now){
  const vh=innerHeight;
  if(scene){
    /* t: how far the opening has scrolled away. came: the first second, when things arrive */
    const t=clamp(scrollY/(scene.offsetHeight*.8)),a=1-(1-came)**3;
    for(const e of moving){const d=e.dataset;let f='';
      if(d.x)f+=`translateX(${(+d.x*t+(1-a)*40).toFixed(2)}%)`;
      if(d.y)f+=`translateY(${(+d.y*t+(1-a)*30).toFixed(2)}%)`;
      if(d.r)f+=`rotate(calc(var(--a)*${a.toFixed(3)} + ${(+d.r*t).toFixed(2)}deg))`;else f+='rotate(var(--a,0deg))';
      if(d.g)f+=` scale(${(a*(+d.g)*(1+.12*t)).toFixed(3)})`;
      if(d.o)e.style.opacity=a*(1-clamp(t*1.5-.15));
      if('n' in d){e.style.backgroundSize=170*(.065**clamp(t*1.25))+'% auto';f=`rotate(${(7+t*5).toFixed(2)}deg) translateY(${((1-a)*30).toFixed(1)}%)`}
      e.style.transform=f;
    }
  }
  for(const{e,w}of inks){const r=e.getBoundingClientRect();if(r.bottom<-200||r.top>vh+200)continue;
    const p=(vh*.94-r.top)/(vh*.3+r.height);w.forEach((s,i)=>s.style.setProperty('--o',(.22+.78*clamp(p*(w.length+4)-i)/1).toFixed(2)))}
  pics.forEach((e,i)=>{const r=e.parentNode.getBoundingClientRect();if(r.bottom<-200||r.top>vh+200)return;
    e.style.transform=`translateY(${(((r.top+r.height/2)/vh-.5)*[26,-14,34,-22][i%4]).toFixed(1)}px)`});
}
let raf=0;
const go=()=>{raf=raf||requestAnimationFrame(now=>{raf=0;came=clamp((now-t0)/1000);draw(now);if(came<1)go()})};
addEventListener('scroll',go,{passive:true});addEventListener('resize',go);draw(t0);go();
/* numbers count up once, the first time they are seen */
const see=new IntersectionObserver(l=>l.forEach(x=>{
  if(!x.isIntersecting)return;see.unobserve(x.target);
  const e=x.target,text=e.textContent,m=text.match(/^\d+/),n=+m[0],from=performance.now(),ms=500+Math.min(900,n*12);
  const step=now=>{const k=clamp((now-from)/ms),v=Math.round(n*(1-(1-k)**3));e.textContent=k<1?v+text.slice(m[0].length):text;if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step);
}),{threshold:.6});
all('.nums b').filter(b=>/^\d+/.test(b.textContent)).forEach(b=>see.observe(b));
}

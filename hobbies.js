/* Hobbies: each word acts out what it says. They take turns; pointing at one (or tapping it) plays it now. */
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
const rows=[...document.querySelectorAll('.off section')],SOFT='cubic-bezier(.3,.7,.3,1)';
const add=(h,c)=>{const e=document.createElement('span');e.className=c;h.append(e);return e};
/* split a word into letters; screen readers still get the whole word */
for(const s of rows){const h=s.firstElementChild,t=h.textContent;h.textContent='';h.setAttribute('aria-label',t);
  s.l=[...t].map(c=>{const i=document.createElement('i');i.ariaHidden='true';if(c===' ')i.innerHTML='&nbsp;';else i.textContent=c;h.append(i);return i})}
const ball=add(document.querySelector('#talk h2'),'idea'),frame=add(document.querySelector('#snap h2'),'frame');
const ACT={
  /* leans forward and jogs, letter after letter */
  run({l}){return l.flatMap((e,i)=>{const o={duration:2300,delay:i*55,easing:'linear'};
    const k=[{transform:'none'}];for(let n=0;n<5;n++){const x=[.1,.24,.36,.42,.3][n];k.push({transform:`translate(${x}em,-.13em) skewX(-13deg)`,easing:'ease-in',offset:.09+n*.165},{transform:`translate(${x+.05}em,0) skewX(-13deg)`,easing:'ease-out',offset:.17+n*.165})}
    k.push({transform:'none'});return e.animate(k,o)})},
  /* fades to pencil grey, then colored in one letter at a time */
  draw({l}){const C=['#ee6640','#2f63c9','#e0a100','#d4537e','#2f8f7d','#7b5cc4','#ee6640'];
    return l.map((e,i)=>e.animate([{color:'#151617',offset:0},{color:'#c6c7cc',offset:.12},{color:'#c6c7cc',offset:.2+i*.055},{color:C[i],offset:.27+i*.055},{color:C[i],offset:.86},{color:'#151617',offset:1}],{duration:4200}))},
  /* an idea bounces from letter to letter, and back */
  talk({l}){const at=l.filter(e=>e.textContent.trim()),fs=parseFloat(getComputedStyle(at[0]).fontSize),pick=[0,2,4,6,8,10,12,9,6,3,0].map(n=>at[n]).filter(Boolean),hop=300,T=hop*(pick.length+1),b=ball.offsetWidth,A=[];
    const X=e=>e.offsetLeft+e.offsetWidth/2-b/2,Y=e=>fs*(/[Cfd&]/.test(e.textContent)?.2:.37)-b,k=[{transform:`translate(${X(pick[0])}px,${-fs*.3}px)`,opacity:0,offset:0,easing:'ease-in'}];
    pick.forEach((e,i)=>{const o=(i+1)*hop/T;k.push({transform:`translate(${X(e)}px,${Y(e)}px)`,opacity:1,offset:o,easing:'ease-out'});
      const n=pick[i+1];if(n)k.push({transform:`translate(${(X(e)+X(n))/2}px,${Math.min(Y(e),Y(n))-fs*.26}px)`,opacity:1,offset:o+hop/2/T,easing:'ease-in'});
      A.push(e.animate([{transform:'none'},{transform:'translateY(.07em) scaleY(.88)',offset:.25},{transform:'translateY(-.02em) scaleY(1.03)',offset:.6},{transform:'none'}],{duration:420,delay:(i+1)*hop,easing:SOFT}))});
    k.at(-1).opacity=0;return[ball.animate(k,{duration:T}),...A]},
  /* out of focus, hunting, sharp, taken */
  snap({l}){const h=l[0].parentNode,o={duration:2900,easing:'ease-in-out'};
    return[...l.map(e=>e.animate([{filter:'blur(0)',opacity:1},{filter:'blur(.09em)',opacity:.75,offset:.14},{filter:'blur(.02em)',opacity:1,offset:.32},{filter:'blur(.075em)',opacity:.8,offset:.46},{filter:'blur(0)',opacity:1,offset:.62},{filter:'blur(0)',opacity:1,offset:.7},{filter:'blur(0)',opacity:.08,offset:.72,easing:'ease-out'},{filter:'blur(0)',opacity:1}],o)),
      frame.animate([{opacity:0,transform:'scale(1.07,1.2)'},{opacity:1,transform:'scale(1.05,1.14)',offset:.14},{opacity:1,transform:'scale(1.015,1.03)',offset:.32},{opacity:1,transform:'scale(1.04,1.1)',offset:.46},{opacity:1,transform:'none',offset:.62},{opacity:1,transform:'none',offset:.88},{opacity:0,transform:'none'}],o)]}
};
let turn=-1,timer=0,over=null;const seen=new Set;
const busy=s=>s.a?.some(a=>a.playState==='running');
function play(s){if(!busy(s))s.a=ACT[s.id](s)}
/* one word at a time, only those on screen */
function next(){clearTimeout(timer);timer=setTimeout(next,1100);if(over||document.hidden||rows.some(busy))return;
  for(let i=1;i<=4;i++){const s=rows[(turn+i)%4];if(seen.has(s)){turn=(turn+i)%4;play(s);return}}}
const io=new IntersectionObserver(l=>l.forEach(x=>x.isIntersecting?seen.add(x.target):seen.delete(x.target)),{threshold:.6});rows.forEach(s=>{io.observe(s);
  s.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')over=s;play(s)});s.addEventListener('pointerleave',()=>over=null);s.addEventListener('click',()=>play(s))});
document.fonts.ready.then(()=>timer=setTimeout(next,700));
}

/* Experience: the line draws itself as you scroll, and entries arrive as it reaches them. */
{
const cv=document.querySelector('.cv'),line=cv.querySelector('.line'),items=cv.querySelectorAll('.rows>li'),first=cv.querySelector('section');
const place=()=>cv.style.setProperty('--from',first.offsetTop+20+'px');
const draw=()=>{const r=line.getBoundingClientRect(),end=scrollY+innerHeight>=document.documentElement.scrollHeight-4;line.style.setProperty('--p',end?1:Math.max(0,Math.min(1,(innerHeight*.72-r.top)/r.height)).toFixed(4))};
place();
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  document.documentElement.classList.add('js');
  const see=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');see.unobserve(e.target)}}),{rootMargin:'0px 0px -12% 0px'});
  items.forEach(i=>see.observe(i));addEventListener('scroll',draw,{passive:true});draw();
}
addEventListener('resize',()=>{place();if(document.documentElement.classList.contains('js'))draw()});document.fonts.ready.then(()=>{place();if(document.documentElement.classList.contains('js'))draw()});
}

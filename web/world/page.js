const menu=document.querySelector('.menu'),root=document.documentElement;
function toggle(on){
  root.classList.toggle('open',on);
  menu.setAttribute('aria-expanded',String(on));
}
menu.addEventListener('click',()=>toggle(!root.classList.contains('open')));
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
const notes=[
  document.querySelector('.feature').textContent,
  'Come back to your saved chapter, PDF page or audio timestamp. Downloaded copies linked to your Online Library sync your place when you’re online.',
  'See your time in books, word totals and estimated words read. Finished books count in full without moving your saved place.'
];
const tabs=document.querySelectorAll('.tabs button');
tabs.forEach((button,i)=>button.addEventListener('click',()=>{
  tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(button===tab)));
  document.querySelector('.feature').textContent=notes[i];
}));
const progress=document.querySelector('#progress');
function update(){
  progress.style.transform='scaleX('+scrollY/Math.max(1,root.scrollHeight-innerHeight)+')';
}
addEventListener('scroll',update,{passive:true});
update();
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    entry.target.classList.add('visible');observer.unobserve(entry.target);
  }
},{threshold:.2});
document.querySelectorAll('.chapter').forEach(section=>observer.observe(section));
if(location.hash==='#start')document.querySelector('#start').open=true;

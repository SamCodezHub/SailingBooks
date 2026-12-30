const canvas=document.querySelector('#world');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const compact=matchMedia('(max-aspect-ratio: 11/10), (max-width: 800px)');
const signup=!!document.querySelector('#signup');
const html=document.documentElement;
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const mix=(a,b,u)=>a+(b-a)*u;
const pi=Math.PI;
const chapters=[...document.querySelectorAll('[data-scene]')];
const names=['The Citadel','Lantern Bay','The Astral Archive','The Echo Hall','Skyward Port','The Tide Clock','The Dawn Passage'];
// Sunset, violet, sea green and the rotating lighthouse beam are independent.
const palettes=[
  [0,0,0,0],[1,0,0,1],[0,1,0,0],[.72,.59,0,0],
  [.06,0,.68,0],[.18,.33,.2,0],[.89,0,.16,0]
];
let index=0, changeScene=()=>{}, active=0, firstWorld=0;
const smooth=(a,b,x)=>{
  const t=clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
};
const label=document.querySelector('.passage');
function select(next){
  index=(next+names.length)%names.length;
  document.querySelectorAll('.world-name').forEach(el=>el.textContent=names[index]);
  document.querySelectorAll('.world-number').forEach(el=>el.textContent='0'+(index+1));
  html.dataset.world=index;
  changeScene(index);
}
document.querySelectorAll('[data-turn]').forEach(btn=>btn.addEventListener('click',()=>{
  select(index+Number(btn.dataset.turn));
  firstWorld=index;
}));
document.querySelector('.types')?.addEventListener('change',()=>select(document.querySelector('[value=library]').checked?2:0));
const pointer={x:0,y:0};
// Reserve wheel and pinch zoom for the viewer; swiping the page still scrolls.
const explorer=document.querySelector('#explorer');
let angle=0,spin=0,tilt=0,zoom=1,inspecting=0;
const touches=new Map();
function reset(){
  angle=tilt=0;
  spin=Math.atan2(Math.sin(spin),Math.cos(spin));
  zoom=1;
}
function magnify(factor){zoom=clamp(zoom*factor,.78,2.45)}
function gap(){
  const [a,b]=touches.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
}
if(explorer){
  const controls=document.querySelector('.controls');
  document.querySelector('.enter').onclick=()=>{
    explorer.append(controls);
    explorer.showModal();
    html.classList.add('exploring');
  };
  explorer.addEventListener('close',()=>{
    html.classList.remove('exploring');
    document.querySelector('.base').append(controls);
    reset();
  });
  explorer.addEventListener('wheel',e=>{
    e.preventDefault();magnify(Math.exp(-e.deltaY*.0012));
  },{passive:false});
  explorer.addEventListener('keydown',e=>{
    if(e.key==='+'||e.key==='=')magnify(1.15);
    if(e.key==='-')magnify(1/1.15);
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      tilt=clamp(tilt+(e.key==='ArrowUp'?.1:-.1),-.27,.85);
      e.preventDefault();
    }
  });
  for(const btn of explorer.querySelectorAll('[data-zoom]')){
    btn.onclick=()=>Number(btn.dataset.zoom)?magnify(1.22**Number(btn.dataset.zoom)):reset();
  }
}
document.addEventListener('keydown',e=>{
  if(!explorer?.open&&!e.target.closest('.orbit'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){angle+=(e.key==='ArrowRight'?1:-1)*.4;e.preventDefault()}
  if(e.key==='Home'){reset();e.preventDefault()}
});
for(const area of document.querySelectorAll('.orbit')){
  area.onpointerdown=e=>{
    if(e.button!==0)return;
    area.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  area.onpointermove=e=>{
    const point=touches.get(e.pointerId);
    if(!point)return;
    const pinch=touches.size===2&&explorer?.open;
    const distance=pinch?gap():0;
    if(!pinch){
      angle+=(e.clientX-point.x)*.009;
      if(explorer?.open)tilt=clamp(tilt+(e.clientY-point.y)*.005,-.27,.85);
    }
    point.x=e.clientX;point.y=e.clientY;
    if(pinch&&distance>1)magnify(gap()/distance);
  };
  area.onlostpointercapture=e=>touches.delete(e.pointerId);
  area.ondblclick=reset;
}
addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'){
    pointer.x=2*e.clientX/innerWidth-1;
    pointer.y=2*e.clientY/innerHeight-1;
  }
});
// Extra scroll distance is only added when the cinematic view is available.
// Hold the wide shot until all of a tall chapter (e.g. an expanded FAQ) fits.
const markers=[];
let touring=false;
function measure(){
  markers.length=0;
  for(const ch of chapters){
    const top=ch.getBoundingClientRect().top+scrollY;
    markers.push({top,end:top+Math.max(0,ch.offsetHeight-innerHeight)});
  }
}
function layout(enabled){
  if(!chapters.length||touring===enabled)return;
  const here=chapters.find(ch=>Math.abs(ch.getBoundingClientRect().top)<90);
  touring=enabled;
  if(!enabled){
    for(const ch of chapters)ch.style.removeProperty('opacity');
    html.style.removeProperty('--flight');
    label.style.opacity=0;
  }
  html.classList.toggle('journey',touring);
  measure();
  if(here&&here!==chapters[0])here.scrollIntoView({behavior:'instant'});
  dispatchEvent(new Event('scroll'));
}
function position(){
  let i=0;
  while(i<markers.length-1&&scrollY>=markers[i+1].top)i++;
  if(i===markers.length-1)return i;
  const start=markers[i].end;
  return i+clamp((scrollY-start)/(markers[i+1].top-start),0,1);
}
function activate(value){
  const i=Math.floor(value+(touring?.215:.5));
  if(i===active)return;
  active=i;
  reset();
  const current=chapters[i];
  if(!touring)select(+current.dataset.scene+firstWorld);
  html.dataset.side=current.dataset.side||'right';
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('current',a.hash==='#'+current.id));
}
if(chapters.length){
  measure();new ResizeObserver(measure).observe(document.body);
  const update=()=>{activate(position());html.classList.toggle('scrolled',scrollY>36)};
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',measure);
  update();
}
const frames=[
  // screen center x, camera pitch, book yaw, vertical span, target height
  [.689,.39,.20,10.72,1.95],
  [.293,.48,-.27,10.59,2.02],
  [.709,.38,.32,10.31,1.84],
  [.287,.29,-.34,10.85,2.11],
  [.71,.51,.16,10.63,1.98],
  [.285,.43,-.12,10.74,1.76],
  [.698,.39,.22,10.9,2.15]
];
function cameraPose(value){
  if(signup)return [.284,.38,-.20,11.45,1.91];
  const k=Math.floor(value),f=value-k;
  const a=frames[k],b=frames[Math.min(frames.length-1,k+1)];
  const wide=[.5,.48,-.44,11.1,1.92];
  if(!touring)return frames[Math.round(value)];
  const out=smooth(.02,.24,f),back=smooth(.805,.994,f);
  return a.map((v,i)=>mix(mix(v,wide[i],out),b[i],back));
}

function atmosphereDetails(scene,book,mat,small,T,{random,sheet},{dust,ship}){
  const rand=random(865);
  const moveDust=dust(book,small);
  const boat=ship(scene,mat);
  boat.scale.setScalar(.615);
  const birds=[];
  const wingMat=new T.MeshBasicMaterial({color:0x112231,side:T.DoubleSide});
  for(let i=0;i<12;i++){
    const bird=new T.Group();scene.add(bird);
    for(const s of [-1,1]){
      const wing=sheet(bird,wingMat,7,1,(u,v)=>[u*s,Math.sin(u*3)*.16,v*(1-u)*.31+u*u*.28]);
      wing.userData.side=s;
    }
    bird.scale.setScalar(.055+.094*rand());
    birds.push(bird);
  }
  const leaves=[];
  const flyingPaper=mat.paper.clone();flyingPaper.emissive.setHex(0xffc362);flyingPaper.emissiveIntensity=.12;
  for(let i=0;i<11;i++){
    const page=sheet(book,flyingPaper,10,5,(u,v)=>[u-.5,.16*Math.sin(pi*u*1.67)+.09*v*v,(v-.5)*1.4]);
    page.scale.setScalar(.16+rand()*.18);
    leaves.push(page);
  }

  return (t,h,portrait,center)=>{
    moveDust(t,h);
    boat.position.set(-4.09+.15*Math.sin(t*.19),-.146+.026*Math.sin(1.5*t),4.56+.12*Math.sin(t*.29));
    boat.rotation.set(.04*Math.cos(t*1.33),-.5+.16*Math.cos(t*.24),.04*Math.sin(t*1.19));
    boat.position.x*=center<.5?-1:1;
    boat.position.x*=1+3*smooth(0,.15,.17-Math.abs(center-.5));
    boat.visible=!portrait&&!signup&&inspecting<.5;
    boat.userData.wind=t;
    birds.forEach((bird,i)=>{
      const a=i*1.14+t*.17;
      bird.position.set(-1.1+Math.cos(a)*5.6,3.67+i*.116+.39*Math.cos(i+t*.27),-3.9+Math.sin(a)*2.1);
      bird.rotation.y=a+.94;
      for(const wing of bird.children)wing.rotation.z=wing.userData.side*(.12+.41*Math.sin(i+t*3.2));
    });
    leaves.forEach((leaf,i)=>{
      const a=t*(.17+i*.002)+i*2.4;
      const r=3.96+.27*Math.cos(i*11);
      leaf.position.set(Math.cos(a)*r,2.86+.54*Math.sin(a*2)+.86*Math.cos(i*25)-.32*Math.sin(a),Math.sin(a)*2.35);
      leaf.rotation.set(t*.52+i,a,t*.26+i*1.31);
    });
  };
}

async function init(){
  const context=canvas.getContext('webgl2',{alpha:false,powerPreference:'high-performance'});
  if(!context?.getExtension('EXT_color_buffer_float'))throw Error('HDR buffers unavailable');
  const [T,binding,places,{atmosphere,film},{fly}]=await Promise.all([
    import('three'),import('./book.js'),import('./islands.js'),import('./light.js'),import('./flight.js')
  ]);
  // Reserve the flight distances before loading the scene textures.
  layout(true);
  const renderer=new T.WebGLRenderer({canvas,context});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.034,110);
  const gpu=context.getExtension('WEBGL_debug_renderer_info');
  const software=gpu&&/SwiftShader|llvmpipe|software/i.test(context.getParameter(gpu.UNMASKED_RENDERER_WEBGL));
  const small=!!software||innerWidth<821||navigator.hardwareConcurrency<=4;
  const sky=await atmosphere(scene,camera,small);
  scene.fog=new T.FogExp2(0x194462,.018);
  const mat=binding.materials(),book=new T.Group();
  scene.add(book);
  const turn=binding.makeBook(book,mat);
  const worlds=[];
  const getWorld=i=>worlds[i]??=places.island(book,mat,i);
  let current=index,model=getWorld(current);
  const palette=palettes[current].slice();
  const move=atmosphereDetails(scene,book,mat,small,T,binding,places);
  const ambient=new T.HemisphereLight(0xffefd9,0x82729d,1.02);
  scene.add(ambient);
  function sun(color,power,x,y,z){
    const light=new T.DirectionalLight(color,power);
    light.position.set(x,y,z);scene.add(light);return light;
  }
  const key=sun(0xffdfab,2.07,-5,7,3);
  sun(0x8edfff,3.8,4,5,-5);
  if(!small){
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    key.castShadow=true;
    Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:22});
    key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);
    key.shadow.normalBias=.016;key.shadow.bias=-.00022;
  }
  for(const [x,z] of [[-2.3,1.65],[1.15,1.48],[2.57,-.2]]){
    const light=new T.PointLight(0xff8329,2.6,3.1);
    light.position.set(x,1.63,z);book.add(light);
  }
  const post=film(renderer,scene,camera,small);
  const mouse=new T.Vector2();
  let zoomLevel=1,orbitPitch=0;
  let w,h,scale,quality=1,dirty=true,previous=0,elapsed=0,started=0;
  let page=0,flipping=false,target=index,scroll=chapters.length?position():0;
  changeScene=next=>{
    target=next;
    if(!flipping&&next!==current){flipping=true;page=0;}
    dirty=true;
  };
  function resize(){
    const r=canvas.getBoundingClientRect();
    w=Math.round(r.width);h=Math.round(r.height);
    if(!w||!h)return;
    const cap=software?510000:small?820000:2048000;
    scale=Math.min(devicePixelRatio,1.75,Math.sqrt(cap/(w*h)))*quality;
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    post.resize(renderer.domElement.width,renderer.domElement.height);
    dirty=true;
  }
  resize();new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost',()=>{
    layout(false);
    explorer?.close();
    html.classList.remove('live');
    started=0;cancelAnimationFrame(loop);
  });
  canvas.addEventListener('webglcontextrestored',()=>{layout(true);dirty=true;loop=requestAnimationFrame(frame)});
  addEventListener('scroll',()=>{dirty=true},{passive:true});
  addEventListener('keydown',()=>{dirty=true});addEventListener('pointermove',()=>{if(touches.size)dirty=true});
  for(const event of ['click','wheel','close'])document.addEventListener(event,()=>{dirty=true},{capture:true,passive:true});
  motion.onchange=()=>{dirty=true};
  function showWorld(next,u){
    if(next!==current){
      model.root.visible=false;
      current=next;model=getWorld(current);model.root.visible=true;
    }
    turn(smooth(.115,.885,u));
    const lift=1-smooth(0,.2,Math.min(u,1-u));
    model.root.scale.y=.002+.998*lift;
    model.root.position.y=(1-lift)*.39;
    model.root.visible=lift>0;
  }
  let frameCount=0,slow=0,lastLeg=-1;
  function frame(now){
    loop=requestAnimationFrame(frame);
    if(!w||!h||document.hidden||(signup&&compact.matches))return;
    const reduced=motion.matches;
    if(reduced&&!dirty)return;
    const diff=previous?now-previous:16;
    if(!dirty&&diff<(small?32:16))return;
    dirty=false;previous=now;
    const dt=Math.min(.15,diff*.001);
    if(!reduced)elapsed+=dt;
    const t=elapsed;
    if(!reduced&&frameCount++>3){
      slow=diff>110?slow+3:diff>50?slow+1:Math.max(0,slow-1);
      if(slow>=9&&quality>.58){quality*=.81;resize();slow=0}
    }
    const ease=reduced?1:1-Math.exp(-dt*8);
    if(reduced)mouse.set(0,0);
    else mouse.lerp(pointer,ease*.46);
    spin=mix(spin,angle,ease);
    const goal=chapters.length?position():0;
    // Large jumps (navigation links / scrollbar) skip unrelated flights.
    // With reduced motion, sample only the exact user-selected pose.
    // No camera inertia, ambient drift, or time-driven changes while resting.
    scroll=reduced||!touring||diff>110||Math.abs(goal-scroll)>.86?goal:mix(scroll,goal,1-Math.exp(-dt*9));
    if(Math.abs(goal-scroll)<.0002)scroll=goal;
    const leg=Math.floor(scroll);
    // The last gap contains two flights separated by a single page turn.
    // Hold the wide framing through the turn and the incoming flight.
    const finale=leg===chapters.length-2;
    const time=touring?(scroll-leg)*(finale?1.8:1):0;
    const phase=finale?Math.min(time,Math.max(.78,time-.8)):time;
    const flight=finale&&time>=.89?time-.8:time;
    const dive=smooth(.115,.27,flight)*(1-smooth(.565,.69,flight));
    const reveal=smooth(.075,.255,phase)*(1-smooth(.78,.96,phase));
    const fold=clamp((time-.684)/.19,0,1);
    if(touring){
      if(lastLeg!==leg){
        for(const ch of chapters)ch.style.removeProperty('opacity');
        lastLeg=leg;
      }
      chapters[leg].style.opacity=1-smooth(.055,.204,phase);
      if(chapters[leg+1])chapters[leg+1].style.opacity=smooth(.818,.964,phase);
    }
    if(touring&&scroll>.16&&!explorer?.open){
      flipping=false;
      const sceneIndex=+chapters[leg+Number(fold>=.5)].dataset.scene;
      showWorld((sceneIndex+firstWorld)%names.length,fold);
    }else if(flipping){
      page=reduced?1:Math.min(1,page+dt*1.04);
      showWorld(page<.5?current:target,smooth(0,1,page));
      if(page===1)flipping=false;
    }else if(touring)showWorld(firstWorld,0);
    if(label){
      const opacity=smooth(.225,.29,flight)*(1-smooth(.54,.61,flight));
      label.style.opacity=opacity;
      if(opacity&&label.textContent!==names[current])label.textContent=names[current];
      html.style.setProperty('--flight',reveal);
    }
    if(touring&&fold>0&&fold<1){
      const a=(+chapters[leg].dataset.scene+firstWorld)%names.length;
      const b=(+chapters[leg+1].dataset.scene+firstWorld)%names.length;
      for(let i=0;i<palette.length;i++)palette[i]=mix(palettes[a][i],palettes[b][i],fold);
    }else{
      for(let i=0;i<palette.length;i++)palette[i]=mix(palette[i],palettes[current][i],ease);
    }
    const [sunset,purple,jade,beam]=palette;
    const [x,pitch,yaw,span,focus]=cameraPose(touring?leg+phase:scroll);
    const portrait=compact.matches&&!signup,aspect=w/h;
    inspecting=mix(inspecting,explorer?.open?1:0,ease);
    zoomLevel=mix(zoomLevel,zoom,ease);
    orbitPitch=mix(orbitPitch,tilt,ease);
    const center=portrait?.5:mix(x,.5,inspecting);
    // A single full-height buffer on phones avoids allocating textures per
    // scroll tick as the view expands out from beneath the hero copy.
    const framed=portrait&&touring?(1-reveal)*(1-inspecting):0;
    const windowHeight=mix(1,Math.min(.6,1.21*aspect),framed);
    const vertical=portrait?1-.53*windowHeight:.5;
    const spanLimit=signup?19.85:18.15;
    const base=portrait?Math.max(11.12/aspect,9.6/windowHeight):Math.max(span,(spanLimit-(10.72-span)*.42)/aspect);
    const height=mix(base,Math.max(9.65,11.5/aspect),inspecting)/zoomLevel;
    camera.fov=mix(32,portrait?82:65,dive);
    const distance=height/(2*Math.tan(camera.fov*pi/360));
    const p=pitch+.024*mouse.y+orbitPitch;
    camera.position.set(0,focus+distance*Math.sin(p),distance*Math.cos(p));
    camera.lookAt(0,focus,0);
    camera.setViewOffset(w,h,(.5-center)*w,(.5-vertical)*h,w,h);
    book.position.y=.078+.051*Math.cos(t*.73);
    book.rotation.set(.012*Math.sin(t*.65),yaw+spin*(1-reveal)+mouse.x*.105+Math.sin(t*.21)*.053,.011*Math.cos(t*.52));
    model.move(t);move(t,h*scale,portrait,center);
    book.updateMatrixWorld();
    if(dive&&inspecting<1)fly(camera,book,current,flight,dive*(1-inspecting),focus);
    sky(t,center,aspect/windowHeight,mouse.x*.014,sunset,purple,jade,windowHeight);
    post.draw(t,book,sunset,jade,beam);
    if(!started){started=1;html.classList.add('live')}
  }
  let loop=requestAnimationFrame(frame);
}
if(!navigator.connection?.saveData){
  const start=()=>init().catch(err=>{layout(false);console.warn('Using the illustrated cover.',err.message)});
  if(signup&&compact.matches)compact.addEventListener('change',start,{once:true});
  else start();
}

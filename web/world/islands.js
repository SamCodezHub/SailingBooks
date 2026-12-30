import * as T from 'three';
import { random, mesh, sheet, height } from './book.js';
import { echoHall, skyPort, tideClock, dawnPassage } from './voyages.js';

const {sin,cos,PI}=Math, TAU=2*PI;
const shapes={
  brick:new T.BoxGeometry(),
  tower:new T.CylinderGeometry(1,1,1,14),
  cone:new T.ConeGeometry(1,1,12),
  roof:new T.ConeGeometry(1,1,4).rotateY(PI/4),
  pine:new T.ConeGeometry(1,1,7),
  rock:new T.DodecahedronGeometry(1,0),
  ring:new T.TorusGeometry(1,.036,6,56),
  disc:new T.CylinderGeometry(1,1,1,48).rotateX(PI/2),
  gore:new T.LatheGeometry([
    [.19,-1.22],[.24,-1.06],[.55,-.74],[.82,-.4],[.96,-.08],
    [1,.21],[.94,.5],[.77,.75],[.53,.92],[.26,1.01],[0,1.04]
  ].map(p=>new T.Vector2(...p)),4,0,TAU/16),
  sphere:new T.SphereGeometry(1,10,7)
};

// Group repeated parts by shape and surface, including tiny highlights.
// A forest, a skyline or a whole shelf can share a handful of draw calls.
class Batch {
  constructor(root,mat){
    this.root=root;this.mat=mat;this.pools=new Map();
  }
  add(shape,finish,color,x,y,z,w,h,d,ry=0,rx=0,rz=0){
    const key=shape+finish;
    if(!this.pools.has(key))this.pools.set(key,{shape,finish,items:[]});
    const item=new T.Object3D();
    item.position.set(x,y,z);item.rotation.set(rx,ry,rz,'YXZ');item.scale.set(w,h,d);
    item.updateMatrix();
    this.pools.get(key).items.push([item.matrix,new T.Color(color)]);
  }
  commit(){
    for(const {shape,finish,items} of this.pools.values()){
      const m=new T.InstancedMesh(shapes[shape],this.mat[finish],items.length);
      items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
      m.castShadow=finish!=='light'&&finish!=='blue';m.receiveShadow=m.castShadow;
      this.root.add(m);
    }
    this.pools.clear();
  }
}

function pennant(parent,x,y,z,size){
  const flag=sheet(parent,new T.MeshStandardMaterial({color:0xcc3931,side:T.DoubleSide}),9,2,(u,v)=>
    [u*size,y+size*((v-.5)*.55*(1-u)+.06*sin(u*8)),.12*size*sin(u*8)]);
  flag.position.set(x,0,z);
  flag.onBeforeRender=()=>{
    const time=parent.userData.wind||0;
    if(flag.userData.last===time)return;
    flag.userData.last=time;
    const {position,uv}=flag.geometry.attributes;
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i);
      position.setZ(i,size*.18*u*sin(8*u-time*4+x));
    }
    position.needsUpdate=true;
    flag.geometry.computeVertexNormals();
  };
}
function bridge(parent,b,stone,ax,bx,y,z){
  const span=bx-ax,n=3,dx=span/n;
  const arch=new T.Shape();
  arch.moveTo(0,0);arch.lineTo(0,y-.6);
  for(let i=0;i<n;i++){
    const x=dx*i;
    arch.lineTo(x+.07,y-.6);arch.lineTo(x+.07,.23);
    arch.bezierCurveTo(x+.07,-.03,x+dx-.07,-.03,x+dx-.07,.23);
    arch.lineTo(x+dx-.07,y-.6);
  }
  arch.lineTo(span,y-.6);arch.lineTo(span,0);arch.closePath();
  const m=mesh(parent,new T.ExtrudeGeometry(arch,{depth:.27,bevelEnabled:false,curveSegments:12}),stone,ax,y,z+.14);
  m.rotation.x=PI;m.castShadow=true;
  for(let j=0;j<=12;j++){
    const x=ax+span*j/12;
    b.add('brick','masonry',0x897976,x,y+.06,z+.12,.055,.16,.06);
    b.add('sphere','light',0xffdd93,x,y+.17,z+.12,.033,.043,.033);
  }
  b.add('brick','metal',0x9e703d,(ax+bx)/2,y+.12,z+.12,span,.025,.03);
}

function citadel(root,b,rand) {
  const add=b.add.bind(b);
  function tower(x,z,base,r,h,roof,flag=false){
    const y=base+h;
    const color=rand()>.4?0xc2a68a:0x948886;
    add('tower','masonry',color,x,base+h/2,z,r,h,r);
    for(const [dy,rr,t] of [[.06,1.09,.12],[-.13,1.13,.06],[0,1.22,.08],[-h*.52,1.035,.055]]){
      add('tower','masonry',0x766267,x,y+dy,z,r*rr,t,r*rr);
    }
    for(let j=0;j<4;j++){
      const rr=r*(1.42-.31*j);
      add('cone','metal',j%2?0x294261:0x23466a,x,y+roof*(.26+.166*j),z,rr,roof*(.52-.025*j),rr);
      add('tower','metal',0xd2a05a,x,y+roof*.178*j,z,rr,.022,rr);
    }
    add('cone','metal',0xfcd078,x,y+roof*1.06,z,.036,.46,.036);
    add('sphere','light',0xffce89,x,y+roof*1.05+.22,z,.028,.035,.028);
    if(flag)pennant(root,x,y+roof*1.05+.13,z,.52);
    for(let k=.25;k<h-.06;k+=.39)for(let i=0;i<9;i++){
      const a=i*TAU/9;
      add('brick',rand()>.32?'light':'masonry',rand()>.18?0xffb579:0x684227,
        x+sin(a)*r*.99,y-k,z+cos(a)*r*.99,r*.24,.16,.04,a);
    }
  }
  function hall(x,z,y,w,h,d){
    add('brick','masonry',0xbc9f81,x,y+h/2,z,w,h,d);
    add('roof','metal',0x263d55,x,y+h+.4,z,w*.84,.84,d*.88);
    for(let k=.21;k<h;k+=.31){
      for(let i=-w/2+.11;i<w/2;i+=.19){
        add('brick',rand()>.23?'light':'masonry',0xffbb6a,x+i,y+h-k,z+d/2+.01,.073,.16,.03);
      }
      add('brick','metal',0x71625d,x,y+h-k-.12,z,w+.07,.042,d+.08);
    }
  }
  hall(.64,-.73,1.43,1.23,1.99,.86);
  hall(.91,.06,1.4,1.65,1.03,.59);
  tower(.74,-.94,1.52,.36,2.34,1.34,true);
  tower(1.38,-.44,1.41,.28,1.81,1.08);
  tower(.19,-.69,1.5,.238,1.72,1.15,true);
  tower(.66,-.085,1.55,.24,1.48,.98);
  tower(1.76,.15,1.4,.23,1.1,.74,true);
  tower(.135,.285,1.36,.21,1.26,.68);
  tower(1.19,.33,1.27,.18,1.17,.61);
  tower(1.93,-.87,1.32,.17,1.18,.83);
  tower(-.33,-1.22,1.26,.18,1.18,.89);
  tower(-2.38,-.73,1.21,.199,.97,.65,true);
  tower(-1.96,-.61,1.21,.156,.71,.58);
  bridge(root,b,new T.MeshStandardMaterial({color:0x89736a,side:T.DoubleSide}),-1.83,.52,1.47,.52);
}
function beacon(root,b){
  const add=b.add.bind(b);
  const x=-1.28,z=-.42;
  for(let i=0;i<6;i++){
    const r=.46-.035*i;
    add('tower','masonry',i%2?0xb33729:0xf4deba,x,1.83+i*.401,z,r,.405,r);
    add('brick','light',0xffce8e,x,1.85+.401*i,z+r,.089,.14,.035);
  }
  add('tower','metal',0x263746,x,4.07,z,.53,.15,.53);
  add('tower','light',0xffeead,x,4.39,z,.26,.52,.26);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    add('brick','metal',0x483029,x+.33*sin(a),4.39,z+.33*cos(a),.032,.57,.035);
    add('brick','metal',0x483029,x+.5*sin(a),4.19,z+.5*cos(a),.03,.27,.03);
    add('brick','metal',0x483029,x+.49*sin(a),4.32,z+.49*cos(a),.27,.031,.025,a);
  }
  add('cone','metal',0x922e23,x,4.87,z,.49,.51,.49);
  add('cone','metal',0xdf9d35,x,5.23,z,.035,.43,.035);
  pennant(root,x,5.34,z,.59);
  const orb=mesh(root,new T.SphereGeometry(.17,14,10),new T.MeshBasicMaterial({color:new T.Color(11,6,2)}),x,4.4,z+.24);
  orb.add(new T.PointLight(0xff993e,6,6));
  return t=>{orb.position.x=x+.22*cos(t);orb.position.z=z+.24*sin(t)};
}

function archive(root,b,rand) {
  const add=b.add.bind(b);
  const leather=[0x772f30,0x28706d,0xaa6845,0x935535,0x213c65,0x492c54,0x87412a];
  // Tall curved bookshelves form an open observatory.
  for(let i=-6;i<=6;i++){
    const a=i*.236, r=2.98;
    const h=2+Math.floor((6-Math.abs(i))*.5)*.62;
    const place=(shape,mat,col,u,v,y,w,H,d)=>add(shape,mat,col,sin(a)*r+u*cos(a)+v*sin(a),y+.86,1.08-cos(a)*r+u*sin(a)-v*cos(a),w,H,d,-a);
    place('brick','masonry',0x482722,0,.13,h/2,.72,h,.18);
    for(let k=0;k<h-.23;k+=.31){
      place('brick','metal',0xbc8841,0,0,k,.71,.061,.35);
      for(let j=0;j<8;j++){
        const tall=.15+.14*rand(),u=-.3+j*.083;
        place('brick','masonry',leather[Math.floor(rand()*leather.length)],u,-.066,k+.03+tall/2,.076,tall,.165);
        place('brick',rand()<.08?'light':'metal',0xedc269,u,-.151,k+tall-.012,.068,.014,.019);
      }
    }
    place('brick','metal',0xd69336,.344,0,h/2,.065,h,.36);
    place('brick','metal',0xe4a252,0,0,h,.77,.11,.41);
    place('sphere','light',0xffcb8c,.344,0,h+.09,.052,.067,.052);
  }
  const orbit=new T.Group();root.add(orbit);orbit.position.set(0,3.16,.45);
  for(let i=0;i<4;i++){
    const ring=mesh(orbit,new T.TorusGeometry(.92+i*.14,.018,6,88),i===2?root.userData.mat.light:root.userData.mat.gold);
    ring.rotation.x=.43+i*1.15;ring.rotation.y=i*.66;
    mesh(ring,new T.SphereGeometry(.095,12,10),root.userData.mat.gold,.92+i*.14,0,0);
  }
  const heart=mesh(orbit,new T.IcosahedronGeometry(.43,2),root.userData.mat.light);
  heart.add(new T.PointLight(0xff9127,9,6));
  return t=>{orbit.rotation.y=t*.39;orbit.rotation.z=t*.15;orbit.position.y=3.04+.19*sin(t)};
}

function stream(root,mat){
  const path=new T.CatmullRomCurve3([
    [-.55,.88,-2],[-.9,.98,-.64],[-.82,.98,.31],[-.52,1,1.14],[-.84,1.04,1.88],[-.68,.937,2.57],[-.67,.86,2.72],[-.65,.39,2.83],[-.68,-.25,2.94]
  ].map(p=>new T.Vector3(...p)));
  const water=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time:{value:0}},
    vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform float time;
    void main(){
      float x=coord.x, y=coord.y+time*.17;
      float f=sin(45.*x+sin(y*20.)*.8+y*14.)*.5+sin(x*129.+sin(y*49.)+y*14.)*.5;
      float foam=smoothstep(.36,.505,abs(x-.5))*.48+.57*pow(abs(f),4.)+(1.-smoothstep(.0,.13,coord.y));
      gl_FragColor=vec4(mix(vec3(.011,.17,.315),vec3(.35,1.14,1.49),foam),1.);
    }`});
  sheet(root,water,16,76,(u,v)=>{
    const p=path.getPoint(v);
    return [p.x+(u-.5)*(.32+.33*v+.09*sin(v*23)),p.y+.026*sin(PI*u),p.z+.025*sin(u*18)];
  });
  const mist=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xbffaff}),62);
  root.add(mist);
  const droplet=new T.Object3D();
  return t=>{
    water.uniforms.time.value=t;
    for(let i=0;i<62;i++){
      const s=(i*.618+t*1.44)%1;
      droplet.position.set(-.68+.345*sin(i*7)+s*.16*cos(i),-.19+.64*s*(1-s),2.92+.28*s*sin(i*3.2));
      droplet.scale.setScalar(.029*(1-s));
      droplet.updateMatrix();
      mist.setMatrixAt(i,droplet.matrix);
    }
    mist.instanceMatrix.needsUpdate=true;
  };
}
export function island(world,mat,choice){
  const root=new T.Group();world.add(root);root.userData.mat=mat;
  const b=new Batch(root,mat),rand=random(412+choice*7),moves=[];
  const add=b.add.bind(b);
  function pine(x,y,z,h){
    const c=choice===2?0x533650:rand()>.5?0x125054:0x0f3838;
    add('tower','masonry',0x482322,x,y+h*.3,z,h*.022,h*.68,h*.022);
    for(let i=0;i<4;i++){
      const w=h*(.218-i*.032);
      add('pine','masonry',c,x,y+h*(.31+.18*i),z,w,h*.395,w,rand()*2,rand()*.06);
    }
  }
  function house(x,y,z,s){
    const a=rand()*.8-.4;
    add('brick','masonry',0xc89364,x,y+.15*s,z,.43*s,.31*s,.36*s,a);
    add('roof','metal',rand()>.4?0x983422:0x274253,x,y+.46*s,z,.43*s,.34*s,.39*s,a);
    for(let i=-1;i<2;i++){
      add('brick','light',0xffcf72,x+(.126*i*cos(a)+.18*sin(a))*s,y+.147*s,z+(.184*cos(a)-.126*i*sin(a))*s,.066*s,.107*s,.025,a);
    }
    add('brick','masonry',0x665049,x+.12*s,y+.48*s,z-.08*s,.065*s,.25*s,.062*s);
  }
  function hill(cx,cz,w,d,rise,n){
    for(let i=0;i<n;i++){
      const a=rand()*TAU,l=Math.sqrt(rand()),x=cx+cos(a)*w*l,z=cz+sin(a)*d*l;
      if(choice===0&&Math.abs(x+.72)<.51&&z>-.8)continue;
      const y=height(Math.abs(x)/4.1);
      const h=.12+rise*(1-l*l)+.17*rand(),rad=.174+rand()*.19;
      add('rock','masonry',rand()>.3?0x445055:0x5a6062,x,y-.095,z,rad,h+.05,rad*.81,a,rand()*.36);
      add('rock','masonry',choice===2?0x593c60:rand()>.5?0x386555:0x387062,x,y+h*.83-.095,z,rad*.93,.12,rad*.82,a);
      if(rand()<.49&&l>.55)pine(x,y+h*.78-.06,z,.24+rand()*.84);
      if(rand()>.68)add('sphere','light',0xffb64d,x,y+h+.06,z,.023,.032,.023);
    }
  }
  if(choice===0){
    hill(1.08,-.45,1.95,1.64,1.01,202);
    hill(-2.16,-.38,1.07,1.46,.55,104);
    hill(2.84,-.71,.68,1.14,.3,47);
    for(let i=0;i<14;i++){
      const x=1.48+rand()*1.6;
      house(x,1.39-(x-1.5)*.3,.14+rand()*.82,.6+rand()*.45);
    }
    for(let i=0;i<8;i++)house(-1.95-rand()*.85,1.15,.28+rand()*.78,.66);
    citadel(root,b,rand);moves.push(stream(root,mat));
  }else if(choice===1){
    hill(-1.39,-.5,1.75,1.92,1.37,235);
    hill(2.18,-.9,1.32,1.17,.57,134);
    for(let i=0;i<18;i++)house(.91+rand()*2.2,1.11+rand()*.27,-.77+rand()*1.06,.73+rand()*.45);
    moves.push(beacon(root,b));
    for(let i=0;i<5;i++){
      const boat=ship(root,mat,i%2===1);
      boat.position.set(.02+i*.54,.95,.9+.36*sin(i*3.6));boat.scale.setScalar(.28+rand()*.35);
      boat.rotation.y=.52-i*.31;
    }
  }else if(choice===2){
    moves.push(archive(root,b,rand));
    for(let i=0;i<55;i++)pine((rand()>.5?1:-1)*(2.33+rand()*.93),.76,rand()*1.9-.82,.36+rand()*.9);
    for(let i=0;i<17;i++){
      const x=i%2?1:-1;
      add('brick','masonry',i%3?0x813542:0x204157,1.4*x,.96+i*.053,1.33,.57,.085,.59,rand());
    }
    for(let i=0;i<8;i++){
      const y=.71+i*.096;
      add('tower','metal',0xbe793e,0,y,.48,1.25-i*.083,.08,1.25-i*.083);
    }
  }else{
    const build=[echoHall,skyPort,tideClock,dawnPassage][choice-3];
    // Moving assemblies keep their own instance matrices in local space.
    function assembly(x,y,z,buildParts){
      const group=new T.Group();root.add(group);group.position.set(x,y,z);
      const parts=new Batch(group,mat);
      buildParts(parts.add.bind(parts),group);
      parts.commit();
      return group;
    }
    moves.push(build({root,mat,add,rand,assembly,hill,house,pine,pennant}));
  }
  for(let i=0;i<92;i++){
    const side=rand()>.5?1:-1;
    const x=side*(2.29+rand()*1.37),z=-1.99+rand()*.65;
    pine(x,height(Math.abs(x)/4.1)-.04,z,.4+rand()*1.77);
  }
  b.commit();
  return {root,move:t=>{root.userData.wind=t;moves.forEach(fn=>fn(t))}};
}

export function ship(parent,mat,red=false){
  const group=new T.Group();parent.add(group);
  const b=new Batch(group,mat),add=b.add.bind(b);
  const sail=red?mat.cloth:mat.sail;
  for(let i=0;i<5;i++){
    add('rock','masonry',0x381821,0,.064*i,0,.72+.049*i,.098,.23+.017*i);
    if(i%2) add('rock','metal',0xd7a049,0,.064*i+.043,0,.72+.052*i,.062,.24+.018*i);
  }
  for(let i=-3;i<=3;i++)add('brick','light',0xffbf63,i*.154,.18,.266-.018*i*i,.044,.052,.058);
  for(const [x,h,w] of [[.1,1.94,.73],[-.46,1.45,.48]]){
    add('tower','metal',0x885532,x,h*.5,0,.024,h,.024);
    pennant(group,x,h-.065,0,.36);
    sheet(group,sail,12,18,(u,v)=>[x+.04+u*(1-v)*w,x===.1?.4+v*(h-.57)+u*.09:.39+v*(h-.57)+u*.07,.22*sin(PI*u)*(1-v)+.06*sin(PI*v)]);
  }
  sheet(group,sail,12,18,(u,v)=>[.065-u*(1-v)*.87,.84+.88*v+.23*u*(1-v),.1+.18*sin(PI*u)*(1-v)]);
  b.commit();return group;
}

export function dust(parent,small){
  const rand=random(19),points=[],values=[];
  for(let i=0;i<(small?350:840);i++){
    const a=rand()*TAU,r=1+rand()*4;
    points.push(cos(a)*r,rand()**2*4.6+.27,sin(a)*r*.74);
    values.push(rand(),rand());
  }
  // A comet's trail winds around the book. Sample more densely near its head.
  const trail=small?270:620;
  for(let i=0;i<trail;i++){
    const a=i/trail;
    points.push(rand()-.5,rand()-.5,rand()-.5);
    values.push(2+a*a,rand());
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('seed',new T.Float32BufferAttribute(values,2));
  const glow=new T.ShaderMaterial({uniforms:{time:{value:0},size:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 seed;uniform float time,size;varying float power;
    void main(){
      float a=time*.26+seed.x*46.;
      vec3 p=position+vec3(sin(a),cos(a*2.),cos(a))*.29;
      power=pow(.5+.5*cos(seed.y*52.+time*(1.1+seed.x)),2.);
      if(seed.x>=2.){
        float age=seed.x-2.;
        float phase=time*.45-age*1.85+3.9;
        float y=2.65+1.12*cos(phase-.21)-.87*sin(phase);
        p=vec3(4.08*cos(phase),y,3.22*sin(phase))+position*(.02+age*.68);
        power=(1.-age)*(.29+.58*seed.y);
      }
      vec4 q=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*q;
      gl_PointSize=clamp(size*(1.+seed.y*7.)/(-q.z),1.,16.);
    }`,
    fragmentShader:`varying float power;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(4.,1.65,.31,power*max(0.,1.-r*r)*exp(-5.*r*r));
    }`});
  parent.add(new T.Points(geo,glow));
  return (t,h)=>{glow.uniforms.time.value=t;glow.uniforms.size.value=h*.017};
}

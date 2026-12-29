import * as T from 'three';

export function random(seed) {
  return () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296);
}

export function mesh(parent, geometry, material, x=0, y=0, z=0) {
  const m = new T.Mesh(geometry,material);
  m.position.set(x,y,z);
  parent.add(m);
  return m;
}

function texture(w,h,draw) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);
  map.wrapT=map.wrapS=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

// The same height field drives microrelief and roughness, so differently
// sized pieces retain the same material response when the camera moves.
export function materials(){
  const rand=random(894);
  const grain=texture(256,256,(c,w,h)=>{
    const image=c.createImageData(w,h);
    for(let i=0;i<w*h*4;i+=4){
      const v=100+rand()*150;
      image.data.set([v,v,v,255],i);
    }
    c.putImageData(image,0,0);
  });
  function surface(color,roughness,metalness,bumpScale,map){
    return new T.MeshStandardMaterial({color,roughness,metalness,roughnessMap:grain,
      bumpMap:grain,bumpScale,map:map||null,side:T.DoubleSide});
  }
  const paper=texture(1024,1024,(c,w,h)=>{
    const shade=c.createLinearGradient(0,0,w,0);
    for(const [p,color] of [[0,'#674329'],[.08,'#c89e62'],[.28,'#ffe6b2'],[.87,'#f5cf94'],[1,'#d49249']])shade.addColorStop(p,color);
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    for(let i=0;i<38000;i++){
      c.fillStyle=rand()<.5?'#784b2128':'#fffcdf40';
      c.fillRect(rand()*w,rand()*h,rand()*4,1+rand()*3);
    }
    c.strokeStyle='#805432';c.lineWidth=3;
    c.strokeRect(45,38,925,950);c.strokeRect(52,46,910,934);
    c.lineWidth=1.5;
    for (const x of [94,918]) for(const y of [96,930]){
      c.beginPath();c.arc(x,y,31,0,Math.PI*2);c.stroke();
      for(let i=0;i<8;i++){
        c.save();c.translate(x,y);c.rotate(i*Math.PI/4);c.beginPath();
        c.moveTo(0,0);c.lineTo(6,9);c.lineTo(0,i%2?26:43);c.closePath();c.stroke();c.restore();
      }
    }
    c.fillStyle='#785432';c.textAlign='center';c.font='italic 42px Georgia,serif';
    c.fillText('The Book of Tides',512,126);
    for(let k=0;k<2;k++)for(let i=0;i<54;i++){
      let x=120+410*k;
      const end=x+365*(i%11===10?.56:1);
      const y=165+14*i;
      c.fillStyle='rgba(75,45,21,'+(.45+rand()*.24)+')';
      while(x<end-12){
        const len=8+rand()*35;
        for(let a=0;a<len;a+=3)c.fillRect(x+a,y-rand()*2,2,3+rand()*5);
        x+=len+6;
      }
    }
    c.font='24px Georgia'; c.fillText('✦',510,953);
  });
  const edges=texture(512,52,(c,w,h)=>{
    for(let y=0;y<h;y++){
      c.fillStyle='hsl('+(32+rand()*8)+' 61% '+(38+rand()*42)+'%)';c.fillRect(0,y,w,1);
      c.fillStyle='#ffecb366';c.fillRect(rand()*w,y,rand()*w*.5,1);
    }
  });
  paper.colorSpace=edges.colorSpace=T.SRGBColorSpace;
  const sail=surface(0xffe6ae,.9,.04,.012);
  sail.emissive.setHex(0x805634);
  return {
    paper:surface(0xfadfc2,.94,.03,.025,paper),
    edge:surface(0xffe5ad,.84,.13,.012,edges),
    leather:surface(0x58232b,.76,.12,.06),
    gold:surface(0xffba55,.42,.58,.014),
    cloth:surface(0xd72b31,.86,.03,.032),
    sail,
    masonry:surface(0xffffff,.94,.05,.058),
    metal:surface(0xffffff,.48,.42,.021),
    light:new T.MeshBasicMaterial({color:new T.Color(3.75,1.39,.34),side:T.DoubleSide}),
    blue:new T.MeshBasicMaterial({color:new T.Color(.2,1.1,1.75),side:T.DoubleSide})
  };
}

// A parametric sheet with a consistent UV grid. The fore-edge, head and tail
// are surfaces in their own right, following the bend of each page block.
export function sheet(parent,mat,U,V,fn,flip=false){
  const pos=[],uv=[],indices=[];
  for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
    const u=i/U,v=j/V;
    pos.push(...fn(u,v)); uv.push(flip?1-u:u,1-v);
    const a=j*(U+1)+i,b=a+U+1;
    if(i<U&&j<V) indices.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices); g.computeVertexNormals();
  const m=mesh(parent,g,mat);m.receiveShadow=true;return m;
}
export const height=u=>.51+.58*(1-Math.exp(-6*u))-.46*u+.115*u**9;
export function makeBook(parent,mat){
  const PI=Math.PI;
  for (const side of [-1,1]){
    function page(u,v,lift=0){
      return [side*4.1*u,height(u)+lift,(v-.5)*5.15];
    }
    sheet(parent,mat.paper,66,2,(u,v)=>page(u,v),side<0);
    for(let i=0;i<6;i++){
      const dy=.018*i+.028;
      const surface=(u,v)=>[side*(4.12+.02*i)*u,height(u)-dy-.045*i*u**5,(v-.5)*(5.16+i*.009)];
      sheet(parent,mat.paper,52,1,surface,side<0);
    }
    const bottom=(u,v)=>[side*4.22*u,.155+.06*Math.sin(u*PI),(v-.5)*5.2];
    const edge=(u,v,t)=>[side*(4.22-.08*t)*u,T.MathUtils.lerp(bottom(u,v)[1],height(u)-.054-.175*u**5,t),(v-.5)*(5.21-.045*t)];
    sheet(parent,mat.edge,2,1,(v,t)=>edge(1,v,t));
    for(const v of [0,1]) sheet(parent,mat.edge,64,1,(u,t)=>edge(u,v,t));
    for(const [offset,thick,material] of [[.068,.14,mat.leather],[.12,.024,mat.gold],[.166,.02,mat.gold]]){
      sheet(parent,material,36,1,(u,v)=>[side*4.36*u,offset+.042*Math.sin(u*PI),5.48*(v-.5)]);
      for(const end of [-1,1])sheet(parent,material,32,1,(u,t)=>[side*4.36*u,offset-thick*t+.042*Math.sin(u*PI),end*(2.74+(material===mat.gold?.008:0))]);
      sheet(parent,material,1,1,(v,t)=>[side*(material===mat.gold?4.37:4.36),offset-thick*t,5.48*(v-.5)]);
    }
    for(let i=0;i<3;i++){
      const x=side*(4.28-i*.08);
      mesh(parent,new T.BoxGeometry(.035,.145,.025),mat.gold,x,.058,2.754);
    }
  }
  const spine=mesh(parent,new T.CylinderGeometry(.32,.32,5.53,28),mat.leather,0,.085,0);
  spine.rotation.x=PI/2;spine.scale.z=.7;
  for(const z of [-2.74,2.74,2.8]){
    const rim=mesh(parent,new T.TorusGeometry(.3,.022,6,36),mat.gold,0,.087,z);
    rim.scale.y=.72;
  }
  const ribbon=new T.CatmullRomCurve3([[1.87,.78,2.15],[1.98,.75,2.62],[2.05,.63,2.78],[2.15,.23,2.93],[2.28,-.065,3.21]].map(x=>new T.Vector3(...x)));
  sheet(parent,mat.cloth,4,24,(u,v)=>{
    const p=ribbon.getPoint(v*(1-.075*(1-Math.abs(2*u-1))*v**3));
    return [p.x+.31*(u-.5),p.y,p.z-.07*u];
  });
  // Curled, two-sided leaf used for changing worlds.
  const leaf=sheet(parent,mat.paper,56,22,(u,v)=>[u,0,v]);
  leaf.frustumCulled=false;
  return function turn(t){
    leaf.visible=t>0&&t<1;
    if(!leaf.visible)return;
    const g=leaf.geometry, pos=g.attributes.position, uv=g.attributes.uv;
    const arc=Math.sin(t*PI);
    for(let i=0;i<pos.count;i++){
      const u=uv.getX(i), v=1-uv.getY(i);
      const a=t*PI+arc*((1-u)*.62+v*.26-.3);
      const bend=height(u)-height(0);
      pos.setXYZ(i,4.15*u*Math.cos(a),.54+4.15*u*Math.sin(a)+bend*(1-arc),5.15*(v-.5)+.23*arc*u);
    }
    pos.needsUpdate=true;g.computeVertexNormals();
  };
}

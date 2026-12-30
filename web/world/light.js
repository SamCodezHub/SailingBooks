import * as T from 'three';
import { Reflector } from './Reflector.js';

const quadVertex=`
varying vec2 coord;
void main(){coord=uv;gl_Position=vec4(position.xy,1.,1.);}`;
const noise=`
float hash(vec2 x){
  vec3 p=fract(vec3(x.xyx)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
  vec2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
}
`;

export async function atmosphere(scene,camera,small) {
  const skyMap=await new T.TextureLoader().loadAsync('/world/night.webp');
  skyMap.colorSpace=T.SRGBColorSpace;
  const shared={frameHeight:{value:1},time:{value:0},aspect:{value:1},moon:{value:new T.Vector2()},sunset:{value:0},violet:{value:0},jade:{value:0}};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{...shared,skyMap:{value:skyMap},mirror:{value:false},drift:{value:0}},
    depthWrite:false,depthTest:false,
    vertexShader:quadVertex,
    fragmentShader:`
    uniform sampler2D skyMap;
    uniform float aspect,time,sunset,violet,jade,drift,frameHeight;
    uniform vec2 moon;
    uniform bool mirror;
    varying vec2 coord;
    ${noise}
    void main(){
      vec2 p=coord;
      if(mirror) p=vec2(1.-p.x,1.-p.y);
      p.y/=frameHeight;
      float s=max(1.,aspect/2.18);
      vec2 uv=vec2(.5+(p.x-.5)*min(.99,aspect/1.65)+drift, (p.y-.48)*1.68/s+.008);
      uv.x=clamp(uv.x,.002,.998);
      vec3 sky=texture2D(skyMap,uv).rgb;
      float d=length((p-moon)*vec2(aspect,1.));
      vec2 q=(p-moon)*vec2(aspect,1.)/.081;
      vec2 stars=p*vec2(aspect,1.)*42.;
      float sparkle=hash(floor(stars));
      float st=smoothstep(.93,.995,sparkle)*exp(-length(fract(stars)-.5)*38.);
      sky+=st*(1.+.85*sin(time*1.3+sparkle*128.))*vec3(1.1,1.35,1.8);
      sky*=vec3(.82,.88,1.02);
      sky=mix(sky,sky.bgr*vec3(1.4,.65,1.1)+vec3(.09,.032,.025)*(1.-smoothstep(.43,.98,p.y)),sunset);
      sky=mix(sky,vec3(sky.b*.66,sky.g*.61,sky.b*1.48),violet);
      sky=mix(sky,vec3(sky.r*.68,sky.b*1.12,sky.b*.92),jade);
      vec3 glow=mix(vec3(1.,.78,.49),vec3(1.,.35,.08),sunset);
      sky+=glow*(.23*exp(-d*7.)+.48*exp(-abs(d-.08)*39.));
      float r=length(q);
      float crater=noise(q*6.)*.42+noise(q*14.)*.31+noise(q*39.)*.27;
      vec3 lunar=vec3(1.65,1.31,.79)*(.65+.45*crater+.12*sqrt(max(0.,1.-r*r)));
      sky=mix(sky,lunar,1.-smoothstep(.988,1.008,r));
      vec3 haze=mix(vec3(.019,.093,.172),vec3(.24,.066,.041),sunset);
      sky=mix(haze,sky,smoothstep(.479,.535,p.y));
      gl_FragColor=vec4(sky,1.);
    }`
  }));
  sky.renderOrder=-1000;sky.frustumCulled=false;
  sky.onBeforeRender=(r,s,cam)=>{sky.material.uniforms.mirror.value=cam!==camera};
  scene.add(sky);

  // The mirror pass uses the real scene and a camera reflected in the
  // sea plane. Only the sampling coordinates ripple, never the horizon.
  const sea=new Reflector(new T.PlaneGeometry(110,65),{
    textureWidth:small?384:832,textureHeight:small?384:512,multisample:0,clipBias:.001,
    shader:{
      uniforms:{tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null}},
      vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 mirrorCoord;
      varying vec3 pos;
      varying vec4 clip;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        mirrorCoord=textureMatrix*vec4(position,1.);
        clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip;
      }`,
      fragmentShader:`
      uniform sampler2D tDiffuse;
      uniform float time,aspect,sunset,violet,jade,frameHeight;
      uniform vec2 moon;
      varying vec4 mirrorCoord;
      varying vec4 clip;
      varying vec3 pos;
      ${noise}
      void main(){
        vec2 uv=.5+.5*clip.xy/clip.w;
        uv.y/=frameHeight;
        if(uv.y>.48) discard;
        vec2 p=pos.xz*vec2(1.45,8.7);
        float t=time*.58;
        float wave=noise(p*.71+vec2(t*.46,t))*.57+noise(p*1.8-vec2(t*.65,t*1.33))*.3+noise(p*5.1+t)*.13;
        float n=noise(p*vec2(1.3,5.)+vec2(0.,t));
        float swell=sin(length(pos.xz-vec2(-.21,3.))*16.-time*3.)*exp(-length(pos.xz-vec2(-.21,3.))*1.7);
        vec2 offset=vec2(.019*(n-.5),.127*(wave-.5)+.01*swell);
        vec2 map=mirrorCoord.xy/mirrorCoord.w;
        vec3 reflection=texture2D(tDiffuse,map+offset).rgb;
        float hit=abs((uv.x-moon.x)*aspect+.23*(wave-.5));
        float light=exp(-hit*7.)*smoothstep(.61,.81,wave+n*.085);
        vec3 tint=mix(vec3(.011,.12,.185),vec3(.32,.082,.04),sunset);
        tint=mix(tint,vec3(.114,.045,.21),violet);
        tint=mix(tint,vec3(.01,.24,.2),jade);
        vec3 sea=reflection*vec3(.31,.43,.53)*(.44+.44*wave);
        sea+=tint*(.06+.28*wave+smoothstep(.54,.86,wave)*.7+max(swell,0.));
        sea+=vec3(1.,.8,.51)*light*1.85;
        sea+=tint*pow(max(0.,1.-abs(wave-.75)),41.)*.45;
        sea*=.37+smoothstep(.05,.48,uv.y)*.73;
        float fog=smoothstep(.41,.48,uv.y);
        gl_FragColor=vec4(mix(sea,mix(vec3(.019,.093,.172),vec3(.24,.066,.041),sunset),fog),1.);
      }`
    }
  });
  Object.assign(sea.material.uniforms,shared);
  sea.rotation.x=-Math.PI/2;sea.position.set(0,-.15,0);
  scene.add(sea);
  return (t,center,aspect,pan,warm,purple,jade,frameHeight)=>{
    shared.frameHeight.value=frameHeight;
    shared.time.value=t;shared.aspect.value=aspect;
    shared.moon.value.set(center+(Math.tanh(11*(center-.5))*.22-.215*Math.min(1,(1-frameHeight)*2.5))/aspect+pan,.718);
    shared.sunset.value=warm;shared.violet.value=purple;
    shared.jade.value=jade;
    sky.material.uniforms.drift.value=-pan+.016*Math.sin(t*.064);
  };
}

const volume=`
uniform sampler2D image,depthMap;
uniform mat4 inverseProjection,worldMatrix;
uniform vec3 eye,source,axis;
uniform float time,lamp;
varying vec2 coord;
${noise}
// Integrate scattered radiance only through the visible part of each ray.
// Dust varies across the light frustum; the lighthouse has its own narrow cone.
void main(){
  vec4 view=inverseProjection*vec4(coord*2.-1.,texture2D(depthMap,coord).r*2.-1.,1.);
  vec3 toSurface=(worldMatrix*vec4(view.xyz/view.w,0.)).xyz;
  float extent=min(25.,length(toSurface));
  vec3 ray=normalize(toSurface);
  float stepSize=extent/22.;
  float start=hash(gl_FragCoord.xy);
  float moon=0.,beam=0.;
  for(int i=0;i<22;i++){
    vec3 p=eye+ray*((float(i)+start)*stepSize);
    vec3 v=p-vec3(4.6,7.,-3.);
    float f=dot(v,vec3(-.53,-.73,.43));
    vec2 uv=(p.xz-vec2(4.6,-3.))/max(.3,-v.y);
    float falloff=1.-smoothstep(.12,.9,length(uv-vec2(-.7,.58)));
    float shaft=pow(noise(uv*vec2(12.,5.)+vec2(time*.038,0.)),3.);
    moon+=falloff*(.096+shaft)*smoothstep(0.,1.,f)*(1.-smoothstep(5.,12.,f));
    if(lamp>.001){
      vec3 q=p-source;
      float z=dot(q,axis);
      float r=length(q-axis*z)/(.025+max(0.,z)*.16);
      beam+=exp(-r*r*1.4)*smoothstep(0.,.26,z)*(1.-smoothstep(1.,7.,z));
    }
  }
  vec3 scatter=stepSize*(moon*vec3(.05,.093,.118)+beam*lamp*vec3(1.,.53,.15)*.43);
  vec3 rgb=texture2D(image,coord).rgb;
  float bright=max(max(rgb.r,rgb.g),rgb.b);
  gl_FragColor=vec4(rgb*smoothstep(.745,2.2,bright)*.69+scatter,1.);
}`;
const blur=`
varying vec2 coord;
uniform sampler2D image;
uniform vec2 stepSize;
void main(){
  vec3 sum=texture2D(image,coord).rgb*.227027;
  vec2 a=stepSize*1.3846154,b=stepSize*3.2307692;
  sum+=(texture2D(image,coord+a).rgb+texture2D(image,coord-a).rgb)*.3162162;
  sum+=(texture2D(image,coord+b).rgb+texture2D(image,coord-b).rgb)*.0702703;
  gl_FragColor=vec4(sum,1.);
}`;
const grade=`
uniform sampler2D image,nearGlow,farGlow;
uniform float warmth,jade;
varying vec2 coord;
${noise}
void main(){
  vec3 c=texture2D(image,coord).rgb+
    texture2D(nearGlow,coord).rgb*.72+texture2D(farGlow,coord).rgb*.56;
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,1.105);
  c*=mix(vec3(.87,1.,1.1),vec3(1.08,1.,.87),smoothstep(.04,.55,l));
  c*=mix(vec3(1.),vec3(1.1,.93,.91),warmth);
  c*=mix(vec3(1.),vec3(.93,1.08,1.02),jade);
  c+=vec3(.002,.005,.012);
  c*=1.-.78*dot(coord-.5,coord-.5);
  c=max(c,vec3(0.));
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)*.014;
}`;

export function film(renderer,scene,camera,small){
  const make=(depth=false)=>new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:depth,
    depthTexture:depth?new T.DepthTexture(2,2):null,samples:depth&&!small&&renderer.capabilities.maxSamples>=4?4:0});
  const main=make(true),a=make(),b=make(),c=make(),d=make();
  const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2));
  quad.frustumCulled=false;screen.add(quad);
  function pass(fragmentShader,values){
    const uniforms={};
    for(const k in values)uniforms[k]={value:values[k]};
    return new T.ShaderMaterial({vertexShader:quadVertex,fragmentShader,uniforms,depthWrite:false,depthTest:false});
  }
  const extract=pass(volume,{image:main.texture,depthMap:main.depthTexture,
    inverseProjection:camera.projectionMatrixInverse,worldMatrix:camera.matrixWorld,eye:camera.position,
    source:new T.Vector3(),axis:new T.Vector3(),time:0,lamp:0});
  const gaussian=pass(blur,{image:null,stepSize:new T.Vector2()});
  const output=pass(grade,{image:main.texture,nearGlow:a.texture,farGlow:c.texture,warmth:0,jade:0});
  function run(material,target){
    quad.material=material;
    renderer.setRenderTarget(target);
    renderer.render(screen,ortho);
  }
  function spread(src,dest,x,y){
    gaussian.uniforms.image.value=src.texture;
    gaussian.uniforms.stepSize.value.set(x/dest.width,y/dest.height);
    run(gaussian,dest);
  }
  return {
    resize(w,h){
      main.setSize(w,h);
      for(const target of [a,b])target.setSize(Math.ceil(w/3),Math.ceil(h/3));
      for(const target of [c,d])target.setSize(Math.ceil(w/10),Math.ceil(h/10));
    },
    draw(t,world,warmth,jade,beam){
      const u=extract.uniforms;
      u.time.value=t;u.lamp.value=beam;
      u.source.value.set(-1.28,4.4,-.42).applyMatrix4(world.matrixWorld);
      u.axis.value.set(Math.cos(t),-.085,Math.sin(t)).transformDirection(world.matrixWorld);
      output.uniforms.warmth.value=warmth;
      output.uniforms.jade.value=jade;
      renderer.setRenderTarget(main);
      renderer.render(scene,camera);
      run(extract,a);
      spread(a,b,1.1,0);spread(b,a,0,1.1);
      spread(a,d,1.55,0);spread(d,c,0,1.55);
      run(output,null);
    }
  };
}

import * as T from 'three';
import { sheet } from './book.js';

const {sin,cos,PI}=Math, TAU=2*PI;
const brass=0xe1a149, ivory=0xffe3af, ink=0x162537, walnut=0x5c2c28, copper=0xb76335;

// Align a unit cylinder with any two points, keeping the rigging in the
// same instanced draw call as the other metalwork.
function rod(add,a,b,r,color=brass){
  const [x,y,z]=b.map((v,i)=>v-a[i]);
  add('tower','metal',color,a[0]+x/2,a[1]+y/2,a[2]+z/2,r,Math.hypot(x,y,z),r,
    Math.atan2(x,z),Math.atan2(Math.hypot(x,z),y));
}

export function echoHall({root,add,assembly,pine,rand}){
  // A rose window behind two ranks of fluted pipes.
  const cy=3.68;
  add('brick','masonry',walnut,0,1.82,-1.28,3.3,2.06,.42);
  add('disc','metal',ink,0,cy,-1.34,1.29,1.29,.26);
  for(const r of [.23,.41,1.13,1.26])add('ring','metal',brass,0,cy,-1.16,r,r,1.4);
  const rose=assembly(0,cy,-1.12,part=>{
    for(let i=0;i<16;i++){
      const a=i*TAU/16,x=cos(a),y=sin(a);
      part('ring','metal',brass,x*.75,y*.75,0,.37,.139,.66,0,0,a);
      part('sphere',i%2?'blue':'light',ivory,x*.75,y*.75,0,.304,.093,.036,0,0,a);
      part('sphere','light',ivory,x*1.19,y*1.19,0,.038,.038,.038);
      part('brick','metal',brass,x*.31,y*.31,0,.18,.034,.05,0,0,a);
    }
    part('disc','light',ivory,0,0,0,.2,.2,.08);
  });
  const glow=new T.PointLight(0xff803e,5,4);
  glow.position.set(0,cy,-.6);root.add(glow);
  for(const side of [-1,1]){
    for(let i=0;i<23;i++){
      const x=side*(.12+i*.136),z=-.87+.157*x*x;
      const top=2.17+Math.abs(x)*.47+1.44*Math.exp(-((i-13)**2)/12)+.26*cos(i*.74);
      add('tower','metal',i%3?brass:ivory,x,(top+1.23)/2,z,.074,top-1.23,.074);
      add('tower','masonry',ink,x,top+.004,z,.054,.012,.054);
      for(const y of [1.56,1.81,top-.08])add('tower','metal',copper,x,y,z,.083,.054,.083);
      add('brick','masonry',ink,x,1.98,z+.065,.08,.095,.024);
      add('brick','light',ivory,x,1.93,z+.072,.078,.017,.026);
      add('brick','masonry',walnut,x,1.08,z,.18,.86,.42);
    }
    for(let j=0;j<3;j++){
      const x=side*(2.24+.38*j),z=.45+.37*j,h=2.92-j*.47;
      add('tower','masonry',0x842138,x,.76+h/2,z,.18,h,.18);
      for(const y of [1.06,.74+h])add('tower','metal',brass,x,y,z,.235,.115,.235);
      add('sphere','light',ivory,x,.95+h,z,.115,.19,.115);
    }
    for(let j=0;j<22;j++)pine(side*(3.04+rand()*.55),.74,rand()*2.7-1.35,.5+rand()*1.26);
  }
  // Stepped stage, two manuals, and a row of brass stops.
  for(let i=0;i<5;i++){
    const r=2.37-i*.142;
    add('tower','metal',i%2?brass:walnut,0,.85+i*.089,.38,r,.102,r*.72);
  }
  for(let j=0;j<2;j++){
    const y=1.35+j*.214,z=1.13-j*.46;
    add('brick','masonry',walnut,0,y-.1,z,3.32,.28,.58);
    add('brick','metal',brass,0,y-.04,z+.29,3.34,.048,.04);
    for(let i=0;i<28;i++){
      const x=(i-13.5)*.108;
      add('brick','masonry',ivory,x,y+.07,z,.102,.087,.445);
      if(![2,6].includes(i%7))add('brick','metal',ink,x+.054,y+.142,z-.081,.06,.094,.29);
    }
  }
  add('brick','masonry',walnut,0,1.49,.14,3.32,.61,.49);
  for(let i=-9;i<=9;i++)add('disc','light',ivory,.164*i,1.715,.395,.042,.042,.08);
  return t=>{rose.rotation.z=t*.105;glow.intensity=5+1.45*sin(t*1.8)};
}

export function skyPort({add,assembly,hill,house,rand}){
  hill(-2.28,-.29,1.22,1.58,.85,148);
  hill(2.23,-.66,1.29,1.25,.65,121);
  for(let i=0;i<12;i++)house(1.48+rand()*1.55,1.18,-.7+rand()*.93,.74+rand()*.51);
  // Timber landing pier with mooring lights.
  for(let i=-12;i<=12;i++){
    const x=i*.205;
    add('brick','masonry',i%2?0x995234:0xb07045,x,1.24,.81,.196,.106,.82);
    if(i%3===0)for(const z of [.45,1.17]){
      add('tower','metal',walnut,x,1.03,z,.064,.91,.064);
      add('sphere','light',ivory,x,1.52,z,.052,.084,.052);
    }
  }
  add('tower','masonry',ivory,-2.38,2.14,-.37,.405,1.44,.405);
  for(const y of [1.69,2.19,2.8])add('tower','metal',walnut,-2.38,y,-.37,.424,.055,.424);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    add('brick','light',ivory,-2.38+.4*sin(a),2.42,-.37+.4*cos(a),.098,.184,.029,a);
  }
  add('cone','metal',0xad3527,-2.38,3.16,-.37,.56,.71,.56);
  const mill=assembly(-2.38,2.69,.11,part=>{
    for(let i=0;i<4;i++){
      const a=i*PI/2+.48,x=cos(a),y=sin(a);
      part('brick','metal',walnut,x*.46,y*.46,0,.93,.053,.057,0,0,a);
      part('brick','masonry',ivory,x*.63-y*.094,y*.63+x*.094,0,.56,.163,.044,0,0,a);
      for(let j=0;j<5;j++){
        const r=.366+j*.13;
        part('brick','metal',brass,x*r-y*.1,y*r+x*.1,.03,.024,.21,.024,0,0,a);
      }
    }
    part('disc','metal',brass,0,0,.045,.127,.127,.15);
  });
  function balloon(x,y,z,s,color){
    const balloon=assembly(x,y,z,part=>{
      for(let i=0;i<16;i++){
        const a=i*TAU/16;
        part('gore','masonry',i%2?ivory:color,0,0,0,1,1,1,a);
        part('sphere','metal',brass,.776*sin(a),-.48,.776*cos(a),.063,.089,.063);
        if(i%2===0)rod(part,[.79*sin(a),-.46,.79*cos(a)],[.246*sin(a),-1.71,.246*cos(a)],.012,walnut);
      }
      for(const [y,r] of [[1,.25],[-1.21,.204],[-1.69,.282],[-2,.22]]){
        part('tower','metal',brass,0,y,0,r,.065,r);
      }
      part('sphere','light',ivory,0,-1.362,0,.115,.178,.115);
      part('tower','masonry',0x8e4521,0,-1.85,0,.25,.29,.25);
      for(let i=0;i<10;i++)part('brick','light',ivory,.247*sin(i*TAU/10),-1.822,.247*cos(i*TAU/10),.078,.105,.025,i*TAU/10);
    });
    balloon.scale.setScalar(s);
    return t=>{
      balloon.position.y=y+.138*sin(t*.72+x);
      balloon.rotation.set(.058*sin(t*.56+x),t*.097+x,.076*cos(t*.51+z));
    };
  }
  const fleet=[balloon(-.52,4.26,-.16,1.06,0xb32628),balloon(1.76,3.36,.18,.76,0x0b6972),
    balloon(2.82,4.11,-1.17,.44,0xcd6b21),balloon(-1.91,3.98,-1.51,.38,0x245788)];
  return t=>{mill.rotation.z=-t*.46;fleet.forEach(move=>move(t))};
}

export function tideClock({root,add,assembly,hill,house,rand,pennant}){
  const teal=0x256265;
  for(const side of [-1,1]){
    hill(side*2.21,-.53,1.23,1.42,.55,109);
    for(let j=0;j<8;j++)house(side*(1.56+rand()*1.5),1.16,-.29+rand()*.86,.68+rand()*.39);
    const x=side*1.86;
    add('tower','masonry',0xb48663,x,2,-.92,.374,1.61,.374);
    add('cone','metal',teal,x,3.36,-.92,.524,1.26,.524);
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      add('brick','light',ivory,x+.373*sin(a),2.45,-.92+.373*cos(a),.104,.32,.035,a);
    }
    for(const y of [2.15,2.76,2.86])add('tower','metal',brass,x,y,-.92,.46,.057,.46);
    add('sphere','light',ivory,x,4,-.92,.063,.08,.063);
  }
  add('brick','masonry',0x58404a,0,2.53,-.71,2.12,3.57,1.28);
  for(const y of [1.05,2.33,4.34,4.48])add('brick','metal',brass,0,y,-.71,2.41,.098,1.5);
  for(let i=-3;i<=3;i++){
    const x=i*.298;
    add('brick','metal',teal,x,2.94,-1.39,.23,2.65,.14);
    add('brick','light',ivory,x,3.41,-1.48,.087,.91,.038);
  }
  add('sphere','metal',teal,0,4.44,-.71,1.12,.87,.82);
  add('tower','light',ivory,0,5.35,-.71,.18,.32,.18);
  add('cone','metal',brass,0,5.68,-.71,.307,.4,.307);
  pennant(root,0,5.84,-.71,.56);
  const cy=3.44;
  add('disc','metal',brass,0,cy,.02,1.21,1.21,.28);
  add('disc','metal',ink,0,cy,.18,1.114,1.114,.087);
  for(const r of [.37,.75,.86,1.1,1.2])add('ring',r===.86?'blue':'metal',ivory,0,cy,.245,r,r,1.12);
  for(let i=0;i<60;i++){
    const a=i*TAU/60,major=i%5===0;
    add('brick',major?'light':'metal',ivory,.978*sin(a),cy+.978*cos(a),.252,
      major?.059:.022,major?.175:.075,.039,0,0,-a);
    if(major)add('sphere','metal',brass,.676*sin(a),cy+.676*cos(a),.25,.052,.052,.046);
  }
  const hands=[.53,.814].map((r,i)=>assembly(0,cy,.32+i*.063,part=>{
    part('brick','metal',brass,0,r*.39,0,.084,r*1.24,.042);
    part('brick','light',ivory,0,r*.49,.026,.032,r*.96,.012);
    part('brick','light',ivory,0,r,0,.11,.11,.04,0,0,PI/4);
  }));
  add('disc','light',ivory,0,cy,.452,.101,.101,.083);
  // A stepped plinth carries the exposed escapement and meshed wheels.
  for(let i=0;i<4;i++)add('brick','metal',i%2?brass:teal,0,.86+i*.089,.52,4.49-.31*i,.11,1.87-i*.247);
  function wheel(x,y,z,n){
    const r=.034*n;
    return assembly(x,y,z,part=>{
      for(let i=0;i<n;i++){
        const a=i*TAU/n;
        part('brick','metal',brass,r*sin(a),r*cos(a),0,.094,.146,.119,0,0,-a);
      }
      for(let i=0;i<4;i++)part('brick','metal',copper,0,0,0,.066,r*1.86,.084,0,0,i*PI/4);
      for(const scale of [.31,.89,.96])part('ring','metal',brass,0,0,0,r*scale,r*scale,1.74);
      part('disc','blue',ivory,0,0,.07,.073,.073,.092);
    });
  }
  const wheels=[wheel(-1.21,1.86,.49,19),wheel(-.14,1.65,.49,13),wheel(.89,1.92,.49,18)];
  return t=>{
    hands[0].rotation.z=1.04-t*.012;hands[1].rotation.z=-.86-t*.144;
    wheels[0].rotation.z=t*.26;wheels[1].rotation.z=.13-t*.26*19/13;wheels[2].rotation.z=t*.26*19/18;
  };
}

export function dawnPassage({root,mat,add,assembly,hill,pennant,rand}){
  // A sun gate above the channel between the two headlands.
  for(const side of [-1,1]){
    hill(2.96*side,-.62,.76,1.39,1.17,104);
    const x=side*2.71;
    for(let i=0;i<9;i++){
      const w=.494-.037*i;
      add('tower',i%3===1?'metal':'masonry',i%3===1?brass:0x96715c,x,1.6+i*.17,-1.03,w,.194,w);
    }
    add('sphere','light',ivory,x,3.22,-1.03,.157,.213,.157);
  }
  const cy=2.53,z=-1.44;
  for(const r of [2.16,2.33,2.46])add('ring',r===2.33?'light':'metal',brass,0,cy,z,r,r,1.18);
  for(let i=-17;i<=17;i++){
    const a=i*PI/34,len=i%2?.208:.46;
    const r=2.45+len/2;
    add('brick','metal',brass,r*sin(a),cy+r*cos(a),z,.068,len,.094,0,0,-a);
    add('sphere','light',ivory,(r+len/2)*sin(a),cy+(r+len/2)*cos(a),z,.042,.055,.042);
  }
  // Overlapping crests break along the keel.
  for(let i=0;i<167;i++){
    const x=(rand()-.5)*5.52,z=(rand()-.5)*3.31+.35;
    add('rock','metal',rand()>.5?0x176477:0x18435a,x,.862,z,.24+rand()*.37,.12+rand()*.123,.216,rand()*.5);
    if(i%4===0)add('sphere','blue',ivory,x,1.026,z,.196,.027,.048);
  }
  const vessel=assembly(0,1.01,.42,(part,boat)=>{
    for(let j=0;j<7;j++){
      const r=1.44+j*.11;
      part('rock',j%3===1?'metal':'masonry',j%3===1?brass:walnut,0,j*.107,0,r,.196,.47+.03*j);
    }
    for(const side of [-1,1])for(let i=-8;i<=8;i++){
      const x=i*.192,d=.58-.0028*i*i;
      part('brick','light',ivory,x,.51,side*d,.074,.092,.084);
      part('tower','metal',brass,x,.855,side*(d-.1),.018,.24,.018);
      if(i<8)rod(part,[x,.961,side*(d-.1)],[x+.192,.961,side*(.48-.0028*(i+1)**2)],.018);
    }
    rod(part,[1.26,.62,0],[2.47,1.08,0],.038,walnut);
    for(const [x,h,w,n] of [[-1.15,2.81,.91,2],[0,3.86,1.37,3],[1.16,3.03,.92,2]]){
      part('tower','metal',walnut,x,h/2,0,.044,h,.044);
      part('tower','metal',brass,x,h-.2,0,.16,.087,.16);
      pennant(boat,x,h,0,.59);
      // Keep the stays behind the billowing canvas on the forward yards.
      for(const side of [-1,1])rod(part,[x,h-.31,0],[x+side*.36,.87,-.45],.015,walnut);
      const step=(h-1.32)/n;
      for(let i=0;i<n;i++){
        const y=h-.36-i*step,width=w*(.72+.14*i);
        rod(part,[x-width*.58,y,0],[x+width*.58,y,0],.027);
        sheet(boat,i===0?mat.sail:mat.cloth,18,12,(u,v)=>[
          x+(u-.5)*width*(1+.096*v),y-step*v*(.95-.14*sin(u*PI)),
          .08+.21*sin(v*PI)+.067*sin(u*PI)+.012*sin(u*PI*12)
        ]);
      }
    }
    rod(part,[1.16,2.84,0],[2.47,1.08,0],.012,walnut);
    sheet(boat,mat.sail,12,12,(u,v)=>[1.63+.76*u*(1-v),1.12+v*.96+.146*u,.092*sin(u*PI)*(1-v)]);
    const lamp=new T.PointLight(0xff982b,3.6,3.5);
    lamp.position.set(-.55,1.57,.74);boat.add(lamp);
  });
  return t=>{
    vessel.userData.wind=t;
    vessel.position.y=1.01+.046*sin(t*1.3);
    vessel.rotation.set(.048*cos(t),.14+.058*sin(t*.44),.034*sin(t*1.3));
  };
}

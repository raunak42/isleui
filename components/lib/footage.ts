// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

/**
 * Footage for the video generation pieces, made from nothing: no model and no video files.
 *
 * Every frame is a real place with a real camera in it. Ridges stand at set distances,
 * the lake is a flat plane that mirrors them, petals and lanterns hang in the air at
 * their own depths. So a push-in brings the near hills up faster than the far peaks,
 * and a pan slides the petals past the mountains, the way a lens would.
 *
 * One WebGL2 context serves every piece on the page. Each draw renders into it at the
 * size asked for and is copied into that piece's own 2D canvas. Nothing runs unless asked.
 */

import { useEffect, useRef } from 'react'

export type Scene = 'clouds' | 'lake' | 'lanterns' | 'night'

/** Where the camera is and where it looks. Angles in radians: yaw right, pitch up. */
export type Cam = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; lens: number }

/** A camera move over a whole shot, as amounts. Pan and tilt in degrees, dolly and truck in meters. */
export type Move = { pan: number; tilt: number; dolly: number; truck?: number; crane?: number; orbit?: number; roll?: number }

export type Frame = {
  scene: Scene
  seed: number
  /** Seconds into the shot. Water, mist, petals and lanterns all move with it. */
  t: number
  cam: Cam
  /** How much is still noise, 1 is all noise. Used while a clip is forming. */
  noise?: number
  /** Changes the noise pattern, smoothly between whole numbers. */
  step?: number
  /** 0 to 1, how washed out a ghost frame is (frames not made yet). */
  ghost?: number
}

export const STILL_MOVE: Move = { pan: 0, tilt: 0, dolly: 0 }

const BASE: Record<Scene, Cam> = {
  clouds: { x: 0, y: 2.6, z: 0, yaw: 0, pitch: -0.02, roll: 0, lens: 1.55 },
  lake: { x: 0, y: 1.25, z: 0, yaw: 0, pitch: -0.015, roll: 0, lens: 1.6 },
  lanterns: { x: 0, y: 1.1, z: 0, yaw: 0, pitch: -0.04, roll: 0, lens: 1.6 },
  night: { x: 0, y: 1.3, z: 0, yaw: 0, pitch: -0.03, roll: 0, lens: 1.6 },
}

export const baseCam = (scene: Scene): Cam => ({ ...BASE[scene] })

/** Which place a prompt is about, read the way a person skims it. */
export function sceneFor(prompt: string): Scene {
  const p = prompt.toLowerCase()
  const has = (...w: string[]) => w.some((x) => p.includes(x))
  if (has('lantern', 'dusk', 'sunset', 'evening', 'candle')) return 'lanterns'
  if (has('night', 'moon', 'firefl', 'star', 'midnight', 'dark')) return 'night'
  if (has('cloud', 'peak', 'mountain', 'summit', 'sky', 'above', 'flight', 'aerial')) return 'clouds'
  return 'lake'
}

const RAD = Math.PI / 180
/** A gentle curve that starts and lands softly, the way a real dolly operator moves. */
export const glide = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (k * (k * 6 - 15) + 10))

/** Where the camera is `k` of the way through a move (k already eased). */
export function camAt(scene: Scene, move: Move, k: number): Cam {
  const c = baseCam(scene)
  const orbit = (move.orbit ?? 0) * RAD * k
  const focus = 26
  return {
    ...c,
    x: c.x + (move.truck ?? 0) * k + Math.sin(orbit) * focus,
    y: c.y + (move.crane ?? 0) * k,
    z: c.z + move.dolly * k + (1 - Math.cos(orbit)) * focus,
    yaw: c.yaw + move.pan * RAD * k - orbit,
    pitch: c.pitch + move.tilt * RAD * k,
    roll: c.roll + (move.roll ?? 0) * RAD * k,
  }
}

/** One plain sentence for a move. "Pushes in 6 m and pans right 12°." */
export function sayMove(m: Move): string {
  const bits: string[] = []
  const r = (n: number) => Math.round(Math.abs(n) * 10) / 10
  if (Math.abs(m.dolly) >= 0.25) bits.push(`${m.dolly > 0 ? 'pushes in' : 'pulls out'} ${r(m.dolly)} m`)
  if (Math.abs(m.truck ?? 0) >= 0.25) bits.push(`slides ${m.truck! > 0 ? 'right' : 'left'} ${r(m.truck!)} m`)
  if (Math.abs(m.crane ?? 0) >= 0.1) bits.push(`${m.crane! > 0 ? 'rises' : 'drops'} ${r(m.crane!)} m`)
  if (Math.abs(m.orbit ?? 0) >= 1) bits.push(`circles ${m.orbit! > 0 ? 'right' : 'left'} ${Math.round(Math.abs(m.orbit!))}°`)
  if (Math.abs(m.pan) >= 1) bits.push(`pans ${m.pan > 0 ? 'right' : 'left'} ${Math.round(Math.abs(m.pan))}°`)
  if (Math.abs(m.tilt) >= 1) bits.push(`tilts ${m.tilt > 0 ? 'up' : 'down'} ${Math.round(Math.abs(m.tilt))}°`)
  if (!bits.length) return 'Holds still'
  const s = bits.length === 1 ? bits[0] : `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}`
  return s[0].toUpperCase() + s.slice(1)
}

/* ------------------------------------------------------------------ the shader */

const VERT = /* glsl */ `#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,0,1); }`

const FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uT, uSeed, uNoise, uStep, uGhost;
uniform int uScene;
uniform vec3 uPos, uRot;
uniform float uLens;
out vec4 o;
#define PI 3.14159265
float sat(float x){ return clamp(x,0.,1.); }
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float h1(float s){ return float(pcg(uint(int(s)+65536)))/4294967295.; }
float h2(vec2 p){ return float(pcg(uint(int(p.x)+32768)*1973u ^ pcg(uint(int(p.y)+32768)*9277u+uint(uSeed))))/4294967295.; }
vec2 gh(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.+2.*fract(sin(p)*43758.5453); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
  return mix(mix(dot(gh(i),f),dot(gh(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(gh(i+vec2(0,1)),f-vec2(0,1)),dot(gh(i+1.),f-1.),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*gn(p); p=m*p; a*=.5; } return s; }
float fbm3(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<3;i++){ s+=a*gn(p); p=m*p; a*=.5; } return s; }
vec2 r2(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }

/* ---------------- the look of each place */
vec3 skyTop, skyHor, sunCol, haze, mist, deep, petalCol, cloudLit, cloudShade;
vec3 sunDir; vec3 mtn[4];
float mistAmt, petals, lanterns, stars, flies, cloudsea, streaks, pad, chop, woods;
float SO;
void look(){
  SO = h1(uSeed)*80.;
  if(uScene==0){ /* above the clouds at sunrise */
    skyTop=vec3(.3,.56,.74); skyHor=vec3(1.,.8,.64); sunCol=vec3(1.,.8,.56);
    sunDir=normalize(vec3(.3,.05,1.)); haze=vec3(.96,.84,.76); mist=vec3(1.,.92,.86);
    mtn[0]=vec3(.58,.65,.74); mtn[1]=vec3(.41,.5,.62); mtn[2]=vec3(.27,.36,.49); mtn[3]=vec3(.19,.27,.38);
    deep=vec3(.5,.6,.7); petalCol=vec3(1.,.86,.88); cloudLit=vec3(1.,.93,.84); cloudShade=vec3(.44,.53,.7);
    mistAmt=.35; petals=0.; lanterns=0.; stars=0.; flies=0.; cloudsea=1.; streaks=.35; pad=0.; chop=0.; woods=0.;
  } else if(uScene==1){ /* a still lake at dawn, petals in the air */
    skyTop=vec3(.36,.68,.74); skyHor=vec3(1.,.87,.74); sunCol=vec3(1.,.82,.62);
    sunDir=normalize(vec3(-.34,.05,1.)); haze=vec3(.8,.88,.86); mist=vec3(.95,.94,.9);
    mtn[0]=vec3(.6,.74,.76); mtn[1]=vec3(.43,.6,.63); mtn[2]=vec3(.26,.44,.46); mtn[3]=vec3(.12,.27,.28);
    deep=vec3(.08,.27,.3); petalCol=vec3(1.,.78,.84); cloudLit=vec3(1.,.94,.88); cloudShade=vec3(.72,.8,.84);
    mistAmt=.8; petals=1.; lanterns=0.; stars=0.; flies=0.; cloudsea=0.; streaks=.4; pad=1.; chop=.3; woods=1.;
  } else if(uScene==2){ /* lanterns on the water at dusk */
    skyTop=vec3(.1,.22,.36); skyHor=vec3(1.,.6,.4); sunCol=vec3(1.,.56,.3);
    sunDir=normalize(vec3(.08,.01,1.)); haze=vec3(.6,.47,.46); mist=vec3(.66,.52,.5);
    mtn[0]=vec3(.38,.36,.46); mtn[1]=vec3(.25,.26,.36); mtn[2]=vec3(.14,.17,.25); mtn[3]=vec3(.06,.09,.14);
    deep=vec3(.03,.07,.11); petalCol=vec3(1.,.7,.6); cloudLit=vec3(1.,.64,.46); cloudShade=vec3(.32,.33,.45);
    mistAmt=.45; petals=0.; lanterns=1.; stars=.35; flies=0.; cloudsea=0.; streaks=.6; pad=0.; chop=.8; woods=1.;
  } else { /* moonlit lake, fireflies by the reeds */
    skyTop=vec3(.02,.06,.12); skyHor=vec3(.12,.24,.32); sunCol=vec3(.72,.86,1.);
    sunDir=normalize(vec3(-.24,.19,1.)); haze=vec3(.11,.2,.26); mist=vec3(.18,.28,.34);
    mtn[0]=vec3(.1,.18,.24); mtn[1]=vec3(.07,.14,.19); mtn[2]=vec3(.045,.1,.14); mtn[3]=vec3(.02,.055,.08);
    deep=vec3(.01,.03,.05); petalCol=vec3(.8,.9,1.); cloudLit=vec3(.42,.52,.62); cloudShade=vec3(.08,.13,.18);
    mistAmt=.55; petals=0.; lanterns=0.; stars=1.; flies=1.; cloudsea=0.; streaks=.3; pad=0.; chop=.7; woods=1.;
  }
}

/* ---------------- sky */
vec3 sky(vec3 rd){
  float h=rd.y;
  vec3 c=mix(skyHor,skyTop,pow(sat(h*2.6+.01),.58));
  float sd=max(dot(rd,sunDir),0.);
  if(uScene==3){
    float d=acos(min(sd,1.));
    c+=sunCol*(pow(sd,80.)*.22+pow(sd,8.)*.06);
    vec2 mq=vec2(rd.x-sunDir.x,rd.y-sunDir.y)*60.;
    float mar=smoothstep(-.1,.4,fbm3(mq*1.5+4.));
    c=mix(c,mix(vec3(1.,1.,.96)*1.6,vec3(.86,.9,.96),mar*.5),smoothstep(.024,.021,d));
  } else {
    c+=sunCol*(pow(sd,1400.)*5.+pow(sd,70.)*.4+pow(sd,7.)*.22);
  }
  if(h>-.02){
    /* thin high cloud, lit from the sun's side */
    vec2 cp=rd.xz/(max(h,0.)+.09)*.55+vec2(uT*.012+SO,SO*.5);
    float cl=smoothstep(.12,.5,fbm(cp*vec2(.7,1.6)))*streaks*sat(h*5.+.1);
    vec3 cc=mix(mix(c,cloudShade,.5),cloudLit,.25+.75*pow(sd,3.));
    c=mix(c,cc,cl*.6);
  }
  if(stars>0.&&h>0.){
    vec2 q=rd.xz/(h+.4)*90.; vec2 id=floor(q); vec2 f=fract(q)-.5;
    float r=h2(id+SO); vec2 off=vec2(h2(id+7.),h2(id+13.))-.5;
    float tw=.6+.4*sin(uT*(1.+r*3.)+r*40.);
    c+=vec3(.9,.95,1.)*smoothstep(.07,0.,length(f-off*.7))*step(.93,r)*tw*stars*sat(h*8.);
  }
  return c;
}

/* ---------------- ridges standing at set distances */
float D(int i){ return i==0?460.:i==1?250.:i==2?135.:72.; }
/* A row of firs: pointed, packed, uneven. */
float firs(float x,float dens,float hgt,float salt){
  float tc=x*dens; float id=floor(tc); float h=0.;
  for(int j=-1;j<=1;j++){
    float cid=id+float(j);
    float r=h2(vec2(cid,salt));
    float cx=cid+.5+(r-.5)*.7;
    float w=.75+.45*h2(vec2(cid,salt+2.));
    float d=abs(tc-cx)/w;
    float th=(.45+.75*h2(vec2(cid,salt+1.)))*hgt;
    float k=max(0.,1.-d);
    float tiers=1.-.1*fract(k*4.+r*3.);
    h=max(h,th*pow(k,1.25)*tiers);
  }
  return h;
}
float ridge(float x,int i){
  float fi=float(i);
  float f=i==0?.006:i==1?.011:i==2?.02:.034;
  float H=i==0?46.:i==1?24.:i==2?10.:5.5;
  float n=fbm3(vec2(x*f+SO*(fi+1.)*.37,fi*9.1+SO));
  float r=1.-abs(gn(vec2(x*f*.55+SO,fi*3.3)));
  float h=H*(.36+.9*n+.55*r*r);
  if(cloudsea>0.){ float pk=pow(r,3.); return (i==0?H*(.3+.7*n+1.1*pk):i==1?H*(.2+.6*n+1.4*pk):i==2?H*(1.6*pk+.5*n)-3.:H*(2.2*pk+.4*n)-5.); }
  if(i==3) h+=firs(x,1.15,2.3,SO)*woods*smoothstep(-.3,.25,gn(vec2(x*.05,SO)));
  if(i==2) h+=firs(x,.6,3.,SO+5.)*woods*smoothstep(-.2,.3,gn(vec2(x*.03,SO+2.)));
  return h;
}

/* ---------------- floating things: petals, lanterns, fireflies */
/* Returns color premultiplied by cover, plus light they give off in 'glow'. */
vec4 drifters(vec3 ro,vec3 rd,float tMax,float px,bool mirrored,out vec3 glow){
  vec4 acc=vec4(0);
  glow=vec3(0);
  if(rd.z<=.01) return acc;
  const int N=9;
  float sp=1.6;
  /* The layers belong to the camera's surroundings, also when seen in the water. */
  float base=floor(uPos.z/sp)*sp;
  for(int k=N-1;k>=0;k--){
    float z=base+sp*float(k+1);
    float t=(z-ro.z)/rd.z;
    if(t<=0.||t>tMax) continue;
    vec3 p=ro+rd*t;
    float fade=sat((z-uPos.z)/sp-.15)*sat((float(N)*sp-(z-uPos.z))/sp);
    float lay=floor(z/sp);
    if(petals>0.&&!mirrored){
      vec2 q=p.xy+vec2(-uT*.32,uT*.14)+vec2(h1(lay)*9.,h1(lay+3.)*9.);
      q.x+=sin(uT*.7+lay+q.y*1.3)*.12;
      float cs=.7;
      vec2 id=floor(q/cs); vec2 f=q/cs-id;
      float r=h2(id+lay*17.);
      if(r<.16){
        vec2 c=vec2(.28)+.44*vec2(h2(id+lay*3.+1.),h2(id+lay*5.+2.));
        vec2 d=(f-c)*cs;
        float a=r*90.+uT*(.5+r*2.);
        d=r2(d,a);
        float flip=.3+.7*abs(cos(uT*(.8+r*2.)+r*50.));
        d.x/=flip;
        float sz=.04+.024*h2(id+9.);
        float e=length(d/vec2(1.,.6))-sz;
        e+=sz*.45*smoothstep(.0,-sz,d.x)*smoothstep(sz*.3,0.,abs(d.y));
        float coc=abs(t-4.5)*.009+px*t*1.2;
        float m=smoothstep(coc,-coc,e)*fade*sat(t*.8)*sat((9.-t)*.3);
        float shade=smoothstep(-sz,sz*.8,d.y);
        vec3 pc=mix(petalCol*vec3(.94,.82,.86),petalCol*1.04+vec3(.02),shade)+sunCol*.06;
        acc=acc*(1.-m)+vec4(pc,1.)*m;
      }
    }
    if(lanterns>0.){
      vec2 q=vec2(p.x+h1(lay)*30.,p.y);
      float cs=2.4;
      float id=floor(q.x/cs);
      float r=h2(vec2(id,lay));
      float rise=r<.5?0.:1.;
      float y0=rise>0.?mod(r*9.+uT*(.12+r*.08),9.)+.5:.14+.02*sin(uT*1.3+r*20.);
      float x0=(id+.25+.5*h2(vec2(id,lay+1.)))*cs+sin(uT*.4+r*9.)*.08*rise;
      vec2 d=vec2(q.x-x0,q.y-y0);
      if(r>.28){
        float w=.1,hh=.14;
        /* a paper lantern: wider at the top, a rounded crown, a dark rim at the base */
        float taper=mix(.78,1.,smoothstep(-hh,hh,d.y));
        vec2 b=abs(d)-vec2(w*taper,hh);
        float e=length(max(b,0.))+min(max(b.x,b.y),0.)-.025;
        float coc=abs(t-7.)*.008+px*t*1.2;
        float m=smoothstep(coc,-coc,e)*fade*(rise>0.?sat((9.5-y0)*.5):1.);
        float core=smoothstep(w,0.,abs(d.x))*smoothstep(hh,-hh*.5,d.y);
        vec3 lc=mix(vec3(.95,.38,.14),vec3(1.,.88,.58),core);
        lc*=mix(.55,1.,smoothstep(-hh,-hh*.7,d.y));
        glow+=vec3(1.,.55,.25)*exp(-dot(d,d)*10.)*.5*fade*(1.-acc.a);
        acc=acc*(1.-m)+vec4(lc*1.15,1.)*m;
      }
    }
    if(flies>0.){
      vec2 q=p.xy+vec2(h1(lay)*20.,0.);
      float cs=1.4;
      vec2 id=floor(q/cs);
      float r=h2(id+lay*11.);
      if(r<.3&&p.y<2.4&&p.y>.05){
        vec2 c=(id+.5+.36*vec2(sin(uT*.5+r*30.),cos(uT*.37+r*17.)))*cs;
        float dd=length(q-c);
        float blink=pow(.5+.5*sin(uT*(1.1+r*2.)+r*60.),3.);
        float g=exp(-dd*dd*1400./max(1.,t*.5))*blink*fade*1.4+exp(-dd*dd*30.)*blink*.12*fade;
        glow+=vec3(.88,1.,.6)*g;
      }
    }
  }
  return acc;
}

/* ---------------- everything along one ray except the water: sky, ridges, mist */
vec3 world(vec3 ro,vec3 rd,float tw,float px){
  vec3 c=sky(rd);
  for(int i=0;i<4;i++){
    if(rd.z<=0.) break;
    float t=(D(i)-ro.z)/rd.z;
    if(t<=0.||t>=tw) continue;
    vec3 p=ro+rd*t;
    float h=ridge(p.x,i);
    float e=max(px*t,.02);
    float m=smoothstep(e,-e,p.y-h);
    float fi=float(i);
    /* light catches the top of each ridge, mist pools at its foot */
    vec3 mc=mtn[i]*mix(.92,1.06,smoothstep(h-3.-fi,h,p.y));
    mc+=sunCol*.05*smoothstep(h-1.5,h,p.y)*(1.-fi*.2);
    float foot=cloudsea>0.?exp(-max(p.y,0.)*(i==0?.05:.22)):exp(-max(p.y,0.)*(i==3?.9:i==2?.35:.12))*mistAmt;
    mc=mix(mc,mist,foot*.85);
    c=mix(c,mc,m);
    /* a drifting sheet of mist in front of each ridge */
    vec2 mp=vec2(p.x*.02+uT*.015*(1.+fi*.3)+SO,p.y*.08);
    float md=smoothstep(-.1,.6,fbm3(mp*vec2(1.,3.)+fi*4.))*smoothstep(h*.9+4.,0.,p.y)*mistAmt;
    c=mix(c,mist,md*.45*(1.-fi*.12));
    c=mix(c,haze,(i==0?.3:i==1?.16:i==2?.07:.02)*m);
  }
  return c;
}

void main(){
  look();
  vec2 s=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float px=1./(uRes.y*uLens);
  vec3 rd=normalize(vec3(s,uLens));
  rd.xy=r2(rd.xy,uRot.z);
  rd.yz=r2(rd.yz,-uRot.y);
  rd.xz=r2(rd.xz,-uRot.x);
  vec3 ro=uPos;
  float tw=rd.y<-.0005?ro.y/-rd.y:1e9;
  vec3 c;
  if(tw<1e8){
    vec3 p=ro+rd*tw;
    if(cloudsea>0.){
      /* the top of a sea of cloud: round billows, lit from the low sun, blue in their shadows */
      vec2 q=p.xz*.07+vec2(uT*.03,uT*.008)+SO;
      float e=.02;
      #define BIL(v) (fbm(v)*.65+fbm3((v)*2.3+3.)*.35)
      float d=BIL(q), dx=BIL(q+vec2(e,0)), dz=BIL(q+vec2(0,e));
      float att=exp(-tw*.02);
      vec3 n=normalize(vec3(-(dx-d)/e*.6*att,1.,-(dz-d)/e*.6*att));
      vec3 L=normalize(vec3(sunDir.x,.25,sunDir.z));
      float lit=sat(dot(n,L)*1.3);
      float ao=smoothstep(-.45,.35,d);
      vec3 cc=mix(cloudShade,cloudLit,sat(lit*.65+ao*.45));
      cc+=sunCol*.18*pow(lit,4.)*ao;
      float far=1.-exp(-tw*.008);
      c=mix(cc,mix(mist,skyHor,.5),far);
    } else {
      /* ripples, calmer far away so they never shimmer */
      float att=exp(-tw*.07)*chop;
      vec2 q=p.xz;
      float e=.05;
      vec2 wv=vec2(uT*.18,uT*.07);
      vec2 sc=vec2(.7,1.9);
      float hA=fbm3(q*sc+wv), hB=fbm3((q+vec2(e,0))*sc+wv), hC=fbm3((q+vec2(0,e))*sc+wv);
      vec3 n=normalize(vec3(-(hB-hA)/e*.05*att,1.,-(hC-hA)/e*.07*att));
      vec3 rr=reflect(rd,n);
      vec3 refl=world(p,rr,1e9,px*1.5);
      vec3 rg;
      vec4 dr=drifters(p,rr,40.,px*1.5,true,rg);
      refl=refl*(1.-dr.a*.85)+dr.rgb*.85+rg*.7;
      float fr=.04+.96*pow(1.-max(dot(n,-rd),0.),5.);
      fr=mix(fr,1.,.55);
      c=mix(deep,refl*.94,fr);
      float gl=pow(max(dot(rr,sunDir),0.),uScene==3?160.:380.);
      c+=sunCol*gl*(uScene==1?1.1:.8);
      /* petals resting on the lake */
      if(pad>0.){
        vec2 pq=q*1.3+vec2(uT*.04,0.); vec2 id=floor(pq); vec2 f=fract(pq)-.5;
        float r=h2(id+40.);
        vec2 off=(vec2(h2(id+41.),h2(id+42.))-.5)*.5;
        float ee=length((f-off)*vec2(1.,1.6))-.05-.03*r;
        float pe=max(px*tw*1.3,.004);
        float m=smoothstep(pe,-pe,ee)*step(.86,r)*sat(1.-tw*.06);
        c=mix(c,petalCol*.96,m*.9);
      }
      /* the far water goes the color of the mist on the shore, so the two meet without a seam */
    }
    /* ridges in front of the water hit point */
    vec3 w=world(ro,rd,tw,px);
    float any=0.;
    for(int i=0;i<4;i++){
      float t=(D(i)-ro.z)/rd.z;
      if(rd.z>0.&&t>0.&&t<tw){ vec3 pp=ro+rd*t; float e=max(px*t,.02); any=max(any,smoothstep(e,-e,pp.y-ridge(pp.x,i))); }
    }
    c=mix(c,w,any);
  } else {
    c=world(ro,rd,1e9,px);
  }
  /* a thin band of mist lying on the water at the horizon */
  float hz=exp(-abs(rd.y+.003)*(uScene==0?30.:55.));
  c=mix(c,mist,hz*mistAmt*.16);
  vec3 dg;
  vec4 dr=drifters(ro,rd,tw,px,false,dg);
  c=c*(1.-dr.a)+dr.rgb+dg*.9;

  /* grade: soft highlights, a breath of warmth, a gentle vignette, fine grain */
  /* a soft shoulder so bright sky and sun roll off instead of clipping; the rest stays as painted */
  c=max(c,0.);
  c=mix(c,1.-.0625/(c-.5),step(.75,c));
  vec2 v=gl_FragCoord.xy/uRes-.5;
  c*=1.-dot(v,v)*.45;
  float g=h2(gl_FragCoord.xy+floor(uT*24.)*31.)-.5;
  c+=g*.022;

  /* while it forms: colored noise over the picture, settling as steps go */
  if(uNoise>0.){
    vec2 cell=floor(gl_FragCoord.xy);
    float st=floor(uStep), fs=fract(uStep);
    vec3 na=vec3(h2(cell+st*13.1),h2(cell+st*13.1+57.),h2(cell+st*13.1+91.));
    vec3 nb=vec3(h2(cell+(st+1.)*13.1),h2(cell+(st+1.)*13.1+57.),h2(cell+(st+1.)*13.1+91.));
    vec3 nz=mix(na,nb,fs)-.5;
    nz=mix(nz,vec3(dot(nz,vec3(.33))),.4);
    float k=pow(uNoise,.85);
    /* color and big shapes come first, the way a model resolves them: the picture loses
       contrast toward its own mean tone, and the grain rides on top of it rather than
       replacing it, so even an early frame reads as the scene seen through static */
    vec3 mean=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.55)*.55+.22;
    c=mix(c,mean,k*.7);
    c+=nz*k*(.45+k*.75);
    c=mix(c,vec3(dot(nz,vec3(.33))+.5),k*k*k*.55);
  }
  /* a frame not made yet: the same picture, paler and quieter, like a sketch of itself */
  if(uGhost>0.){ c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),uGhost*.45); c=mix(c,c*.72+.2,uGhost*.9); }
  o=vec4(sat(c.r),sat(c.g),sat(c.b),1.);
}`

/* ------------------------------------------------------------------ the engine */

export type Engine = {
  /**
   * Renders one frame into a 2D canvas. `scale` below 1 renders smaller and scales up, softly.
   * `alpha` below 1 lays it over what's there, for blending two frames.
   */
  draw: (target: HTMLCanvasElement, frame: Frame, scale?: number, alpha?: number) => void
}

let shared: { engine: Engine; users: number; end: () => void } | null = null

export function borrowFootage(): [Engine | null, () => void] {
  if (!shared) {
    const made = make()
    if (!made) return [null, () => {}]
    shared = { ...made, users: 0 }
  }
  shared.users++
  let back = false
  return [shared.engine, () => {
    if (back || !shared) return
    back = true
    if (--shared.users === 0) { shared.end(); shared = null }
  }]
}

const SCENES: Scene[] = ['clouds', 'lake', 'lanterns', 'night']

function make(): { engine: Engine; end: () => void } | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  if (!gl) return null
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null }
    return s
  }
  const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG)
  if (!vs || !fs) return null
  const prog = gl.createProgram()!
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return null }
  const vao = gl.createVertexArray()
  const names = ['uRes', 'uT', 'uSeed', 'uNoise', 'uStep', 'uGhost', 'uScene', 'uPos', 'uRot', 'uLens'] as const
  const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof names)[number], WebGLUniformLocation | null>
  const ctxs = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>()

  const draw: Engine['draw'] = (target, f, scale = 1, alpha = 1) => {
    if (gl.isContextLost()) return
    const W = target.width, H = target.height
    if (W < 2 || H < 2) return
    const w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale))
    if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h) }
    gl.viewport(0, 0, w, h)
    gl.useProgram(prog)
    gl.bindVertexArray(vao)
    gl.uniform2f(u.uRes, w, h)
    gl.uniform1f(u.uT, f.t)
    gl.uniform1f(u.uSeed, f.seed % 100000)
    gl.uniform1f(u.uNoise, f.noise ?? 0)
    gl.uniform1f(u.uStep, f.step ?? 0)
    gl.uniform1f(u.uGhost, f.ghost ?? 0)
    gl.uniform1i(u.uScene, SCENES.indexOf(f.scene))
    gl.uniform3f(u.uPos, f.cam.x, f.cam.y, f.cam.z)
    gl.uniform3f(u.uRot, f.cam.yaw, f.cam.pitch, f.cam.roll)
    gl.uniform1f(u.uLens, f.cam.lens)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    let ctx = ctxs.get(target)
    if (!ctx) { ctx = target.getContext('2d', { alpha: false })!; ctxs.set(target, ctx) }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.globalAlpha = alpha
    /* The GL canvas is y-up from the bottom left; drawImage reads it top-down, so take the bottom strip. */
    ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, W, H)
    ctx.globalAlpha = 1
  }
  const end = () => {
    gl.deleteProgram(prog)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    gl.deleteVertexArray(vao)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return { engine: { draw }, end }
}

/* ------------------------------------------------------------------ hooks */

/** Shares the engine for as long as the component is mounted. */
export function useFootage() {
  const engine = useRef<Engine | null>(null)
  useEffect(() => {
    const [e, give] = borrowFootage()
    engine.current = e
    return () => { engine.current = null; give() }
  }, [])
  return engine
}

/** Sizes a canvas to its box at the screen's density (capped at 2). True if it changed. */
export function fitCanvas(c: HTMLCanvasElement | null, cap = 2) {
  if (!c) return false
  const k = Math.min(cap, window.devicePixelRatio || 1)
  const w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k)
  if (w < 2 || h < 2) return false
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; return true }
  return false
}

/**
 * Runs `tick` every frame while `el` is on screen and the tab is visible, with the seconds
 * since the last frame. Stops the moment it scrolls away, so a page of these costs nothing.
 */
export function useFrames(el: React.RefObject<Element | null>, tick: (dt: number, now: number) => void, on = true) {
  const fn = useRef(tick)
  useEffect(() => { fn.current = tick })
  useEffect(() => {
    if (!on || !el.current) return
    let raf = 0, seen = false, last = 0
    const loop = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      fn.current(dt, now)
      raf = requestAnimationFrame(loop)
    }
    const start = () => { if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop) } }
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) start(); else stop() })
    io.observe(el.current)
    const vis = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', vis)
    return () => { stop(); io.disconnect(); document.removeEventListener('visibilitychange', vis) }
  }, [el, on])
}

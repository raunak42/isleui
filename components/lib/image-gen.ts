// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

/**
 * Pictures for the image generation pieces, made from nothing: no model and no image files.
 *
 * One WebGL2 context serves every piece on the page, so a page full of them never runs out.
 * A scene is painted once into a texture with mipmaps. Everything that moves after that
 * (noise clearing, blur sharpening, styles, masks, where a word landed) is a cheap pass over
 * that texture, copied into each piece's own 2D canvas. Nothing runs unless something asks.
 */

export type Scene = 'koi' | 'clouds' | 'jelly'
export type Style = 'natural' | 'watercolor' | 'film' | 'ink' | 'dream' | 'plain'
/** Inpainting: what goes in the painted area. */
export type Thing = 'none' | 'lotus' | 'lantern' | 'koi' | 'gold'

export type Look = {
  scene: Scene
  seed: number
  /** A second seed to lean towards, for variations. `by` 0 is the first seed. */
  near?: { seed: number; by: number }
  /** 0 dawn, 1 day, 2 dusk, 3 night. In between blends. */
  light?: number
  /** How strongly each part of the prompt shows, 1 is as written. Order is the scene's `parts`. */
  weights?: number[]
  /** Something placed by inpainting, in picture coordinates 0 to 1 with y going down. */
  thing?: { kind: Thing; x: number; y: number; angle: number; size: number; /** 0 to 1, for its markings and the way it bends. */ seed?: number }
  /** Leave out what floats on top (fish, pads) so a painted area can be cleared. */
  bare?: boolean
}

/** The parts of each scene a word can point at. Masks come out in this order. */
export const parts: Record<Scene, string[]> = {
  koi: ['koi', 'mist', 'dawn', 'petals', 'pond'],
  clouds: ['clouds', 'sun', 'peaks', 'sky', 'birds'],
  jelly: ['jellyfish', 'light', 'snow', 'deep', 'glow'],
}

const SCENES: Scene[] = ['koi', 'clouds', 'jelly']
const STYLES: Style[] = ['natural', 'watercolor', 'film', 'ink', 'dream', 'plain']
const THINGS: Thing[] = ['none', 'lotus', 'lantern', 'koi', 'gold']

/** What a prompt is about, read the way a person skims it. Unknown prompts still get a picture. */
export function read(prompt: string): { scene: Scene; light: number } {
  const p = prompt.toLowerCase()
  const has = (...w: string[]) => w.some((x) => p.includes(x))
  /* Jellyfish first: "jellyfish" contains "fish". */
  const scene: Scene = has('jelly', 'medusa')
    ? 'jelly'
    : has('koi', 'pond', 'fish', 'lotus', 'lily')
      ? 'koi'
      : has('ocean', 'underwater', 'deep', 'sea creature', 'reef', 'aquarium')
        ? 'jelly'
      : has('cloud', 'peak', 'mountain', 'sky', 'summit', 'sunrise', 'flight', 'alps', 'fog', 'valley')
        ? 'clouds'
        : SCENES[[...p].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % SCENES.length]
  const light = has('night', 'moon', 'star', 'midnight', 'lantern') ? 3 : has('dusk', 'sunset', 'evening', 'golden hour') ? 2 : has('noon', 'midday', 'summer day', 'bright day') ? 1 : 0
  return { scene, light }
}

export type Picture = { tex: WebGLTexture; w: number; h: number; free: () => void }

export type Show = {
  /** What was there before. Leave it out to show `b` alone. */
  a?: Picture | null
  /** What's coming. */
  b?: Picture | null
  /** How far from `a` to `b`, 0 to 1. */
  mix?: number
  /** `b` only shows inside this (red channel), for inpainting. */
  region?: Picture | null
  /** How much noise is left on `b`, 1 is pure noise, 0 is done. */
  noise?: number
  /** Which step of the run. The noise pattern changes with it, smoothly between whole numbers. */
  step?: number
  grain?: number
  style?: Style
  /** A second style to blend towards, for previews. */
  toStyle?: Style
  styleMix?: number
  /** Where a word landed (red channel), and how much to show it. */
  heat?: Picture | null
  heatOn?: number
  /** The previous heat, to fade from when moving between words. */
  heatFrom?: Picture | null
  heatMix?: number
  /** A sharpening line crossing the picture, 0 to 1, for upscaling. Below 0 is off. */
  wipe?: number
  /** A brush mask (red channel) shown tinted over the picture, and how much. */
  paint?: Picture | null
  paintOn?: number
  /** Seconds, for the shimmer on a brush mask. */
  time?: number
}

const COMMON = /* glsl */ `
#define PI 3.14159265
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float rr(float s,float i){ return float(pcg(pcg(uint(s)+0x51edu)^(uint(i)*2654435761u)))/4294967295.; }
vec2 gh(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.+2.*fract(sin(p)*43758.5453); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
  return mix(mix(dot(gh(i),f),dot(gh(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(gh(i+vec2(0,1)),f-vec2(0,1)),dot(gh(i+1.),f-1.),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*gn(p); p=m*p; a*=.5; } return s; }
float fbm3(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<3;i++){ s+=a*gn(p); p=m*p; a*=.5; } return s; }
float sat(float x){ return clamp(x,0.,1.); }
float sabs(float x){ return sqrt(x*x+.004); }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x+s*p.y,-s*p.x+c*p.y); }
float h21(vec2 p){ return float(pcg(uint(int(p.x)+4096)*1973u ^ pcg(uint(int(p.y)+4096)*9277u)))/4294967295.; }
`

/* ---------------------------------------------------------------- the scenes */
const SCENE = /* glsl */ `
uniform vec2 uRes;
uniform float uSeedA, uSeedB, uVary, uLight, uBare, uKind, uTS;
uniform int uScene, uShow;
uniform float uW[5];
uniform vec4 uThing;
out vec4 o;
${COMMON}
float R(float i){ return mix(rr(uSeedA,i),rr(uSeedB,i),uVary); }
vec2 OFF(float i){ return vec2(rr(uSeedA,i),rr(uSeedA,i+.5))*60.+(vec2(rr(uSeedB,i),rr(uSeedB,i+.5))-.5)*uVary*1.6; }
float A; vec2 E;
vec2 qOf(vec2 uv){ return A>=1.?vec2((uv.x-.5)*A,uv.y-.5):vec2(uv.x-.5,(uv.y-.5)/A); }
float K[5];
float OBJ=0.;

/* A koi seen from above. Head along +x. Returns color and cover; 'soft' widens every edge. */
float koiW(float s,float L){
  float sc=clamp(s,0.,1.);
  float head=.135*sqrt(max(0.,1.-pow(1.-min(sc/.3,1.),2.)));
  return L*(sc<.3?head:mix(.135,.03,smoothstep(.3,.9,sc)));
}
vec4 koi(vec2 p,float L,float b,float kind,float ps,float soft){
  float s=(L*.5-p.x)/L;
  if(s<-.08||s>1.34||abs(p.y)>L*.5) return vec4(0);
  float spine=b*L*.38*pow(clamp(s,0.,1.3),2.);
  float dy=p.y-spine;
  float w=koiW(s,L);
  float e=L*(.018+soft);
  float body=smoothstep(e,-e,abs(dy)-w)*smoothstep(-.02,.03,s)*smoothstep(.95,.86,s);
  /* the tail: a fan, forked in the middle */
  float fs=clamp((s-.8)/.5,0.,1.);
  float fw=L*(.03+.17*pow(fs,.85));
  float tip=1.12+.2*abs(dy)/(L*.2);
  float fin=smoothstep(e,-e,abs(dy)-fw)*smoothstep(.78,.84,s)*smoothstep(e/L,-e/L,s-tip);
  /* side fins, swept back */
  float pf=0.;
  for(int k=0;k<2;k++){
    float sd=k==0?1.:-1.;
    vec2 c=vec2(L*.5-L*.25,spine+sd*koiW(.25,L)*.85);
    vec2 f=rot(p-c,sd*-.9-PI);
    f.x-=L*.06;
    pf=max(pf,smoothstep(1.,.75,length(f/vec2(L*.075,L*.032))));
  }
  float lat=clamp(dy/max(w,1e-4),-1.,1.);
  vec3 white=vec3(.975,.955,.925),red=vec3(.9,.3,.13),gold=vec3(1.,.73,.33),blk=vec3(.09,.09,.11),orange=vec3(.98,.5,.2);
  vec2 lp=vec2(s*7.,dy/L*9.)+ps*13.;
  float n=gn(lp)+.35*gn(lp*2.3)+.12;
  vec3 col=white;
  if(kind<.5){ col=mix(white,red,smoothstep(.02,.1,n)*smoothstep(.86,.6,s)); }
  else if(kind<1.5){ col=mix(gold,vec3(1.,.9,.62),.6*exp(-lat*lat*5.)); }
  else if(kind<2.5){ col=mix(white,red,smoothstep(.06,.14,n)*smoothstep(.86,.6,s)); col=mix(col,blk,smoothstep(.36,.42,gn(lp*1.7+4.))*smoothstep(.12,.3,s)*smoothstep(.85,.55,s)); }
  else { col=mix(orange,blk,smoothstep(.2,.3,gn(lp*1.2+9.))*smoothstep(.15,.3,s)*smoothstep(.8,.5,s)); }
  col*=1.-.26*lat*lat;
  col+=.09*exp(-lat*lat*10.)*smoothstep(.15,.4,s)*smoothstep(.8,.6,s);
  /* eyes */
  for(int k=0;k<2;k++){ float sd=k==0?1.:-1.; float ed=length(vec2((s-.075)*L,dy-sd*koiW(.075,L)*.72)); col=mix(col,blk*1.4,smoothstep(L*.014,L*.006,ed)*.85); }
  vec3 fc=mix(col,white,.55);
  if(kind>.5&&kind<1.5) fc=mix(gold,white,.4);
  float streak=.78+.22*sin(dy/L*90.);
  float fa=max(fin*.62*streak,pf*.5);
  vec3 c=mix(fc,col,body);
  float a=max(body,fa);
  return vec4(c,a);
}

vec4 pad(vec2 p,float r,float notch,float ps){
  float d=length(p),ang=atan(p.y,p.x);
  float wob=r*(1.+.03*sin(ang*5.+ps*6.)+.025*gn(p/r*3.+ps));
  float da=abs(mod(ang-notch+PI,2.*PI)-PI);
  float cut=smoothstep(.07,.13,da)+smoothstep(r*.08,0.,d);
  float a=smoothstep(wob,wob-r*.03,d)*sat(cut);
  vec3 g1=vec3(.2,.4,.3),g2=vec3(.5,.68,.46);
  vec3 col=mix(g1,g2,.45+.55*(gn(p/r*1.6+ps*4.)*.5+.5));
  float vein=pow(abs(sin(ang*9.+ps*3.)),60.)*smoothstep(r*.15,r*.7,d);
  col=mix(col,g2*1.12,vein*.5);
  col+=vec3(.12,.12,.06)*smoothstep(r*.8,r,d);
  col+=.09*dot(p/max(d,1e-4),normalize(vec2(1.,1.2)))*smoothstep(r*.2,r,d);
  return vec4(col,a);
}

vec4 lotus(vec2 p,float r,float a0){
  p=rot(p,a0);
  float d=length(p),ang=atan(p.y,p.x);
  vec3 col=vec3(0);float a=0.;
  for(int l=0;l<3;l++){
    float fl=float(l),n=8.-fl*2.,R=r*(1.-fl*.28),off=fl*.4;
    float k=pow(abs(cos((ang+off)*n*.5)),.7);
    float edge=R*(.42+.58*k);
    float pa=smoothstep(edge,edge-r*.035,d);
    vec3 pc=mix(vec3(.99,.95,.95),vec3(.95,.58,.68),smoothstep(R*.35,R,d)*(.6+.4*k));
    pc*=.86+.14*k+fl*.03;
    pc*=1.-.25*smoothstep(edge-r*.08,edge,d)*(1.-k);
    col=mix(col,pc,pa);a=max(a,pa);
  }
  float c=smoothstep(r*.2,r*.16,d);
  vec3 pod=mix(vec3(.98,.84,.42),vec3(.85,.66,.25),smoothstep(r*.05,r*.18,d));
  col=mix(col,pod,c);
  return vec4(col,a);
}

vec3 water(vec2 q,vec2 off,out float glow){
  vec2 L=vec2(E.x*.85,E.y*1.05);
  float ld=length((q-L)*vec2(.85,1.));
  glow=exp(-ld*ld*1.5)*(.55+.45*K[2]);
  float dn=fbm(q*1.8+off)*.5+.5;
  vec3 deep=vec3(.04,.2,.23),mid=vec3(.13,.42,.43),aqua=vec3(.5,.78,.72),peach=vec3(.99,.81,.67),cream=vec3(1.,.95,.88);
  vec3 c=mix(deep,mid,smoothstep(.25,.75,dn));
  c=mix(c,aqua,sat(glow*.85));
  c=mix(c,peach,sat(glow*glow*.95));
  float cau=pow(1.-abs(gn(q*13.+off*1.3+fbm3(q*3.)*1.5)),7.);
  c+=cream*cau*.11*(.3+glow);
  return c;
}

vec3 koiScene(vec2 q){
  vec2 off=OFF(1.);
  float glow;
  vec3 c=water(q,off,glow);
  float koiA=0.,petA=0.;
  /* the fish circle the middle, the way koi do */
  float base=R(3.)*6.283;
  float ring=.24+.04*R(4.);
  float dir=R(5.)>.5?1.:-1.;
  float count=2.+3.*K[0];
  vec4 fish=vec4(0);
  float shade=0.;
  for(int i=0;i<5;i++){
    float fi=float(i);
    float show=sat(count-fi);
    if(show<=0.||uBare>.5) continue;
    float th=base+fi*1.256+(R(10.+fi)-.5)*.7;
    vec2 at=vec2(cos(th)*E.x*1.25,sin(th)*E.y*1.1)*ring*2.+vec2(R(20.+fi)-.5,R(30.+fi)-.5)*.1;
    float head=th+dir*PI*.5+(R(40.+fi)-.5)*.6;
    /* not every pond has its fish in a ring: some swim one way, some idle in a loose group */
    float mode=floor(R(6.)*3.);
    if(mode>.5&&mode<1.5){
      vec2 d=vec2(cos(base),sin(base)),n=vec2(-d.y,d.x);
      at=d*(fi-2.)*.2*vec2(E.x*1.3,E.y*1.2)+n*(R(20.+fi)-.5)*.34+n*sin(fi*1.7+base)*.06;
      head=base+(R(40.+fi)-.5)*.5;
    } else if(mode>1.5){
      vec2 g=vec2(cos(base),sin(base))*E*.38;
      at=g+vec2(cos(fi*2.4+base),sin(fi*2.4+base))*(.1+.07*fi)*vec2(1.2,1.)+vec2(R(20.+fi)-.5,R(30.+fi)-.5)*.1;
      if(fi>2.5) at=-g*1.1+vec2(R(20.+fi)-.5,R(30.+fi)-.5)*.25;
      head=fi*2.4+base+dir*PI*.5+(R(40.+fi)-.5)*1.2;
    }
    float L=(.26+.1*R(50.+fi))*(.85+.15*K[0]);
    float bend=dir*(.25+.35*R(60.+fi));
    float kind=floor(R(70.+fi)*4.);
    float depth=.12+.25*R(80.+fi);
    vec2 p=rot(q-at,head);
    vec2 ps=rot(q-at-vec2(.022,-.03)*(1.+depth*2.),head);
    shade=max(shade,koi(ps,L,bend,kind,fi,.05+depth*.06).a*show);
    vec4 k=koi(p,L,bend,kind,R(90.+fi),depth*.02);
    k.a*=show;
    if(k.a>fish.a){ fish=vec4(mix(k.rgb,c,depth*.55),k.a); }
  }
  c*=1.-shade*.32;
  c=mix(c,fish.rgb,fish.a);
  koiA=fish.a;
  /* the surface: rings from a drop, and a sheen where the light is */
  vec2 drop=vec2(R(100.)-.5,R(101.)-.5)*E*1.4;
  float dd=length(q-drop);
  c+=vec3(1.,.95,.88)*sin(dd*150.-R(102.)*6.)*exp(-dd*7.)*smoothstep(0.,.03,dd)*.045*(.4+glow);
  float sheen=smoothstep(.15,.6,fbm(vec2(q.x*2.2,q.y*7.)+off*.7))*glow;
  c+=vec3(1.,.93,.84)*sheen*.18;
  /* lily pads, kept towards the edges */
  float padA=0.;
  if(uBare<.5){
    for(int i=0;i<4;i++){
      float fi=float(i);
      float cor=fi*1.5708+R(110.+fi)*1.2;
      vec2 at=vec2(cos(cor),sin(cor))*E*vec2(.82,.8)+vec2(R(120.+fi)-.5,R(130.+fi)-.5)*.12;
      float r=(.07+.05*R(140.+fi))*(.7+.3*K[4]);
      if(R(150.+fi)>.25+.6*K[4]) continue;
      vec4 sh=pad(q-at-vec2(.018,-.024),r*1.04,R(160.+fi)*6.283,fi);
      c*=1.-smoothstep(0.,1.,sh.a)*.3;
      OBJ=max(OBJ,sh.a*.6);
      vec4 pd=pad(q-at,r,R(160.+fi)*6.283,fi);
      pd.rgb=mix(pd.rgb,vec3(1.,.9,.78),glow*.22);
      c=mix(c,pd.rgb,pd.a);
      padA=max(padA,pd.a);
    }
  }
  /* something painted in */
  if(uKind>.5){
    vec2 at=uThing.xy; float sz=uThing.w;
    if(uKind<1.5){
      vec4 sh=pad(q-at-vec2(.02,-.026),sz*1.1,uThing.z+2.,3.);
      c*=1.-sh.a*.3;
      vec4 pd=pad(q-at,sz*1.05,uThing.z+2.,3.); c=mix(c,pd.rgb,pd.a);
      vec4 ls=lotus(q-at-vec2(.012,-.016),sz*.78,uThing.z); c*=1.-ls.a*.22;
      vec4 lo=lotus(q-at,sz*.75,uThing.z); lo.rgb=mix(lo.rgb,vec3(1.,.92,.85),glow*.2); c=mix(c,lo.rgb,lo.a);
      padA=max(padA,pd.a);
    } else if(uKind<2.5){
      float d=length(q-at);
      c+=vec3(1.,.66,.34)*exp(-d*d/(sz*sz*3.))*.55;
      vec2 lp=rot(q-at,uThing.z);
      float box=length(max(abs(lp)-sz*.36,0.))-sz*.12;
      float la=smoothstep(sz*.03,-sz*.03,box);
      vec3 lc=mix(vec3(1.,.9,.62),vec3(.98,.5,.25),smoothstep(-sz*.4,0.,box));
      lc*=.92+.08*sin(length(lp)/sz*28.);
      vec4 sh=vec4(0,0,0,smoothstep(sz*.08,-sz*.08,length(max(abs(lp-vec2(.02,-.025))-sz*.36,0.))-sz*.12));
      c*=1.-sh.a*.2;
      c=mix(c,lc,la);
    } else {
      float L=sz*1.9;
      vec2 p=rot(q-at,uThing.z);
      float kd=uKind<3.5?0.:1.;
      vec2 ps=rot(q-at-vec2(.022,-.03),uThing.z);
      float bd=(uTS>.5?.42:-.42)*(.6+.8*fract(uTS*7.3));
      c*=1.-koi(ps,L,bd,kd,7.,.06).a*.3;
      vec4 k=koi(p,L,bd,kd,uTS*9.,.004);
      c=mix(c,mix(k.rgb,c,.15),k.a);
      koiA=max(koiA,k.a);
    }
    OBJ=max(OBJ,1.-step(length(q-uThing.xy),uThing.w*(uKind<2.5?1.1:1.)));
  }
  /* petals drifting in a loose stream */
  vec2 g=q*11.;
  float band=smoothstep(.1,.5,fbm3(q*1.4+off*.3)*.5+.5+.15*K[3]);
  for(int iy=-1;iy<=1;iy++) for(int ix=-1;ix<=1;ix++){
    vec2 cell=floor(g)+vec2(ix,iy);
    float hh=h21(cell+off);
    if(hh>(.05+.2*K[3])*band*1.2) continue;
    vec2 at=(cell+.5+(vec2(h21(cell+3.1),h21(cell+7.7))-.5)*.8)/11.;
    float sz=.012+.009*h21(cell+1.3);
    vec2 p=rot(q-at,h21(cell+5.)*6.283);
    vec2 sp=rot(q-at-vec2(.004,-.006),h21(cell+5.)*6.283);
    float sh=smoothstep(1.2,.6,length(sp/vec2(sz,sz*.64)));
    c*=1.-sh*.18;
    float pe=smoothstep(1.,.86,length(p/vec2(sz,sz*.64)))*smoothstep(.24,.3,length((p-vec2(sz,0.))/sz));
    vec3 pc=mix(vec3(.96,.7,.76),vec3(1.,.95,.95),smoothstep(-sz,sz*.6,p.x));
    pc=mix(pc,vec3(1.,.9,.82),glow*.25);
    c=mix(c,pc,pe);
    petA=max(petA,pe);
  }
  /* mist, thicker towards the light */
  float m=smoothstep(.35,.95,fbm(q*1.2+off*.2+vec2(0,.3))*.5+.5+q.y*.35+glow*.25)*(.25+.55*K[1]);
  c=mix(c,vec3(.98,.93,.88),sat(m)*.7);
  c+=vec3(1.,.8,.62)*glow*.12;
  OBJ=max(OBJ,max(max(koiA,padA),smoothstep(.05,.6,shade)*.6));
  K[0]=koiA; K[1]=sat(m*1.4); K[2]=glow; K[3]=petA; K[4]=sat(1.-koiA-petA)*(.4+.6*smoothstep(.6,.2,glow));
  return c;
}

vec3 cloudScene(vec2 q,vec2 uv){
  vec2 off=OFF(2.);
  float hz=-.02+(R(3.)-.5)*.08;
  float sx=(R(4.)-.5)*E.x*1.1;
  vec2 sun=vec2(sx,hz+.09);
  float y=q.y-hz;
  vec3 top=vec3(.52,.66,.82),hi=vec3(.86,.83,.86),warm=vec3(1.,.83,.62),gold=vec3(1.,.9,.74);
  warm=mix(hi,warm,sat(.25+.75*K[1]));
  vec3 c=mix(warm,hi,smoothstep(0.,.28,y));
  c=mix(c,top,smoothstep(.18,.7,y));
  float sd=length(q-sun);
  float sunG=exp(-sd*4.5)*(.5+.5*K[1]);
  c=mix(c,gold,sat(sunG*1.1));
  c+=vec3(1.,.85,.6)*exp(-sd*sd*60.)*.3*K[1];
  /* thin high cloud streaks catching the light */
  float st=smoothstep(.55,.85,fbm(vec2(q.x*1.6,q.y*9.)+off)*.5+.5)*smoothstep(.06,.3,y);
  c=mix(c,mix(vec3(1.,.9,.85),gold,sunG),st*.45);
  float skyA=smoothstep(-.02,.1,y);
  float disc=smoothstep(.034,.026,sd)*K[1];
  /* peaks: two ridges, the far one paler */
  float pk=0.;
  for(int i=0;i<2;i++){
    float fi=float(i);
    float x=q.x*(2.2+fi*1.3)+off.x*(1.+fi);
    float ridge=hz+.005+(.13-fi*.05)*K[2]*(pow(1.-abs(gn(vec2(x,fi*3.))),3.)*1.1+.25*(1.-abs(gn(vec2(x*2.7,fi+2.))))+.08*gn(vec2(x*8.,fi))-.35);
    float a=smoothstep(.003,-.003,q.y-ridge);
    float lit=sat(.5+gn(vec2(x*3.,4.+fi))*1.5-.25*clamp((q.x-sun.x)*3.,-1.,1.));
    vec3 pc=mix(vec3(.42,.48,.62),vec3(.7,.69,.74),fi*.6);
    pc=mix(pc,mix(pc,gold,.5),lit*.5);
    pc=mix(pc,c,.18+fi*.12);
    c=mix(c,pc,a);
    pk=max(pk,a);
  }
  c+=vec3(1.,.97,.9)*disc*(1.-pk);
  /* the cloud sea: rows of round puffs, small and hazy far off, big and lit up close */
  float cl=0.;
  vec3 haze=mix(warm,hi,.35);
  for(int i=0;i<6;i++){
    float fi=float(i),t=fi/5.;
    float base=hz-.012-pow(t,1.3)*(E.y+hz)*1.12;
    base+=gn(vec2(q.x*(1.1+t),fi*5.+off.y))*mix(.012,.07,t)+(K[0]-1.)*mix(.015,.07,t);
    float wc=mix(.028,.15,t)*(.8+.3*K[0]);
    vec3 shd=mix(vec3(.6,.65,.77),vec3(.74,.71,.77),exp(-pow((q.x-sun.x)*1.4,2.))*.5);
    vec3 body=mix(shd,haze,(1.-t)*(1.-t)*.6);
    float ba=smoothstep(.002,-.002,q.y-base);
    c=mix(c,body,ba);
    cl=max(cl,ba);
    float cx0=floor(q.x/wc);
    for(int pass=0;pass<2;pass++){
      for(int k=-2;k<=2;k++){
        float cell=cx0+float(k);
        if(mod(cell,2.)!=float(pass)) continue;
        vec2 hc=vec2(cell,fi*17.)+floor(off);
        float r=wc*(.75+.7*h21(hc));
        vec2 cc=vec2((cell+.5+(h21(hc+3.)-.5)*.5)*wc,base+r*(.1+.45*h21(hc+7.))-r*.35-float(pass)*r*.12);
        vec2 d=q-cc;
        float dl=length(d);
        float a=smoothstep(r,r*(.72-.1*t),dl+fbm(d/r*1.7+hc)*r*.32);
        if(a<=0.) continue;
        vec2 n=d/r;
        vec2 sd=normalize(vec2((sun.x-cc.x)*.8,1.));
        float lit=sat(dot(n,sd)*.45+.55+.18*fbm3(d/r*2.5+hc*.3));
        float near=exp(-pow((cc.x-sun.x)*1.5,2.));
        vec3 lc=mix(vec3(1.,.95,.91),gold,sat(near*.6));
        vec3 pc=mix(shd,lc,lit);
        pc+=vec3(1.,.9,.75)*near*smoothstep(.5,1.,dl/r)*sat(n.y)*.2;
        pc=mix(pc,haze,(1.-t)*(1.-t)*.55);
        c=mix(c,pc,a);
        cl=max(cl,a);
      }
    }
  }
  /* a few birds */
  float bd=0.,bh=0.;
  if(K[4]>.05){
    for(int i=0;i<5;i++){
      float fi=float(i);
      vec2 at=sun+vec2(-.25+fi*.07*(R(200.)>.5?1.:-1.)+R(210.+fi)*.05,.12+R(220.+fi)*.12)*vec2(E.x*1.2,1.);
      vec2 p=(q-at)/(.012+.004*R(230.+fi));
      float wv=abs(p.x);
      float wing=abs(p.y-(.5*wv-.3*wv*wv)*1.2)-.1*(1.-wv*.6);
      float vis=sat(K[4]*2.-fi*.35);
      bd=max(bd,smoothstep(.12,0.,wing)*step(wv,1.)*vis);
      bh=max(bh,exp(-dot(q-at,q-at)/.0009)*vis);
    }
    c=mix(c,vec3(.25,.26,.32),bd*.75);
  }
  K[0]=cl; K[1]=sat(sunG*1.4+smoothstep(.06,0.,sd)); K[2]=pk*(1.-cl); K[3]=skyA*(1.-pk)*(1.-cl)*(1.-sat(sunG)); K[4]=max(bd,bh);
  return c;
}

vec3 jellyScene(vec2 q){
  vec2 off=OFF(3.);
  float y=q.y;
  vec3 top=vec3(.55,.86,.84),mid=vec3(.12,.47,.55),deep=vec3(.02,.12,.2);
  vec3 c=mix(mid,top,smoothstep(-.1,E.y*1.05,y));
  c=mix(deep,c,smoothstep(-E.y*1.1,.1,y)*(1.1-.1*K[3])-.1*(K[3]-1.));
  /* light falling from the surface */
  float ang=(q.x+.1)/(E.y*1.5-y+.4);
  float rays=pow(sat(fbm3(vec2(ang*7.+off.x,off.y))*.9+.5),3.)*smoothstep(-E.y,E.y,y);
  c+=vec3(.75,.98,.92)*rays*.22*K[1];
  float jl=0.,gl=0.;
  for(int i=0;i<3;i++){
    float fi=float(i);
    vec2 at=vec2((R(10.+fi)-.5)*E.x*1.4,(R(20.+fi)-.5)*.45+.05);
    if(i==0) at=vec2((R(10.)-.5)*.25,.08);
    float sz=i==0?.22:.09+.05*R(30.+fi);
    float tilt=(R(40.+fi)-.5)*.6;
    vec2 p=rot(q-at,tilt)/sz;
    float fade=i==0?1.:.55;
    /* tentacles first, behind */
    float tn=0.;
    for(int t=0;t<7;t++){
      float ft=float(t);
      float x0=(ft/6.-.5)*1.6;
      float yy=-p.y-.05;
      if(yy<0.||yy>3.2) continue;
      float x=x0*(1.-yy*.08)+sin(yy*3.+ft*1.7+R(50.+fi)*6.)*.12*yy;
      tn=max(tn,smoothstep(.035,0.,abs(p.x-x))*smoothstep(3.2,.4,yy));
    }
    /* frilly arms in the middle */
    float arm=0.;
    for(int t=0;t<2;t++){
      float ft=float(t);
      float yy=-p.y-.1;
      if(yy<0.||yy>2.) continue;
      float x=(ft-.5)*.25+sin(yy*4.5+ft*2.)*.14;
      float wd=.13*(1.-yy/2.)*(.75+.25*sin(yy*25.));
      arm=max(arm,smoothstep(wd,wd*.4,abs(p.x-x)));
    }
    float rim=-.18+.05*sin(p.x*22.)*smoothstep(1.,.6,abs(p.x));
    float d=length(p*vec2(1.,1.25));
    float bell=smoothstep(1.,.96,d)*smoothstep(rim-.03,rim+.03,p.y);
    float fres=smoothstep(.6,1.,d)*bell;
    float inner=smoothstep(.75,.2,d)*bell;
    float org=0.;
    for(int t=0;t<4;t++){ float ft=float(t); vec2 g=vec2(cos(ft*1.57+.4),sin(ft*1.57+.4))*.3*vec2(1.,.7)+vec2(0,.12); org=max(org,smoothstep(.16,.06,abs(length(p-g)-.1))); }
    vec3 pink=vec3(1.,.74,.7),glowc=vec3(.95,.98,.92);
    vec3 jc=c;
    jc+=pink*tn*.38*fade;
    jc+=mix(pink,vec3(1.,.88,.8),.4)*arm*.45*fade;
    jc=mix(jc,mix(jc,glowc,.22),inner*fade);
    jc+=glowc*fres*.42*fade+pink*org*bell*.22*fade;
    jc+=pink*exp(-d*d*1.1)*.18*fade*K[4];
    c=jc;
    jl=max(jl,max(bell,max(tn,arm)*.8)*fade);
    gl=max(gl,exp(-d*d*.7)*fade);
  }
  /* marine snow, some near and out of focus */
  float sn=0.;
  vec2 g=q*16.;
  for(int iy=-1;iy<=1;iy++) for(int ix=-1;ix<=1;ix++){
    vec2 cell=floor(g)+vec2(ix,iy);
    float hh=h21(cell+off);
    if(hh>.32*K[2]) continue;
    vec2 at=(cell+.5+(vec2(h21(cell+3.),h21(cell+9.))-.5)*.9)/16.;
    float big=h21(cell+2.);
    float r=big>.9?.022:.003+.003*big;
    float s=smoothstep(r,r*(big>.9?.3:.2),length(q-at))*(big>.9?.18:.7);
    sn=max(sn,s);
  }
  c+=vec3(.9,1.,.97)*sn*.6;
  K[0]=jl; K[1]=rays*smoothstep(-.1,.3,y); K[2]=sn; K[3]=sat(1.-smoothstep(-E.y,.2,y))*(1.-jl); K[4]=gl;
  return c;
}

vec3 grade(vec3 c,float l){
  vec3 day=pow(c,vec3(1.05))*vec3(.98,1.02,1.05)+vec3(.0,.01,.02);
  vec3 dusk=mix(c*vec3(1.08,.84,.78),vec3(lum(c))*vec3(1.1,.7,.62),.25)+vec3(.04,.0,.02);
  vec3 night=pow(c,vec3(1.4))*vec3(.3,.42,.62)+vec3(.0,.02,.05)+smoothstep(.75,1.,lum(c))*vec3(.35,.38,.4);
  vec3 r=c;
  r=mix(r,day,sat(l)*(1.-step(1.5,l)));
  r=mix(r,dusk,sat(l-1.)*step(1.,l)*(1.-sat(l-2.)));
  r=mix(r,night,sat(l-2.));
  return r;
}

void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  A=uRes.x/uRes.y; E=.5*vec2(max(A,1.),max(1./A,1.));
  vec2 q=qOf(uv);
  for(int i=0;i<5;i++) K[i]=uW[i];
  vec3 c;
  if(uScene==0) c=koiScene(q);
  else if(uScene==1) c=cloudScene(q,uv);
  else c=jellyScene(q);
  c=grade(c,uLight);
  /* lanterns stay warm at night */
  if(uKind>1.5&&uKind<2.5&&uScene==0){ float d=length(q-uThing.xy); c+=vec3(1.,.6,.3)*exp(-d*d/(uThing.w*uThing.w*1.5))*.35*sat(uLight-1.5); }
  if(uShow>0){ float k=uShow>5?OBJ:K[uShow-1]; o=vec4(k,k,k,1.); return; }
  c+=(h21(gl_FragCoord.xy)-.5)/255.;
  o=vec4(clamp(c,0.,1.),1.);
}
`

/* ---------------------------------------------------------------- developing */
const DEVELOP = /* glsl */ `
uniform sampler2D uA,uB,uR,uH,uP,uH2;
uniform float uHm;
uniform float uPaint,uTime;
uniform vec2 uRes,uOrigin,uTexB;
uniform float uHasA,uHasR,uMix,uNoise,uStep,uGrain,uHeat,uWipe,uSm;
uniform int uSa,uSb;
out vec4 o;
${COMMON}
float devLod;
float wB(vec2 uv){
  if(uWipe>=0.){ float d=(uv.x+(1.-uv.y))*.5; return smoothstep(uWipe+.035,uWipe-.035,d*1.08-.04); }
  float w=uMix;
  if(uHasR>.5) w*=smoothstep(.02,.98,textureLod(uR,uv,1.2).a);
  return w;
}
vec3 soft(sampler2D t,vec2 uv,float lod,vec2 sz){
  if(lod<.35) return textureLod(t,uv,lod).rgb;
  vec2 d=exp2(lod)*.55/sz;
  return (textureLod(t,uv+vec2(d.x,d.y*.4),lod).rgb+textureLod(t,uv+vec2(-d.x*.4,d.y),lod).rgb+textureLod(t,uv-vec2(d.x,d.y*.4),lod).rgb+textureLod(t,uv-vec2(-d.x*.4,d.y),lod).rgb)*.25;
}
vec3 src(vec2 uv,float lod){
  vec3 b=soft(uB,uv,lod+devLod,uTexB);
  if(uHasA<.5) return b;
  vec3 a=soft(uA,uv,lod,uTexB);
  return mix(a,b,wB(uv));
}
float grainAt(vec2 p){ return h21(floor(p)+uGrain*7.)-.5; }
vec3 natural(vec2 uv){
  vec3 c=src(uv,0.);
  vec3 bl=src(uv,4.5);
  c+=max(bl-.62,0.)*.4;
  float v=length((uv-.5)*vec2(1.1,1.));
  return c*(1.-.16*smoothstep(.3,.85,v));
}
float deckle(vec2 uv,vec2 px){
  vec2 e=min(uv,1.-uv)*uRes/min(uRes.x,uRes.y);
  float m=min(e.x,e.y);
  return smoothstep(.012,.045,m+(fbm3(px*.02)*.02));
}
vec3 watercolor(vec2 uv,vec2 px){
  vec2 w=vec2(fbm3(uv*4.),fbm3(uv*4.+7.3));
  vec2 u=uv+w*.016;
  vec3 c=src(u,1.8);
  vec3 s=src(u,4.2);
  vec3 wash=mix(s,c,.45);
  wash=mix(vec3(lum(wash)),wash,.88);
  float edge=sat(length(c-s)*3.);
  wash*=1.-edge*.3;
  vec3 paper=vec3(.975,.96,.93);
  vec3 col=paper*mix(vec3(1.),wash,.8);
  col=mix(col,paper,smoothstep(.55,.78,fbm3(uv*9.+3.)*.5+.5)*.2);
  col=mix(col,paper,smoothstep(.78,.97,lum(c))*.5);
  col*=1.-h21(floor(px*.5))*(1.-lum(col))*.12;
  col*=.975+.04*(fbm3(px*.06)*.5+.5);
  return mix(paper,col,deckle(uv,px));
}
vec3 film(vec2 uv,vec2 px){
  vec2 d=(uv-.5)*.003;
  vec3 c=vec3(src(uv+d,0.).r,src(uv,0.).g,src(uv-d,0.).b);
  vec3 hal=src(uv,4.2);
  c+=vec3(1.,.42,.22)*max(lum(hal)-.6,0.)*.75;
  c=mix(c,c*c*(3.-2.*c),.45);
  c=c*vec3(.9,.92,.88)+vec3(.06,.05,.03);
  c*=mix(vec3(.96,1.02,1.),vec3(1.06,1.,.9),smoothstep(.3,.8,lum(c)));
  c+=grainAt(px*.7)*.075*(1.-lum(c)*.5);
  float v=length((uv-.5)*vec2(1.15,1.));
  return c*(1.-.3*smoothstep(.25,.9,v));
}
vec3 ink(vec2 uv,vec2 px){
  vec2 w=vec2(fbm3(uv*8.),fbm3(uv*8.+3.1));
  vec3 cc=src(uv+w*.006,1.6);
  vec3 sm=src(uv+w*.006,3.8);
  float L=lum(cc),S=max(cc.r,max(cc.g,cc.b))-min(cc.r,min(cc.g,cc.b));
  float edge=smoothstep(.05,.35,length(cc-sm));
  float M=lum(src(uv,9.));
  float red=smoothstep(.12,.35,cc.r-cc.b)*smoothstep(.2,.45,S);
  float k=sat(.3+(M-L)*1.8)*.85+edge*.3+S*.25*(1.-red);
  k=smoothstep(.1,1.,k);
  float t=k*3.,band=(floor(t)+smoothstep(.3,.7,fract(t)))/3.;
  k=mix(k,band,.5);
  vec3 paper=vec3(.955,.94,.9),inkc=vec3(.12,.14,.17);
  vec3 col=mix(paper,inkc,k*.9);
  col=mix(col,mix(paper,vec3(.86,.36,.24),.85),red*.85);
  col*=.975+.045*(fbm3(px*.05)*.5+.5);
  /* the artist's seal */
  float m=min(uRes.x,uRes.y);
  vec2 sp=(px-vec2(uRes.x-m*.09,m*.09))/m;
  float box=max(abs(sp.x),abs(sp.y*.8));
  float seal=smoothstep(.032,.029,box)*(1.-smoothstep(.0,.004,abs(box-.025))*.0);
  float marks=smoothstep(.004,.0,abs(sp.x+.008))*step(abs(sp.y),.026)+smoothstep(.004,.0,abs(sp.y-.006))*step(abs(sp.x),.02)+smoothstep(.004,.0,abs(sp.x-.012))*step(-.01,sp.y)*step(sp.y,.026);
  seal*=1.-sat(marks)*.85;
  seal*=smoothstep(.2,.45,fbm3(px*.12)*.5+.6);
  col=mix(col,vec3(.7,.2,.15),seal*.85);
  return col;
}
vec3 dream(vec2 uv){
  vec3 c=src(uv,.9);
  vec3 b=src(uv,5.);
  c=1.-(1.-c)*(1.-b*.5);
  c=mix(vec3(lum(c)),c,.78);
  c=mix(c,vec3(1.,.965,.95),.12);
  return c;
}
vec3 look(int s,vec2 uv,vec2 px){
  if(s==1) return watercolor(uv,px);
  if(s==2) return film(uv,px);
  if(s==3) return ink(uv,px);
  if(s==4) return dream(uv);
  if(s==5) return src(uv,0.);
  return natural(uv);
}
vec3 lnz(vec2 px,float s){
  vec2 c=px/9.+s*17.31;
  vec3 a=vec3(gn(c),gn(c+vec2(41.,17.)),gn(c+vec2(-23.,71.)));
  vec2 c2=px/3.5+s*5.1;
  vec3 b=vec3(gn(c2),gn(c2+vec2(11.,37.)),gn(c2+vec2(53.,-9.)));
  vec2 q=floor(px)+s*131.;
  vec3 p=vec3(h21(q),h21(q+33.),h21(q+71.))-.5;
  return .5+a*.85+b*.5+p*.22;
}
void main(){
  vec2 px=gl_FragCoord.xy-uOrigin;
  vec2 uv=px/uRes;
  devLod=pow(uNoise,.7)*7.;
  vec3 c=look(uSa,uv,px);
  if(uSm>0.) c=mix(c,look(uSb,uv,px),uSm);
  if(uNoise>0.){
    float w=uHasA<.5?1.:wB(uv);
    float a=uNoise*w;
    float s=floor(uStep),f=smoothstep(0.,1.,fract(uStep));
    vec3 n=mix(lnz(px,s),lnz(px,s+1.),f)-.5;
    float inky=(uSa==3?1.-uSm:0.)+(uSb==3?uSm:0.);
    n=mix(vec3(dot(n,vec3(.333))),n,.36*(1.-inky));
    vec3 mean=src(uv,9.);
    vec3 noisy=c+n*1.1*pow(a,2.);
    c=mix(noisy,mix(vec3(.5),mean,.7)+n*.82,smoothstep(.72,1.,a));
  }
  if(uHeat>0.){
    float h=smoothstep(.04,.65,mix(textureLod(uH2,uv,1.6).r,textureLod(uH,uv,1.6).r,uHm)*1.15);
    vec3 dim=mix(vec3(lum(c)),c,.25)*.3+.035;
    c=mix(c,mix(dim,c*1.03+vec3(.02,.015,.0),h),uHeat);
  }
  if(uPaint>0.){
    float m=smoothstep(.02,.98,textureLod(uP,uv,.9).a);
    float band=sat(m*(1.-m)*4.);
    c=mix(c,vec3(.97,.66,.55)*(.78+.3*lum(c)),m*.72*uPaint);
    c+=vec3(1.,.88,.82)*band*.12*uPaint;
  }
  if(uWipe>=0.&&uWipe<=1.){ float d=(uv.x+(1.-uv.y))*.5*1.08-.04; c+=vec3(1.,.97,.92)*exp(-pow((d-uWipe)/.03,2.))*.07; }
  c+=(h21(px+uStep*13.)-.5)/255.;
  o=vec4(clamp(c,0.,1.),1.);
}
`

const VERT = 'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}'

type Prog = { p: WebGLProgram; at: (n: string) => WebGLUniformLocation | null }

function build(gl: WebGL2RenderingContext, frag: string): Prog | null {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${src}`)
    gl.compileShader(s)
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)))
    return null
  }
  const spots = new Map<string, WebGLUniformLocation | null>()
  return { p, at: (n) => { if (!spots.has(n)) spots.set(n, gl.getUniformLocation(p, n)); return spots.get(n)! } }
}

export type Engine = {
  paint: (look: Look, w: number, h: number, /** Paint the mask of one part instead of the picture. */ part?: number) => Picture | null
  /** A canvas you drew on, such as a brush mask. Pass the same picture back to update it in place. */
  upload: (source: HTMLCanvasElement, into?: Picture | null) => Picture | null
  draw: (target: HTMLCanvasElement, show: Show) => void
  /** Develops into a new picture instead of a canvas, so an edit can become the picture you edit next. */
  bake: (show: Show, w: number, h: number) => Picture | null
  /** Reads a painted part back as numbers 0 to 1, small, for working out where things are. */
  sample: (pic: Picture, w: number, h: number) => Float32Array | null
}

let shared: { engine: Engine; users: number; end: () => void } | null = null

/** Borrow the engine. Give it back with the function this returns; the last one out turns the lights off. */
export function borrow(): [Engine | null, () => void] {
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

function make(): { engine: Engine; end: () => void } | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const scene = build(gl, SCENE), dev = build(gl, DEVELOP)
  if (!scene || !dev) return null
  const fb = gl.createFramebuffer()
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const owned = new Set<WebGLTexture>()
  const blank = texture(1, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  gl.generateMipmap(gl.TEXTURE_2D)

  function texture(w: number, h: number) {
    const t = gl!.createTexture()!
    gl!.bindTexture(gl!.TEXTURE_2D, t)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    owned.add(t)
    return t
  }
  const wrap = (tex: WebGLTexture, w: number, h: number): Picture => ({ tex, w, h, free: () => { if (owned.delete(tex)) gl.deleteTexture(tex) } })
  const fit = (w: number, h: number) => {
    if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h) }
  }

  const paint: Engine['paint'] = (look, w, h, part = 0) => {
    if (gl.isContextLost()) return null
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h))
    const t = texture(w, h)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    gl.viewport(0, 0, w, h)
    gl.useProgram(scene.p)
    const u = scene.at
    gl.uniform2f(u('uRes'), w, h)
    gl.uniform1f(u('uSeedA'), look.seed % 16777216)
    gl.uniform1f(u('uSeedB'), (look.near?.seed ?? look.seed) % 16777216)
    gl.uniform1f(u('uVary'), look.near?.by ?? 0)
    gl.uniform1f(u('uLight'), look.light ?? 0)
    gl.uniform1i(u('uScene'), SCENES.indexOf(look.scene))
    gl.uniform1i(u('uShow'), part)
    gl.uniform1fv(u('uW'), [0, 1, 2, 3, 4].map((i) => look.weights?.[i] ?? 1))
    const th = look.thing
    const A = w / h
    /* Picture coordinates into the scene's, where the short side runs from -0.5 to 0.5. */
    const tx = th ? (A >= 1 ? (th.x - 0.5) * A : th.x - 0.5) : 0
    const ty = th ? (A >= 1 ? 0.5 - th.y : (0.5 - th.y) / A) : 0
    gl.uniform4f(u('uThing'), tx, ty, th?.angle ?? 0, th ? th.size / Math.min(1, A >= 1 ? 1 : A) : 0)
    gl.uniform1f(u('uKind'), th ? THINGS.indexOf(th.kind) : 0)
    gl.uniform1f(u('uTS'), th?.seed ?? 0.3)
    gl.uniform1f(u('uBare'), look.bare ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return wrap(t, w, h)
  }

  const upload: Engine['upload'] = (source, into) => {
    if (gl.isContextLost()) return null
    const t = into && owned.has(into.tex) ? into.tex : texture(source.width, source.height)
    gl.bindTexture(gl.TEXTURE_2D, t)
    /* Canvas rows run top down and GL's bottom up; flip so a mask lands where it was painted. */
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D)
    return into && into.tex === t ? into : wrap(t, source.width, source.height)
  }

  const STYLE = (s?: Style) => Math.max(0, STYLES.indexOf(s ?? 'natural'))
  const develop = (show: Show, w: number, h: number, into: WebGLTexture | null) => {
    if (into) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0)
    } else { fit(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, null) }
    gl.viewport(0, 0, w, h)
    gl.useProgram(dev.p)
    const u = dev.at
    const b = show.b ?? show.a
    const bind = (name: string, unit: number, pic?: Picture | null) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, pic?.tex ?? blank); gl.uniform1i(u(name), unit) }
    bind('uA', 0, show.a); bind('uB', 1, b); bind('uR', 2, show.region); bind('uH', 3, show.heat); bind('uP', 4, show.paint); bind('uH2', 5, show.heatFrom ?? show.heat)
    gl.uniform2f(u('uRes'), w, h)
    gl.uniform2f(u('uOrigin'), 0, 0)
    gl.uniform2f(u('uTexB'), b?.w ?? w, b?.h ?? h)
    gl.uniform1f(u('uHasA'), show.a && show.b ? 1 : 0)
    gl.uniform1f(u('uHasR'), show.region ? 1 : 0)
    gl.uniform1f(u('uMix'), show.a && show.b ? (show.mix ?? 1) : 1)
    gl.uniform1f(u('uNoise'), Math.max(0, Math.min(1, show.noise ?? 0)))
    gl.uniform1f(u('uStep'), show.step ?? 0)
    gl.uniform1f(u('uGrain'), show.grain ?? 0)
    gl.uniform1f(u('uHeat'), show.heat ? (show.heatOn ?? 1) : 0)
    gl.uniform1f(u('uWipe'), show.wipe ?? -1)
    gl.uniform1f(u('uPaint'), show.paint ? (show.paintOn ?? 1) : 0)
    gl.uniform1f(u('uTime'), show.time ?? 0)
    gl.uniform1f(u('uHm'), show.heatFrom ? (show.heatMix ?? 1) : 1)
    gl.uniform1i(u('uSa'), STYLE(show.style))
    gl.uniform1i(u('uSb'), STYLE(show.toStyle))
    gl.uniform1f(u('uSm'), show.toStyle ? (show.styleMix ?? 0) : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  const draw: Engine['draw'] = (target, show) => {
    const out = target.getContext('2d')
    if (!out || gl.isContextLost()) return
    const w = target.width, h = target.height
    develop(show, w, h, null)
    out.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h)
  }
  const bake: Engine['bake'] = (show, w, h) => {
    if (gl.isContextLost()) return null
    const t = texture(w, h)
    develop(show, w, h, t)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.generateMipmap(gl.TEXTURE_2D)
    return wrap(t, w, h)
  }

  const sample: Engine['sample'] = (pic, w, h) => {
    if (gl.isContextLost()) return null
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pic.tex, 0)
    const px = new Uint8Array(pic.w * pic.h * 4)
    gl.readPixels(0, 0, pic.w, pic.h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    const outp = new Float32Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = Math.floor(((x + 0.5) / w) * pic.w), sy = Math.floor(((y + 0.5) / h) * pic.h)
      outp[(h - 1 - y) * w + x] = px[(sy * pic.w + sx) * 4] / 255
    }
    return outp
  }

  const end = () => {
    owned.forEach((t) => gl.deleteTexture(t))
    owned.clear()
    gl.deleteProgram(scene.p); gl.deleteProgram(dev.p)
    gl.deleteFramebuffer(fb); gl.deleteVertexArray(vao)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return { engine: { paint, upload, draw, bake, sample }, end }
}

/** A canvas's size in device pixels, capped so a big screen doesn't paint more than it shows. */
export const pixels = (el: HTMLElement, cap = 2) => {
  const k = Math.min(cap, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1)
  return { w: Math.max(2, Math.round(el.clientWidth * k)), h: Math.max(2, Math.round(el.clientHeight * k)) }
}

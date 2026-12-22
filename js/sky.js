// real sun position for the town, scattering sky, ray-marched clouds drawn into a slow panorama
import * as T from 'three';
import {G} from './shade.js';
import {rng,clamp,smooth,lerp,Q} from './core.js';
const quad=(()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));return g})();
const VS=`out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export class Pass{constructor(fs,u,o={}){this.m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:'in vec3 position;'+VS,fragmentShader:'precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;in vec2 v;'+fs,uniforms:u,depthTest:false,depthWrite:false,...o});this.q=new T.Mesh(quad,this.m);this.q.frustumCulled=false;this.s=new T.Scene();this.s.add(this.q);this.c=new T.OrthographicCamera(-1,1,1,-1,0,1)}
  run(r,t){r.setRenderTarget(t||null);r.render(this.s,this.c)}}
const ATM=/*glsl*/`
const float PI=3.14159265,Rg=6360e3,Rt=6440e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6),bO=vec3(.65e-6,1.881e-6,.085e-6);
uniform float mie;
float sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;return h<0.?-1.:-b+sqrt(h);}
float hitG(vec3 o,vec3 d){float b=dot(o,d),c=dot(o,o)-Rg*Rg,h=b*b-c;return h<0.?-1.:-b-sqrt(h);}
vec3 dens(float h){return vec3(exp(-h/8e3),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 sunT(vec3 p,vec3 s){float g=hitG(p,s);if(g>0.)return vec3(0.);float L=sph(p,s,Rt),dt=L/8.;vec3 o=vec3(0.);for(int i=0;i<8;i++)o+=dens(length(p+s*(float(i)+.5)*dt)-Rg)*dt;return exp(-(bR*o.x+vec3(mie*1.11)*o.y+bO*o.z));}
vec3 scatter(vec3 d,vec3 s,float E){vec3 o=vec3(0.,Rg+450.,0.);float g=hitG(o,d),L=g>0.?g:sph(o,d,Rt);float mu=dot(d,s),pR=.0596831*(1.+mu*mu),gg=.78,pM=.1193662*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));vec3 od=vec3(0.),r=vec3(0.);float t=0.;const int N=28;for(int i=0;i<N;i++){float a=float(i)/float(N),b=float(i+1)/float(N);float t0=L*a*a,t1=L*b*b,dt=t1-t0;vec3 p=o+d*(t0+t1)*.5;vec3 D=dens(length(p)-Rg)*dt;od+=D;vec3 Tv=exp(-(bR*od.x+vec3(mie*1.11)*od.y+bO*od.z));vec3 Ts=sunT(p,s);float up=max(dot(normalize(p),s)+.12,0.);vec3 ms=vec3(.050,.058,.066)*smoothstep(0.,.45,up);r+=Tv*(D.x*bR*(pR*Ts+ms)+D.y*vec3(mie)*(pM*Ts+ms));}return r*E;}
`;
export function sunDir(hour,day=278,lat=35.9){const d=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+day)/365),h=(hour-12)*15*Math.PI/180,l=lat*Math.PI/180;const sy=Math.sin(l)*Math.sin(d)+Math.cos(l)*Math.cos(d)*Math.cos(h);const e=-Math.cos(d)*Math.sin(h),n=Math.cos(l)*Math.sin(d)-Math.sin(l)*Math.cos(d)*Math.cos(h);return new T.Vector3(e,sy,-n).normalize()}
function trans(s,mie){const Rg=6360e3,Rt=6440e3,bR=[5.8e-6,13.5e-6,33.1e-6],bO=[.65e-6,1.881e-6,.085e-6],y=Rg+450,b=y*s.y,c=y*y-Rt*Rt,L=-b+Math.sqrt(b*b-c);let o=[0,0,0];for(let i=0;i<32;i++){const t=(i+.5)*L/32,px=s.x*t,py=y+s.y*t,pz=s.z*t,h=Math.hypot(px,py,pz)-Rg;o[0]+=Math.exp(-h/8e3)*L/32;o[1]+=Math.exp(-h/1200)*L/32;o[2]+=Math.max(0,1-Math.abs(h-25e3)/15e3)*L/32}return [0,1,2].map(i=>Math.exp(-(bR[i]*o[0]+mie*1.11*o[1]+bO[i]*o[2])))}
function noise3(n){ // tiling: r = billowy base, g/b = finer cell noise
  const r=rng(11),d=new Uint8Array(n*n*n*4),cells=(k)=>{const P=new Float32Array(k*k*k*3);for(let i=0;i<P.length;i++)P[i]=r();return(x,y,z)=>{x*=k;y*=k;z*=k;const X=Math.floor(x),Y=Math.floor(y),Zz=Math.floor(z);let m=9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const i=((X+a+k)%k+((Y+b+k)%k)*k+((Zz+c+k)%k)*k*k)*3,dx=X+a+P[i]-x,dy=Y+b+P[i+1]-y,dz=Zz+c+P[i+2]-z,q=dx*dx+dy*dy+dz*dz;if(q<m)m=q}return 1-Math.min(1,Math.sqrt(m))}};
  const val=k=>{const P=new Float32Array(k*k*k);for(let i=0;i<P.length;i++)P[i]=r();const g=(x,y,z)=>P[(x%k)+(y%k)*k+(z%k)*k*k];return(x,y,z)=>{x*=k;y*=k;z*=k;const X=x|0,Y=y|0,Zz=z|0;let u=x-X,v=y-Y,w=z-Zz;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const l=(a,b,t)=>a+(b-a)*t;return l(l(l(g(X,Y,Zz),g(X+1,Y,Zz),u),l(g(X,Y+1,Zz),g(X+1,Y+1,Zz),u),v),l(l(g(X,Y,Zz+1),g(X+1,Y,Zz+1),u),l(g(X,Y+1,Zz+1),g(X+1,Y+1,Zz+1),u),v),w)}};
  const w1=cells(4),w2=cells(8),w3=cells(14),v1=val(5),v2=val(10),v3=val(20);let i=0;for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i+=4){const a=x/n,b=y/n,c=z/n,A=w1(a,b,c),B=w2(a,b,c),D=w3(a,b,c),p=v1(a,b,c)*.55+v2(a,b,c)*.3+v3(a,b,c)*.15,wf=A*.62+B*.26+D*.12;d[i]=clamp((p*.45+wf*.75)-.12,0,1)*255;d[i+1]=B*255;d[i+2]=D*255;d[i+3]=p*255}
  const t=new T.Data3DTexture(d,n,n,n);t.format=T.RGBAFormat;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t}
export class Sky{
  constructor(renderer,scene){this.r=renderer;this.scene=scene;const hf={type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
    this.lut=new T.WebGLRenderTarget(256,128,{...hf,wrapS:T.RepeatWrapping});G.uSky.value=this.lut.texture;
    this.u={sun:{value:new T.Vector3(0,1,0)},E:{value:10},mie:{value:4e-6},night:{value:0}};
    this.pLut=new Pass(ATM+`uniform vec3 sun;uniform float E,night;out vec4 o;void main(){float az=(v.x-.5)*6.2831853,q=v.y*2.-1.,el=sign(q)*q*q*1.5707963;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));if(d.y<.004)d=normalize(vec3(d.x,.004,d.z));vec3 c=scatter(d,sun,E);float up=max(d.y,0.);c+=night*mix(vec3(.030,.036,.060),vec3(.007,.011,.026),pow(up,.45));o=vec4(max(c,0.),1.);}`,this.u);
    const[w,h]=Q.sky;this.cl=[0,1].map(()=>new T.WebGLRenderTarget(w,h,{...hf,wrapS:T.RepeatWrapping}));this.front=0;this.raw=new T.WebGLRenderTarget(w,h,{...hf,wrapS:T.RepeatWrapping,minFilter:T.NearestFilter,magFilter:T.NearestFilter});this.ph=0;this.pSm=new Pass(`uniform sampler2D tR;uniform vec2 px;out vec4 o;void main(){vec4 s=vec4(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=textureLod(tR,v+vec2(float(x),float(y))*px,0.);o=s/9.;}`,{tR:{value:this.raw.texture},px:{value:new T.Vector2(1/w,1/h)}});this.tile=0;this.mix=1;this.w=w;this.h=h;
    this.cu={...this.u,n3:{value:noise3(48)},cover:{value:.45},cdens:{value:1},t:{value:0},lut:{value:this.lut.texture},sunC:{value:new T.Vector3(1,1,1)},amb:{value:new T.Vector3(1,1,1)},storm:{value:0}};
    this.pCl=new Pass(ATM+/*glsl*/`uniform sampler3D n3;uniform sampler2D lut;uniform vec3 sun,sunC,amb;uniform float cover,cdens,t,storm,night;out vec4 o;
float h2(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float weather(vec2 p){float a=texture(n3,vec3(p*.000021,.13)).a*.62+texture(n3,vec3(p*.000055+.37,.61)).a*.38;return a;}
const float B0=1500.,B1=3100.;
float cloud(vec3 p,float hq){float hh=(p.y-B0)/(B1-B0);if(hh<0.||hh>1.)return 0.;vec2 q=p.xz+vec2(t*9.,t*4.);float w=weather(q);float cv=smoothstep(1.-cover-.17,1.-cover+.13,w);if(cv<.01)return 0.;float prof=smoothstep(0.,.07,hh)*(1.-smoothstep(.25+.55*cv,.5+.5*cv,hh));vec3 s=vec3(q.x,p.y,q.y);float n=texture(n3,s*.00023).r;float d=clamp((n-(1.-cv*prof*.98))/(max(cv*prof*.98,.02)),0.,1.);if(d>0.&&hq>.5){vec4 e=texture(n3,s*.0011+vec3(0.,t*.0006,0.));float er=e.g*.6+e.b*.4;vec4 e2=texture(n3,s*.0034);er=er*.72+e2.g*.28;d=clamp(d-er*(1.-d)*.62*mix(1.,.5,hh),0.,1.);}return d*cdens*mix(.7,1.25,hh);}
float hg(float m,float g){return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
void main(){float az=(v.x-.5)*6.2831853,el=v.y*v.y*1.5707963;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));if(d.y<.018){o=vec4(0.,0.,0.,1.);return;}
 float R=6360e3;vec3 oo=vec3(0.,R+450.,0.);float t0=sph(oo,d,R+B0),t1=sph(oo,d,R+B1);float far=min(t1,60000.);if(t0>58000.){o=vec4(0.,0.,0.,1.);return;}
 const int N=${Q.sky[0]>=3072?72:Q.sky[0]>=2048?56:44};float dt=(far-t0)/float(N);float j=h2(gl_FragCoord.xy);float T1=1.;vec3 L=vec3(0.);float mu=dot(d,sun);float ph=mix(hg(mu,.72),hg(mu,-.18),.42)+.018;float md=0.,mw=0.;
 for(int i=0;i<N;i++){float s=t0+(float(i)+j)*dt;vec3 w=oo+d*s;vec3 p=vec3(w.x,length(w)-R,w.z);float c=cloud(p,1.);if(c>.002){float od=0.;float st=70.;vec3 q=p;for(int k=0;k<6;k++){q+=sun*st;od+=cloud(q,k<3?1.:0.)*st;st*=1.75;}
   float ex=c*.030*dt;float be=exp(-od*.022)*.75+exp(-od*.0045)*.25*.55;float pw=1.-.55*exp(-c*8.);vec3 S=sunC*ph*be*pw*5.6+(amb*vec3(1.12,1.,.86)*mix(1.02,1.28,clamp((p.y-B0)/(B1-B0),0.,1.))+sunC*max(sun.y,0.)*vec3(.075,.068,.055)*(1.-clamp((p.y-B0)/900.,0.,1.)))*mix(1.,.38,storm);float tr=exp(-ex);L+=T1*(1.-tr)*S;md+=T1*(1.-tr)*s;mw+=T1*(1.-tr);T1*=tr;if(T1<.01)break;}}
 // thin high veil
 {float s=sph(oo,d,R+8200.);vec3 w=oo+d*s;vec2 q=(w.xz+vec2(t*22.,0.));float c=texture(n3,vec3(q*vec2(.000012,.00003),.3)).a*.6+texture(n3,vec3(q*vec2(.00004,.00012),.7)).r*.4;c=smoothstep(.52,.86,c)*.34*smoothstep(.02,.2,d.y);vec3 S=sunC*(hg(mu,.6)*1.6+.05)*2.2+amb*.5;L+=T1*c*S;T1*=1.-c;}
 float dist=mw>0.?md/mw:20000.;float hz=1.-exp(-dist*1.75e-5);float az2=v.x;vec3 sk=textureLod(lut,vec2(az2,.5+.5*sqrt(max(el,.03)*.63661977)),0.).rgb;L=mix(L,sk*(1.-T1),hz);float fd=smoothstep(.018,.07,d.y);L*=fd;T1=mix(1.,T1,fd);o=vec4(L,T1);}`,this.cu);
    this.du={...this.u,lut:{value:this.lut.texture},c0:{value:this.cl[0].texture},c1:{value:this.cl[1].texture},mx:{value:1},sunC:this.cu.sunC,moon:{value:new T.Vector3(.4,.6,.3).normalize()},disc:{value:1}};
    const fs=/*glsl*/`precision highp float;uniform sampler2D lut,c0,c1;uniform float mx,night,disc;uniform vec3 sun,sunC,moon;varying vec3 d0;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 d=normalize(d0);float e=asin(clamp(d.y,-1.,1.)),a=atan(d.z,d.x)*.15915494+.5;vec3 c=texture2D(lut,vec2(a,.5+.5*sign(e)*sqrt(abs(e)*.63661977))).rgb;vec4 k=vec4(0.,0.,0.,1.);if(d.y>.0){vec2 u=vec2(a,sqrt(e*.63661977));k=mix(texture2D(c0,u),texture2D(c1,u),mx);}
 if(night>.01&&d.y>0.){vec3 q=d*210.;vec3 i=floor(q),f=fract(q)-.5;float h=h3(i);if(h>.9965){float s=smoothstep(.32,.0,length(f));c+=night*s*mix(vec3(1.,.85,.7),vec3(.7,.85,1.),fract(h*91.))*(.25+fract(h*377.))*.32*smoothstep(0.,.2,d.y);}
  float m=dot(d,moon);c+=night*vec3(.85,.9,1.)*(smoothstep(.99988,.99992,m)*1.7+pow(max(m,0.),900.)*.05+pow(max(m,0.),40.)*.012);}
 float m=dot(d,sun);c+=disc*sunC*(smoothstep(.999955,.999978,m)*160.+pow(max(m,0.),1800.)*.9)*step(-.01,d.y);
 c=c*k.a+k.rgb;gl_FragColor=vec4(c,1.);}`;
    const mk=e=>new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:this.du,vertexShader:`varying vec3 d0;void main(){d0=(modelMatrix*vec4(position,0.)).xyz;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(d0,1.);gl_Position=p;}`,fragmentShader:e?fs.replace('gl_FragColor=vec4(c,1.);}','c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.66);gl_FragColor=vec4(c,1.);}'):fs,fog:false,toneMapped:false});
    this.dome=new T.Mesh(new T.SphereGeometry(20000,48,32),mk());this.dome.frustumCulled=false;this.dome.renderOrder=-10;scene.add(this.dome);
    // surroundings for reflections: sky above, soft ground below
    this.es=new T.Scene();this.ed=new T.Mesh(this.dome.geometry,mk(1));this.ed.frustumCulled=false;this.es.add(this.ed);this.eg=new T.Mesh(new T.CircleGeometry(9000,40).rotateX(-Math.PI/2).translate(0,-60,0),new T.MeshBasicMaterial({color:0x222222,toneMapped:false}));this.es.add(this.eg);
    this.pm=new T.PMREMGenerator(renderer);this.envRT=null;this.sunColor=new T.Color();this.hour=15;this.t=0;this.weather={cover:.42,dens:1,mie:4e-6,storm:0};this.envT=0}
  setTime(hour){this.hour=hour;const s=sunDir(hour);this.u.sun.value.copy(s);const mie=this.weather.mie;this.u.mie.value=mie;const nt=smooth(.03,-.12,s.y);this.night=nt;this.u.night.value=nt;const t=trans(s.y>-.02?s:new T.Vector3(s.x,-.02,s.z).normalize(),mie);const vis=smooth(-.03,.03,s.y);const E=this.u.E.value;this.sunColor.setRGB(t[0]*vis,t[1]*vis,t[2]*vis);this.cu.sunC.value.set(t[0],t[1],t[2]).multiplyScalar(E*Math.max(vis,.02)*.32);this.sunE=E*(1-this.weather.storm*.86);this.dirty=true;this.dayLight=smooth(-.08,.25,s.y);
    this.du.disc.value=vis*(1-this.weather.storm)}
  // average light arriving from the sky, for clouds and ground bounce
  ambient(){const s=this.u.sun.value.y,d=smooth(-.12,.35,s);return[lerp(.004,.52,d),lerp(.006,.62,d),lerp(.014,.80,d)]}
  renderLut(){const a=this.ambient();this.cu.amb.value.set(...a);this.pLut.run(this.r,this.lut);this.r.setRenderTarget(null)}
  // the panorama is marched in bands, then its fine grain is averaged away, a band per frame
  band(pass,rt,n){const H=this.h,k=Math.ceil(H/n),y=this.tile*k;rt.scissorTest=true;rt.scissor.set(0,y,this.w,Math.min(k,H-y));rt.viewport.set(0,0,this.w,H);pass.run(this.r,rt);this.r.setRenderTarget(null);this.tile++;return this.tile*k>=H}
  strip(n){if(this.ph==0){if(this.band(this.pCl,this.raw,n)){this.ph=1;this.tile=0}return false}if(this.band(this.pSm,this.cl[1-this.front],12)){this.ph=0;this.tile=0;return true}return false}
  whole(){this.ph=this.tile=0;while(!this.strip(16))this.r.getContext().flush()}
  flip(){this.front=1-this.front;this.tile=0;this.mix=0}
  env(){const s=this.u.sun.value,sc=this.sunColor,a=this.ambient(),v=Math.max(s.y,0)*this.sunE/Math.PI;this.eg.material.color.setRGB(.165*(sc.r*v+a[0]*.9),.150*(sc.g*v+a[1]*.9),.115*(sc.b*v+a[2]*.9));this.du.disc.value*=0;const rt=this.pm.fromScene(this.es,0,1,30000,{size:256});this.du.disc.value=smooth(-.03,.03,s.y)*(1-this.weather.storm);if(this.envRT)this.envRT.dispose();this.envRT=rt;this.scene.environment=rt.texture}
  first(){this.setTime(this.hour);this.renderLut();this.whole();this.flip();this.whole();this.flip();this.mix=1;this.sync();this.env()}
  sync(){this.du.c0.value=this.cl[1-this.front].texture;this.du.c1.value=this.cl[this.front].texture;this.du.mx.value=this.mix}
  update(dt,cam){this.t+=dt;this.cu.t.value=this.t;this.dome.position.copy(cam);if(this.dirty){this.renderLut();this.dirty=false}
    if(this.mix<1){this.mix=Math.min(1,this.mix+dt/2.5);this.sync();if(this.mix>=1)this.envDue=true}else if(this.strip(64)){this.flip();this.sync()}
    this.envT-=dt;if(this.envDue&&this.envT<=0){this.env();this.envDue=false;this.envT=1.5}}
  refresh(){this.setTime(this.hour);this.renderLut();this.whole();this.flip();this.mix=1;this.sync();this.env();this.dirty=false}
}

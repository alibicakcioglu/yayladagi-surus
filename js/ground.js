// terrain, painted streets (sharp at any distance) and the far mountains
import * as T from 'three';
import {W,H,STAD,yardLines} from './world.js';
import {G,patch,depthOf} from './shade.js';
import {Q,tex,texArray,bitmap,pixels,url,bytes,clamp,rng} from './core.js';
const LAY=11,TILE=[4.2,1.9,3.2,2.6,3.0,3.4,3.0,7.0,3.2,2.6,2.6];
// ---------- street painter: distance fields drawn from above into moving squares
export class Streets{
  constructor(r){this.r=r;const S=Q.clip;this.S=S;const o={format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:false};
    this.A=new T.WebGLArrayRenderTarget(S,S,2,o);this.B=new T.WebGLArrayRenderTarget(S,S,2,{format:T.RGBAFormat,type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,depthBuffer:true});
    const M=Q.clip>=2048?4096:2048;this.F=new T.WebGLRenderTarget(M,M,{...o,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:4});
    this.w=[new T.Vector4(0,0,1/256,256),new T.Vector4(0,0,1/1024,1024)];this.c=[null,null];this.build();this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1)}
  build(){const P=[],D=[],E=[],I=[],mg=4;let n=0;
    // ch: 0 asphalt 1 pavers 2 dirt ; k: edge style
    const quad=(a,b,c,d,da,db,dc,dd,e)=>{P.push(a[0],a[1],b[0],b[1],c[0],c[1],d[0],d[1]);D.push(...da,...db,...dc,...dd);for(let i=0;i<4;i++)E.push(...e);I.push(n,n+1,n+2,n,n+2,n+3);n+=4};
    this.style=[];
    for(const r of W.roads){const p=r.p;let ch,k=0;const near=Math.hypot(p[0].x-60,p[0].z+260)<420;
      if(r.c<=3){ch=0;k=r.c==0?5:r.c==1?0:r.c==2?(r.town?2:0):(r.town?(near?3:1):0)}else if(r.c==4){ch=r.town?1:(r.id%3?0:2);k=r.town?(r.id%5==0?0:1):0}else if(r.c==5)ch=2;else if(r.c==6){ch=r.town?1:2}else ch=2;
      r.ch=ch;r.k=k;const pr=[.9,.75,.6,.4,.2,.1,0,-.2,-.4][r.c];
      const dir=p.map((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],l=Math.hypot(b.x-a.x,b.z-a.z)||1;return[(b.x-a.x)/l,(b.z-a.z)/l]});
      for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<.01)continue;const dx=(b.x-a.x)/l,dz=(b.z-a.z)/l,nx=-dz,nz=dx,A=a.w+mg,B=b.w+mg,an=Math.atan2(dz,dx);
        quad([a.x+nx*A,a.z+nz*A],[a.x-nx*A,a.z-nz*A],[b.x-nx*B,b.z-nz*B],[b.x+nx*B,b.z+nz*B],[a.s,A,a.w,0],[a.s,-A,a.w,0],[b.s,-B,b.w,0],[b.s,B,b.w,0],[ch,k,an,pr]);
        if(i>0||W.node[r.a].e.length>1||r.c>3){const w=a.w,m=w+mg,d=dir[i],an2=Math.atan2(d[1],d[0]);quad([a.x-m,a.z-m],[a.x+m,a.z-m],[a.x+m,a.z+m],[a.x-m,a.z+m],[a.s,-m,-m,w],[a.s,m,-m,w],[a.s,m,m,w],[a.s,-m,m,w],[ch,k,an2,pr])}
        if(i==p.length-2&&(W.node[r.b].e.length>1||r.c>3)){const w=b.w,m=w+mg,d=dir[i+1],an2=Math.atan2(d[1],d[0]);quad([b.x-m,b.z-m],[b.x+m,b.z-m],[b.x+m,b.z+m],[b.x-m,b.z+m],[b.s,-m,-m,w],[b.s,m,-m,w],[b.s,m,m,w],[b.s,-m,m,w],[ch,k,an2,pr])}}}
    // yards and squares
    for(const pd of W.pads){const p=pd.p,ch=pd.k==3?0:pd.k==4?2:1,k=pd.k==2?6:7;const V=p.map(q=>new T.Vector2(q[0],q[1]));const tr=T.ShapeUtils.triangulateShape(V,[]);const e0=Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]),c=Math.cos(e0),s=Math.sin(e0);
      const st=n;for(const q of p){P.push(q[0],q[1]);const X=q[0]-p[0][0],Z=q[1]-p[0][1];D.push(X*c+Z*s,-X*s+Z*c,99,-1);E.push(ch,k,e0,-6);n++}for(const t of tr)I.push(st+t[0],st+t[1],st+t[2]);
      let ar=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];ar+=a[0]*b[1]-b[0]*a[1]}const sg=ar>0?1:-1;
      for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l*sg,nz=-(b[0]-a[0])/l*sg;quad([a[0],a[1]],[b[0],b[1]],[b[0]+nx*mg,b[1]+nz*mg],[a[0]+nx*mg,a[1]+nz*mg],[0,0,0,0],[l,0,0,0],[l,mg,0,0],[0,mg,0,0],[ch,-1,e0,-6])}}
    const g=new T.BufferGeometry();g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);g.setAttribute('position',new T.Float32BufferAttribute(P,2));g.setAttribute('d',new T.Float32BufferAttribute(D,4));g.setAttribute('e',new T.Float32BufferAttribute(E,4));g.setIndex(I);
    const V=`in vec2 position;in vec4 d,e;uniform vec4 w;out vec4 D;flat out vec4 E;out vec2 X;void main(){D=d;E=e;X=position;gl_Position=vec4((position-w.xy)*w.z*2.-1.,0.,1.);}`;
    const F0=`precision highp float;in vec4 D;flat in vec4 E;in vec2 X;`;
    const base={glslVersion:T.GLSL3,depthTest:false,depthWrite:false,side:T.DoubleSide};this.uw={value:new T.Vector4()};this.pr={value:.25};
    this.mA=new T.RawShaderMaterial({...base,uniforms:{w:this.uw},vertexShader:V,fragmentShader:F0+`out vec4 o;void main(){float sd=D.w>0.?D.w-length(D.yz):D.w<0.?4.:D.z-abs(D.y);float v=clamp(.5+sd/8.,0.,1.);o=vec4(E.x<.5?v:0.,E.x>.5&&E.x<1.5?v:0.,E.x>1.5?v:0.,0.);}`,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor});
    this.mB=new T.RawShaderMaterial({...base,depthTest:true,depthWrite:true,depthFunc:T.LessEqualDepth,uniforms:{w:this.uw},vertexShader:V,fragmentShader:F0+`out vec4 o;void main(){if(E.y<-.5)discard;float s=D.y,h=D.z,al=D.x;if(D.w>0.){vec2 dr=vec2(cos(E.z),sin(E.z));float cr=dr.x*D.z-dr.y*D.y;s=length(D.yz)*(cr>=0.?1.:-1.);h=D.w;}float ins=h-abs(s);if(D.w<0.)ins=0.;float key=D.w<0.?.93:clamp((8.-ins-E.w)/40.,0.,.9);gl_FragDepth=key;float a=mod(E.z,3.14159265);float fl=mod(E.z,6.2831853)>=3.14159265?-1.:1.;o=vec4(mod(al*fl,32.),s*fl,a+4.*(E.y+(fl<0.&&E.y>4.5&&E.y<5.5?3.:0.)),min(h,8.));}`});
    this.gA=new T.Mesh(g,this.mA);this.gA.frustumCulled=false;this.gB=new T.Mesh(g,this.mB);this.gB.frustumCulled=false;this.sA=new T.Scene();this.sA.add(this.gA);this.sB=new T.Scene();this.sB.add(this.gB);
    this.paint()}
  // white paint: rectangles kept as distance fields too
  paint(){const P=[],L=[],I=[];let n=0;const rect=(x,z,dx,dz,hl,hw)=>{const m=1.1,nx=-dz,nz=dx,a=hl+m,b=hw+m;for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(x+dx*u*a+nx*v*b,z+dz*u*a+nz*v*b);L.push(u*a,v*b,hl,hw)}I.push(n,n+1,n+2,n,n+2,n+3);n+=4};
    const at=(r,s,o)=>{const p=r.p;let i=0;while(i<p.length-2&&p[i+1].s<s)i++;const a=p[i],b=p[i+1],l=b.s-a.s||1,t=clamp((s-a.s)/l,0,1);o.x=a.x+(b.x-a.x)*t;o.z=a.z+(b.z-a.z)*t;o.dx=(b.x-a.x)/l;o.dz=(b.z-a.z)/l;o.w=a.w+(b.w-a.w)*t;return o};this.at=at;const o={};
    this.zebra=[];
    for(const r of W.roads){const j0=W.node[r.a].e.filter(e=>e[0].c<=6).length>2?9:0,j1=W.node[r.b].e.filter(e=>e[0].c<=6).length>2?9:0,a=j0,b=r.len-j1;
      if(r.c==0){for(let s=1.5;s<r.len;s+=9){at(r,s,o);rect(o.x,o.z,o.dx,o.dz,1.5,.07)}for(let s=0;s<r.len;s+=6){at(r,Math.min(s+3,r.len),o);const e=o.w-1.0;for(const g of[-1,1])rect(o.x-o.dz*g*e,o.z+o.dx*g*e,o.dx,o.dz,3.02,.07)}}
      else if(r.c==1){for(let s=0;s<r.len;s+=5){at(r,s+2.5,o);const e=o.w-.5;for(const g of[-1,1])rect(o.x-o.dz*g*e,o.z+o.dx*g*e,o.dx,o.dz,2.5,.06)}}
      else if(r.c==2&&!r.ow){for(let s=a+1.5;s<b-1.5;s+=6){at(r,s,o);rect(o.x,o.z,o.dx,o.dz,1.5,.06)}if(!r.town)for(let s=a;s<b;s+=6){at(r,s+3,o);const e=o.w-.45;for(const g of[-1,1])rect(o.x-o.dz*g*e,o.z+o.dx*g*e,o.dx,o.dz,3.02,.06)}}
      // zebra crossings where the main street meets others, and at the school
      const zb=(s)=>{at(r,s,o);if(this.zebra.some(z=>Math.hypot(z.x-o.x,z.z-o.z)<45))return;this.zebra.push({x:o.x,z:o.z,dx:o.dx,dz:o.dz,w:o.w});for(let k=-Math.floor(o.w/1-.2);k<=Math.floor(o.w/1-.2);k++)rect(o.x-o.dz*k,o.z+o.dx*k,o.dx,o.dz,1.7,.26)};
      if(r.c==2&&r.town){if(j0&&r.len>40&&r.id%2==0)zb(12);if(j1&&r.len>60&&r.id%3==0)zb(r.len-12)}
      if(r.c==3&&r.town&&r.len>40)for(const s of[r.len*.5]){at(r,s,o);if(Math.hypot(o.x-290,o.z+475)<70||Math.hypot(o.x-155,o.z+290)<40)zb(s)}}
    for(const q of yardLines())rect(...q);
    const g=new T.BufferGeometry();g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);g.setAttribute('position',new T.Float32BufferAttribute(P,2));g.setAttribute('d',new T.Float32BufferAttribute(L,4));g.setIndex(I);
    this.mP=new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,side:T.DoubleSide,uniforms:{w:this.uw,rg:this.pr},vertexShader:`in vec2 position;in vec4 d;uniform vec4 w;out vec4 D;void main(){D=d;gl_Position=vec4((position-w.xy)*w.z*2.-1.,0.,1.);}`,fragmentShader:`precision highp float;in vec4 D;uniform float rg;out vec4 o;void main(){float s=min(D.z-abs(D.x),D.w-abs(D.y));o=vec4(0.,0.,0.,clamp(.5+s/(2.*rg),0.,1.));}`,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor});
    this.gP=new T.Mesh(g,this.mP);this.gP.frustumCulled=false;this.sP=new T.Scene();this.sP.add(this.gP)}
  draw(i){const r=this.r,ac=r.autoClear;r.autoClear=false;const cc=new T.Color();r.getClearColor(cc);const ca=r.getClearAlpha();this.uw.value.copy(this.w[i]);this.pr.value=i?1:.25;
    r.setRenderTarget(this.A,i);r.setClearColor(0,0);r.clear(true,false,false);r.render(this.sA,this.cam);r.render(this.sP,this.cam);
    // plain depth order for the nearest-street data, whatever the main depth mode is
    r.setRenderTarget(this.B,i);r.setClearColor(0,0);r.clear(true,true,false);const rv=r.state.buffers.depth.getReversed();if(rv)r.state.buffers.depth.setReversed(false);r.clear(true,true,false);r.render(this.sB,this.cam);if(rv)r.state.buffers.depth.setReversed(true);
    r.setRenderTarget(null);r.setClearColor(cc,ca);r.autoClear=ac}
  full(){const r=this.r,ac=r.autoClear,cc=new T.Color();r.getClearColor(cc);const ca=r.getClearAlpha();r.autoClear=false;this.uw.value.set(W.x0,W.z0,1/W.size,W.size);r.setRenderTarget(this.F);r.setClearColor(0,0);r.clear(true,false,false);r.render(this.sA,this.cam);r.setRenderTarget(null);r.setClearColor(cc,ca);r.autoClear=ac}
  update(p,force){const s=[[256,32],[1024,128]];let done=false;for(let i=0;i<2;i++){const[z,g]=s[i],x=Math.round(p.x/g)*g,y=Math.round(p.z/g)*g;if(!force&&this.c[i]&&Math.max(Math.abs(p.x-this.c[i][0]),Math.abs(p.z-this.c[i][1]))<g*.75)continue;if(!force&&done)break;this.c[i]=[x,y];this.w[i].set(x-z/2,y-z/2,1/z,z);this.draw(i);done=true}}
}
const GLSL=/*glsl*/`
precision highp sampler2DArray;
uniform sampler2DArray gC,gN,rA,rB;uniform sampler2D rS,macro,veg,nrm;uniform vec4 rW0,rW1;uniform vec3 gM[11];uniform float clipN,gLo;
vec3 gRough;vec2 gBump;vec3 gNrm;
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 lay(float L,vec2 uv,vec2 gx,vec2 gy,float str){vec3 c=textureGrad(gC,vec3(uv,L),gx,gy).rgb;vec3 n=textureGrad(gN,vec3(uv,L),gx,gy).rgb;gBump=(n.xy*2.-1.)*str;gRough=vec3(n.z);return c;}
uniform vec4 stC;
float ln(float d,float w,float px){float f=max(fwidth(d),1e-4);if(f>w*40.)return 0.;return clamp(min(w,d+f*.55)-max(-w,d-f*.55),0.,2.*w)/max(f*1.1,1e-4)*step(1e-4,f)*1.;}
float bx(vec2 p,vec2 h){vec2 q=abs(p)-h;return length(max(q,0.))+min(max(q.x,q.y),0.);}
// football ground: turf with mown bands and white lines, brick-red running track, sandy ends
void arena(vec3 wp,vec2 DX,vec2 DY,float px,float n1,float n2,inout vec3 col,inout float rough){
 vec2 r=wp.xz-stC.xy;float a=dot(r,stC.zw),b=dot(r,vec2(stC.w,-stC.z));if(abs(a)>91.||abs(b)>52.)return;
 float qa=max(abs(a)-45.,0.),R=length(vec2(qa,b));float ov=smoothstep(43.75+px,43.75-px,R);if(ov<.002&&R>47.)return;
 vec3 g=textureGrad(gC,vec3(wp.xz/1.7,3.),DX/1.7,DY/1.7).rgb/gM[3];float gl=lum(g);vec3 sp=textureGrad(gC,vec3(wp.xz/2.7,5.),DX/2.7,DY/2.7).rgb/gM[5];{mat2 R_=mat2(.788,.616,-.616,.788);vec3 s2=textureGrad(gC,vec3(R_*wp.xz/6.7+.4,5.),R_*DX/6.7,R_*DY/6.7).rgb/gM[5];sp=mix(sp,s2,.5);sp=1.+(sp-1.)*(1.-.75*smoothstep(12.,70.,px*909.));}float sl=lum(sp);
 // apron of smooth concrete
 float ap=smoothstep(48.4,48.1,R)*(1.-ov);col=mix(col,vec3(.33,.32,.29)*(.8+.2*n2)*mix(1.,sl,.35),ap*.9);
 vec3 c=vec3(.36,.285,.195)*mix(vec3(1.),sp,.7)*(.82+.2*n1);float ro=.95;
 float hw=.03;
 // running track
 float tk=smoothstep(36.15-px,36.15+px,R)*ov;vec3 tc=vec3(.30,.072,.045)*(.80+.13*n1+.12*n2)*mix(1.,sl,.30);float li=ln(R-36.2,.05,px);float k=(R-36.2)/1.22;float f=abs(fract(k+.5)-.5)*1.22;li=max(li,step(.5,k)*step(k,6.5)*ln(f,.026,px));li=max(li,ln(R-43.6,.05,px));
 if(abs(a)<45.){li=max(li,step(0.,-b)*ln(a-38.,.05,px));li=max(li,step(0.,b)*ln(a+22.,.05,px));if(b<0.){float ln_=abs(fract(k)-.5);li=max(li,.0);}}
 tc=mix(tc,vec3(.72),li*.9*tk);c=mix(c,tc,tk);ro=mix(ro,.86,tk);
 // turf
 vec2 q=vec2(a,b);float tf=smoothstep(px,-px,bx(q,vec2(44.9,35.45)));if(tf>.001){float bd=step(.5,fract(a/11.225+.25));vec3 t=mix(vec3(.040,.108,.026),vec3(.029,.083,.021),bd)*mix(1.,gl,.55)*(.86+.16*n2);
  vec2 u=vec2(abs(a),b);float w=.06;float L=ln(bx(q,vec2(43.,33.)),w,px);float ins=step(bx(q,vec2(43.,33.)),.0);L=max(L,ins*ln(a,w,px));L=max(L,ln(length(q)-9.15,w,px));L=max(L,1.-smoothstep(.13-px*.4,.13+px,length(q)));
  L=max(L,ln(bx(u-vec2(43.-8.25,0.),vec2(8.25,20.16)),w,px)*step(u.x,43.05));L=max(L,ln(bx(u-vec2(43.-2.75,0.),vec2(2.75,9.16)),w,px)*step(u.x,43.05));L=max(L,1.-smoothstep(.12-px*.4,.12+px,length(u-vec2(32.,0.))));
  L=max(L,ln(length(u-vec2(32.,0.))-9.15,w,px)*step(u.x,26.5));vec2 cr=vec2(43.,33.)-abs(q);L=max(L,ins*ln(length(cr)-1.,w,px));
  float wear=smoothstep(7.5,1.5,length((u-vec2(39.5,0.))*vec2(.8,1.)))*.45*smoothstep(.8,1.3,n2);t=mix(t,vec3(.12,.115,.055),wear);
  t=mix(t,vec3(.70,.72,.68)*(.85+.15*gl),L*.92);c=mix(c,t,tf);ro=mix(ro,.92,tf);}
 col=mix(col,c,ov);rough=mix(rough,ro,max(ov,ap));gBump*=1.-.75*max(ov,ap);
}
vec3 ground(vec3 wp,float dist,out float rough,out vec3 N){
 vec2 DX=dFdx(wp.xz),DY=dFdy(wp.xz),DH=vec2(dFdx(wp.y),dFdy(wp.y));
 vec2 uw=(wp.xz-uWorld.xy)*uWorld.z;vec4 nm=texture(nrm,uw);N=vec3(nm.x*2.-1.,0.,nm.y*2.-1.);N.y=sqrt(max(0.,1.-dot(N.xz,N.xz)));
 vec3 mc=texture(macro,uw).rgb,vg=texture(veg,uw).rgb;float slope=1.-N.y;
 // slow variation reused from the soil layer
 float fp_=max(length(DX),length(DY))*1024.;float n1=lum(textureLod(gC,vec3(wp.xz/61.,5.),max(gLo+3.6,log2(fp_/61.+1e-6))).rgb)/.158,n2=lum(textureLod(gC,vec3(wp.zx/17.3,4.),max(gLo+3.8,log2(fp_/17.3+1e-6))).rgb)/.30;n1=1.+(n1-1.)*1.35;n2=1.+(n2-1.)*1.7;
 float green=clamp((mc.g*1.02-max(mc.r,mc.b*1.1))*14.+.55+(n1-1.)*.9,0.,1.);
 float fo=smoothstep(.25,.7,vg.r+(n2-1.)*.5);
 vec3 c3=lay(3.,wp.xz/2.6,DX/2.6,DY/2.6,.8);vec2 b3=gBump;float r3=gRough.x;
 vec3 c4=lay(4.,wp.zx/3.0+.31,DX.yx/3.,DY.yx/3.,.8);vec2 b4=gBump;float r4=gRough.x;
 float Lb=fo>.5?6.:vg.g>.5?9.:5.;vec3 c5=lay(Lb,wp.xz/3.3+.17,DX/3.3,DY/3.3,1.);vec2 b5=gBump;float r5=gRough.x;
 vec3 d3=c3/gM[3],d4=c4/gM[4],d5=c5/(fo>.5?gM[6]:vg.g>.5?gM[9]:gM[5]);
 float h3=lum(d3),h5=lum(d5);float a3=smoothstep(.18,.86,green+(h3-h5)*.55+(n2-1.)*.5)*(1.-fo*.55);float a5=clamp(fo+vg.g*(1.-green)*.9+smoothstep(.75,1.25,n1)*.5,0.,1.)*(1.-a3);
 vec3 dt=mix(d4,d5,a5);dt=min(mix(dt,dt*dt,.22),vec3(2.));gBump=mix(mix(b4,b5,a5),b3,a3);rough=mix(mix(r4,r5,a5),r3,a3);
 float fd=1.-smoothstep(60.,260.,dist)*.55;float ml=lum(mc);
 // broad blotches so that open fields never look like one flat sheet
 float mt=(n1-1.)*.55+(n2-1.)*.40+(lum(textureLod(gC,vec3(wp.xz/143.+.3,4.),max(gLo+3.2,log2(fp_/143.+1e-6))).rgb)/.30-1.)*.8;
 vec3 base=mc*(1.+clamp(mt,-.45,.45)*.75);{vec3 hu=mix(gM[4]/lum(gM[4]),fo>.5?gM[6]/lum(gM[6]):vg.g>.5?gM[9]/lum(gM[9]):gM[5]/lum(gM[5]),.25+.6*a5);base=mix(base,hu*lum(base),.45*(1.-fo*.6));}base=mix(vec3(lum(base)),base,.86);
 vec3 col=base*mix(vec3(1.),dt,fd);
 // living grass keeps a natural leaf colour even where the soil around it is pale
 vec3 gd=min(d3,vec3(1.75));gd=mix(vec3(lum(gd)),gd,.55);vec3 gb=mix(base,mix(vec3(.172,.150,.080),vec3(.092,.104,.038),green)*(.70+.30*ml/.16),.72);
 col=mix(col,gb*mix(vec3(1.),gd,fd),a3);
 // bare rock on steep ground
 float rk=smoothstep(.17,.34,slope+(h5-1.)*.09)*(1.-fo*.45);if(rk>.01){bool xs=abs(N.x)>abs(N.z);vec3 q=lay(7.,vec2(xs?wp.z:wp.x,wp.y*1.5)/7.,vec2(xs?DX.y:DX.x,DH.x*1.5)/7.,vec2(xs?DY.y:DY.x,DH.y*1.5)/7.,1.2);vec3 g=vec3(lum(q))*vec3(1.08,1.02,.92)*1.5;col=mix(col,g,rk);rough=mix(rough,.9,rk);}
 // streets
 vec4 A,B=vec4(0.);float lv=2.;vec2 p0=(wp.xz-rW0.xy)*rW0.z,p1=(wp.xz-rW1.xy)*rW1.z;vec2 q0=abs(p0-.5),q1=abs(p1-.5);vec4 W=rW0;vec2 pp=p0;
 if(max(q0.x,q0.y)<.485)lv=0.;else if(max(q1.x,q1.y)<.485){lv=1.;W=rW1;pp=p1;}
 if(lv<1.5){A=textureLod(rA,vec3(pp,lv),0.);B=texelFetch(rB,ivec3(ivec2(pp*clipN),int(lv)),0);}else{A=texture(rS,uw);A.a=0.;}
 float px=max(dist*.0011,.012);vec3 sd=(A.rgb-.5)*8.;
 vec2 dr=vec2(1.,0.);float al=wp.x,sdv=wp.z,hw=0.,k=0.;
 if(lv<1.5&&B.a>.0){k=floor(B.b/4.+.001);float an=B.b-k*4.;dr=vec2(cos(an),sin(an));vec2 pt=W.xy+(floor(pp*clipN)+.5)/clipN*W.w;vec2 e=wp.xz-pt;al=B.r+dot(e,dr);sdv=B.g+dot(e,vec2(-dr.y,dr.x));hw=B.a;}
 vec2 rv=vec2(al,sdv),RX=vec2(dot(DX,dr),dot(DX,vec2(-dr.y,dr.x))),RY=vec2(dot(DY,dr),dot(DY,vec2(-dr.y,dr.x)));mat2 rot=mat2(dr.x,dr.y,-dr.y,dr.x);
 float nz=(n2-1.)*.9+(h5-1.)*.35;
 float near=1.-smoothstep(90.,340.,dist);
 // dirt tracks
 float dW=smoothstep(-px-.22,px+.22,sd.b+nz*.45);
 if(dW>.003){vec3 q=lay(2.,wp.xz/3.2,DX/3.2,DY/3.2,1.)/gM[2];vec2 bb=gBump;float hh=lum(q);vec3 dc=mix(vec3(.33,.265,.19),mc*1.15,.35)*mix(vec3(1.),q,.8*near+.2);
  if(hw>0.&&lv<1.5){float cs=abs(sdv);float gr=smoothstep(.42,.12,cs+nz*.3)*step(hw,2.2)*.75;float rut=smoothstep(.5,.0,abs(cs-hw*.52));dc*=1.-.16*rut;dW*=1.-gr;}
  col=mix(col,dc,dW);gBump=mix(gBump,bb,dW);rough=mix(rough,.93,dW);}
 float gW=smoothstep(-px,px,sd.g),aW=smoothstep(-px-.015,px+.015,sd.r+(k<.5||k>7.5?nz*.14:0.));
 float road=max(gW,aW);
 // pavements and kerbs beside the street
 if(lv<1.5&&hw>0.&&k>.5&&road<.999){float e=abs(sdv)-hw;float side=sdv*(k>7.5?-1.:1.);float ww=k<1.5?1.25:k<2.5?2.3:k<3.5?1.7:0.;bool md=k>4.5&&k<5.5||k>7.5;if(md){ww=side<0.?.32:0.;}
  if(k<4.5||md){float ins=smoothstep(-px,px,ww-e)*smoothstep(-px,px,e)*(1.-road)*(1.-smoothstep(-.3,.1,sd.b)*.0);
   if(ins>.002){float kb=1.-smoothstep(.17-px*.5,.17+px*.5,md?e-.15:e);vec3 q=lay(1.,rv.yx/1.45,RX.yx/1.45,RY.yx/1.45,.8)/gM[1];vec2 bb=rot*gBump;vec3 wc=vec3(.30,.285,.255)*mix(vec3(1.),q,.75*near+.1);wc=mix(wc,wc*vec3(1.25,.72,.62),step(1.,mod(floor(al/3.2),4.))<.5&&k<3.5?.7:0.);
    vec3 kc=vec3(.40,.385,.35);float st=step(1.,mod(al,2.));if(k>1.5&&k<2.5||md)kc=mix(vec3(.62,.40,.045),vec3(.035),st);else if(k>2.5&&k<3.5)kc=mix(vec3(.10,.38,.40),vec3(.62),st);kc*=.72+.36*n2*h5;kc=mix(kc,vec3(.34,.32,.28),smoothstep(.85,1.3,n2*h3)*.6);
    float edge=smoothstep(.0,.05,e);kc*=mix(.55,1.,edge);wc=mix(wc,kc,kb);col=mix(col,wc,ins);gBump=mix(gBump,bb*(1.-kb),ins);rough=mix(rough,.82,ins);
    if(kb*ins>.01){float t=(1.-smoothstep(.0,.07,e))*sign(sdv);gBump+=-vec2(-dr.y,dr.x)*t*.8*ins;}}}}
 if(gW>.003){float cn=k>5.5&&k<6.5?1.:0.;vec3 q=cn>.5?lay(8.,wp.xz/3.2,DX/3.2,DY/3.2,1.1):lay(1.,rv.yx/1.9,RX.yx/1.9,RY.yx/1.9,1.1);q/=cn>.5?gM[8]:gM[1];vec2 bb=cn>.5?gBump:rot*gBump;vec3 pc=(cn>.5?vec3(.37,.355,.32):vec3(.335,.325,.295))*mix(vec3(1.),q,(cn>.5?.42:.85)*near+.08);
  float cell=fract(sin(dot(floor(rv.yx/vec2(.95,.475)),vec2(12.99,78.2)))*43758.5);pc*=1.+(cell-.5)*.10*near;pc*=.86+.16*n1;pc=mix(pc,vec3(.33,.27,.19)*(.7+.3*h5),smoothstep(1.02,1.5,n2+.2*n1)*.55);float gut=smoothstep(.55,.0,sd.g);pc*=1.-.22*gut;
  if(cn>.5&&lv<1.5){float pa=smoothstep(.5-clamp(px*1.6,.06,.5),.5+clamp(px*1.6,.06,.5),A.a)*smoothstep(.30,.85,h3*.5+h5*.35+.16);pc=mix(pc,mix(vec3(.68,.67,.63),vec3(.62,.44,.05),step(1.,mod(floor(wp.x*.05+wp.z*.035),2.))*.0),pa*.8);}
  col=mix(col,pc,gW*(1.-aW));gBump=mix(gBump,bb,gW*(1.-aW));rough=mix(rough,.84,gW);}
 if(aW>.003){vec3 q=lay(0.,rv.yx/4.0,RX.yx/4.,RY.yx/4.,1.)/gM[0];vec2 bb=rot*gBump*.8;{vec3 q2=lay(0.,rv.xy*vec2(-1.,1.)/5.3+.37,RX.xy*vec2(-1.,1.)/5.3,RY.xy*vec2(-1.,1.)/5.3,1.)/gM[0];float w_=smoothstep(.82,1.12,n1*.55+n2*.45);q=mix(q,q2,w_);bb=mix(bb,rot*vec2(-gBump.y,gBump.x)*.8,w_);}float old=clamp(.45+.55*sin(wp.x*.0031+1.7)*cos(wp.z*.0041),0.,1.);vec3 ac=mix(vec3(.128,.124,.116),vec3(.215,.205,.185),old)*mix(vec3(1.),q,.9*near+.06);ac*=.88+.16*n1;
  if(lv<1.5&&hw>0.){float lane=hw>4.9&&k<4.5?hw*.36:hw>3.9?hw*.40:hw*.45;float tr=abs(abs(abs(sdv)-lane)-.78);ac*=1.+.10*smoothstep(.55,.0,tr);ac*=1.-.10*smoothstep(.5,.0,abs(abs(sdv)-lane));
   vec2 pc=vec2(floor(al/8.),floor(sdv/1.9+.5));float ph=fract(sin(dot(pc+floor(wp.xz/64.)*7.,vec2(41.3,289.1)))*45758.5);vec2 pf=vec2(fract(al/8.),fract(sdv/1.9+.5));if(ph>.90&&hw<6.){float b=step(.08,pf.x)*step(pf.x,.35+ph*.5)*step(.06,pf.y)*step(pf.y,.94);ac=mix(ac,vec3(.075)*q*(.8+.3*n2),b*.8*near);}
   float gut=smoothstep(.7,.0,sd.r);ac=mix(ac,vec3(.30,.25,.185)*(.7+.35*h5),gut*.42*smoothstep(.7,1.25,n2));}
  ac=mix(ac,vec3(.31,.26,.19),smoothstep(1.1,1.7,n2*h5)*.22);
  float pa=smoothstep(.5-clamp(px*1.6,.06,.5),.5+clamp(px*1.6,.06,.5),A.a)*smoothstep(.35,.9,h3*.5+h5*.35+.12);ac=mix(ac,vec3(.66,.65,.61)*(.85+.15*h3),pa*.86);
  col=mix(col,ac,aW);gBump=mix(gBump,bb,aW);rough=mix(rough,.88-.12*pa,aW);}
 arena(wp,DX,DY,px,n1,n2,col,rough);
 // rain: darker, glossy, puddles in the hollows
 if(uWet>.01){float hard=max(aW,gW);float pud=smoothstep(.98,1.22,n1*.6+n2*.4+hard*.12)*smoothstep(.06,.01,slope)*uWet*max(hard,dW*.8);col*=mix(1.,.62,uWet*mix(.6,1.,hard));rough=mix(rough,.42,uWet*hard*.75);rough=mix(rough,.04,pud);gBump*=1.-pud;}
 col*=mix(1.,.80,fo*near);
 N=normalize(N+vec3(gBump.x,0.,gBump.y)*(.75*(1.-smoothstep(40.,190.,dist))));
 return max(col,0.);}
`;
const VTX=/*glsl*/`
uniform sampler2D hgt;uniform vec4 hW;attribute vec4 iO;
float hAt(vec2 p){vec2 f=clamp((p-hW.xy)*hW.z,vec2(0.),vec2(hW.w-1.001));ivec2 i=ivec2(f);f-=vec2(i);float a=texelFetch(hgt,i,0).r,b=texelFetch(hgt,i+ivec2(1,0),0).r,c=texelFetch(hgt,i+ivec2(0,1),0).r,d=texelFetch(hgt,i+ivec2(1,1),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
`;
export class Ground{
  constructor(){this.g=new T.Group()}
  async load(r){const n=W.n;this.ht=new T.DataTexture(W.h,n,n,T.RedFormat,T.FloatType);this.ht.minFilter=this.ht.magFilter=T.NearestFilter;this.ht.needsUpdate=true;
    const N=new Uint8Array(n*n*4),h=W.h,e=2*W.g;for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){const o=y*n+x,a=h[x?o-1:o],b=h[x<n-1?o+1:o],c=h[y?o-n:o],d=h[y<n-1?o+n:o],X=(a-b)/e,Z=(c-d)/e,l=1/Math.sqrt(X*X+Z*Z+1);N[i]=(X*l*.5+.5)*255;N[i+1]=(Z*l*.5+.5)*255;N[i+2]=128;N[i+3]=255}
    this.nt=new T.DataTexture(N,n,n);this.nt.generateMipmaps=true;this.nt.minFilter=T.LinearMipmapLinearFilter;this.nt.magFilter=T.LinearFilter;this.nt.anisotropy=8;this.nt.needsUpdate=true;
    const ids=[...Array(LAY).keys()],S=Q.tex;const[gc,gn,mac,veg,mean]=await Promise.all([texArray(ids.map(i=>`g${i}c.webp`),S,true),texArray(ids.map(i=>`g${i}n.webp`),S,false),tex('ground.jpg',{srgb:true,wrap:false,aniso:8}),tex('veg.jpg',{wrap:false}),fetch(url('means.json')).then(r=>r.json())]);
    this.means=mean;G.uWorld.value.set(W.x0,W.z0,1/W.size,W.size);
    this.st=new Streets(r);this.st.full();const st=this.st;
    const u=this.u={gC:{value:gc},gN:{value:gn},rA:{value:st.A.texture},rB:{value:st.B.texture},rS:{value:st.F.texture},macro:{value:mac},veg:{value:veg},nrm:{value:this.nt},rW0:{value:st.w[0]},rW1:{value:st.w[1]},gM:{value:mean.g.map(c=>new T.Vector3(...c))},clipN:{value:st.S},gLo:{value:Math.log2(S/1024)},stC:{value:new T.Vector4(...STAD.c,...STAD.d)},hgt:{value:this.ht},hW:{value:new T.Vector4(W.x0,W.z0,1/W.g,n)}};this.veg=veg;
    this.mat=patch(new T.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0}),{key:'ground',uniforms:u,pars:GLSL,vpars:VTX,vert:{beginnormal_vertex:'vec3 objectNormal=vec3(0.,1.,0.);',begin_vertex:'vec2 xz_=iO.xy+position.xz*iO.z;vec3 transformed=vec3(xz_.x,hAt(xz_)-position.y*iO.w,xz_.y);'},
      frag:{map_fragment:'vec3 wp0=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;float gr_;vec3 gN_;diffuseColor.rgb=ground(wp0,length(vViewPosition),gr_,gN_);',roughnessmap_fragment:'float roughnessFactor=gr_;',normal_fragment_begin:'vec3 normal=normalize((viewMatrix*vec4(gN_,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;'}});
    // patches: one grid per level of detail, placed by instancing
    this.CS=128;this.nc=W.size/128;this.L=[];const lim=this.nc*this.nc;for(const[k,cnt]of[[64,260],[32,420],[16,lim],[8,lim]]){const P=[],I=[],m=k+1;for(let y=0;y<m;y++)for(let x=0;x<m;x++)P.push(x/k,0,y/k);for(let y=0;y<k;y++)for(let x=0;x<k;x++){const a=y*m+x;I.push(a,a+m,a+1,a+1,a+m,a+m+1)}
      const sk=(f)=>{let p=-1;for(let i=0;i<=k;i++){const a=f(i),q=P.length/3;P.push(P[a*3],1,P[a*3+2]);if(p>=0){const b=f(i-1);I.push(b,a,q-1,a,q,q-1,b,q-1,a,a,q-1,q)}p=q}};sk(i=>i);sk(i=>k*m+i);sk(i=>i*m);sk(i=>i*m+k);
      const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);const at=new T.InstancedBufferAttribute(new Float32Array(cnt*4),4);at.setUsage(T.DynamicDrawUsage);g.setAttribute('iO',at);g.instanceCount=0;const M=new T.Mesh(g,this.mat);M.frustumCulled=false;M.receiveShadow=true;M.renderOrder=5;this.g.add(M);this.L.push({g,at,cnt})}
    this.box=[];for(let j=0;j<this.nc;j++)for(let i=0;i<this.nc;i++){let lo=1e9,hi=-1e9;for(let y=0;y<=64;y+=4)for(let x=0;x<=64;x+=4){const v=h[(j*64+y)*n+i*64+x];lo=Math.min(lo,v);hi=Math.max(hi,v)}this.box.push(new T.Box3(new T.Vector3(W.x0+i*128,lo-6,W.z0+j*128),new T.Vector3(W.x0+i*128+128,hi+3,W.z0+j*128+128)))}
    // coarse twin that only casts shade from the hills
    {const k=288,g=new T.BufferGeometry(),P=new Float32Array((k+1)**2*3),I=new Uint32Array(k*k*6);let o=0;for(let y=0;y<=k;y++)for(let x=0;x<=k;x++){const X=W.x0+x*16,Z=W.z0+y*16;P[o++]=X;P[o++]=H(X,Z)-1.6;P[o++]=Z}o=0;for(let y=0;y<k;y++)for(let x=0;x<k;x++){const a=y*(k+1)+x;I[o++]=a;I[o++]=a+k+1;I[o++]=a+1;I[o++]=a+1;I[o++]=a+k+1;I[o++]=a+k+2}g.setAttribute('position',new T.BufferAttribute(P,3));g.setIndex(new T.BufferAttribute(I,1));const m=new T.Mesh(g,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));m.castShadow=true;m.frustumCulled=false;m.customDepthMaterial=new T.MeshDepthMaterial({side:T.DoubleSide});this.g.add(m);this.caster=m}
    await this.far()}
  async far(){const n=W.nf,F=W.far,k0=.25,warp=t=>{const a=Math.abs(t),q=clamp((a-k0)/(1-k0),0,1);return Math.sign(t)*(2280*Math.min(a/k0,1)+Math.pow(q,2.3)*31000+q*1300)};const cx=W.x0+W.size/2,cz=W.z0+W.size/2,X=new Float32Array(n);for(let i=0;i<n;i++)X[i]=warp(i/(n-1)*2-1);
    const P=new Float32Array(n*n*3),U=new Float32Array(n*n*2),I=[];for(let y=0,o=0,q=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,e=Math.max(Math.abs(X[x]),Math.abs(X[y]));P[o++]=cx+X[x];P[o++]=F[i]/20-10-(e<2310?Math.min(4,(2310-e)*.12):0);P[o++]=cz+X[y];U[q++]=x/(n-1);U[q++]=y/(n-1)}
    const nn=i=>Math.abs(X[i])<2262;for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){if(nn(x)&&nn(x+1)&&nn(y)&&nn(y+1))continue;const a=y*n+x;I.push(a,a+n,a+1,a+1,a+n,a+n+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const map=await tex('far.jpg',{srgb:true,wrap:false,aniso:8});
    const m=patch(new T.MeshStandardMaterial({map,roughness:1}),{key:'far',defines:{NO_LAMP:1},frag:{map_fragment:'@@\n{float L_=dot(diffuseColor.rgb,vec3(.33));vec3 w_=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;vec2 q_=w_.xz/9.;float t_=fract(sin(dot(floor(q_),vec2(12.98,78.23)))*43758.5);float n_=fract(sin(dot(floor(q_/4.7),vec2(39.3,11.1)))*24634.6);float d_=1.-smoothstep(2500.,7000.,length(vViewPosition));float tree_=smoothstep(.16,.06,L_);diffuseColor.rgb*=mix(1.,.62+.55*t_+.25*n_,tree_*d_);diffuseColor.rgb*=mix(vec3(1.),vec3(.86,1.02,.80),tree_);}'}});const M=new T.Mesh(g,m);M.frustumCulled=false;M.renderOrder=6;this.g.add(M);this.farM=M}
  update(cam,fr,focus,force){this.st.update(focus||cam.position,force);this.patches(cam,fr)}
  patches(cam,fr){const c=cam.isCamera&&cam.parent&&cam.parent.isObject3D&&cam.type=='PerspectiveCamera'&&cam.parent.type=='CubeCamera'?cam.parent.position:cam.position,n=[0,0,0,0],lim=[150,380,950];for(let i=0;i<this.box.length;i++){const b=this.box[i];if(!fr.intersectsBox(b))continue;const dx=Math.max(b.min.x-c.x,0,c.x-b.max.x),dz=Math.max(b.min.z-c.z,0,c.z-b.max.z),dy=Math.max(0,c.y-b.max.y),d=Math.hypot(dx,dz,dy);let l=d<lim[0]?0:d<lim[1]?1:d<lim[2]?2:3;while(l<3&&n[l]>=this.L[l].cnt)l++;const a=this.L[l].at.array,o=n[l]*4;a[o]=b.min.x;a[o+1]=b.min.z;a[o+2]=128;a[o+3]=[1,2,5,12][l];n[l]++}
    for(let l=0;l<4;l++){const q=this.L[l];q.g.instanceCount=n[l];q.at.needsUpdate=true}}
}

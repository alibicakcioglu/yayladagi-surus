// the driven car: model with live reflections, and a four-wheel spring-and-tyre simulation
import * as T from 'three';
import {W,H,Hn,nearRoad} from './world.js';
import {solids} from './town.js';
import {G,patch} from './shade.js';
import {Q,bytes,tex,clamp,lerp,damp,smooth} from './core.js';
export const CUBE={value:null},CUBEON={value:0},CUBEN={value:8};
const ENV=T.ShaderChunk.envmap_physical_pars_fragment;
// glossy things look into a small live cube of the surroundings
export function gloss(m,o={}){const u={uCube:CUBE,uCubeOn:CUBEON,uCubeN:CUBEN,...(o.uniforms||{})};return patch(m,{...o,uniforms:u,pars:'uniform samplerCube uCube;uniform float uCubeOn,uCubeN;\n'+(o.pars||''),after:s=>{const a='vec3 getIBLRadiance(',i=ENV.indexOf(a);if(i<0){console.error('env chunk');return}let k=ENV.indexOf('{',i),d=0,e=k;for(;e<ENV.length;e++){if(ENV[e]=='{')d++;if(ENV[e]=='}'&&--d==0)break}const body=ENV.slice(k+1,e);const nu=ENV.slice(0,k+1)+`if(uCubeOn>.5){vec3 r_=reflect(-viewDir,normal);r_=normalize(mix(r_,normal,pow(roughness,4.)));r_=(vec4(r_,0.)*viewMatrix).xyz;float al_=roughness*roughness,lo_=max(0.,uCubeN+log2(max(al_*.9,1e-5)));vec3 c_=textureLod(uCube,r_,lo_).rgb;if(lo_>.6){vec3 t_=normalize(cross(r_,vec3(.31,.87,-.39))),b_=cross(r_,t_);float w_=exp2(lo_-uCubeN)*1.1;c_=c_*.28+(textureLod(uCube,r_+(t_+b_*.4)*w_,lo_).rgb+textureLod(uCube,r_-(t_+b_*.4)*w_,lo_).rgb+textureLod(uCube,r_+(b_-t_*.4)*w_,lo_).rgb+textureLod(uCube,r_-(b_-t_*.4)*w_,lo_).rgb)*.18;}return c_;}`+body+ENV.slice(e);s.fragmentShader=s.fragmentShader.replace('#include <envmap_physical_pars_fragment>',nu);o.after&&o.after(s)}})}
const SAFE='if(!(dot(gl_FragColor.rgb,vec3(1.))<4000.))gl_FragColor.rgb=vec3(0.);';
const NOBLUR={'opaque_fragment':'@@\n'+SAFE+'gl_FragColor.a=0.;'};
export const glassFrag={'opaque_fragment':'gl_FragColor=vec4(totalSpecular+totalEmissiveRadiance+totalDiffuse*.25,opacity);\n'+SAFE,'premultiplied_alpha_fragment':''};
export function plate(text){const c=document.createElement('canvas');c.width=512;c.height=112;const x=c.getContext('2d');x.fillStyle='#f4f4f0';x.fillRect(0,0,512,112);x.fillStyle='#1747a6';x.fillRect(0,0,46,112);x.fillStyle='#fff';x.font='700 30px Arial';x.textAlign='center';x.fillText('TR',23,98);x.fillStyle='#111';let f=92;x.font=`700 ${f}px "Barlow Condensed","Arial Narrow",Arial`;const w=x.measureText(text).width;if(w>440)f*=440/w;x.font=`700 ${f}px "Barlow Condensed","Arial Narrow",Arial`;x.textBaseline='middle';x.fillText(text,280,60);x.strokeStyle='#222';x.lineWidth=5;x.strokeRect(3,3,506,106);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
export const PAINTS={sari:{n:'Sarı – Lacivert',a:0xf2b800,b:0x0b1a4a},kirmizi:{n:'Kırmızı',a:0xb80a10,b:0x15151a},mavi:{n:'Mavi',a:0x0a4fc2,b:0x101318},beyaz:{n:'Beyaz',a:0xe9ebee,b:0x15171b},siyah:{n:'Siyah',a:0x0d0e11,b:0x0a0a0c},turkuaz:{n:'Turkuaz',a:0x06948c,b:0x12161a},turuncu:{n:'Turuncu',a:0xe04a06,b:0x141417}};
export class CarModel{
  constructor(){this.root=new T.Group();this.body=new T.Group();this.root.add(this.body)}
  async load(){const low=Q.tex<1024;const b=await bytes(low?'car_low.bin':'car.bin'),dv=new DataView(b),hl=dv.getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,hl))),o0=4+hl;const[ts,tn,tr,dc,le]=await Promise.all(['tside','tsideN','treadN','disc','leatherN'].map(n=>tex('car_'+n+'.webp',{srgb:n=='tside'||n=='disc'})));
    const P=(p,o)=>gloss(new T.MeshPhysicalMaterial(p),{frag:NOBLUR,...o});const IN={key:'cint',frag:{...NOBLUR,aomap_fragment:'@@\nreflectedLight.indirectDiffuse*=.34;reflectedLight.indirectSpecular*=.30;'}};const M=this.M={paint:P({color:0xf2b800,metalness:.35,roughness:.36,clearcoat:1,clearcoatRoughness:.03},{key:'paint'}),paint2:P({color:0x0b1a4a,metalness:.4,roughness:.32,clearcoat:1,clearcoatRoughness:.05},{key:'paint2'}),
      glass:gloss(new T.MeshStandardMaterial({color:0x05080a,roughness:.02,metalness:0,transparent:true,opacity:.42,premultipliedAlpha:true,side:T.FrontSide}),{key:'cglass',frag:{...glassFrag,lights_physical_fragment:'@@\nmaterial.specularColor=vec3(.07);material.specularColorBlended=vec3(.07);'}}),
      black:P({color:0x08090a,roughness:.55,metalness:.1},{key:'cblk'}),inter:P({color:0x0c0c0d,roughness:.6,normalMap:le,envMapIntensity:.55},IN),accent:P({color:0x0b1a4a,roughness:.55,normalMap:le,envMapIntensity:.30},IN),metal:P({color:0x8d9095,metalness:1,roughness:.35},{key:'cmet'}),mech:P({color:0x1a1a1b,metalness:.6,roughness:.7},{key:'cmet'}),
      plate:P({color:0xffffff,roughness:.45,map:plate('31 ERDEM')},{key:'cplate'}),dash:P({color:0x050505,roughness:.4,emissive:0xff7a18,emissiveIntensity:.05},{key:'cem'}),signal:P({color:0x3a1804,roughness:.2,emissive:0xff7a08,emissiveIntensity:0},{key:'cem'}),brake:P({color:0x3a0304,roughness:.2,emissive:0xff0805,emissiveIntensity:.0},{key:'cem'}),head:P({color:0x90989f,roughness:.1,metalness:.2,emissive:0xe8f2ff,emissiveIntensity:.6},{key:'cem'}),
      mirror:P({color:0xffffff,metalness:1,roughness:.02},{key:'cmet'}),caliper:P({color:0xb01010,metalness:.3,roughness:.35},{key:'cmet'}),disc:P({color:0xb8b8ba,metalness:1,roughness:.45,map:dc},{key:'cdisc'}),tside:P({color:0x9a9a9a,roughness:.75,map:ts,normalMap:tn},{key:'ctyre'}),tread:P({color:0x141414,roughness:.88,normalMap:tr},{key:'ctread'}),rim2:P({color:0xc4c8cc,metalness:1,roughness:.16},{key:'cmet'}),rim1:P({color:0x17181a,metalness:.7,roughness:.3},{key:'cmet'})};
    this.g={};const mk=n=>{const g=new T.Group();this.g[n]=g;return g};for(const n of['body','doorL','doorR','steer','wheelF','wheelR','brakeF','brakeR'])mk(n);
    for(const p of h.parts){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(b.slice(o0+p.p,o0+p.p+p.nv*12)),3));g.setAttribute('normal',new T.BufferAttribute(h.nb==2?new Int16Array(b.slice(o0+p.n,o0+p.n+p.nv*8)):new Int8Array(b.slice(o0+p.n,o0+p.n+p.nv*4)),4,true));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(b.slice(o0+p.u,o0+p.u+p.nv*8)),2));g.setIndex(new T.BufferAttribute(p.w==2?new Uint16Array(b.slice(o0+p.i,o0+p.i+p.ni*2)):new Uint32Array(b.slice(o0+p.i,o0+p.i+p.ni*4)),1));const m=new T.Mesh(g,M[p.m]||M.black);m.castShadow=p.m!='glass';m.receiveShadow=true;if(p.m=='glass')m.renderOrder=20;this.g[p.g].add(m)}
    const B=this.body;B.add(this.g.body);for(const n of['doorL','doorR','steer']){const v=h.piv[n];this.g[n].position.set(...v);B.add(this.g[n])}
    // steering wheel turns about its own column
    const sm=new T.Matrix4().fromArray(h.piv.steerM);this.steerAxis=new T.Vector3(0,1,0).transformDirection(sm);
    // plates: drop the maker's plate artwork, ours is a plain Turkish plate front and rear
    const old=this.g.body.children.find(m=>m.material===M.plate);if(old){old.visible=false}const pg=new T.PlaneGeometry(.46,.10);const rear=new T.Mesh(pg,M.plate);rear.position.set(0,.315,-1.925);rear.rotation.set(.12,Math.PI,0);B.add(rear);const fr=new T.Mesh(pg,M.plate);fr.position.set(0,.235,2.425);fr.rotation.x=-.25;B.add(fr);
    // four corners
    this.wh=[];const mirror=g=>{const o=new T.Group();for(const m of g.children){const c=new T.Mesh(m.geometry,m.material);c.castShadow=c.receiveShadow=true;o.add(c)}return o};for(let i=0;i<4;i++){const front=i<2,left=i%2==0;const p=h.piv[front?'wheelF':'wheelR'],hub=new T.Group(),spin=left?this.g[front?'wheelF':'wheelR']:mirror(this.g[front?'wheelF':'wheelR']),br=left?this.g[front?'brakeF':'brakeR']:mirror(this.g[front?'brakeF':'brakeR']);const s=new T.Group();s.add(spin);s.add(br);if(!left)s.rotation.y=Math.PI;hub.add(s);hub.position.set((left?1:-1)*p[0],p[1],p[2]);B.add(hub);this.wh.push({hub,spin,y:p[1],left,front})}
    this.pos=this.wh.map(w=>w.hub.position.clone());
    // head lamps light the road
    const L=this.spot=new T.SpotLight(0xeef4ff,0,75,.62,.55,1.4);L.position.set(0,.62,2.2);L.target.position.set(0,-.6,14);B.add(L,L.target);
    this.door=0;return this}
  paint(k){const p=PAINTS[k]||PAINTS.sari;this.M.paint.color.set(p.a);this.M.paint2.color.set(p.b);this.M.accent.color.set(p.b).multiplyScalar(.55);this.M.paint.metalness=k=='beyaz'?.05:k=='siyah'?.5:.35}
  lights(night,brake,rev,blink,on){this.M.head.emissiveIntensity=on?10:.5;this.spot.intensity=on?lerp(40,950,night):0;this.M.brake.emissiveIntensity=brake?9:on?1.6:.02;this.M.signal.emissiveIntensity=blink?8:0;this.M.dash.emissiveIntensity=lerp(.05,.35,night)}
}
// ---------- driving
const V=()=>new T.Vector3();const a=V(),b=V(),c=V(),d=V(),nrm=V(),f=V(),r=V(),up=V(),fw=V(),rt=V(),vp=V(),F=V(),Tq=V(),qd=new T.Quaternion(),qi=new T.Quaternion();
export const SURF={asphalt:{mu:1.12,rr:.012,b:0},paver:{mu:1.05,rr:.015,b:.006},dirt:{mu:.80,rr:.035,b:.028},grass:{mu:.66,rr:.06,b:.035},water:{mu:.4,rr:.4,b:.02}};
export function surfaceAt(x,z){const n=nearRoad(x,z);if(n&&n.d<.35){const k=n.r.ch;return k==0?SURF.asphalt:k==1?SURF.paver:SURF.dirt}for(const p of W.pads)if(p.bb===undefined){p.bb=p.p.reduce((o,q)=>[Math.min(o[0],q[0]),Math.min(o[1],q[1]),Math.max(o[2],q[0]),Math.max(o[3],q[1])],[1e9,1e9,-1e9,-1e9])}for(const p of W.pads){if(x>p.bb[0]&&x<p.bb[2]&&z>p.bb[1]&&z<p.bb[3]){let k=false;const P=p.p;for(let i=0,j=P.length-1;i<P.length;j=i++){const A=P[i],B=P[j];if((A[1]>z)!=(B[1]>z)&&x<(B[0]-A[0])*(z-A[1])/(B[1]-A[1])+A[0])k=!k}if(k)return SURF.paver}}return n&&n.d<1.6&&n.r.k?SURF.paver:SURF.grass}
const bump=(x,z,s)=>s?s*(Math.sin(x*3.1+z*1.7)*Math.sin(z*2.3-x*.9)+.5*Math.sin(x*6.7)*Math.sin(z*7.3)):0;
export class CarSim{
  constructor(){this.p=V();this.v=V();this.w=V();this.q=new T.Quaternion();this.m=1280;this.I=new T.Vector3(1900,2250,620);this.cg=.46;this.R=.384;this.wl=[[.975,1.486],[-.977,1.484],[.983,-1.314],[-.982,-1.314]].map(([x,z])=>({x,z,sus:.0,om:0,ang:0,fz:0,slip:0,on:false,s:SURF.asphalt}));this.rest=.115;this.steer=0;this.gas=0;this.br=0;this.hand=0;this.gear=1;this.rpm=900;this.hit=0;this.air=0;this.up=0;this.near=[];this.nT=[];this.others=null;this.trees=null;this.speed=0;this.lat=0;this.maxV=46;this.power=1;this.wet=0;this.crash=null}
  place(x,z,yaw){this.p.set(x,H(x,z)+this.cg+.05,z);Hn(x,z,nrm);this.q.setFromAxisAngle(up.set(0,1,0),yaw);qd.setFromUnitVectors(up,nrm);this.q.premultiply(qd);this.v.set(0,0,0);this.w.set(0,0,0);for(const w of this.wl){w.sus=this.rest*.6;w.om=0}this.up=0}
  get yaw(){fw.set(0,0,1).applyQuaternion(this.q);return Math.atan2(fw.x,fw.z)}
  step(dt,inp){const n=Math.ceil(dt/(1/120)),h=dt/n;for(let i=0;i<n;i++)this.sub(h,inp)}
  sub(dt,inp){const m=this.m,q=this.q;up.set(0,1,0).applyQuaternion(q);fw.set(0,0,1).applyQuaternion(q);rt.set(1,0,0).applyQuaternion(q);const vf=this.v.dot(fw),sp=Math.abs(vf);this.speed=vf;
    // pedals: one pedal forward, the other brakes and then reverses
    let gas=inp.gas,brk=inp.brake,rev=0;if(brk>.05&&vf<1.2&&gas<.05){rev=brk;brk=0}if(gas>.05&&vf<-1.2){brk=gas;gas=0}this.gas=damp(this.gas,gas,9,dt);this.br=damp(this.br,brk,12,dt);this.rev=damp(this.rev||0,rev,8,dt);this.hand=inp.hand;this.isRev=rev>.05;
    const lim=lerp(.60,.075,smooth(2,44,sp));const tgt=inp.steer*lim;const rate=Math.abs(tgt)>Math.abs(this.steer)?2.6:4.2;this.steer+=clamp(tgt-this.steer,-rate*dt*(.35+lim*1.6),rate*dt*(.35+lim*1.6));
    F.set(0,-9.81*m,0);Tq.set(0,0,0);let on=0;const eng=this.gas*lerp(1,.0,smooth(this.maxV*.82,this.maxV,vf))*Math.min(9800,this.power*330000/Math.max(sp,9))-this.rev*lerp(5200,0,smooth(6,9,-vf));this.slipMax=0;
    for(let i=0;i<4;i++){const w=this.wl[i];a.set(w.x,.24-this.cg,w.z).applyQuaternion(q);b.copy(this.p).add(a);// hard point
      const x=b.x,z=b.z;w.s=this.tick%4==i?surfaceAt(x,z):w.s;let gy=H(x,z)+bump(x,z,w.s.b);if(this.deck)gy=this.deck(x,z,b.y,gy);Hn(x,z,nrm);const len=(b.y-gy)/Math.max(up.y,.35),comp=.294-len;
      const x0=clamp(comp,0,.26);const xd=(x0-w.sus)/dt;w.sus=x0;w.on=x0>0;w.hy=gy;if(!w.on){w.fz=0;w.slip=0;w.om=damp(w.om,(i>1||1)*this.gas*110,1.5,dt);continue}on++;const kS=m*9.81/4/(this.rest*.62);let fz=kS*x0*(1+x0*6)+clamp(xd,-3,3)*4300;if(x0>.2)fz+=(x0-.2)*220000;fz=clamp(fz,0,m*9.81*3.2);w.fz=fz;
      // contact velocity
      c.copy(b).setY(gy).sub(this.p);vp.copy(this.w).cross(c).add(this.v);const st=i<2?this.steer:0;f.copy(fw).applyAxisAngle(up,st);f.addScaledVector(nrm,-f.dot(nrm)).normalize();r.crossVectors(nrm,f);const vl=vp.dot(f),vr=vp.dot(r);
      let mu=w.s.mu*(1-.26*this.wet);const cap=mu*fz;let fx=eng/4;const bk=(this.br*2.3+(this.hand&&i>1?1.6:0))*m*9.81*.25*(i<2?1.15:.85);let fb=0;if(bk>0){fb=-Math.sign(vl)*Math.min(bk,Math.abs(vl)*m/4/dt*.6)}else if(Math.abs(eng)<50)fb=-Math.sign(vl)*Math.min(Math.abs(vl)*m/4/dt*.4,m*9.81*.25*(w.s.rr+.012)+Math.abs(vl)*9);else fb=-Math.sign(vl)*m*9.81*.25*w.s.rr;fx+=fb;
      const sa=Math.atan2(vr,Math.abs(vl)+.6);let muy=cap*(this.hand&&i>1?.55:1);let fy=-muy*Math.sin(1.45*Math.atan(9.5*sa))*(1);const hold=-vr*m/4/dt*.55;if(Math.abs(hold)<Math.abs(fy)||sp<2)fy=clamp(hold,-muy,muy);
      const tot=Math.hypot(fx,fy);let sl=0;if(tot>cap){// keep steering authority first, like a good driver aid
        const fyk=clamp(fy,-cap*.96,cap*.96);const rem=Math.sqrt(Math.max(0,cap*cap-fyk*fyk));sl=(Math.abs(fx)-rem)/cap;fy=fyk;fx=clamp(fx,-rem,rem)}
      w.slip=clamp(Math.max(Math.abs(vr)>1.3?Math.min(1,(Math.abs(sa)-.10)*3.2):0,sl>0.05&&sp>.5?Math.min(1,sl*1.5):0),0,1);if(this.hand&&i>1&&sp>3)w.slip=Math.max(w.slip,.75);this.slipMax=Math.max(this.slipMax,w.slip);w.om=damp(w.om,this.hand&&i>1?0:vl/this.R*(1+w.slip*this.gas*.5),30,dt);w.lat=vr;
      d.copy(nrm).multiplyScalar(fz).addScaledVector(f,fx).addScaledVector(r,fy);F.add(d);c.y+=.16;/* softer body roll */b.crossVectors(c,d);Tq.add(b)}
    // air, spin and tilt helpers
    const V2=this.v.length();F.addScaledVector(this.v,-.62*V2);if(on)F.addScaledVector(up,-.9*vf*vf);
    const want=clamp(vf*Math.tan(this.steer)/2.8,-2.2,2.2),wy=this.w.dot(up);if(on>1&&sp>2)Tq.addScaledVector(up,(want-wy)*this.I.y*(this.hand?1.0:3.6));
    b.crossVectors(up,on>1?nrm:a.set(0,1,0));if(on<2||up.y<.5)Tq.addScaledVector(b,this.m*(up.y<.3?22:7));Tq.addScaledVector(this.w,on?-this.m*.35:-this.m*.9);
    this.v.addScaledVector(F,dt/m);// rotate in body axes
    qi.copy(q).invert();a.copy(Tq).applyQuaternion(qi);a.set(a.x/this.I.x,a.y/this.I.y,a.z/this.I.z).applyQuaternion(q);this.w.addScaledVector(a,dt);const wl=this.w.length();if(wl>6)this.w.multiplyScalar(6/wl);
    this.p.addScaledVector(this.v,dt);qd.set(this.w.x*dt*.5,this.w.y*dt*.5,this.w.z*dt*.5,0).multiply(q);q.set(q.x+qd.x,q.y+qd.y,q.z+qd.z,q.w+qd.w).normalize();
    // belly
    const gy=H(this.p.x,this.p.z)+.20;if(this.p.y<gy){this.p.y=gy;if(this.v.y<0){if(this.v.y<-3)this.bang(-this.v.y*.5,this.p.x,this.p.z);this.v.y*=-.1}}
    this.air=on?0:this.air+dt;this.onW=on;this.tick=(this.tick|0)+1;this.collide(dt);
    if(up.y<.25)this.up+=dt;else this.up=0;
    // gearbox for the sound and the dial
    const G_=[0,14,24,35,47,62],k=this.gear;const fr=Math.abs(vf)/G_[k];if(fr>.98&&k<5){this.gear++;this.shift=.16}else if(k>1&&Math.abs(vf)<G_[k-1]*.68)this.gear--;const rt_=clamp(Math.abs(vf)/G_[this.gear],0,1);this.rpm=damp(this.rpm,900+(on?0:2500*this.gas)+rt_*6300+this.gas*(this.slipMax>.3?900:250),this.shift>0?5:12,dt);this.shift=Math.max(0,(this.shift||0)-dt)}
  bang(v,x,z){if(v>this.hit)this.hit=v;this.crash={v,x,z}}
  push(nx,nz,depth,px,pz,o,ov){// contact in the plan view, n points toward the car
    this.p.x+=nx*depth;this.p.z+=nz*depth;const rx=px-this.p.x,rz=pz-this.p.z;let vx=this.v.x+this.w.y*rz,vz=this.v.z-this.w.y*rx;if(ov){vx-=ov.x;vz-=ov.z}const vn=vx*nx+vz*nz;if(vn>=0)return 0;const rn=rz*nx-rx*nz,im=1/this.m+rn*rn/this.I.y/1.6+(o?1/o:0);const j=-(1.18)*vn/im;const tx=-nz,tz=nx,vt=vx*tx+vz*tz;const jt=clamp(-vt/(im),-j*.22,j*.22);const ix=nx*j+tx*jt,iz=nz*j+tz*jt;this.v.x+=ix/this.m;this.v.z+=iz/this.m;this.w.y+=(rz*ix-rx*iz)/this.I.y*.62;if(-vn>1.2)this.bang(-vn,px,pz);return j}
  collide(){const cx=this.p.x,cz=this.p.z,s=Math.sin(this.yaw),k=Math.cos(this.yaw);if(this.tick%8==1||!this.nl){solids.near(cx,cz,this.near);this.trees&&this.trees(cx,cz,7,this.nT);this.nl=1}
    for(const o of[1.32,.25,-.85]){const r=1.06;const L=(q,rad)=>{for(const g of q){const X=this.p.x+s*o,Z=this.p.z+k*o;if(g.L!==undefined){if(this.p.y>g.h+.4)continue;const dx=g.bx-g.ax,dz=g.bz-g.az,t=clamp(((X-g.ax)*dx+(Z-g.az)*dz)/(g.L*g.L),0,1),px=g.ax+dx*t,pz=g.az+dz*t,ex=X-px,ez=Z-pz,D=Math.hypot(ex,ez);if(D<rad&&D>1e-4)this.push(ex/D,ez/D,rad-D,px,pz)}else{const ex=X-g.x,ez=Z-g.z,D=Math.hypot(ex,ez),R=rad+g.r;if(D<R&&D>1e-4)this.push(ex/D,ez/D,R-D,g.x+ex/D*g.r,g.z+ez/D*g.r)}}};L(this.near,r);L(this.nT,r-.12);
      if(this.others)for(const c of this.others(this.p.x,this.p.z)){for(const q of c.o){const X=this.p.x+s*o,Z=this.p.z+k*o,ox=c.x+Math.sin(c.yaw)*q,oz=c.z+Math.cos(c.yaw)*q,ex=X-ox,ez=Z-oz,D=Math.hypot(ex,ez),R=r+c.r;if(D<R&&D>1e-4&&Math.abs(this.p.y-c.y)<2.4){const j=this.push(ex/D,ez/D,(R-D)*(c.m?.6:1),X-ex/D*r,Z-ez/D*r,c.m,c.v);if(c.bump)c.bump(-ex/D,-ez/D,j,R-D)}}}}
    const m=26;if(cx<W.x0+m){this.p.x=W.x0+m;this.v.x=Math.max(0,this.v.x);this.edge=1}if(cx>W.x1-m){this.p.x=W.x1-m;this.v.x=Math.min(0,this.v.x);this.edge=1}if(cz<W.z0+m){this.p.z=W.z0+m;this.v.z=Math.max(0,this.v.z);this.edge=1}if(cz>W.z1-m){this.p.z=W.z1-m;this.v.z=Math.min(0,this.v.z);this.edge=1}}
  // copy the state onto the model
  show(M,dt){M.root.position.copy(this.p);M.root.quaternion.copy(this.q);M.body.position.y=-this.cg;for(let i=0;i<4;i++){const w=this.wl[i],h=M.wh[i];const y=M.pos[i].y+clamp(w.sus-.054,-.08,.11);h.hub.position.y=damp(h.hub.position.y,y,40,dt);w.ang+=w.om*dt;h.hub.rotation.y=i<2?this.steer:0;h.spin.rotation.x=(h.left?1:-1)*w.ang}
    if(M.steerAxis){M.g.steer.quaternion.setFromAxisAngle(M.steerAxis,-this.steer*3.4*(-1))}}
}

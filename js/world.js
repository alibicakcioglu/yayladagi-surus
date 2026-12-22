// the real map: heights, streets, buildings; plus lookups used by driving and placement
import * as T from 'three';
import {bytes,inflate,clamp,lerp} from './core.js';
export const W={};
const dec=new TextDecoder();
export async function loadWorld(){
  const b=await bytes('world.bin'),dv=new DataView(b),hl=dv.getUint32(0,true),hd=JSON.parse(dec.decode(new Uint8Array(b,4,hl))),o0=4+hl,S={};
  await Promise.all(hd.sec.map(async([n,o,l])=>{S[n]=await inflate(new Uint8Array(b,o0+o,l))}));
  const J=JSON.parse(dec.decode(new Uint8Array(S.json)));Object.assign(W,J);
  // heights: undo the prediction coding
  const n=hd.n,N=n*n,u=new Uint8Array(S.height),h=new Float32Array(N),q=new Int32Array(n);let up=new Int32Array(n);
  for(let y=0;y<n;y++){let ul=0,l=0;for(let x=0;x<n;x++){const i=y*n+x,z=u[i]|u[N+i]<<8,r=z&1?-(z+1>>1):z>>1;let p;if(y==0)p=x==0?0:l;else if(x==0)p=up[0];else p=l+up[x]-ul;const v=p+r;ul=up[x];q[x]=l=v;h[i]=v*.01+300}up.set(q)}
  W.n=n;W.h=h;W.g=W.size/(n-1);W.far=new Uint16Array(S.far);W.nf=hd.nf;W.trees=new Uint8Array(S.trees);W.nt=hd.nt;W.x1=W.x0+W.size;W.z1=W.z0+W.size;
  // unpack lists to metres
  const X=v=>W.x0+v*.01,Z=v=>W.z0+v*.01,pts=a=>{const r=[];for(let i=0;i<a.length;i+=2)r.push([X(a[i]),Z(a[i+1])]);return r};
  W.roads=J.roads.map(([c,ow,nm,a,bb,town,f],id)=>{const p=[];let L=0;for(let i=0;i<f.length;i+=3){const x=X(f[i]),z=Z(f[i+1]);if(p.length){const q=p[p.length-1];L+=Math.hypot(x-q.x,z-q.z)}p.push({x,z,w:f[i+2]*.01,s:L})}return{id,c,ow,name:J.names[nm],a,b:bb,town,p,len:L}});
  W.bld=J.bld.map(([s,f,fr,sh,seed,y,lo,nm,qq],id)=>({id,s,f,fr,sh,seed,y:y*.01,lo:lo*.01,name:nm,q:pts(qq)}));
  W.walls=J.walls.map(([k,hh,a])=>({k,h:hh*.01,p:pts(a)}));W.pads=J.pads.map(([k,a])=>({k,p:pts(a)}));
  W.lamps=J.lamps.map(a=>({x:X(a[0]),z:Z(a[1]),k:a[2],a:a[3]*Math.PI/180}));W.poles=J.poles.map(a=>({x:X(a[0]),z:Z(a[1]),k:a[2],a:a[3]*Math.PI/180}));W.park=J.park.map(a=>({x:X(a[0]),z:Z(a[1]),a:a[2]*Math.PI/180,r:a[3]}));
  W.med=J.med.map(f=>{const p=[];for(let i=0;i<f.length;i+=3)p.push([X(f[i]),Z(f[i+1]),f[i+2]*.01]);return p});
  W.str=J.str.map(([w,k,f])=>{const p=[];for(let i=0;i<f.length;i+=3)p.push([X(f[i]),Z(f[i+1]),f[i+2]*.01]);return{w:w*.01,k,p}});
  W.pitch=pts(J.pitch);W.stad=pts(J.stad);W.lot=pts(J.lot);W.lev=J.lev*.01;
  for(const b of W.bld)if(b.s==9){let best=-9,k=0;b.q.forEach((a,i)=>{const c=b.q[(i+1)%4],nz=(c[0]-a[0]);if(-nz>best){best=-nz;k=i}});const a=b.q[k],c=b.q[(k+1)%4];let lo=0;for(const t of[.3,.45,.6])lo=Math.max(lo,H(a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-1.2));b.fr=k;b.y=lo+.12;W.home={x:(a[0]+c[0])/2,z:(a[1]+c[1])/2-7,cx:(b.q[0][0]+b.q[2][0])/2,cz:(b.q[0][1]+b.q[2][1])/2,y:b.y,q:b.q}}
  // hand-built walls: rubble along the lane beside the house, stone and railing round the school yard
  {const inb=(p,a,b,c,d)=>p[0]>a&&p[0]<c&&p[1]>b&&p[1]<d;W.walls=W.walls.filter(w=>!w.p.some(p=>inb(p,267.5,-565,331,-499)||inb(p,-24,2,3,54)));
   const ln=W.roads.find(r=>r.c==4&&r.p.some(p=>Math.hypot(p.x+20.5,p.z-4)<4)&&r.p.some(p=>Math.hypot(p.x-1,p.z-51)<6));if(ln){const P=[],o={};for(let s=0;s<ln.len;s+=3.6){onRoad(ln,s,o);let nx=-o.dz,nz=o.dx;if(nx<0){nx=-nx;nz=-nz}const x=o.x+nx*(o.w+.75),z=o.z+nz*(o.w+.75);if(z>6&&z<49)P.push([x,z])}W.walls.push({k:2,h:.95,p:P})}
   const seg=(L)=>{const P=[];for(let i=0;i<L.length-1;i++){const a=L[i],b=L[i+1],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/4));for(let k=0;k<n;k++)P.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}P.push(L[L.length-1]);return P};
   W.gate=[[269.75,-508.6],[269.95,-514.6]];W.walls.push({k:4,h:1.85,p:seg([[274.6,-503.9],[269.6,-503.7],W.gate[0]])},{k:4,h:1.85,p:seg([W.gate[1],[270.7,-538],[271.3,-559.2],[299.2,-557.9]])},{k:4,h:1.85,p:seg([[324.2,-530.6],[327.9,-530.4],[328.9,-500.4]])})}
  // lights that wash whole grounds at night
  W.glow=[-30,0,30].map(a=>[...STAD.at(a,0),58,.62]);W.glow.push([289,-520,34,.4],[290,-470,24,.4]);
  // junctions
  W.node=Array.from({length:J.nn},()=>({x:0,z:0,e:[]}));for(const r of W.roads){const A=W.node[r.a],B=W.node[r.b],p=r.p,l=p[p.length-1];A.x=p[0].x;A.z=p[0].z;B.x=l.x;B.z=l.z;A.e.push([r,1]);B.e.push([r,-1])}
  // spatial index of street pieces, 32 m cells
  const C=32,nc=Math.ceil(W.size/C)+1;W.rc=Array.from({length:nc*nc},()=>[]);W.rcN=nc;
  for(const r of W.roads)for(let i=0;i<r.p.length-1;i++){const a=r.p[i],c=r.p[i+1],m=Math.max(a.w,c.w)+6,i0=clamp(Math.floor((Math.min(a.x,c.x)-m-W.x0)/C),0,nc-1),i1=clamp(Math.floor((Math.max(a.x,c.x)+m-W.x0)/C),0,nc-1),k0=clamp(Math.floor((Math.min(a.z,c.z)-m-W.z0)/C),0,nc-1),k1=clamp(Math.floor((Math.max(a.z,c.z)+m-W.z0)/C),0,nc-1);for(let k=k0;k<=k1;k++)for(let j=i0;j<=i1;j++)W.rc[k*nc+j].push([r,i])}
  return W}
export function H(x,z){const n=W.n,f=clamp((x-W.x0)/W.g,0,n-1.001),g=clamp((z-W.z0)/W.g,0,n-1.001),i=f|0,k=g|0,u=f-i,v=g-k,h=W.h,o=k*n+i;return (h[o]*(1-u)+h[o+1]*u)*(1-v)+(h[o+n]*(1-u)+h[o+n+1]*u)*v}
export function Hn(x,z,out){const e=1;const a=H(x-e,z)-H(x+e,z),b=H(x,z-e)-H(x,z+e),l=1/Math.hypot(a,2*e,b);return out.set(a*l,2*e*l,b*l)}
// nearest street piece: distance to the edge (negative = on it), street, position along
export function nearRoad(x,z,filt){const C=32,nc=W.rcN,i=Math.floor((x-W.x0)/C),k=Math.floor((z-W.z0)/C);if(i<0||k<0||i>=nc||k>=nc)return null;let best=null,bd=1e9;for(const[r,j]of W.rc[k*nc+i]){if(filt&&!filt(r))continue;const a=r.p[j],b=r.p[j+1],dx=b.x-a.x,dz=b.z-a.z,L=dx*dx+dz*dz||1e-9,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/L,0,1),px=a.x+dx*t,pz=a.z+dz*t,d=Math.hypot(x-px,z-pz)-lerp(a.w,b.w,t);if(d<bd){bd=d;best={r,j,t,d,x:px,z:pz,dx,dz,s:lerp(a.s,b.s,t)}}}return best}
export function onRoad(r,s,o={}){const p=r.p;let i=0;if(s<=0){s=0}else if(s>=r.len){s=r.len;i=p.length-2}else{let a=0,b=p.length-1;while(b-a>1){const m=a+b>>1;p[m].s<=s?a=m:b=m}i=a}const A=p[i],B=p[i+1],l=B.s-A.s||1e-6,t=(s-A.s)/l;o.x=lerp(A.x,B.x,t);o.z=lerp(A.z,B.z,t);o.dx=(B.x-A.x)/l;o.dz=(B.z-A.z)/l;o.w=lerp(A.w,B.w,t);return o}
export const inPoly=(x,z,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};

// the football ground has its own straight-line frame: a runs toward the south goal, b toward the east side
export const STAD={c:[93.725,-267.55],d:[.14484679665738162,.98941504178273],at(a,b){const d=STAD.d;return[STAD.c[0]+d[0]*a+d[1]*b,STAD.c[1]+d[1]*a-d[0]*b]},to(x,z){const d=STAD.d,X=x-STAD.c[0],Z=z-STAD.c[1];return[X*d[0]+Z*d[1],X*d[1]-Z*d[0]]},yaw:Math.atan2(.14484679665738162,.98941504178273)};
// school yard court: frame along the pad edge, centre and half sizes
export const YARD={c:[290,-519.5],d:[Math.cos(-.0505),Math.sin(-.0505)],at(u,v){const d=YARD.d;return[YARD.c[0]+d[0]*u-d[1]*v,YARD.c[1]+d[1]*u+d[0]*v]}};
export function yardLines(){const L=[],d=YARD.d,w=.04,R=(u,v,hu,hv)=>{const p=YARD.at(u,v);hu>=hv?L.push([p[0],p[1],d[0],d[1],hu,hv]):L.push([p[0],p[1],-d[1],d[0],hv,hu])};
  const A=11,B=6.4;for(const s of[-1,1]){R(0,s*B,A+w,w);R(s*A,0,w,B+w);R(s*(A-2.9),2.0,2.9,w);R(s*(A-2.9),-2.0,2.9,w);R(s*(A-5.8),0,w,2+w)}R(0,0,w,B);
  const arc=(u,v,r,a0,a1,n)=>{for(let i=0;i<n;i++){const t=a0+(a1-a0)*(i+.5)/n,l=r*Math.abs(a1-a0)/n/2+.01,p=YARD.at(u+Math.cos(t)*r,v+Math.sin(t)*r),q=[-Math.sin(t),Math.cos(t)];L.push([p[0],p[1],d[0]*q[0]-d[1]*q[1],d[1]*q[0]+d[0]*q[1],l,w])}};arc(0,0,1.8,0,6.2832,22);for(const s of[-1,1])arc(s*(A-5.8),0,1.8,s>0?Math.PI/2:-Math.PI/2,s>0?Math.PI*1.5:Math.PI/2,12);
  // hopscotch
  for(let i=0;i<7;i++){const u=-15+i*.62;if(i%3==1){for(const v of[9.1,9.7])for(const e of[-1,1]){R(u,v+e*.3,.31,w);R(u+e*.31,v,w,.3)}}else for(const e of[-1,1]){R(u,9.4+e*.3,.31,w);R(u+e*.31,9.4,w,.3)}}return L}

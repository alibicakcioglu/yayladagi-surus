// shared helpers: quality level, random numbers, file loading with real progress
import * as T from 'three';
const q=new URLSearchParams(location.search);
const touch=matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad/i.test(navigator.userAgent);
export const isTouch=touch;
export const PRESETS={
  yuksek:{name:'Yüksek',shadow:[2048,2048,2048],clip:2048,tex:1024,imp:4096,sky:[4096,1024],msaa:4,ao:1,scale:1,maxScale:2,near:46,treeFar:1500,grass:26000,grassR:70,detail:300,traffic:22,people:16,reflect:512,blur:1,bloom:1},
  orta:{name:'Orta',shadow:[2048,1024,1024],clip:1024,tex:1024,imp:2048,sky:[2048,512],msaa:4,ao:1,scale:.9,maxScale:1.1,near:30,treeFar:1000,grass:12000,grassR:42,detail:210,traffic:14,people:10,reflect:256,blur:1,bloom:1},
  dusuk:{name:'Düşük',shadow:[1024,1024,512],clip:1024,tex:512,imp:2048,sky:[1024,256],msaa:0,ao:0,scale:.75,maxScale:1,near:16,treeFar:650,grass:4500,grassR:30,detail:140,traffic:8,people:6,reflect:0,blur:0,bloom:1}};
let lv=q.get('q'); if(!lv){try{lv=localStorage.getItem('yy_kalite')}catch(e){}} if(!PRESETS[lv]) lv=touch?'dusuk':'yuksek';
export const level=lv; export const Q={...PRESETS[lv]}; for(const k of ['msaa','scale','grass','traffic','people','near','treeFar']) if(q.has(k)) Q[k]=+q.get(k);
export const params=q;
export const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}, damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const hash2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
// ---- loading
const state={total:0,done:0,cb:null}; export const progress=state;
const base=new URL('../a/',import.meta.url).href;
export const url=n=>base+n;
function tick(n){state.done+=n;state.cb&&state.cb(state.done/Math.max(1,state.total))}
export function expect(bytes){state.total+=bytes}
// binary packs are stored as text (base64, usually deflated) so that they open for every visitor
async function unpack(n){const j=JSON.parse(new TextDecoder().decode(await bytes(n.slice(0,-4)+'.json'))),s=j.d;let u;if(Uint8Array.fromBase64)u=Uint8Array.fromBase64(s);else{const t=atob(s);u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i)}return j.z?await inflate(u):u.buffer}
export async function bytes(n){if(n.endsWith('.bin'))return unpack(n);const r=await fetch(url(n));if(!r.ok)throw Error(n+' '+r.status);if(!r.body){const b=await r.arrayBuffer();tick(b.byteLength);return b}
  const rd=r.body.getReader(),L=[];let k=0;for(;;){const{value,done}=await rd.read();if(done)break;L.push(value);k+=value.length;tick(value.length)}const o=new Uint8Array(k);let p=0;for(const c of L){o.set(c,p);p+=c.length}return o.buffer}
export async function inflate(u8){const s=new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'));return await new Response(s).arrayBuffer()}
export async function bitmap(n,o={}){const b=await bytes(n);const type=n.endsWith('.jpg')?'image/jpeg':n.endsWith('.png')?'image/png':'image/webp';return createImageBitmap(new Blob([b],{type}),{premultiplyAlpha:'none',colorSpaceConversion:'none',...o})}
export function pixels(bmp,w=bmp.width,h=bmp.height){const c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bmp,0,0,w,h);return x.getImageData(0,0,w,h).data}
export async function tex(n,{srgb=false,wrap=true,size=0,flip=false,aniso=4,mip=true}={}){const b=await bitmap(n,size?{resizeWidth:size,resizeHeight:size,resizeQuality:'high'}:{});const t=new T.Texture(b);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.wrapS=t.wrapT=wrap?T.RepeatWrapping:T.ClampToEdgeWrapping;t.generateMipmaps=mip;t.minFilter=mip?T.LinearMipmapLinearFilter:T.LinearFilter;t.anisotropy=aniso;t.needsUpdate=true;return t}
export async function texArray(names,size,srgb){const n=names.length,d=new Uint8Array(size*size*4*n);await Promise.all(names.map(async(f,i)=>{const b=await bitmap(f,{resizeWidth:size,resizeHeight:size,resizeQuality:'high'});d.set(pixels(b),i*size*size*4);b.close()}));const t=new T.DataArrayTexture(d,size,size,n);t.format=T.RGBAFormat;t.type=T.UnsignedByteType;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t}
export const yieldUI=()=>new Promise(r=>setTimeout(r,0));

// one lighting model for everything: three sun-shadow rings, cloud shade, street lamps at night, air haze
import * as T from 'three';
export const G={uSky:{value:null},uLamp:{value:null},uHaze:{value:new T.Vector4(3.2e-5,1/1400,430,0)},uTime:{value:0},uNight:{value:0},uWet:{value:0},uCloud:{value:.5},uWorld:{value:new T.Vector4(0,0,1,1)},uLampCol:{value:new T.Color(1,.78,.5)},uWind:{value:new T.Vector2(1,.4)},uFocus:{value:new T.Vector3()}};
const C=T.ShaderChunk;
export const PARS=/*glsl*/`
uniform sampler2D uSky,uLamp;uniform vec4 uHaze,uWorld;uniform float uTime,uNight,uWet,uCloud;uniform vec3 uLampCol,uFocus;
vec3 skyLut(vec3 d){float e=asin(clamp(d.y,-1.,1.));return textureLod(uSky,vec2(atan(d.z,d.x)*.15915494+.5,.5+.5*sign(e)*sqrt(abs(e)*.63661977)),0.).rgb;}
vec3 airLight(vec3 col,vec3 wp){vec3 v=wp-cameraPosition;float L=max(length(v),.001);vec3 d=v/L;float k=uHaze.y,dy=v.y*k;float f=abs(dy)>.002?(1.-exp(-dy))/dy:1.-dy*.5;float od=uHaze.x*exp(-k*(cameraPosition.y-uHaze.z))*L*f;float fg=clamp(uHaze.x*420.-.05,0.,1.);vec3 T3=exp(-od*mix(vec3(.72,1.,1.5),vec3(1.),fg));vec3 ins=skyLut(normalize(vec3(d.x,max(d.y,.0)+.02,d.z)));ins=mix(ins,vec3(dot(ins,vec3(.3,.59,.11)))*vec3(1.0,1.0,1.03),fg*.8);return col*T3+ins*(1.-T3)*.92;}
float cloudShade(vec3 wp){vec2 p=(wp.xz+vec2(uTime*7.,uTime*3.))/3400.;float n=textureLod(uLamp,fract(p),0.).g;return 1.-uCloud*.72*smoothstep(.50,.72,n);}
float lampAt(vec3 wp){vec2 p=(wp.xz-uWorld.xy)*uWorld.z;return textureLod(uLamp,p,0.).r*uNight;}
`;
const SHADOW=/*glsl*/`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 2
float tap9(sampler2DShadow m,vec3 p,float t){vec2 o=vec2(t*1.15,0.);float s=texture(m,p)*2.;s+=texture(m,vec3(p.xy+o.xy,p.z))+texture(m,vec3(p.xy-o.xy,p.z))+texture(m,vec3(p.xy+o.yx,p.z))+texture(m,vec3(p.xy-o.yx,p.z));o=vec2(t*.95);s+=texture(m,vec3(p.xy+o,p.z))+texture(m,vec3(p.xy-o,p.z))+texture(m,vec3(p.xy+vec2(o.x,-o.y),p.z))+texture(m,vec3(p.xy+vec2(-o.x,o.y),p.z));return s*.1;}
float ring(vec3 p){vec2 a=abs(p.xy-.5);return 1.-smoothstep(.43,.49,max(a.x,a.y));}
float sunShadow(){float v=1.;vec3 p2=vDirectionalShadowCoord[2].xyz,p1=vDirectionalShadowCoord[1].xyz,p0=vDirectionalShadowCoord[0].xyz;
 #ifdef SH_OFF
 p1+=vS1*shD;p2+=vS2*shD;
 #endif
 float r0=ring(p0),r1=ring(p1),r2=ring(p2);
 if(r0<1.){ if(r1<1.&&r2>0.){p2.z+=directionalLightShadows[2].shadowBias;v=mix(1.,tap9(directionalShadowMap[2],p2,1./directionalLightShadows[2].shadowMapSize.x),r2);}
  if(r1>0.){p1.z+=directionalLightShadows[1].shadowBias;v=mix(v,tap9(directionalShadowMap[1],p1,1./directionalLightShadows[1].shadowMapSize.x),r1);}}
 if(r0>0.){p0.z+=directionalLightShadows[0].shadowBias;v=mix(v,tap9(directionalShadowMap[0],p0,1./directionalLightShadows[0].shadowMapSize.x),r0);}
 return v;}
#endif
`;
const L0=C.lights_fragment_begin,a=L0.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),b=L0.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
if(a<0||b<0)console.error('light chunk changed');
const SUN=/*glsl*/`
vec3 wPos=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
#if NUM_DIR_LIGHTS > 0
 getDirectionalLightInfo(directionalLights[0],directLight); float sunV=1.;
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 2
 if(receiveShadow) sunV=sunShadow();
 #endif
 #ifdef SELF_SHADE
 sunV*=selfShade;
 #endif
 #ifndef LEAFY
 sunV*=smoothstep(.0,.13,dot(geometryNormal,directLight.direction));
 #endif
 sunV*=cloudShade(wPos); directLight.color*=sunV;
 #ifdef LEAFY
 { float bk=saturate(dot(-geometryNormal,directLight.direction)); float vl=pow(saturate(dot(geometryViewDir,-directLight.direction)),3.); reflectedLight.directDiffuse+=material.diffuseContribution*directLight.color*vec3(.95,1.,.45)*(.16*bk+.22*vl*(.4+.6*bk)); }
 #endif
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
#ifndef NO_LAMP
 { float lp=lampAt(wPos); if(lp>.002){ vec3 nw=(vec4(geometryNormal,0.)*viewMatrix).xyz; reflectedLight.directDiffuse+=material.diffuseContribution*uLampCol*lp*(.45+.55*nw.y)*.9; } }
#endif
`;
const LFB=L0.slice(0,a)+SUN+L0.slice(b);
const FOG=/*glsl*/`
#ifdef USE_FOG
 #ifdef HAS_WPOS
 gl_FragColor.rgb=airLight(gl_FragColor.rgb,wPos);
 #else
 gl_FragColor.rgb=airLight(gl_FragColor.rgb,vWp);
 #endif
#endif
`;
let kid=0;
// patch(material,{pars,vpars,vert:{chunk:code},frag:{chunk:code},uniforms,defines})
export function patch(m,o={}){
  const key='y'+(o.key??(++kid)),lit=m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial;
  if(o.defines)m.defines={...(m.defines||{}),...o.defines};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,G,o.uniforms||{});let v=s.vertexShader,f=s.fragmentShader;
    if(lit){f=f.replace('#include <lights_fragment_begin>',LFB);f=f.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+SHADOW)}
    f=f.replace('#include <common>','#include <common>\n#ifndef saturate\n#define saturate(a) clamp(a,0.,1.)\n#endif\n'+(lit?'#define HAS_WPOS\n':'varying vec3 vWp;\n')+PARS+(o.pars||''));
    f=f.replace('#include <fog_fragment>',FOG);
    if(!lit){v=v.replace('#include <common>','#include <common>\nvarying vec3 vWp;');v=v.replace('#include <fog_vertex>',`#include <fog_vertex>
 {vec4 q_=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 q_=instanceMatrix*q_;
 #endif
 vWp=(modelMatrix*q_).xyz;}`)}
    v=v.replace('#include <common>','#include <common>\nuniform float uTime;uniform vec2 uWind;uniform vec3 uFocus;\n'+(o.vpars||''));
    for(const k in o.vert||{}){const t=`#include <${k}>`;if(!v.includes(t))console.warn('no vertex chunk',k);v=v.replace(t,o.vert[k].replace('@@',t))}
    for(const k in o.frag||{}){const t=k[0]=='='?k.slice(1):`#include <${k}>`;if(!f.includes(t))console.warn('no fragment chunk',k);f=f.replace(t,o.frag[k].replace('@@',t))}
    s.vertexShader=v;s.fragmentShader=f;o.after&&o.after(s)};
  m.customProgramCacheKey=()=>key;m.needsUpdate=true;return m}
// shadow twin of a displaced material
export function depthOf(o={}){const m=new T.MeshDepthMaterial({side:o.side??T.DoubleSide});const key='d'+(++kid);m.onBeforeCompile=s=>{Object.assign(s.uniforms,G,o.uniforms||{});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;uniform vec2 uWind;uniform vec3 uFocus;\n'+(o.vpars||''));for(const k in o.vert||{})s.vertexShader=s.vertexShader.replace(`#include <${k}>`,o.vert[k].replace('@@',`#include <${k}>`));if(o.fpars)s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+o.fpars);for(const k in o.frag||{})s.fragmentShader=s.fragmentShader.replace(`#include <${k}>`,o.frag[k].replace('@@',`#include <${k}>`))};m.customProgramCacheKey=()=>key;return m}
// ---- three shadow rings around the player
export class Sun{
  constructor(scene,Q,parent){this.r=[22,95,420];this.L=[];this.dir=new T.Vector3(0,1,0);for(let i=0;i<3;i++){const l=new T.DirectionalLight(0xffffff,1);l.castShadow=true;const s=l.shadow;s.mapSize.set(Q.shadow[i],Q.shadow[i]);const c=s.camera,r=this.r[i];c.left=-r;c.right=r;c.top=r;c.bottom=-r;c.near=1;c.far=i==2?1500:700;s.bias=[-.00006,-.00012,-.00035][i];s.normalBias=[.025,.09,.45][i];s.autoUpdate=false;s.needsUpdate=true;scene.add(l,l.target);this.L.push(l)}this.c=[0,1,2].map(()=>new T.Vector3(1e9,0,0));this.m=new T.Matrix4();this.n=0;this.last=new T.Vector3()}
  set(dir,color,intensity){this.dir.copy(dir);for(const l of this.L){l.color.copy(color);l.intensity=intensity}}
  update(p){this.n++;const moved=this.last.angleTo(this.dir)>.0012;if(moved)this.last.copy(this.dir);
    const z=this.dir,x=new T.Vector3(0,1,0).cross(z).normalize(),y=z.clone().cross(x);
    for(let i=0;i<3;i++){const l=this.L[i],r=this.r[i],tx=2*r/l.shadow.mapSize.x,slack=[0,r*.10,r*.12][i];const due=moved&&(i==0||this.n%(i*4)==i)||this.c[i].distanceTo(p)>slack&&(i==0||this.n%2==i-1)||i==1&&this.n%3==1; // moving things stay fresh in the middle ring
      if(!due&&this.c[i].x<1e8)continue;this.c[i].copy(p);const a=Math.round(p.dot(x)/tx)*tx,b=Math.round(p.dot(y)/tx)*tx,c=p.dot(z);l.target.position.copy(x).multiplyScalar(a).addScaledVector(y,b).addScaledVector(z,c);const D=i==2?750:350;l.position.copy(l.target.position).addScaledVector(z,D);l.target.updateMatrixWorld();l.updateMatrixWorld();l.shadow.needsUpdate=true}}
  all(){this.c.forEach(c=>c.x=1e9)}
}

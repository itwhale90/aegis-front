import {createPixelPreview} from './warden-pixels.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {presets} from './warden-presets.mjs';
import {makeFrameStudy,makeWarden,makeLongFrame,poseWarden} from './warden-study.mjs';
import {ivory,white,rose,steel,dark,joint,black} from '../../web/src/mechs/lancer-model.mjs';

// Each armor material has its own four-step ramp. Light stays above camera left.
const ramps=new Map([
 [white,[0x976f80,0xd1a9ac,0xffe1cf,0xfff2e4]],
 [ivory,[0x926f80,0xcd9fa7,0xf6d4c9,0xffebdc]],
 [rose,[0x715266,0x9d7585,0xc39aa4,0xeac1bc]],
 [steel,[0x49384d,0x70546a,0x987689,0xc59ca8]],
 [dark,[0x2a2134,0x493448,0x624a62,0x8a687e]],
 [joint,[0x1b1524,0x352738,0x493749,0x674b60]],
 [black,[0x0e0a15,0x150e1e,0x211729,0x32243a]]
]);
function cel(colors){
 return new T.ShaderMaterial({
  uniforms:{tones:{value:colors.map(hex=>new T.Color(hex))}},
  vertexShader:`varying vec3 p;
   void main(){vec4 v=modelViewMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform vec3 tones[4];varying vec3 p;
   void main(){
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    float key=dot(n,normalize(vec3(-.45,.85,.45)));
    gl_FragColor=vec4(tones[key<-.2?0:key<.14?1:key<.68?2:3],1.);
    #include <colorspace_fragment>
   }`
 });
}
function outline(ctx,size,radius){
 const im=ctx.getImageData(0,0,size,size),p=im.data;
 const mask=new Uint8Array(size*size);
 for(let i=0;i<mask.length;i++)mask[i]=p[4*i+3]>=128;
 for(let i=0;i<mask.length;i++){
  if(mask[i]){p[4*i+3]=255;continue}
  p[4*i+3]=0;
  for(let j=1;j<=radius;j++){
   if(mask[i-j]||mask[i+j]||mask[i-size*j]||mask[i+size*j]){
    p.set([21,13,29,255],4*i);break;
   }
  }
 }
 ctx.putImageData(im,0,0);
}
export function wardenStudy(){
 const base=makeWarden(),fine=makeWarden(true),root=new T.Group();
 const long=makeLongFrame();
 root.add(base.root,fine.root,long.root);
 const studies={};
 let active;
 const previews=[createPixelPreview(fine.root),createPixelPreview(long.root)];
 const parts=[],shaders=new Map();
 for(const frame of [fine,long])frame.root.traverse(o=>{
  if(o.isLineSegments||o.name==='Ink'){parts.push({o});return}
  if(!o.material?.isMeshStandardMaterial)return;
  const key=o.material.color.getHex();
  if(!ramps.has(key))return;
  if(!shaders.has(key))shaders.set(key,cel(ramps.get(key)));
  parts.push({o,original:o.material,toon:shaders.get(key)});
 });
 return {
  preview:previews[0],type:'study',model:{root,hips:base.hips},project:camera=>({camera,active}),
  pose(model,{variant,weights,ink,dimensions},t){
   if('JKLMNO'.includes(variant)&&!studies[variant]){
    studies[variant]=makeFrameStudy(variant);
    root.add(studies[variant].root);
   }
   const study=studies[variant];
   for(const m of Object.values(studies))m.root.visible=m===study;
   if(variant==='L')study.resize(dimensions);
   if(presets[variant])study.adjust(dimensions?.trial??presets[variant]);
   base.root.visible=variant==='A';
   long.root.visible=variant==='I';
   fine.root.visible=!study&&!base.root.visible&&!long.root.visible;
   this.preview=previews[Number(long.root.visible)];
   const enhanced=variant==='D'||long.root.visible;
   const toon=variant==='C'||enhanced;
   if(!base.root.visible)for(const {o,original,toon:paint} of parts){
    if(original)o.material=toon?paint:original;
    else o.visible=!enhanced||o.name==='Ink';
   }
   this.finish=toon?(ctx,n)=>{if(ink)outline(ctx,n,enhanced?2:1)}:null;
   active=study??(base.root.visible?base:long.root.visible?long:fine);
   poseWarden(active,weights,t);
  }
 };
}

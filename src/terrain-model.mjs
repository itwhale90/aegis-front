import * as T from '../assets/three/three.module.min.js';
import {inkStudy} from './terrain-ink.mjs';
import {grid,map} from './terrain-study.mjs';

export function factoryScene(canvas,views=null){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false});
 renderer.setSize(640,512,false);renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 const world=new T.Scene(),eye=new T.OrthographicCamera(-5,5,4,-4,.1,70);
 const sun=new T.DirectionalLight(0xffebcc,2.05);
 sun.position.set(-3,12,8);sun.target.position.set(4,0,4);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:32});
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.012;
 world.add(sun,sun.target,new T.HemisphereLight(0xedf5ff,0x9da9c2,1.63));
 const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(.5,.5,1,12),palette=new Map();
 const ink=0x253543,wall=0x5e7380,steel=0x9aa7a5,gold=0xe9a445;
 function block(x,z,y,w,d,h,color,geometry=cube){
  if(!palette.has(color))palette.set(color,new T.MeshLambertMaterial({color}));
  const mesh=new T.Mesh(geometry,palette.get(color));
  mesh.position.set(x,y+h/2,z);mesh.scale.set(w,h,d);mesh.castShadow=mesh.receiveShadow=true;world.add(mesh);return mesh;
 }
 const step=21/(80*.72*Math.sqrt(2)*Math.cos(Math.asin(.38/.72)));
 const plane=new T.PlaneGeometry(1.002,1.002);
 for(const {x,y:z,kind,h,canvas:tex} of grid){
  const height=h*step,X=x+.5,Z=z+.5;
  block(X,Z,-.23,1,1,kind==='stairs' ? .22 : .22+height,kind==='high'?wall:0x425360);
  if(kind==='stairs'){
   for(let i=0;i<8;i++){
    const top=(8-i)*step/4;
    block(X,z+(i+.5)/8,0,1,.125,top,steel);
    for(const dx of [-.43,.43])block(X+dx,z+(i+.5)/8,top,.055,.125,.04,gold);
   }
   continue;
  }
  const texture=new T.CanvasTexture(tex);
  texture.colorSpace=T.SRGBColorSpace;texture.magFilter=texture.minFilter=T.NearestFilter;
  const floor=new T.Mesh(plane,new T.MeshLambertMaterial({map:texture}));
  floor.position.set(X,height,Z);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;world.add(floor);
  if(kind==='high')for(const dx of [-.43,.43])block(X+dx,Z,-.19,.085,1.04,height+.19,steel);
  if(kind==='tank'){
   for(const dx of [-.19,.19]){
    block(X+dx,Z,0,.36,.36,.57,0xb63826,drum);
    for(const t of [.08,.42,.56])block(X+dx,Z,t,.37,.37,.045,t===.42?gold:ink,drum);
    block(X+dx,Z,.6,.14,.14,.05,steel,drum);
   }
  }
  if(kind==='rubble')for(let i=0;i<9;i++){
   const m=block(x+.18+i%3*.29,z+.24+Math.floor(i/3)*.25,0,.23,.19,.13+(i*5%3)*.06,[0x786a5b,0x998c78,0xb1a991][i%3]);
   m.rotation.set(i*.2,i*3,i*.33);
  }
  if(kind==='cover'){
   block(X,Z,0,.94,.35,.14,ink);block(X,Z,.14,.86,.21,.25,steel);
   for(const dx of [-.3,.3])block(X+dx,Z,.13,.085,.23,.27,gold);
  }
 }
 for(const [i,b] of map.buildings.entries()){
  const X=b.x+.44,Z=b.y+.44,H=b.height*step/21;
  const part=(x,z,...rest)=>block(X+x,Z+z,...rest);
  part(0,0,0,.98,.98,.15,ink);
  part(0,0,.15,.89,.89,H-.15,wall);
  for(const side of [-1,1]){
   for(const off of [-.4,.4])part(off,side*.41,.12,.12,.13,H-.12,steel);
   for(const axis of [true,false]){
    const band=(offset,y,w,h,c)=>part(axis?offset:side*.452,axis?side*.452:offset,y,axis?w:.032,axis ? .032 : w,h,c);
    band(0,.12,.58,H*.47,ink);
    for(let j=0;j<5;j++)band(0,.14+j*H*.085,.53,H*.06,0x78888d).scale[axis?'z':'x']=.09;
    for(const k of [-1,0,1])band(k*.21,H*.7,.18,.13,k===0&&i%2?0xffbe62:0x183241);
    band(0,H-.1,.94,.08,gold);
   }
  }
  part(0,0,H,.99,.99,.08,ink);part(0,0,H+.08,.93,.93,.06,0xb5b9ad);
  if(i%2===0){
   part(-.12,.08,H+.14,.54,.56,.1,wall);
   part(-.12,.08,H+.24,.46,.46,.05,ink,drum);
   for(let j=0;j<4;j++)part(-.12,.08,H+.29,.37,.045,.025,0x6e8086).rotation.y=j*Math.PI/4;
  }else{
   part(-.1,0,H+.14,.59,.71,.2,0x455569);
   for(let j=0;j<6;j++)part(-.1,j*.11-.28,H+.34,.52,.066,.04,steel);
   for(const x of [-.31,.08]){
    part(x,-.3,H+.34,.12,.12,.25,ink,drum);
    part(x,-.3,H+.59,.14,.14,.06,0xb26d43,drum);
   }
  }
  for(const x of [.26,.36])part(x,0,H+.14,.059,.82,.075,0xd18342);
  if(i%2===0){
   part(-.31,-.33,H+.14,.12,.12,.62,ink,drum);
   part(-.31,-.33,H+.76,.14,.14,.08,0xff6747,drum);
   part(-.31,-.33,H+.84,.08,.08,.03,ink,drum);
  }
 }
 const compare=views?inkStudy(renderer,views):null;
 return (angle,pitch,span,cx,cy,panel)=>{
  const horizontal=20*Math.cos(pitch);
  eye.position.set(4+horizontal*Math.sin(angle),20*Math.sin(pitch),4+horizontal*Math.cos(angle));
  eye.lookAt(4,0,4);
  Object.assign(eye,{left:cx-span,right:cx+span,top:cy+span*.8,bottom:cy-span*.8});
  eye.updateProjectionMatrix();
  if(compare)compare(world,eye,panel);else renderer.render(world,eye);
 };
}

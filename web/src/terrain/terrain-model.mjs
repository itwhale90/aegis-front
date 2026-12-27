import {edges} from '../../../core/maps/tile-links.mjs';
import * as T from '../../../assets/three/three.module.min.js';
import {inkStudy} from './terrain-ink.mjs';


export function factoryScene(canvas,views=null,{grid,map,game=false}){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,preserveDrawingBuffer:game});
 renderer.setSize(640,512,false);renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const world=new T.Scene(),eye=new T.OrthographicCamera(-5,5,4,-4,.1,game?150:70);
 const sun=new T.DirectionalLight(0xffebcc,2.05);
 const mx=map.width/2,mz=map.height/2,r=Math.max(7,Math.hypot(mx,mz)+1),k=r/7;
 sun.position.set(mx-7*k,12*k,mz+4*k);sun.target.position.set(mx,0,mz);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:32*k});
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.012;
 world.add(sun,sun.target,new T.HemisphereLight(0xedf5ff,0x9da9c2,1.63));
 const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(.5,.5,1,12),palette=new Map();
 const ink=0x253543,wall=0x5e7380,steel=0x9aa7a5,gold=0xe9a445;
 const towers=new Map();
 let base=0,group=world;
 function block(x,z,y,w,d,h,color,geometry=cube){
  if(!palette.has(color))palette.set(color,new T.MeshLambertMaterial({color}));
  const mesh=new T.Mesh(geometry,palette.get(color));
  mesh.position.set(x,base+y+h/2,z);mesh.scale.set(w,h,d);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;
 }
 const step=21/(80*.72*Math.sqrt(2)*Math.cos(Math.asin(.38/.72)));
 const plane=new T.PlaneGeometry(1.002,1.002);
 for(const {x,y:z,kind,h,canvas:tex} of grid){
  const height=h*step,X=x+.5,Z=z+.5;
  base=0;
  block(X,Z,-.23,1,1,kind==='stairs' ? .22 : .22+height,kind==='high'?wall:0x425360);
  if(kind==='stairs'){
   const level=(dx,dz)=>map.heights[z+dz]?.[x+dx]??h;
   const slope=([a,b])=>level(a,b)-level(-a,-b);
   const [a,b]=[[0,-1],[1,0],[0,1],[-1,0]].sort((u,v)=>slope(v)-slope(u))[0];
   const low=Math.max(0,h-1)*step;
   for(let i=0;i<8;i++){
    const top=low+(height+step-low)*(i+1)/8,t=(i-3.5)/8;
    block(X+a*t,Z+b*t,-.01,a ? .125 : 1,b ? .125 : 1,top+.01,steel);
    for(const d of [-.43,.43])block(X+a*t+b*d,Z+b*t+a*d,top,a ? .125 : .055,b ? .125 : .055,.04,gold);
   }
   continue;
  }
  const texture=new T.CanvasTexture(tex);
  texture.colorSpace=T.SRGBColorSpace;texture.magFilter=texture.minFilter=T.NearestFilter;
  const floor=new T.Mesh(plane,new T.MeshLambertMaterial({map:texture}));
  floor.position.set(X,height,Z);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;world.add(floor);
  if(h)for(const {dx,dy,drop,lip} of edges(map,x,z)){
   if(!lip||!drop)continue;
   const foot=height-drop*step;
   block(X+dx*.5,Z+dy*.5,foot,.04+Math.abs(dy)*.96,.04+Math.abs(dx)*.96,.045,ink);
   for(const off of [-.44,.44])block(X+dx*.5+off*dy,Z+dy*.5+off*dx,foot,.065,.065,height-foot,steel);
  }
  base=height;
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
  group=new T.Group();world.add(group);towers.set(b.id,group);
  base=(map.heights?.[Math.floor(b.y)]?.[Math.floor(b.x)]??0)*step;
  group.userData.base=base;
  const X=b.x+b.w/2,Z=b.y+b.d/2,H=b.height*step/21;
  const part=(x,z,...rest)=>block(X+x,Z+z,...rest);
  part(0,0,0,.98,.98,.15,ink);
  if(b.kind==='silo'){
   part(0,0,.14,.84,.84,H-.14,steel,drum);
   for(const t of [.17,H*.53,H-.08])part(0,0,t,.9,.9,.07,ink,drum);
   part(0,0,H,.62,.62,.06,wall,drum);part(0,0,H+.06,.26,.26,.05,ink,drum);
   continue;
  }
  if(b.kind==='relay'){
   part(0,0,.15,.74,.74,.45,wall);part(0,0,.6,.82,.82,.08,gold);
   part(0,0,.68,.16,.16,H-.68,ink);
   for(const sign of [-1,1]){
    part(.24*sign,0,H-.79,.14,.32,.63,steel);
    part(0,0,H-.54,.54,.09,.08,wall);
    part(0,sign*.2,.66,.07,.07,H-.92,steel);
   }
   part(0,0,H,.14,.14,.12,0xff5224,drum);continue;
  }
  if(b.kind==='depot'){
   part(0,0,.15,.9,.84,H-.15,0x476079);
   for(const side of [-1,1]){
    part(0,.42*side,.16,.61,.045,H-.22,ink);
    for(let j=0;j<4;j++)part(0,.45*side,.18+j*.095,.53,.024,.06,steel);
   }
   part(0,0,H,.98,.96,.05,steel);
   for(let j=-3;j<=3;j++)part(j*.14,0,H+.05,.05,.96,.045,wall);
   continue;
  }
  part(0,0,.15,.89,.89,H-.15,wall);
  for(const side of [-1,1]){
   for(const off of [-.4,.4])part(off,side*.41,.12,.12,.13,H-.12,steel);
   for(const axis of [true,false]){
    const band=(offset,y,w,h,c)=>part(axis?offset:side*.452,axis?side*.452:offset,y,axis?w:.032,axis ? .032 : w,h,c);
    band(0,.12,.58,H*.47,ink);
    for(let j=0;j<5;j++)band(0,.14+j*H*.085,.53,H*.06,0x78888d).scale[axis?'z':'x']=.09;
    for(const k of [-1,0,1])band(k*.21,H*.7,.18,.13,k===0&&(b.variant??i)%2?0xffbe62:0x183241);
    band(0,H-.1,.94,.08,gold);
   }
  }
  part(0,0,H,.99,.99,.08,ink);part(0,0,H+.08,.93,.93,.06,0xb5b9ad);
  if((b.variant??i)%2===0){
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
  if((b.variant??i)%2===0){
   part(-.31,-.33,H+.14,.12,.12,.62,ink,drum);
   part(-.31,-.33,H+.76,.14,.14,.08,0xff6747,drum);
   part(-.31,-.33,H+.84,.08,.08,.03,ink,drum);
  }
 }
 const compare=views||game?inkStudy(renderer,views):null;
 function render(angle,pitch,span,cx,cy,panel,half=span*.8,faded=new Set()){
  for(const [id,tower] of towers){
   const visible=!faded.has(id);
   if(tower.visible!==visible)renderer.shadowMap.needsUpdate=true;
   tower.visible=visible;
  }
  const distance=game?60:20,horizontal=distance*Math.cos(pitch);
  eye.position.set(mx+horizontal*Math.sin(angle),distance*Math.sin(pitch),mz+horizontal*Math.cos(angle));
  eye.lookAt(mx,0,mz);
  Object.assign(eye,{left:cx-span,right:cx+span,top:cy+half,bottom:cy-half});
  eye.updateProjectionMatrix();
  if(compare)compare(world,eye,panel);else renderer.render(world,eye);
 }
 render.crush=(ids,t)=>{
  for(const id of ids){
   const tower=towers.get(id);if(!tower)continue;
   tower.scale.y=1-t*.98;tower.position.y=tower.userData.base*(1-tower.scale.y);
   tower.position.x=Math.sin(t*32)*.035*(1-t);
  }
  renderer.shadowMap.needsUpdate=true;
  compare(world,eye);
 };
 render.resize=(w,h)=>renderer.setSize(w,h,false);
 render.dispose=()=>{
  const resources=new Set();
  world.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);resources.add(o.material.map);}});
  for(const resource of resources)resource?.dispose();
  sun.shadow.dispose();compare?.dispose();
  // The next terrain renderer reuses this WebGL context after demolition.
  const gl=renderer.getContext();
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  renderer.dispose();
 };
 return render;
}

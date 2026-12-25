import * as T from '../../assets/three/three.module.min.js';

// Material ramps run from recessed shadow to the sunlit bevel.
const ink=0x090615;
export const defaultLines=Object.freeze({outer:2,inner:1});
const ramps={
 steel:[0x171c34,0x273353,0x465b7d,0x7897b4,0xbed6ed],
 ion:[0x165374,0x218eae,0x41cbeb,0x6cfcff,0xb2ffff],
 crimson:[0x300e23,0x59162f,0x92203c,0xaf2c46,0xdc4c54],
 ivory:[0x6b4554,0xb4877f,0xe0bda6,0xffe2c9,0xfff4df],
 gold:[0x7b3422,0xc57c2e,0xf5af46,0xffcf68,0xffecb0],
 joint:[0x1c1126,0x312035,0x533346,0x795269,0xa8787d],
 mask:[0x100918,0x1c0f23,0x311c32,0x482439,0x64354a],
 amber:[0xd33b10,0xeb570a,0xff8d02,0xffbf21,0xffdf54],
 core:[0xffbf1a,0xffd535,0xffe461,0xfff097,0xfff5b7]
};
// At shallow joints, put a single stroke on the darker material.
export const enamel={
 ...ramps,
 crimson:[0x260f20,0x53142b,0x881b38,0xb02b46,0xe25558],
 ivory:[0x694350,0xaa7a72,0xe3bfa7,0xffe2c9,0xfff6e3],
 gold:[0x66311e,0xb96e26,0xf0a239,0xffc75b,0xffe5a1],
 joint:[0x130e1e,0x271a2c,0x473143,0x725062,0x99737c]
};
const seamOrder={steel:2,ion:5,mask:4,joint:3,crimson:2,ivory:1,gold:1,amber:5,core:5,lens:5};
const lit=name=>name==='ion'||name==='amber'||name==='core'||name==='lens';
export function paint({o,gray}){
 if(o.userData.targetTone)return o.userData.targetTone;
 // Exported GLBs already carry the resolved palette, including the amber booster vanes.
 if(Object.hasOwn(enamel,gray.name))return gray.name;
 const name=o.name;
 if(name.startsWith('Lance_'))return {Shaft:'joint',Pommel:'gold',Collar:'gold',Grip:'mask',
  Guard:'ivory',Socket:'mask',Edge:'ivory',Light:'amber',Core:'core',Head:'crimson'}[name.slice(6).replace(/\d+$/,'')];
 if(name.startsWith('Jet_'))return name.includes('Flare')?'core':'amber';
 if(/Thumb|NozzleRing|Hub/.test(name))return 'joint';
 if(/ReactorBezel/.test(name))return 'crimson';
 if(/ShinRidge|TailPlate/.test(name))return 'ivory';
 if(/WingTrim|BackTrim|TailTrim|HeartTrim/.test(name))return 'gold';
 // The forward crest is a separate ceramic blade on a red mounting band.
 if(/SpireFore|Knuckle/.test(name))return 'ivory';
 if(/SpireBand/.test(name))return 'crimson';
 if(/SpireSocket|KneeSocket|Rail/.test(name))return 'mask';
 if(/RimGuard|KneeJewel|JetTrim/.test(name))return 'gold';
 if(name.includes('LensCore'))return 'core';
 if(/Visor|Reactor|Exhaust/.test(name)||(/Vane/.test(name)&&gray.name==='Trim'))return 'amber';
 if(/Blade|Spire|CrestPlate|HipTrim|Tip/.test(name))return 'gold';
 if(/Mask|Seal|Jaw|Vent|Intake|Grille|Heart/.test(name))return 'mask';
 if(/Cheek|BrowLip|Clavicle|Apron|Wing|Collar|Bracer|ChestRidge|Cuisses|Greave|Cap/.test(name))return 'ivory';
 if(/^Frame|Fist|Digit|Thrust|Backbone|Strut|Bicep/.test(name))return 'joint';
 return 'crimson';
}

// R = surface family, G = diffuse light, B = camera depth. No MSAA or
// color conversion here, since blended IDs would create false seams.
export function inkPass(meshes,key,rim,polished=false,palette){
 const detailed=meshes.some(({o})=>o.name==='Armor_SpireFore');
 const finished=meshes.some(({o})=>o.name==='Lance_Head');
 const target=new T.WebGLRenderTarget(1,1);
 const surfaces=[null,'emblem','amber'],materials=new Map();
 const parts=meshes.map(entry=>{
  const {o}=entry,tone=finished&&o.name.includes('Visor')?'lens':paint(entry);
  const section=o.name.replace(/^\w+?_(Layer)?/,'').replace(/\d+$/,'');
  const group=o.parent.name+':'+section+':'+tone;
  if(!materials.has(group)){
   const id=surfaces.length;
   surfaces.push(tone);
   materials.set(group,new T.ShaderMaterial({
    defines:{POLISH:polished?1:0,EYE:finished&&(section==='Visor'||section==='LensCore')?1:0,FINISH:finished?1:0,FORE:section==='SpireFore'?1:0,BAND:section==='SpireBand'?1:0,SHOULDER:section==='Escutcheon'?1:0,GRILLE:section==='Grille'?1:0},
    uniforms:{bindPosition:{value:o.getWorldPosition(new T.Vector3())},id:{value:id/255},key:{value:key.position.clone().normalize()},rim:{value:rim.position.clone().normalize()}},
    vertexShader:`uniform vec3 bindPosition;
      varying vec3 N,world;
      varying float depth;
      void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       depth=.5+(p.z+200.)/160.;
       N=normalMatrix*normal;
       // Rigid parts store vertices relative to their sockets. Keep decals on
       // the rest surface as the socket pitches or rotates in flight.
       world=bindPosition+position;
       gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 N,world;
      varying float depth;
      uniform float id;
      uniform vec3 key,rim;
      #if SHOULDER
      // The small feather follows the actual shoulder surface through rotation.
      bool badge(vec2 uv){
       const int rows[10]=int[10](2,6,14,110,108,60,118,60,24,8);
       ivec2 cell=ivec2(floor(uv));
       if(cell.x<0||cell.x>=8||cell.y<0||cell.y>=10)return false;
       return (rows[cell.y] & (1<<cell.x))!=0;
      }
      #endif
      void main(){
       vec3 normal=normalize(N);
       float light=.23+.64*dot(normal,mat3(viewMatrix)*key)+.26*max(0.,dot(normal,mat3(viewMatrix)*rim));
       // A soft secondary light keeps rear-facing plates legible.
       light=max(light,.04+.53*max(0.,dot(normal,mat3(viewMatrix)*rim)));
       float surface=id;
       #if FINISH
       // Maintain the rim and a dark downward-facing facet at sprite scale.
       light=light*.94+.1*max(0.,dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.)));
       #endif
       #if POLISH
       // Fill the dark side just enough to separate the red and black ramps.
       vec3 sun=mat3(viewMatrix)*normalize(vec3(-.48,.84,.5));
       float diffuse=dot(sun,normal);
       float reflection=max(0.,dot(normal,normalize(sun+vec3(0.,0.,1.))));
       light=max(.07+.31*max(0.,dot(normal,mat3(viewMatrix)*rim)),
                 .19+.56*diffuse+.06*max(0.,normal.z)+.14*pow(reflection,16.));
       #endif
       #if EYE
       // Angular amber falloff. The thin high-intensity strip has its own mesh.
       light=max(0.,normal.z)*(1.-.88*smoothstep(2.9,6.1,abs(world.x)));
       #endif
       #if FORE
       light=max(.49,light+.19);
       #endif
       #if BAND
       light=max(.68,light);
       #endif
       #if GRILLE
       // The rear vanes in R6 sit inside the grille. Paint its outward face.
       float slot=abs(mod(world.y-94.,3.)-1.5);
       if(world.z< -25.7 && abs(abs(world.x)-28.)<3.25 && abs(world.y-98.5)<4.2 && slot<.89)surface=2./255.;
       #endif
       #if SHOULDER
       vec2 uv=vec2(abs(world.x)-16.,88.6-world.y)/.91;
       uv.x+=.42*(uv.y-4.);
       if(world.z>6. && badge(uv))surface=1./255.;
       light-=.17*smoothstep(0.,10.,uv.y);
       #endif
       gl_FragColor=vec4(surface,clamp(light,0.,1.),depth,1.);
      }`
   }));
  }
  return {o,material:materials.get(group)};
 });
 let pixels,image;
 return (renderer,scene,cam,ctx,n,lines)=>{
  if(target.width!==n){
   target.setSize(n,n);
   pixels=new Uint8Array(n*n*4);
   image=ctx.createImageData(n,n);
  }
  const prev=renderer.getRenderTarget();
  try{
   for(const p of parts){p.saved=p.o.material;p.o.material=p.material}
   renderer.setRenderTarget(target);
   renderer.render(scene,cam);
   renderer.readRenderTargetPixels(target,0,0,n,n,pixels);
  }finally{
   renderer.setRenderTarget(prev);
   for(const p of parts)p.o.material=p.saved;
  }
  paintPixels(pixels,surfaces,image.data,n,detailed,finished,polished,lines,palette);
  ctx.putImageData(image,0,0);
 };
}

// Input is bottom-up, output is top-down. At a depth break the line
// belongs to the rear surface. Never paint over a light or insignia.
export function paintPixels(p,surfaces,out,n,detailed=false,finished=false,polished=false,{outer,inner}=defaultLines,palette=polished?enamel:ramps){
 const radius=Math.max(2,inner),seam=inner*inner;
 out.fill(0);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,k=((n-1-y)*n+x)*4,id=p[i],tone=surfaces[id];
  if(!id)continue;
  // Only silhouette pixels stamp a disk, and only into empty space.
  if(outer&&((x&&!p[i-4])||(x+1<n&&!p[i+4])||(y&&!p[i-4*n])||(y+1<n&&!p[i+4*n]))){
   for(let dy=Math.max(-y,-outer);dy<=Math.min(n-1-y,outer);dy++){
    const reach=Math.floor(Math.sqrt(outer*outer-dy*dy));
    for(let dx=Math.max(-x,-reach);dx<=Math.min(n-1-x,reach);dx++){
     if(p[i+4*(dy*n+dx)])continue;
     const j=k+4*(dx-dy*n);
     out[j]=ink>>16;out[j+1]=(ink>>8)&255;out[j+2]=ink&255;out[j+3]=255;
    }
   }
  }
  let edge=false,shadow=0,shine=0,hotEdge=false;
  const emissive=lit(tone);
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   const d=dx*dx+dy*dy;
   if(d===0||d>Math.max(4,seam+1)||x+dx<0||x+dx>=n||y+dy<0||y+dy>=n)continue;
   const j=i+4*(dy*n+dx),other=p[j];
   if(!other){if(d===1&&(dy>0||dx<0))shine=1;continue}
   const delta=p[j+2]-p[i+2];
   if(other===1||id===1)continue;
   if(d===1&&emissive&&!lit(surfaces[other]))hotEdge=true;
   if((id===other||(finished&&tone===surfaces[other]))&&Math.abs(delta)<10)continue;
   if(d<=seam){
    if(detailed&&tone==='gold'&&surfaces[other]==='ivory')edge=true;
    if(Math.abs(delta)<5&&seamOrder[tone]>seamOrder[surfaces[other]])edge=true;
    if(delta>=5)edge=true;
   }
   if(inner&&d<=seam+1&&delta>=12)edge=true;
   if(d===1&&dy>0&&delta<=0&&surfaces[other]!==tone)shine=1;
   if(delta>0){
    if(d<=4)shadow=Math.max(shadow,Math.min(delta*6,85)/Math.sqrt(d));
   }else if(d===1&&delta<-4&&(dy>0||dx<0))shine=1;
  }
  let color=ink;
  if(id===1)color=0xffc45e;
  else if(!edge||emissive){
   // Cast a short shadow under overhanging plates, outside the ink itself.
   if(!emissive&&y+3<n){
    const above=i+12*n;
    if(p[above]&&p[above]!==id&&p[above+2]-p[i+2]>6)shadow=Math.max(shadow,48);
   }
   if(polished&&!emissive&&!edge){
    // Sample the upper contact arc. Reject the background and the same rigid surface.
    let contact=0;
    for(const dx of [-2,0,2]){
     if(x+dx<0||x+dx>=n)continue;
     for(let dy=2;dy<=5&&y+dy<n;dy+=3){
      const j=i+4*(n*dy+dx);
      if(p[j]&&p[j]!==id&&p[j+2]>p[i+2]+5)contact+=dy===2?21:9;
     }
    }
    shadow=Math.max(shadow,contact);
   }
   const emission=tone==='core'?232:hotEdge?112:241;
   const value=emissive?emission:p[i+1]-shadow+shine*(polished?46:64);
   const band=value<39?0:value<96?1:value<168?2:value<225?3:4;
   if(tone==='lens'){
    const intensity=p[i+1];
    if(intensity<39)color=0x341021;
    else if(hotEdge)color=intensity<74?0x701a24:0xdb540a;
    else color=intensity<60?0xb9370e:intensity<130?0xf17705:0xffaf10;
   }else if(polished&&tone==='amber'){
    color=hotEdge?0xf17a0b:0xffdf54;
   }else color=finished&&tone==='core'&&p[i+1]<120?0xffab12:palette[tone][band];
  }
  // Keep a dark outer silhouette. Tint interior linework near a light.
  if(polished&&!emissive&&id!==1){
   let warm=0;
   for(let d=1;d<=3;d++){
    if((x>=d&&lit(surfaces[p[i-4*d]]))||(x+d<n&&lit(surfaces[p[i+4*d]]))||
       (y>=d&&lit(surfaces[p[i-4*n*d]]))||(y+d<n&&lit(surfaces[p[i+4*n*d]]))){
      warm=4-d;break;
    }
   }
   if(warm&&tone!=='ivory'&&palette.glow==='cool'){
    const g=Math.min(255,((color>>8)&255)+warm*6),b=Math.min(255,(color&255)+warm*14);
    color=(color&0xff0000)|(g<<8)|b;
   }else if(warm&&tone!=='ivory'){
    const r=Math.min(255,(color>>16)+warm*16),g=Math.min(255,((color>>8)&255)+warm*5);
    color=(r<<16)|(g<<8)|(color&255);
   }
  }
  out[k]=color>>16;out[k+1]=(color>>8)&255;out[k+2]=color&255;out[k+3]=255;
 }
}

import * as T from '../../assets/three/three.module.min.js';

// Unfiltered part IDs in R and camera-space depth in G, independent of paint.
export function partPass(root){
 const target=new T.WebGLRenderTarget(96,96,{colorSpace:T.SRGBColorSpace});
 const ids=new T.WebGLRenderTarget(96,96);
 const groups=new Map(),entries=[];
 root.traverse(mesh=>{
  if(!mesh.isMesh||mesh.name==='Ink')return;
  let part=mesh.parent;
  while(['Insignia','Jet','Spark'].includes(part.name))part=part.parent;
  if(!groups.has(part))groups.set(part,new T.ShaderMaterial({
   uniforms:{id:{value:(groups.size+1)/255}},
   vertexShader:`varying float depth;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);depth=(p.z+24.)/12.;gl_Position=projectionMatrix*p;}`,
   fragmentShader:`uniform float id;varying float depth;
    void main(){gl_FragColor=vec4(id,depth,0.,1.);}`
  }));
  entries.push({mesh,material:groups.get(part)});
 });
 let pixels,colors;
 return (renderer,scene,camera,n)=>{
  if(!pixels||pixels.length!==n*n*4){
   target.setSize(n,n);ids.setSize(n,n);
   pixels=new Uint8Array(n*n*4);
   colors=new Uint8Array(n*n*4);
  }
  const prev=renderer.getRenderTarget();
  root.traverse(o=>{if(o.name==='Ink')o.visible=false});
  for(const e of entries)e.saved=e.mesh.material;
  try{
   renderer.setRenderTarget(target);
   renderer.render(scene,camera);
   renderer.readRenderTargetPixels(target,0,0,n,n,colors);
   for(const e of entries)e.mesh.material=e.material;
   renderer.setRenderTarget(ids);
   renderer.render(scene,camera);
   renderer.readRenderTargetPixels(ids,0,0,n,n,pixels);
  }finally{
   renderer.setRenderTarget(prev);
   for(const e of entries)e.mesh.material=e.saved;
   root.traverse(o=>{if(o.name==='Ink')o.visible=true});
  }
  return {pixels,colors};
 };
}

const shades=[0x100b16,0x241a2b,0x403044,0x76576e,0xaa8491,0xd5b1b0,0xf2d4c6,0xffe9d9]
 .map(c=>[c>>16,(c>>8)&255,c&255]);
const levels=[24,48,85,138,173,204,229];
const index=v=>{let i=0;while(v>=levels[i])i++;return i};

export function pixelStudy(source,ids,key,settings){
 const {width:n,data:p}=source;
 const {brightness,outer,inner,shadow,shine}=settings;
 const out=new Uint8ClampedArray(p.length);
 const detailed=key==='G'||key==='H',lit=key==='H';
 const offsets=[-n,-1,n,1];
 for(let i=0;i<n*n;i++){
  const k=i*4;
  if(p[k+3]<128){
   for(let r=1;r<=outer;r++){
    if(offsets.some(d=>p[k+d*r*4+3]>=128)){
     out.set(shades[0],k);out[k+3]=255;break;
    }
   }
   continue;
  }
  out[k+3]=255;
  const red=p[k],green=p[k+1],blue=p[k+2];
  const sensor=blue-red>42,flame=red-blue>95&&red>220;
  if(sensor||flame){
   if(sensor&&key!=='E')out.set(green>120?[53,191,255]:[32,106,185],k);
   else out.set([red,green,blue],k);
   continue;
  }
  const value=(red*.3+green*.5+blue*.2)*brightness/100;
  if(key==='E'){
   for(let c=0;c<3;c++)out[k+c]=p[k+c]*brightness/100;
   continue;
  }
  let level=index(value);
  if(detailed){
   // Both buffers run bottom-up. Ink the farther side only, never double the seam.
   const j=k;
   let seam=false,contact=0,edge=0;
   for(const d of offsets){
    for(let r=1;r<=Math.max(inner,lit?3:0);r++){
     const near=j+4*d*r;
     if(!ids[near]){
      if(r===1&&(d===n||d===-1))edge=1;
      break;
     }
     if(ids[near]===ids[j])continue;
     const delta=ids[near+1]-ids[j+1];
     if(delta>0||(delta===0&&ids[near]>ids[j])){
      if(r<=inner)seam=true;
      contact=Math.max(contact,Math.min(1,delta/14)*(4-r)/3);
     }else if(r===1&&(d===n||d===-1)&&delta<-5)edge=1;
     break;
    }
   }
   if(seam)level=0;
   else if(lit){
    const top=p[k+4*n+3]>=128?p[k+4*n]:0;
    const rim=level>=4&&(edge||red-top>42)&&!contact?shine*.62:0;
    level=index(value-contact*shadow*1.28+rim);
   }
  }
  out.set(shades[level],k);
 }
 return out;
}

export function createPixelPreview(root){
 const pass=partPass(root);
 return (renderer,scene,camera,{settings,outputs})=>{
  const n=settings.size;
  const {pixels,colors}=pass(renderer,scene,camera,n);
  for(const [key,canvas] of outputs){
   if(canvas.width!==n)canvas.width=canvas.height=n;
   const ctx=canvas.getContext('2d');
   const image=ctx.createImageData(n,n);
   const rgba=pixelStudy({width:n,data:colors},pixels,key,settings);
   for(let y=0;y<n;y++)image.data.set(rgba.subarray(y*4*n,(y+1)*4*n),(n-y-1)*4*n);
   ctx.putImageData(image,0,0);
  }
 };
}

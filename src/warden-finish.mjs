import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {makeFrame,frames,poseFrame} from './humanoid-frame.mjs';
import {mountWarden} from './warden-armor.mjs';
import {attachBlender,sockets} from './warden-sockets.mjs';

const $=s=>document.querySelector(s),stage=$('section'),size=208;
const cards={},labels={P:'현재 장갑',Q:'정밀 장갑',R:'Q · 셀 셰이딩',S:'R · 음영과 경계',T:'Blender',U:'Blender · 픽셀',V:'신규 설계 · 픽셀',W:'얼굴과 손목',X:'슬림 헬멧',Y:'외곽선 조절'};
const [left,right]=document.querySelectorAll('select');
for(const [key,label] of Object.entries(labels)){
 const badge=key==='Y'?'X+':key;
 const card=document.createElement('article');
 card.innerHTML=`<h2><b>${badge}</b>${label}</h2><canvas width="${size}" height="${size}" aria-label="${label}"></canvas>`;
 stage.append(card);
 cards[key]=card;
 for(const select of [left,right])select.add(new Option(badge,key));
}
left.value='X';right.value='Y';
const pressed=(b,on)=>b.setAttribute('aria-pressed',on);
const activate=(nav,index)=>[...$(nav).children].forEach((b,i)=>pressed(b,i===index));
let mode=2,focus=0;
function compare(next){
 mode=next;
 const pair=mode!==0;
 stage.classList.toggle('pair',mode===1);
 stage.classList.toggle('reference',mode===2);
 $('#reference').hidden=mode!==2;
 for(const [key,card] of Object.entries(cards)){
  card.hidden=pair&&key!==left.value&&key!==right.value;
  card.style.order=pair&&key===right.value?1:0;
 }
 $('#ink').hidden=cards.Y.hidden;
 [...$('#pair').querySelectorAll('button')].forEach((b,i)=>pressed(b,i===mode));
 refresh();
}
[...$('#pair').querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>compare(i));
[...$('#detail').children].forEach((b,i)=>b.onclick=()=>{
 focus=i;activate('#detail',i);$('#reference').dataset.focus=i;refresh();
});
for(const s of [left,right])s.onchange=()=>{
 if(left.value===right.value)(s===left?right:left).value=s.value==='U'?'S':'U';
 compare(mode||1);
};

const w=frames.find(p=>p.id==='W'),models=[makeFrame(w),makeFrame(w)];
mountWarden(models[0])(true);
mountWarden(models[1],true)(true);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4.15,4.15,4.15,-4.15,9,19);
const sun=new T.DirectionalLight(0xfff2eb,2.45),rim=new T.DirectionalLight(0xb3dfff,1.7);
sun.position.set(-4,8,5);rim.position.set(4,3,-6);
scene.add(new T.HemisphereLight(0xfffaff,0xb3a6bf,1.7),sun,rim);
const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
renderer.setSize(size,size,false);
const scratch=document.createElement('canvas');scratch.width=scratch.height=size;
const ctx=scratch.getContext('2d',{willReadFrequently:true});
// Pack linear orthographic depth and a rigid part ID in one unlit pass.
const depthMaterial=new T.ShaderMaterial({
 vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform float id;void main(){gl_FragColor=vec4(1.0-gl_FragCoord.z,id,0.,1.);}',
 uniforms:{id:{value:0}}
});
depthMaterial.onBeforeRender=(_renderer,_scene,_camera,_geometry,object)=>{
 depthMaterial.uniforms.id.value=(object.userData.partId??0)/255;
 depthMaterial.uniformsNeedUpdate=true;
};
function markParts(model){
 Object.values(sockets(model)).forEach((n,i)=>{
  n.traverse(o=>{if(o.isMesh)o.userData.partId=i+1});
 });
}
markParts(models[1]);
function capture(){
 renderer.render(scene,camera);
 ctx.globalCompositeOperation='copy';
 ctx.drawImage(renderer.domElement,0,0);
 return ctx.getImageData(0,0,size,size);
}
const palette=[0x170f20,0x352638,0x584259,0x765c73,0x97768c,0xc198a2,0xf4d5c9,0xffeee2].map(c=>[c>>16,c>>8&255,c&255]);
const steps=[31,63,92,117,145,179,221,256];
// Work in the 208 × 208 source grid so scaling keeps the same pixel steps.
const outline=$('#outline'),seamWidth=$('#seam');
const offsets=Array.from({length:7},(_,r)=>{
 const disk=[];
 for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
  if(x*x+y*y<=r*r)disk.push([x,y]);
 }
 return disk;
});
function updateInk(){
 for(const slider of [outline,seamWidth]){
  slider.nextElementSibling.value=slider.value+' px';
 }
 refresh();
}
outline.oninput=seamWidth.oninput=updateInk;
$('#resetInk').onclick=()=>{
 for(const slider of [outline,seamWidth])slider.value=slider.defaultValue;
 updateInk();
};
function stroke(d,src,depth){
 const outer=outline.valueAsNumber,inner=seamWidth.valueAsNumber;
 const paint=i=>{d[i]=22;d[i+1]=14;d[i+2]=34;d[i+3]=255};
 for(let i=0;i<src.length;i+=4){
  if(!src[i+3])continue;
  const x=(i/4)%size,y=Math.floor(i/(4*size));
  let silhouette=false,part=false;
  for(const j of [i-4,i+4,i-size*4,i+size*4]){
   if((!x&&j===i-4)||(x===size-1&&j===i+4)||j<0||j>=src.length)continue;
   if(!src[j+3])silhouette=true;
   else if(depth[j]-depth[i]>7 || (depth[i+1]!==depth[j+1]&&depth[j]>=depth[i]))part=true;
  }
  if(outer&&silhouette)for(const [dx,dy] of offsets[outer]){
   if(x+dx<0||x+dx>=size||y+dy<0||y+dy>=size)continue;
   const k=i+4*(dx+dy*size);
   if(!src[k+3])paint(k);
  }
  if(inner>1&&part)for(const [dx,dy] of offsets[inner-1]){
   if(x+dx<0||x+dx>=size||y+dy<0||y+dy>=size)continue;
   const k=i+4*(dx+dy*size);
   if(src[k+3]&&depth[k+1]===depth[i+1]&&depth[k]<=depth[i]+3&&src[k+2]-src[k]<36)paint(k);
  }
 }
}
// Compare orthographic depths in four directions. Darken the recessed side
// of a discontinuity and add short-range contact shadows on concave areas.
function finish(key,src,z){
 const cel='RSUVWXY'.includes(key),ao='SUVWXY'.includes(key);
 const dst=cards[key].querySelector('canvas').getContext('2d');
 const out=dst.createImageData(size,size),d=out.data,c=src.data;
 for(let i=4*size;i<c.length-size*4;i+=4){
  if(c[i+3]<128){
   if(key!=='Y'&&(c[i-1]||c[i+7]||c[i-size*4+3]||c[i+size*4+3])){
    d[i]=22;d[i+1]=14;d[i+2]=34;d[i+3]=255;
   }
   continue;
  }
  let r=c[i],g=c[i+1],b=c[i+2];
  if(cel){
   if(b>r+36&&b>135){
    [r,g,b]=g>195?[94,233,255]:[26,138,255];
   }else if(r>190&&g>b*1.7&&b<110){
    [r,g,b]=[255,174,60];
   }else{
    const l=(r*3+g*5+b*2)/10;
    let band=0;
    while(l>=steps[band])band++;
    if(ao){
     let contact=0,edge=0;
     for(const step of [-4,4,-size*4,size*4]){
      const delta=z[i+step]-z[i];
      const seam=z[i+1]!==z[i+step+1]&&delta>=0;
      if(delta>7||seam)edge++;
      if(z[i+step*3]-z[i]>12)contact++;
     }
     if(edge&&(key!=='Y'||seamWidth.valueAsNumber>0))band=Math.min(1,band);
     else if(contact>=2&&band>1)band--;
    }
    [r,g,b]=palette[band];
   }
  }
  d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=255;
 }
 if(key==='Y')stroke(d,c,z);
 dst.putImageData(out,0,0);
}

let yaw=36,pose=1,aim=0,hover=1,spin=false,frame,last=0;
const views=[0,36,90,180];
function refresh(){if(!frame)frame=requestAnimationFrame(draw)}
function turn(v){
 yaw=(v%360+360)%360;
 $('#yaw').value=Math.floor(yaw);$('#degrees').value=Math.floor(yaw)+'°';
 activate('#angle',views.indexOf(yaw));refresh();
}
function auto(v){spin=v;pressed($('#spin'),v);refresh()}
function draw(now){
 frame=null;
 const dt=Math.min(55,now-last);last=now;
 if(spin)turn(yaw+dt*.036);
 const step=(v,t)=>v+Math.sign(t-v)*Math.min(Math.abs(t-v),dt/380);
 hover=step(hover,Number(pose>0));aim=step(aim,Number(pose===2));
 if(hover!==Number(pose>0)||aim!==Number(pose===2))refresh();
 camera.zoom=[1,2.92,3.3,3.3][focus];camera.updateProjectionMatrix();
 models.forEach((m,i)=>{
  const keys=[...['P','QRS','TU','V','W','XY'][i]].filter(k=>!cards[k].hidden);
  if(!keys.length)return;
  poseFrame(m,hover,aim);
  m.root.rotation.y=T.MathUtils.degToRad(yaw);
  m.root.position.x=-(.43*aim+.62*(1-aim)*hover)*Math.sin(m.root.rotation.y);
  const center=new T.Vector3(0,-.48,0);
  if(focus){
   const pivot=focus===1?m.head:m.limbs[focus-2].hand;
   pivot.getWorldPosition(center);
   if(focus===1)center.add(new T.Vector3(0,0,.24).applyQuaternion(m.root.quaternion));
   center.y+=focus===1 ? .36 : .25;
  }
  const tilt=mode===2 ? .09 : 0;
  camera.position.set(center.x,center.y+14*Math.sin(tilt),center.z+14*Math.cos(tilt));
  camera.lookAt(center);
  scene.add(m.root);
  const src=capture();
  let depth;
  if(keys.some(k=>'SUVWXY'.includes(k))){
   scene.overrideMaterial=depthMaterial;
   depth=capture().data;
   scene.overrideMaterial=null;
  }
  for(const k of keys)finish(k,src,depth);
  scene.remove(m.root);
 });
}
let drag;
stage.onpointerdown=e=>{
 if(e.target.closest('#reference'))return;
 auto(false);stage.setPointerCapture(e.pointerId);drag={x:e.clientX,yaw};
};
stage.onpointermove=e=>{if(drag)turn(drag.yaw+(e.clientX-drag.x)*.75)};
stage.onlostpointercapture=()=>drag=null;
$('#yaw').oninput=e=>{auto(false);turn(+e.target.value)};
$('#spin').onclick=()=>auto(!spin);
[...$('#angle').children].forEach((b,i)=>b.onclick=()=>{auto(false);turn(views[i])});
[...$('#pose').children].forEach((b,i)=>b.onclick=()=>{pose=i;activate('#pose',pose);refresh()});
updateInk();compare(2);activate('#detail',0);turn(36);activate('#pose',1);auto(false);
try{
 for(const stem of ['warden','warden-v','warden-w','warden-x']){
  const gltf=await new GLTFLoader().loadAsync('assets/warden/'+stem+'.glb');
  const model=makeFrame(w);
  attachBlender(model,gltf.scene);
  markParts(model);
  models.push(model);
 }
 $('#state').hidden=true;
 refresh();
}catch(error){
 $('#state').textContent='Blender 모델을 불러오지 못했습니다. '+error.message;
}

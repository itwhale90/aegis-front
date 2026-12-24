import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
const $=id=>document.getElementById(id),press=(b,v)=>b.setAttribute('aria-pressed',v);
const names=['기존 모델','비율 보정','얼굴 재조형','정밀 장갑','쐐기형 투구','다층 장갑'];
const tags=['기준 자세','크기 축소 · 목 후퇴','경사 투구 · 감싼 바이저','눈썹 홈 · 턱 · 쇄골','V자 바이저 · 후퇴한 볼 장갑','눈썹 덮개 · 관자놀이 틈 · 턱 덧판'];
const framing={full:[148,61,182],zoom:[62,97,132],detail:[36,92,104]};
let frame="zoom";
const defaults={pixel:true,plates:true,overlay:false,crest:true,pack:true,solo:false};
const states={...defaults};
let latest=true;
const urls=id=>'art/regulus/'+id;
const views=[['정면',0],['원화 사선',35],['좌향',-90],['우향',90],['후면',180]];
const loader=new GLTFLoader(),photo=new Image(),sheet=new Image();
photo.src='assets/special-mechs/concepts/05-regulus.png';sheet.src=urls('01-turnaround.png');
const scene=new T.Scene(),cam=new T.OrthographicCamera(-30,30,30,-30,1,450);
const light=new T.DirectionalLight(0xfff5ed,2.45),rim=new T.DirectionalLight(0xd9ebff,2);
light.position.set(-3,6,4);rim.position.set(2,4,-4);
scene.add(light,rim,new T.HemisphereLight(0xe6efff,0x9ca2b1,1.5));
const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
const tmp=document.createElement('canvas'),tc=tmp.getContext('2d',{willReadFrequently:true});
const ref=$('ref').querySelector('canvas');
function colorFor(o){
 const name=o.name;
 if(/LensCore/.test(name))return 0xffed9c;
 if(/Visor|Reactor|Vane\d|Exhaust/.test(name)&&o.material.name!=='Plate')return 0xffad1b;
 if(/Blade|Spire|CrestPlate|HipTrim|Tip/.test(name))return 0xf1ae49;
 if(/Mask|Seal|Jaw|Vent|Intake|Grille|Heart/.test(name))return 0x311d30;
 if(/Cheek|BrowLip|Clavicle|Apron|Wing|Collar|Bracer|ChestRidge|Cuisses|Greave|Cap/.test(name))return 0xf4dcc3;
 if(name.startsWith('Frame')||/Fist|Digit|Thrust/.test(name))return 0x46374c;
 return 0xb52946;
}
function study(g,i){
 const root=g.scene,head=root.getObjectByName('neck'),meshes=[];
 root.traverse(o=>{
  if(!o.isMesh)return;
  const gray=o.material,ink=gray.clone(),isHead=o.parent===head;
  ink.color.setHex(colorFor(o));
  if(/LensCore/.test(o.name))ink.emissive.setHex(0xffcd52);
  if(/Visor|Reactor|Exhaust/.test(o.name))ink.emissive.setHex(0xff8b00).multiplyScalar(.73);
  const jaw=/^Armor_(?:Layer)?(Mask|Jaw|Helmet)/.test(o.name);
  const chest=/^Armor_(Chest|Collar|Heart|Reactor|Clavicle|Intake|Gorget)/.test(o.name);
  const z=jaw||chest?Array.from(o.geometry.attributes.position.array):null;
  meshes.push({o,gray,ink,isHead,z,chest});
 });
 scene.add(root);root.visible=false;
 const fig=document.createElement('figure');
 fig.innerHTML='<figcaption><small>R'+(i+1)+'</small>'+names[i]+'</figcaption><canvas></canvas><p>'+tags[i]+'</p>';
 document.querySelector('section').append(fig);
 $('file').add(new Option('R'+(i+1)+' '+names[i],'r'+(i+1)));
 return {fig,root,head,meshes,origin:head.position.z,canvas:fig.querySelector('canvas')};
}
function adjust(m){
 const factor=+$('size').value/100;
 m.head.scale.setScalar(factor);m.head.position.z=m.origin+(+$('shift').value);
 for(const {o,gray,ink,isHead,z,chest} of m.meshes){
  o.material=states.pixel?ink:gray;
  o.visible=(states.plates||!o.name.startsWith('Armor_Layer'))&&(!states.solo||isHead)&&(states.pack||!o.name.startsWith('Pack'))&&(states.crest||!/^Armor_(?:Layer)?(Spire|Blade|Brow)/.test(o.name));
  if(z){
   const a=o.geometry.attributes.position;
   for(let j=0;j<a.count;j++){
    const k=3*j;
    const weight=chest?T.MathUtils.clamp((z[k+2]+1.59)/15,0,1):T.MathUtils.clamp((4.2-z[k+1])/3.4,0,1)*T.MathUtils.clamp(z[k+2]/4,0,1);
    a.setZ(j,z[k+2]+weight*Number($(chest?'chest':'chin').value));
   }
   a.needsUpdate=true;
  }
 }
}
// Reduce color bands and ink discontinuities only on the preview surface.
function pixelPass(n){
 const image=tc.getImageData(0,0,n,n),d=image.data,c=d.slice();
 for(let i=n*4;i<c.length-n*4;i+=4){
  let outline=false;
  for(const j of [i-4,i+4,i-n*4,i+n*4]){
   if(!c[i+3]&&c[j+3]>130)outline=true;
   if(c[i+3]&&c[j+3]>130&&c[j+1]-c[i+1]>65)outline=true;
  }
  if(outline){d[i]=20;d[i+1]=13;d[i+2]=29;d[i+3]=255}
  else if(c[i+3])for(let k=i;k<i+3;k++)d[k]=Math.min(255,Math.round(c[k]/28)*28);
 }
 tc.putImageData(image,0,0);
}
const references=[
 [sheet,294,28,439,'정면'],[photo,635,150,1024,'사선 · 부유 자세'],[sheet,260,490,945,'좌향 측면'],
 [sheet,783,490,945,'우향 측면'],[sheet,1248,28,435,'후면']
];
function reference(i,span,y,n){
 const [img,x,tip,bottom,desc]=references[i],s=(bottom-tip)/120.8824;
 const c=ref.getContext('2d');ref.width=ref.height=n;
 const left=x-span*s/2,top=bottom-(y+span/2)*s,f=n/(span*s);
 // Keep adjacent turnaround views out of the full-body comparison.
 const [x0,y0,x1,y1]=[[76,4,502,458],[30,105,1224,1120],[160,477,441,964],[614,477,884,964],[1040,4,1458,458]][i];
 c.save();c.beginPath();c.rect((x0-left)*f,(y0-top)*f,(x1-x0)*f,(y1-y0)*f);c.clip();
 c.drawImage(img,left,top,span*s,span*s,0,0,n,n);c.restore();
 $('ref').querySelector('p').textContent=desc;
}
// Trace the projected 3D boundary on top of the reference.
function contour(c,n){
 const d=tc.getImageData(0,0,n,n).data;
 c.save();c.scale(560/n,560/n);c.fillStyle='#53ffdb';
 const w=Math.max(1,n/210);
 for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
  const k=(y*n+x)*4+3;
  if(d[k]>127&&(d[k-4]<128||d[k+4]<128||d[k-4*n]<128||d[k+4*n]<128))c.fillRect(x,y,w,w);
 }
 c.restore();
}
function draw(){
 pending=false;
 const yaw=+$('yaw').value,r=yaw*Math.PI/180;
 const idx=views.findIndex(([,a])=>yaw===a||Math.abs(yaw-a)===360);
 const [span,center,res]=framing[frame],n=states.pixel?res:560;
 for(const id of Object.keys(framing))press($(id),id===frame);
 renderer.setSize(n,n,false);tmp.width=tmp.height=n;
 Object.assign(cam,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});
 cam.position.set(-200*Math.sin(r),center,200*Math.cos(r));cam.lookAt(0,center,0);cam.updateProjectionMatrix();
 reference(idx<0?1:idx,span,center,560);
 for(const m of models){
  if(m.fig.hidden)continue;
  if(m===models[5])m.fig.querySelector('p').textContent=states.plates?tags[5]:'겉장갑 해제 · R5와 동일';
  adjust(m);m.root.visible=true;renderer.render(scene,cam);m.root.visible=false;
  tc.clearRect(0,0,n,n);tc.drawImage(renderer.domElement,0,0);
  if(states.pixel)pixelPass(n);
  const c=m.canvas.getContext('2d');m.canvas.width=m.canvas.height=560;
  c.imageSmoothingEnabled=!states.pixel;c.drawImage(tmp,0,0,560,560);
  if(states.overlay&&idx>=0){
   c.globalAlpha=Number($('alpha').value)/100;c.drawImage(ref,0,0);
   c.globalAlpha=1;contour(c,n);
  }
 }
 $('status').textContent=states.overlay&&idx<0?'겹치기는 위의 기준 각도에서 표시됩니다.':states.overlay?'민트선은 모델 외곽입니다. 뿔과 발끝을 기준으로 맞췄으며 사선은 부유 자세입니다.':'기본형 기준 상대 조절 · 다운로드는 조절 전 모델입니다.';
 [...$('views').children].forEach((b,i)=>press(b,i===idx));
 for(const [id,u] of Object.entries({yaw:'°',size:'%',chin:' U',chest:' U',shift:' U',alpha:'%'})){
  const el=$(id);el.nextElementSibling.textContent=el.value+u;
 }
 for(const id in states)press($(id),states[id]);
 document.querySelector('section').classList.toggle('pixel',states.pixel);
 $('fade').style.display=states.overlay?'flex':'none';
}
function compare(recent){
 latest=recent;
 press($('latest'),latest);press($('early'),!latest);
 document.querySelector('section').classList.toggle('latest',latest);
 $('plates').hidden=!latest;
 if(!models)return;
 models.forEach(({fig},i)=>{fig.hidden=latest?i<3:i>3});
 $('file').selectedIndex=latest?5:3;$('file').onchange();
 schedule();
}
$('latest').onclick=()=>compare(true);
$('early').onclick=()=>compare(false);
let pending=false,models;
function schedule(){if(models&&!pending){pending=true;requestAnimationFrame(draw)}}
function angle(a){$('yaw').value=Math.round(a);schedule()}
views.forEach(([text,a])=>{const b=document.createElement('button');b.textContent=text;b.onclick=()=>angle(a);$('views').append(b)});
for(const id of Object.keys(framing))$(id).onclick=()=>{frame=id;schedule()};
for(const k in states)$(k).onclick=()=>{states[k]=!states[k];if(k==='overlay'&&states.overlay&&!views.some(([,a])=>a===+$('yaw').value))angle(35);schedule()};
for(const e of document.querySelectorAll('input'))e.oninput=schedule;
$('reset').onclick=()=>{for(const e of document.querySelectorAll('input'))e.value=e.defaultValue;Object.assign(states,defaults);frame="zoom";schedule()};
$('file').onchange=()=>{for(const ext of ['glb','blend'])$(ext).href=urls('regulus-'+$('file').value+'.'+ext)};
try{
 const files=await Promise.all(names.map((_,i)=>loader.loadAsync(urls('regulus-r'+(i+1)+'.glb'))));
 await Promise.all([photo.decode(),sheet.decode()]);
 models=files.map(study);compare(latest);
 for(const c of document.querySelectorAll('canvas')){
  let start;
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=[e.clientX,+$('yaw').value]};
  c.onpointermove=e=>{if(start&&c.hasPointerCapture(e.pointerId))angle((start[1]+(e.clientX-start[0])*240/c.clientWidth+3780)%360-180)};
 }
}catch(e){$('status').textContent='모델 로딩 오류 · '+e.message;throw e}

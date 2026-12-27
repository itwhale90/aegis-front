import {previewFrame,cancelPreviewFrame,previewTime} from '../../web/src/preview-frames.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {inkPass} from '../../web/src/mechs/pixel-ink.mjs';
import {fieldFrame} from '../../web/src/mechs/humanoid.mjs';
import {readDraft} from '../../web/src/mechs/draft.mjs';

const $=id=>document.getElementById(id),rad=T.MathUtils.degToRad;
const enabled=el=>el.getAttribute('aria-pressed')==='true';
const toggle=(el,value=!enabled(el))=>el.setAttribute('aria-pressed',value);
const json=async url=>{const response=await fetch(url);if(!response.ok)throw Error(url);return response.json()};
const loader=new GLTFLoader(),renderer=new T.WebGLRenderer({alpha:true});

// Sweep oriented part bounds once per clip. The camera must contain the entire
// action, including the old wing tips and the new cannon, without zooming on impact.
function sweptBounds(meshes,pose,times){
 const points=new Float32Array(times.length*meshes.length*8*3),v=new T.Vector3();
 let n=0;
 for(const t of times){
  pose(t);
  for(const {o} of meshes){
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const {min,max}=o.geometry.boundingBox;
   for(let i=0;i<8;i++){
    v.set(i&1?min.x:max.x,i&2?min.y:max.y,i&4?min.z:max.z).applyMatrix4(o.matrixWorld);
    points[n++]=v.x;points[n++]=v.y-fieldFrame.centerY;points[n++]=v.z;
   }
  }
 }
 return (yaw,pitch)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.sin(pitch),v=Math.cos(pitch);
  let radius=0;
  for(let i=0;i<n;i+=3){
   const x=points[i],y=points[i+1],z=points[i+2];
   radius=Math.max(radius,Math.abs(c*x+s*z),Math.abs(v*y+u*(s*x-c*z)));
  }
  return Math.ceil(radius*2.17);
 };
}
async function unit(id,draft,palette,archived=null){
 const active=draft?.dir??new URL('../../mechs/'+id+'/',import.meta.url);
 const dir=archived?new URL('../../tmp/velka-'+archived.toLowerCase()+'/mechs/'+id+'/',import.meta.url):active;
 const [m,{joints}]=await Promise.all([draft?.mech??json(new URL('mech.json',dir)),json(new URL('02-blueprint/final.json',dir))]);
 if(archived&&m.version!==archived)throw Error('Invalid archive '+archived);
 const {scene:root,animations}=await loader.loadAsync(new URL(m.model,dir).href);
 // Archived viewers have no runtime dependencies in tmp. Read their animation
 // tracks from the GLB and share only the live UI metadata and lighting.
 const {clips}=await import(new URL(m.viewer,active));
 const ramps=palette?(await import(new URL(palette,active))).palette:undefined;
 const meshes=[];
 root.traverse(o=>{if(o.isMesh)meshes.push({o,gray:o.material})});
 const ink=inkPass(meshes,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,ramps);
 const mixer=new T.AnimationMixer(root),cam=new T.OrthographicCamera(-1,1,1,-1,1,700);
 const scene=new T.Scene();scene.add(root);
 const card=document.createElement('article');
 card.className=archived?'previous':'current';
 card.innerHTML='<div><strong></strong><b></b></div><figure><canvas width="256" height="256"></canvas></figure><div><span></span><a>상세 ↗</a></div>';
 const q=s=>card.querySelector(s),canvas=q('canvas'),ctx=canvas.getContext('2d');
 q('strong').textContent=id.split('-')[0]+'　'+m.name;
 q('div:last-child span').textContent=(joints.shoulderR[0]-joints.shoulderL[0]).toFixed(1)+' / '+joints.kneeL[1].toFixed(1);
 q('a').href=draft?'mech-check.html?draft='+id:'mech-viewer.html?id='+id;
 if(archived){q('a').href=new URL(m.model,dir);q('a').download=id+'-'+m.version+'.glb';q('a').textContent='GLB ↓'}
 const basic=m.battle?.strike??m.lineup?.strike??animations.find(c=>!['hover','boost','hit','down','accelerate','brake'].includes(c.name))?.name;
 const extra=m.lineup?.special??m.battle?.movingStrike??m.battle?.actions?.shield??basic;
 const resolve=key=>key==='special'?extra:key==='strike'?basic:key;
 let previous,action,bounds;
 function select(key){
  const k=resolve(key);
  if(previous!==k){mixer.stopAllAction();previous=k;bounds=null;
   q('b').textContent=k==='rest'?'중립':archived&&k===basic?m.battle.attack:clips[k]?.label??k;
   const clip=animations.find(c=>c.name===k);
   action=clip?mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1).play():null;
   if(action)action.clampWhenFinished=true;
  }
  return k;
 }
 function sample(phase){
  if(action)action.paused=false;
  mixer.setTime((action?.getClip().duration??0)*phase);
 }
 function spanFor(key,angles){
  const k=select(key);
  if(!bounds){
   const times=action?[...Array.from({length:21},(_,i)=>i/20),clips[k]?.peak??0]:[0];
   bounds=sweptBounds(meshes,t=>{sample(t);root.updateMatrixWorld(true)},times);
  }
  return bounds(...angles);
 }
 function draw(key,t,span,size,angles,peak){
  const k=select(key);
  sample(peak?clips[k]?.peak??0:t);
  for(const {o} of meshes)if(o.name.startsWith('Jet_'))o.visible=enabled($('jets'));
  const [yaw,pitch]=angles;
  const center=new T.Vector3(0,fieldFrame.centerY,0);
  cam.position.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(280).add(center);
  cam.lookAt(center);cam.updateMatrixWorld(true);
  Object.assign(cam,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});cam.updateProjectionMatrix();
  if(canvas.width!==size)canvas.width=canvas.height=size;
  ink(renderer,scene,cam,ctx,size,enabled($('small'))?fieldFrame.lines:{outer:3,inner:2});
  if(enabled($('guide'))){
   ctx.save();ctx.strokeStyle='#ffce8180';ctx.setLineDash([4,3]);
   for(const y of [0,24,58,80,100]){
    const at=new T.Vector3(0,y,0).project(cam);
    const row=Math.round(size*(1-at.y)/2)+.5;
    ctx.beginPath();ctx.moveTo(0,row);ctx.lineTo(size,row);ctx.stroke();
   }
   ctx.restore();
  }
 }
 const duration=key=>animations.find(c=>c.name===resolve(key))?.duration??2.4;
 return {id,card,draw,spanFor,duration,version:m.version,name:q('strong').textContent,art:m.frames?.find(f=>f.id==='full')};
}
function illustration(entry){
 const card=document.createElement('article');
 card.className='reference';
 card.innerHTML='<div><strong>메인 원화</strong><b>2D</b></div><figure><img></figure><div><span></span><a target="_blank" rel="noopener">원본 ↗</a></div>';
 const img=card.querySelector('img');
 img.src=card.querySelector('a').href=entry.preview;
 img.alt=entry.name+' 원화';
 card.querySelector('span').textContent=entry.role;
 return card;
}
async function start(){
 const params=new URLSearchParams(location.search),candidate=params.get('draft');
 const draft=['localhost','127.0.0.1'].includes(location.hostname)&&/^\d{2,}-[a-z0-9-]+$/.test(candidate)?candidate:null;
 const velka=params.get('unit')==='velka'&&!draft;
 document.querySelectorAll('header nav a')[velka?1:0].setAttribute('aria-current','page');
 if(velka){
  document.body.classList.add('velka');
  $('yaw').value=42;$('pitch').value=6;
  document.querySelector('header small').textContent='VELKA　 /　 37 — 40';
  document.querySelector('h1').textContent='벨카 연방 · 적색 중대';
 }
 const entries=(await json('assets/special-mechs/gallery.json')).entries.filter(e=>e.detailPage&&e.id!==draft&&(!velka||e.faction==='벨카 연방'));
 const preview=draft?await readDraft(draft):null;
 if(preview)entries.push({id:draft,palette:preview.mech.lineup?.palette});
 const large=entries.some(e=>e.faction==='벨카 연방');
 const all=await Promise.all(entries.map(e=>unit(e.id,e.id===draft?preview:null,e.palette)));
 let rows=all;
 $('state').textContent='';
 let last=0,peak=false,frameKey,span,animation;
 function draw(){
  const small=enabled($('small')),clip=$('clip').value,phase=$('t').value/1000;
  $('fleet').classList.toggle('field',small);
  $('phase').textContent=peak?'핵심':Math.round(phase*100)+'%';
  $('angle').textContent=$('yaw').value+'°';$('angleY').textContent=$('pitch').value+'°';
  const angles=[rad(+$('yaw').value),rad(+$('pitch').value)];
  const key=[small,clip,...angles].join('/');
  if(key!==frameKey){
   frameKey=key;
   const baseline=velka?150:['strike','special'].includes(clip)?282:clip==='boost'||clip==='down'||clip==='hit'?226:large?195:155;
   span=small?fieldFrame.span:Math.max(baseline,...rows.map(row=>row.spanFor(clip,angles)));
  }
  for(const row of rows)row.draw(clip,phase,span,small?fieldFrame.size:256,angles,peak);
 }
 const play=$('play');
 function loop(now){
  if(!enabled(play))return;
  if(now-last>40){
   // Keep the same phase in the formation. A single pair runs at clip speed.
   const duration=velka?Math.max(...rows.map(row=>row.duration($('clip').value))):2.4;
   $('t').value=(+$('t').value+Math.min(now-last,120)/duration)%1000;
   last=now;draw();
  }
  animation=previewFrame(loop);
 }
 function pause(){cancelPreviewFrame(animation);toggle(play,false);play.textContent='재생'}
 play.onclick=()=>{if(enabled(play))return pause();peak=false;toggle(play,true);play.textContent='정지';last=previewTime();animation=previewFrame(loop)};
 $('peak').onclick=()=>{pause();peak=true;draw()};
 $('clip').onchange=()=>{if(!peak)$('t').value=0;draw()};
 $('t').oninput=()=>{pause();peak=false;draw()};
 $('yaw').oninput=$('pitch').oninput=draw;
 for(const id of ['guide','jets','small'])$(id).onclick=()=>{toggle($(id));draw()};
 function rotate(x,y){$('yaw').value=x;$('pitch').value=y;draw()}
 for(const el of document.querySelectorAll('[data-view]'))el.onclick=()=>rotate(...el.dataset.view.split(','));
 $('reset').onclick=()=>{pause();peak=false;for(const id of ['guide','jets','small'])toggle($(id),false);$('clip').value='hover';$('t').value=0;rotate(...(velka?$('artView').dataset.view.split(','):[31,11]))};
 function draggable({card}){
  const el=card.querySelector('figure');
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);let x=e.clientX,y=e.clientY;
   el.onpointermove=ev=>{rotate(((+$('yaw').value+ev.clientX-x+540)%360)-180,+$('pitch').value+ev.clientY-y);x=ev.clientX;y=ev.clientY};
   el.onlostpointercapture=()=>el.onpointermove=null;
  };
 }
 all.forEach(draggable);
 if(velka){
  $('artView').hidden=$('compareTools').hidden=false;
  $('clip').add(new Option('가속','accelerate'),3);
  $('clip').add(new Option('감속','brake'),4);
  // Production omits tmp/. Keep the original-to-current comparison usable there.
  const local=['localhost','127.0.0.1'].includes(location.hostname);
  if(local)$('compare').textContent='버전 · 원화 비교';
  const archive=new Map(),fleet=$('fleet'),versions=$('archiveVersion');
  let selected=entries[0].id,sequence=0;
  async function show(id,requested){
   const entry=entries.find(e=>e.id===id),token=++sequence;
   const current=entry&&all.find(row=>row.id===id);
   const options=local&&current?['V04','V03'].filter(v=>v<current.version):[];
   const version=options.includes(requested)?requested:options[0];
   versions.hidden=options.length<2;
   versions.replaceChildren(...options.map(v=>new Option('이전 '+v,v,false,v===version)));
   if(version&&version!==options[0])params.set('previous',version);else params.delete('previous');
   const art=$('artView');
   const atDefault=[$('yaw').value,$('pitch').value].join(',')===art.dataset.view;
   art.dataset.view=current?.art?[current.art.yaw,current.art.pitch].join(','):'42,6';
   if(atDefault)[$('yaw').value,$('pitch').value]=art.dataset.view.split(',');
   toggle($('compare'),!!entry);toggle($('together'),!entry);$('pick').hidden=!entry;
   for(const button of $('pick').children)toggle(button,button.value===id);
   if(entry){selected=id;params.set('compare',id)}else params.delete('compare');
   history.replaceState(null,'','?'+params);
   $('state').textContent='';
   let previous;
   if(version){
    const key=id+'/'+version;
    if(!archive.has(key)){
     $('state').textContent=version+' 불러오는 중…';
     archive.set(key,unit(id,false,entry.palette,version).then(row=>{draggable(row);return row}));
    }
    try{previous=await archive.get(key)}
    catch{archive.delete(key)}
    if(token!==sequence)return;
    $('state').textContent=previous?'':version+' 보관본을 열 수 없어 현재 모델과 원화를 표시합니다.';
   }
   rows=entry?[previous,current].filter(Boolean):all;
   frameKey=null;
   for(const row of rows)row.card.querySelector('strong').textContent=entry?row.version:row.name;
   fleet.classList.toggle('compare',!!entry);
   fleet.classList.toggle('pair',!!entry&&!previous);
   fleet.replaceChildren(...rows.map(row=>row.card));
   if(entry)fleet.append(illustration(entry));
   draw();
  }
  for(const {name,id} of entries){
   const button=document.createElement('button');
   button.value=id;button.textContent=name;button.onclick=()=>show(id);$('pick').append(button);
  }
  $('compare').onclick=()=>show(selected);
  $('together').onclick=()=>show(null);
  versions.onchange=()=>show(selected,versions.value);
  return show(params.get('compare'),params.get('previous'));
 }
 $('fleet').append(...rows.map(row=>row.card));
 draw();
}
start().catch(e=>{$('state').textContent=e.message;console.error(e)});

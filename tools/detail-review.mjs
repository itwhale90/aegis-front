import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {inkPass} from '../web/src/mechs/pixel-ink.mjs';
import {readDraft} from '../web/src/mechs/draft.mjs';
const $=s=>document.querySelector(s);
async function start(){
 const params=new URLSearchParams(location.search),test=params.get('test');
 const id=test||params.get('draft');
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('검수할 기체 폴더를 지정해 주세요.');
 const draft=test?null:await readDraft(id);
 const base=draft?.dir??new URL('test-output/'+id+'/',location.href);
 async function read(f){
  const res=await fetch(new URL(f,base));
  if(!res.ok)throw Error('파일을 확인해 주세요 · '+f);
  return res.json();
 }
 const mech=draft?.mech??await read('mech.json'),cfg=await read('06-production/detail.json');
 $('h1').textContent=mech.name+' · 부위별 검수';
 $('#eight').href='mech-check.html?'+(test?'test':'draft')+'='+id;
 if(cfg.studio){$('#studio').hidden=false;$('#studio').href=new URL(cfg.studio,base)}
 const palette=cfg.palette?(await import(new URL(cfg.palette,base))).palette:undefined;
 const n=224,renderer=new T.WebGLRenderer({antialias:true,alpha:true}),loader=new GLTFLoader();
 renderer.setSize(n,n);
 const camera=new T.OrthographicCamera(-1,1,1,-1,1,650);
 async function load(f,label,colors){
  const {scene}=await loader.loadAsync(new URL(f,base).href);
  const key=new T.DirectionalLight(0xffeedb,2.2),rim=new T.DirectionalLight(0xabcaff,1.3);
  key.position.set(-3,6,4);rim.position.set(2,4,-4);
  scene.add(new T.HemisphereLight(0xfff6ef,0xb8c5ff,1.8),key,rim);
  scene.updateMatrixWorld(true);
  const objects=[];
  scene.traverse(o=>{if(o.isMesh)objects.push({o,gray:o.material})});
  return {label,scene,objects,ink:inkPass(objects,key,rim,true,colors)};
 }
 const models=[];
 if(cfg.previous)models.push(await load(cfg.previous,cfg.previousLabel||'이전',palette));
 models.push(await load(mech.model,mech.study?.modelRevision||'현재',cfg.currentPalette?(await import(new URL(cfg.currentPalette,base))).palette:palette));
 const parts=cfg.parts?.length?cfg.parts:[['전신',[]],['머리',['neck']],['몸통',['waist','Hull']],['팔',['shoulderL','elbowL','wristL']],['다리',['hipL','kneeL','ankleL']],['무장',[mech.rig.weapon]]];
 const views=[['정면',0,0],['사선',35,13],['측면',90,0],['후면',180,0],['상면',0,90]];
 const sheet=$('#sheet');
 sheet.classList.toggle('single',models.length===1);
 function card(title,element){
  const fig=document.createElement('figure'),cap=document.createElement('figcaption');
  cap.textContent=title;fig.append(cap,element);sheet.append(fig);
 }
 function source(ref,crop){
  const desc=mech.images.find(i=>i.id===ref);
  if(!desc){card('원화 미등록',document.createElement('div'));return;}
  const box=document.createElement('div'),img=new Image();
  box.className='crop';box.append(img);card((ref==='final'?'도면':'원화')+' · '+desc.label,box);box.parentElement.classList.add('reference');
  img.alt=desc.label;
  img.onload=()=>{
   const [x,y,size]=crop||[.5,.5,1];
   const w=1/size,h=w*img.naturalHeight/img.naturalWidth;
   Object.assign(img.style,{width:100*w+'%',left:50-100*x*w+'%',top:50-100*y*h+'%'});
  };
  img.onerror=()=>{img.alt='원화 파일 미등록'};
  img.src=new URL(desc.file,base);
 }
 function draw(index){
  const [name,owners,crop,ref]=parts[index];
  sheet.replaceChildren();
  $('nav').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
  $('#note').textContent=cfg.notes?.[name]||'';
  const bounds=new T.Box3();
  for(const model of models){
   const selected=new T.Box3();
   for(const {o} of model.objects){
    const match=!owners.length||owners.includes(o.parent.name);
    const visible=!o.name.startsWith('Jet_');
    o.visible=visible&&(match||!$('#split').checked);
    if(match&&visible)selected.expandByObject(o,true);
   }
   if(selected.isEmpty())throw Error(model.label+' · '+name+' 기준 노드 없음');
   bounds.union(selected);
  }
  const center=bounds.getCenter(new T.Vector3());
  const half=Math.max(...bounds.getSize(new T.Vector3()).toArray())*.67;
  Object.assign(camera,{left:-half,right:half,top:half,bottom:-half});camera.updateProjectionMatrix();
  source(ref||cfg.reference,crop);
  const cells=[];
  for(const model of models){
   for(const [label,y,p] of views){
    const yaw=-y*Math.PI/180,pitch=p*Math.PI/180;
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(280).add(center);
    camera.up.set(0,p===90?0:1,p===90?-1:0);camera.lookAt(center);camera.updateMatrixWorld(true);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
    const ctx=canvas.getContext('2d');
    if($('#ink').checked)model.ink(renderer,model.scene,camera,ctx,n,{outer:2,inner:1});
    else{renderer.render(model.scene,camera);ctx.drawImage(renderer.domElement,0,0)}
    cells.push([model.label+' · '+label,canvas]);
   }
  }
  const small=matchMedia('(max-width:840px)').matches;
  const order=small&&models.length===2?[0,5,1,6,2,7,3,8,4,9]:cells.map((_,i)=>i);
  for(const i of order)card(...cells[i]);
  $('#status').textContent='중립 · 공통 화면폭 '+(2*half).toFixed(1)+' U';
 }
 let active=0;
 function refresh(){try{draw(active)}catch(e){$('#status').textContent=e.message}}
 parts.forEach(([name],i)=>{
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>{active=i;refresh()};$('nav').append(b);
 });
 $('#ink').onchange=$('#split').onchange=refresh;
 matchMedia('(max-width:840px)').onchange=refresh;
 refresh();
}
start().catch(e=>{$('#status').textContent=e.message;console.error(e)});

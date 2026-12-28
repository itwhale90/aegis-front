import {propulsionChoices} from './propulsion.mjs';
import {footChoices} from './feet.mjs';
import {shinChoices} from './shins.mjs';
import {thighChoices} from './thighs.mjs';
import {waistChoices} from './waists.mjs';
import {handChoices as handCatalogue} from './hand-choices.mjs';
import {armChoices} from './arms.mjs';
import {shoulderChoices} from './shoulders.mjs';
import {chestChoices} from './chests.mjs';
import {headChoices} from './heads.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {preview} from './preview.mjs';
import {slotOf} from './slots.mjs';
import {inventory,missingSockets} from './inventory.mjs';
import {fieldFrame} from '../../web/src/mechs/humanoid.mjs';

const frames=['light','standard','heavy'],names=['경량','표준','중장'];
const angles=[['정면',0,0],['사선',38,14],['측면',90,0],['후면',180,0],['상면',0,89.99],['자유 회전',0,0]];
const rad=T.MathUtils.degToRad;
function identify(o){
 try{return slotOf({parent:o.parent.name,name:o.userData.name??o.name})}
 catch{return 'weapon'}
}
const offsets={head:[0,23,0],chest:[0,7,0],waist:[0,-5,0],thigh:[0,-14,0],shin:[0,-23,0],feet:[0,-33,0],back:[0,12,-28],jets:[0,-10,-28],weapon:[0,0,36]};
function offset(key){
 const x={shoulder:27,upper:34,forearm:42,hand:48}[key.slice(0,-1)];
 return new T.Vector3(...(offsets[key]??[key.endsWith('L')?x:-x,key.startsWith('shoulder')?14:0,0]));
}
async function make(lib,renderer,r,jetsOn){
 const built=lib.build(r,{merge:false});
 const missing=missingSockets(built.info);
 if(missing.length)throw Error('연결점 누락 · '+missing.join(', '));
 const nodes=[];
 const view=await preview(renderer,built.bytes,built.palette,{resolution:352,road:false,jetsOn,weaponFx:false,lines:{outer:2,inner:1},effects:scene=>{
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
   if(!o.isMesh)return;
   const slot=identify(o),box=new T.Box3().setFromObject(o);
   const shift=offset(slot);
   if(/[LR]$/.test(slot))shift.x=Math.abs(shift.x)*Math.sign(box.getCenter(new T.Vector3()).x);
   shift.applyQuaternion(o.parent.getWorldQuaternion(new T.Quaternion()).invert());
   nodes.push({o,slot,box,shift,start:o.position.clone()});
  });
 }});
 return {nodes,view,clips:built.clips};
}

export async function inspect(lib,renderer,original,apply){
 const dialog=document.createElement('dialog');
 dialog.className='partlab';
 dialog.innerHTML=`<style>
 .partlab{width:min(1190px,96vw);max-height:94dvh;background:#0a1422;color:#ecf4ff;border:1px solid #38516a;border-radius:14px;padding:18px;overflow:auto;margin:auto}
 .partlab::backdrop{background:#020713df}
 .partlab .bar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px}
 .partlab strong{font-size:20px;margin-right:auto}
 .partlab small,.partlab label{color:#a7bdd2;font-size:13px}
 .partlab button,.partlab select{height:35px;width:auto;max-width:100%;padding:0 10px}
 .partlab input[type=range]{flex:none;width:110px;vertical-align:middle}
 .partlab .views{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}
 .partlab .tile{background:radial-gradient(ellipse,#223954,#101e31 80%);border:1px solid #2d455e;border-radius:8px;overflow:hidden}
 .partlab .tile b{display:block;padding:7px 10px;font-size:13px;color:#80deff;background:#132439}
 .partlab .tile canvas{display:block;width:100%;height:auto;max-height:clamp(130px,calc(47dvh - 177px),340px);object-fit:contain;aspect-ratio:1;cursor:grab;touch-action:none}
 .partlab .all canvas{max-height:48vh}
 .partlab details{margin-top:10px;font-size:13px;color:#acc9e2}
 .partlab summary{cursor:pointer}
 .partlab .list{white-space:pre-wrap;line-height:1.75}
 @media(max-width:680px){.partlab{padding:10px}.partlab .views:not(.all){grid-template-columns:1fr 1fr}.partlab .tile b{font-size:11px;padding:5px}}
 </style>
 <div class="bar"><strong>부품 연구실</strong><small>조립 전 검수 · 드래그 회전</small><button class="primary" id="use">조립에 적용</button><button id="leave">닫기</button></div>
 <div class="bar"><select id="region" aria-label="부위"></select><select id="choice" aria-label="부품"></select><label id="pair"><input type="checkbox" checked> 좌우 함께</label><button id="undoLab">처음으로</button></div>
 <div class="bar"><button id="single">부품 6시점</button><button id="compare">체형 3종</button><select id="body" aria-label="검수 체형"></select><label><input id="isolate" type="checkbox"> 부품만</label><label>분해 <input id="spread" type="range" value="0" min="0" max="100"></label><label>확대 <input id="scaleLab" type="range" min="40" max="250" value="100"></label></div>
 <div class="bar" id="angles"><label>회전 <input type="range" id="az" min="-180" max="180" value="32"></label><label>높이 <input type="range" id="alt" min="-85" max="90" value="12"></label></div>
 <div class="bar" id="poses"><select id="poseLab" aria-label="비교 동작"></select><label>동작 진행 <input id="timeLab" type="range" min="0" max="100" value="50"></label><output id="pct"></output><label><input id="showJets" type="checkbox"> 부스터 분사</label></div><small id="report" role="status"></small><div class="views"></div><small id="measure"></small>
 <details><summary></summary><div class="list"></div></details>`;
 document.body.append(dialog);
 const q=id=>dialog.querySelector('#'+id),views=dialog.querySelector('.views');
 const audit=inventory(lib,original);
 const {total,legacy,duplicate,missing}=audit.counts;
 dialog.querySelector('summary').textContent='부품 목록 · '+total+'건 / 구형 '+legacy+' / 중복 '+duplicate+' / 누락 '+missing;
 const fill=(el,rows,id)=>{el.replaceChildren(...rows.map(x=>new Option(x.label,x.id)));el.value=id};
 fill(q('region'),lib.slots,'head');
 fill(q('body'),frames.map((id,i)=>({id,label:names[i]})),original.frame);
 let draft=structuredClone(original),compare=false,models=[],version=0;
 const dispose=()=>{for(const m of models)m.view.dispose();models=[]};
 function choices(){
  const id=q('region').value;
  const list=lib.options(draft,id);
  fill(q('choice'),['back','jets'].includes(id)?propulsionChoices(id,list,draft.parts[id]):id==='feet'?footChoices(list,draft.parts[id]):id==='shin'?shinChoices(list,draft.parts[id]):id==='thigh'?thighChoices(list,draft.parts[id]):id==='waist'?waistChoices(list,draft.parts[id]):id.startsWith('hand')?handCatalogue(list,draft.parts[id]):/^(upper|forearm)/.test(id)?armChoices(list,draft.parts[id],id):id==='head'?headChoices(list,draft.parts.head):id==='chest'?chestChoices(list,draft.parts.chest):id.startsWith('shoulder')?shoulderChoices(list,draft.parts[id]):list,draft.parts[id]);
  q('pair').hidden=!/[LR]$/.test(id);
  dialog.querySelector('.list').textContent=audit.entries.filter(x=>x.slot===id).map(x=>[x.label,x.id,x.legacy?'구형':'',x.duplicate?'중복':'',x.missing?'누락':'',x.sockets.join(' · ')].filter(Boolean).join('   ')).join('\n');
 }
 function draw(){
  if(!models.length)return;
  const id=q('region').value,solo=!compare||q('isolate').checked;
  const spread=solo?0:+q('spread').value/100;
  q('poses').style.display=solo?'none':'flex';
  const pose=solo?'rest':q('poseLab').value;
  q('showJets').disabled=q('timeLab').disabled=pose==='rest';
  q('pct').textContent=pose==='rest'?'':q('timeLab').value+'%';
  const boxes=models.map(({nodes})=>{
   const box=new T.Box3();
   for(const {o,slot,start,shift,box:b} of nodes){
    o.visible=!solo||slot===id;
    o.position.copy(start).addScaledVector(shift,spread);
    if(slot===id)box.union(b);
   }
   return box;
  });
  const size=Math.max(1,...boxes.map(b=>b.getSize(new T.Vector3()).length()));
  const span=(solo?size*1.07:Math.max(142,...models.map(({nodes})=>{
   const box=new T.Box3();for(const n of nodes)box.union(n.box);
   const v=box.getSize(new T.Vector3());return Math.max(v.y,Math.hypot(v.x,v.z))*1.09;
  }))+spread*75)*100/q('scaleLab').value;
  const yaw=+q('az').value,pitch=Math.min(+q('alt').value,89.99);
  views.querySelectorAll('canvas').forEach((canvas,i)=>{
   const k=compare?i:0,b=boxes[k],fixed=!compare&&i<5;
   const center=solo?b.getCenter(new T.Vector3()).sub(new T.Vector3(0,fieldFrame.centerY,0)):undefined;
   models[k].view.draw(canvas,pose,q('timeLab').value/100,rad(fixed?angles[i][1]:yaw),rad(fixed?angles[i][2]:pitch),span,{},center);
  });
  q('measure').textContent='중립 자세 · 폭 × 높이 × 깊이 (U)　'+boxes.map((b,i)=>(compare?names[i]+' ':'')+(b.isEmpty()?'표시 부품 없음':b.getSize(new T.Vector3()).toArray().map(x=>x.toFixed(1)).join(' × '))).join('　 /　 ');
  q('report').textContent=boxes.some(b=>b.isEmpty())?'현재 조합에서 숨겨지거나 장착되지 않은 부위입니다. 무장과 연결 부품을 확인하세요.':(compare?'세 체형 동일 배율 · 동기 회전':'오른쪽 아래 자유 회전 · 고정 5시점 유지')+' · '+audit.entries.find(x=>x.slot===id)?.sockets.join(' / ')+'　'+yaw+'° / '+pitch.toFixed(0)+'°';
 }
 async function rebuild(){
  const ticket=++version;
  dispose();views.replaceChildren();q('use').disabled=true;
  q('report').textContent='실제 조립 모델을 준비하고 있습니다…';
  q('body').hidden=compare;
  q('isolate').disabled=!compare;q('spread').disabled=!compare||q('isolate').checked;
  views.classList.toggle('all',compare);
  for(const key of ['single','compare'])q(key).setAttribute('aria-pressed',String((key==='compare')===compare));
  const pending=[];
  try{
   for(const frame of compare?frames:[q('body').value]){
    const r=lib.changeFrame(draft,frame);
    r.parts=structuredClone(draft.parts);
    pending.push(await make(lib,renderer,r,()=>q('showJets').checked));
    if(ticket!==version){pending.forEach(m=>m.view.dispose());return}
   }
   models=pending;
   const common=models[0].view.animations.map(a=>a.name).filter(id=>id!=='rest'&&models.every(m=>m.view.animations.some(a=>a.name===id)));
   const options=[{label:'중립',id:'rest'},...common.map(id=>({id,label:models[0].clips[id]?.label??id}))];
   fill(q('poseLab'),options,common.includes(q('poseLab').value)?q('poseLab').value:'rest');
   for(const title of compare?names:angles.map(a=>a[0])){
    const tile=document.createElement('div');tile.className='tile';
    tile.innerHTML='<b></b><canvas></canvas>';tile.firstChild.textContent=title;views.append(tile);
   }
   draw();q('use').disabled=false;
  }catch(e){pending.forEach(m=>m.view.dispose());if(ticket===version){models=[];q('report').textContent=e.message}}
 }
 q('region').onchange=()=>{choices();draw()};
 q('choice').onchange=()=>{
  const id=q('region').value,key=q('choice').value;
  draft=lib.equip(draft,id,key);
  if(q('pair').firstChild.checked&&/[LR]$/.test(id))draft=lib.equip(draft,id.slice(0,-1)+(id.endsWith('L')?'R':'L'),key);
  choices();rebuild();
 };
 q('undoLab').onclick=()=>{draft=structuredClone(original);choices();rebuild()};
 q('single').onclick=()=>{compare=false;rebuild()};
 q('compare').onclick=()=>{compare=true;rebuild()};
 q('body').onchange=rebuild;
 q('showJets').onchange=q('poseLab').onchange=q('timeLab').oninput=draw;
 q('isolate').onchange=()=>{q('spread').disabled=q('isolate').checked;draw()};
 for(const id of ['scaleLab','spread','az','alt'])q(id).oninput=draw;
 for(const [label,y,z] of angles.slice(0,5)){
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>{q('az').value=y;q('alt').value=z;draw()};q('angles').append(b);
 }
 views.onpointerdown=e=>{
  if(e.target.tagName!=='CANVAS')return;
  const x=e.clientX,y=e.clientY,a=+q('az').value,h=+q('alt').value;
  views.setPointerCapture(e.pointerId);
  views.onpointermove=p=>{q('az').value=((a+p.clientX-x+5400+180)%360)-180;q('alt').value=h+p.clientY-y;draw()};
 };
 views.onlostpointercapture=()=>views.onpointermove=null;
 q('leave').onclick=()=>dialog.close();
 q('use').onclick=async()=>{
  q('use').disabled=true;
  try{await apply(draft);dialog.close()}catch(e){q('report').textContent=e.message;q('use').disabled=false}
 };
 const closed=new Promise(resolve=>dialog.onclose=()=>{version++;dispose();dialog.remove();resolve()});
 dialog.showModal();choices();rebuild();await closed;
}

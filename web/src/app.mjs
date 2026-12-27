import {overviewFrame} from './camera/overview.mjs';
import {packaged} from '../../core/battle/roster.mjs';
import {trialMotion} from './effects/trial-flight.mjs';
import {collapseTowers} from './terrain/battle-terrain.mjs';
import {buildingAt} from '../../core/maps/industrial.mjs';
import {createCamera,snapAngle,turnAccumulator} from './camera/camera-motion.mjs';
import {paintLights} from './render/team-lights.mjs';
import {DIRS,CLASSES,chassis,attackName} from '../../core/battle/data.mjs';
import {factoryOperation,redCompanyBattle,terrain,wideBattle as wideInitial,flankDrill,relayBattle as elevationInitial,squadInitial,depthInitial,mapOf} from '../../core/maps/stages.mjs';
import {boardProjection,clampTilt,DEFAULT_TILT} from './camera/board-projection.mjs';
import {missilePlan,at,alive,shot,traceBeam,spriteSide,restingSpriteSide,apply,undoMove,canControl,executeTrial,trialOptions} from '../../core/battle/rules.mjs';
import {approachPlan,cancelLevel,dockBeamDirection,canFireAt} from '../../core/battle/planning.mjs';
import {readyUnits,nextReady,automaticSelection} from '../../core/battle/selection.mjs';
import {focusNext,stopFocus,focusIfOutside,focusNodeIfOutside} from './camera/focus.mjs';
import {prepareOrders} from '../../core/battle/orders.mjs';
import {showTraits} from './ui/class-icons.mjs';
import {enemyTurn} from '../../core/battle/ai.mjs';
import {battleSlot,openBattle} from '../../core/battle/battle-entry.mjs';
import {save,SAVE_KEY} from '../../core/battle/storage.mjs';
import {render,portrait,fitForecasts} from './render/render.mjs';
import {readImpact} from './effects/combat-impact.mjs';
import {playEffect,LABELS} from './effects/effects.mjs';
import {preloadPixelFx} from './effects/pixel-fx.mjs';
import {positionContext} from './ui/context-menu.mjs';
import {installMapGestures,installMapOrbit,installKeyboardCamera} from './camera/map-gestures.mjs';
import {installMinimap,updateMinimapView} from './camera/minimap.mjs';
import {installAudioControls} from './ui/audio-controls.mjs';
import {DEFAULT_DEPTH_SCALE} from './render/unit-depth-display.mjs';
const $=id=>document.getElementById(id);
installAudioControls($('audio-controls'));

// Prepare each class once. Existing sprites pick up the palette when decoded.
for(const type of new Set(Object.keys(CLASSES).map(chassis))){
 paintLights(type).then(async ([,variants])=>{
  for(const [team,url] of Object.entries(variants)){
   const image=new Image();
   image.src=url;
   await image.decode();
   document.body.style.setProperty('--paint-'+type+'-'+team,'url('+url+') 0 0 / 100% 100% no-repeat');
  }
 }).catch(error=>console.warn('기체 발광색 준비 실패',type,error));
}
preloadPixelFx();
let storage;try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error();}};}
const combatStyle=$('combat-style'),styleKey='aegis-front:combat-style:v1';
if(!readImpact().enhanced)combatStyle.value='simple';
try{
 const saved=storage.getItem(styleKey);
 if([...combatStyle.options].some(o=>o.value===saved))combatStyle.value=saved;
}catch{/* session only */}
combatStyle.addEventListener('change',()=>{
 try{storage.setItem(styleKey,combatStyle.value);}catch{/* session only */}
});
function battleImpact(){
 const style=combatStyle.value,settings=readImpact();
 if(style==='simple')return {...settings,enhanced:false,zoom:0,cutin:false};
 return {...settings,enhanced:true,cinematic:style==='full'};
}
const enemySpeed=$('enemy-speed'),speedKey='aegis-front:enemy-speed:v1';
try{
 const saved=storage.getItem(speedKey);
 if([...enemySpeed.options].some(o=>o.value===saved))enemySpeed.value=saved;
}catch{/* use normal speed */}
enemySpeed.addEventListener('change',()=>{
 try{storage.setItem(speedKey,enemySpeed.value);}catch{/* session only */}
});
const tiltSetting=$('allow-orbit-tilt');
const orbitTiltKey='aegis-front:orbit-tilt:v1';
try{tiltSetting.checked=storage.getItem(orbitTiltKey)==='true';}catch{/* default to locked pitch */}
tiltSetting.addEventListener('change',()=>{
 try{storage.setItem(orbitTiltKey,String(tiltSetting.checked));}catch{/* keep the current session setting */}
});
const params=new URLSearchParams(location.search);
const field=params.get('field');
const trial=field==='trial';
const squadField=['squad','paint'].includes(field);
const lancerField=squadField||field==='lancer';
const lancerView=await import('./mechs/lancer-field.mjs').catch(error=>{
 console.warn('3D 렌더러를 불러오지 못해 2D로 표시합니다.',error);
 return null;
});
const mechSetting=$('pixel-mechs');
if(!trial&&!lancerField&&lancerView?.available){
 const key='aegis-front:pixel-mechs:v1';
 $('mech-setting').hidden=false;
 mechSetting.checked=true;
 try{mechSetting.checked=storage.getItem(key)!=='off';}catch{}
 const applyLook=()=>lancerView.setStyle(mechSetting.checked?'detail':'sprite');
 applyLook();
 mechSetting.addEventListener('change',()=>{
  applyLook();
  try{storage.setItem(key,mechSetting.checked?'on':'off');}catch{}
  draw();
 });
}
function lancerInitial(){
 if(squadField)return squadInitial();
 const state=elevationInitial();
 state.selected='a4';
 return state;
}
const depthField=field==='depth';
const redField=field==='red-company';
$('red-company-link').hidden=redField;
$('red-company-restart').hidden=!redField;
$('flank-drill').hidden=redField;
$('depth-field-link').hidden=depthField;
$('return-to-operation').hidden=!(depthField||lancerField||redField);
$('operation-list').hidden=depthField||lancerField||redField;
const loaded=trial?await (await import('./ui/field-trial.mjs')).openTrial(params.get('draft')):lancerField?{state:lancerInitial()}:depthField?{state:depthInitial()}:(()=>{
 try{return openBattle(storage,field,field==='test'?window.sessionStorage:null);}
 catch{location.replace('map-editor.html');throw Error('테스트할 편집본이 없습니다.');}
})();
if(loaded.retry){
 if(trial){
  $('edit-return').textContent='← 조형';
  $('edit-return').href=loaded.preview;
  $('edit-return').className='codex-menu-link';
  $('return-to-operation').before($('edit-return'));
 }
 $('edit-return').hidden=false;
 $('operation-list').hidden=true;$('flank-drill').hidden=true;
 $('return-to-operation').hidden=false;
}
function showResume(state){
 try{$('resume-other').hidden=trial||state.mapId!=='factory'||!battleSlot(storage,'resume').getItem(SAVE_KEY);}catch{}
}
showResume(loaded.state);
let s=prepareOrders(loaded.state),protectedSave=!!loaded.warning;
s.layout='dock';
const d=s.draft;
const canOrbitMap=()=>mapOf(s).orbit;
const relayCellSize=()=>mapOf(s).tiles?(innerWidth<640?52:62):innerWidth<640?64:72;
const fitFrame=p=>{
 const dock=document.querySelector('.bottom').getBoundingClientRect();
 const header=document.querySelector('.game-header').getBoundingClientRect();
 return overviewFrame(p,innerWidth,innerHeight,innerHeight-dock.top,innerWidth-dock.right,header.bottom+6);
};
const clampZoom=size=>Math.max(Math.min(depthField?24:36,fitFrame(boardProjection(s,ui.view,ui.rotation,ui.tilt)).zoom),Math.min(112,size));
const savedCellSize=d?.camera?.cellSize;
const previousRelayScale=s.mapId==='elevation'&&!d?.camera?.relayScale;
const trialZoom=()=>Math.min(112,Math.max(55,Math.min(innerWidth/7.6,innerHeight/4.9)));
const cellSize=trial?trialZoom():lancerField?(innerWidth<640?72:94):depthField?(innerWidth<640?40:54):Number.isFinite(savedCellSize)?Math.max(1,Math.min(112,savedCellSize+(previousRelayScale?8:0))):canOrbitMap()?relayCellSize():innerWidth<640?48:56;
const validPoint=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<mapOf(s).width&&p.y<mapOf(s).height;
const ui={groundAim:d?.groundAim===true&&['beam','salvo'].includes(d.dockWeapon),dockWeapon:['attack','salvo','beam'].includes(d?.dockWeapon)?d.dockWeapon:null,dir:DIRS[d?.dir]?d.dir:s.units[s.selected]?.facing||'E',target:validPoint(d?.target)?d.target:null,aimLocked:!!d?.aimLocked,
 hover:null,busy:false,inspect:null,focus:{x:s.units[s.selected]?.x??2,y:s.units[s.selected]?.y??4},message:'',hiddenUnit:null,displayState:null,attackFacing:null,hitHealth:{},
 menu:validPoint(d?.menu?.cell)&&['enemy','self','action'].includes(d.menu.kind)?d.menu:null,
 weaponHover:null,allEnemyRanges:d?.allEnemyRanges===true,selectionEpoch:0,cameraEpoch:0,replayEpoch:0,replaySelection:null,lastActionAt:-Infinity,view:d?.camera?.view??(canOrbitMap()?'angled':'flat'),rotation:canOrbitMap()?snapAngle(d?.camera?.rotation):0,
 overview:!trial&&!lancerField&&!depthField&&(d?.camera?.overview??true),
 previous:d?.camera?.previous,cellSize,tilt:canOrbitMap()?clampTilt(d?.camera?.tilt):DEFAULT_TILT};
if(!ui.menu&&ui.target&&s.mode==='attack')ui.menu={kind:'enemy',cell:ui.target,stage:'choices'};
if(!ui.menu&&s.units[s.selected]&&s.mode!=='move')ui.menu={kind:'action',cell:ui.target||s.units[s.selected],stage:'aim'};
// Fullscreen the outer document so portrait rotation stays intact.
const fullButton = $('fullscreen');
const host = window.frameElement?.id === 'battle-screen' ? parent.document : document;
const root = host.documentElement;
const isFull = () => Boolean(host.fullscreenElement || host.webkitFullscreenElement);
function syncFullscreen(){
 const active = isFull();
 fullButton.title = active ? '전체화면 종료' : '전체화면';
 fullButton.setAttribute('aria-label', fullButton.title);
 fullButton.setAttribute('aria-pressed', String(active));
}
if(fullButton && (host !== document || matchMedia('(any-pointer: coarse)').matches)
   && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches){
 fullButton.hidden = false;
 syncFullscreen();
 host.addEventListener('fullscreenchange', syncFullscreen);
 host.addEventListener('webkitfullscreenchange', syncFullscreen);
 fullButton.addEventListener('click', async () => {
  try {
   if(isFull()) await (host.exitFullscreen || host.webkitExitFullscreen).call(host);
   else if(host.fullscreenEnabled && root.requestFullscreen) await root.requestFullscreen({navigationUI:'hide'});
   else if(host.webkitFullscreenEnabled && root.webkitRequestFullscreen) root.webkitRequestFullscreen();
   else notice('전체화면 미지원 · 브라우저 메뉴에서 홈 화면에 추가 후 웹 앱으로 열어주세요.');
  } catch {
   notice('전체화면 전환이 차단됐습니다. 브라우저에서 직접 열어주세요.');
  }
 });
}

let noticeTimer,hoverFrame,resizeFrame,orbiting=false,keyboardMoving=false;
const camera=createCamera({ui,state:()=>s,viewport:$('map-viewport'),clampZoom,draw,finish:()=>{
 updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);
 positionContext(s,ui);
 if(!keyboardMoving&&!camera.active)persist();
}});
function notice(text,aim=false){$('notice').dataset.aim=String(aim);$('notice').textContent=text;$('notice').style.display='block';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').style.display='none',4000);}
function persist(){if(loaded.retry||lancerField||depthField||protectedSave||orbiting||camera.active)return;const v=$('map-viewport');if(!save(battleSlot(storage,s.mapId),s,{groundAim:ui.groundAim,dockWeapon:ui.dockWeapon,dir:ui.dir,target:ui.target,aimLocked:ui.aimLocked,menu:ui.menu,allEnemyRanges:ui.allEnemyRanges,camera:{space:'padded',overview:ui.overview,previous:ui.previous,view:ui.view,rotation:ui.rotation,tilt:ui.tilt,cellSize:ui.cellSize,relayScale:s.mapId==='elevation',left:v.scrollLeft,top:v.scrollTop}}))notice('저장 공간에 접근할 수 없습니다. 새로고침 시 복원되지 않습니다.');}
const depthControls=$('depth-scale-controls');
if(depthField){
 const sliders={far:$('depth-far'),near:$('depth-near')};
 function setDepthScale(scale){
  ui.depthScale=scale;
  for(const [key,slider] of Object.entries(sliders)){
   slider.value=String(Math.round(scale[key]*100));
   $(slider.id+'-value').value=slider.value+'%';
  }
 }
 setDepthScale(DEFAULT_DEPTH_SCALE);
 let depthFrame;
 depthControls.addEventListener('input',()=>{
  setDepthScale({far:sliders.far.valueAsNumber/100,near:sliders.near.valueAsNumber/100});
  cancelAnimationFrame(depthFrame);
  depthFrame=requestAnimationFrame(draw);
 });
 $('depth-scale-reset').addEventListener('click',()=>{
  setDepthScale(DEFAULT_DEPTH_SCALE);
  draw();
 });
}
function draw(){
 if(depthField){
  depthControls.hidden=ui.view!=='angled';
  depthControls.disabled=ui.busy;
 }
 const shown=ui.displayState?{...ui.displayState,selected:ui.selectionEpoch===ui.replayEpoch?ui.replaySelection:s.selected,mode:s.mode,layout:s.layout}:s;
 $('zoom-fit').textContent=ui.overview?(ui.previous?'확대 복귀':'기체 확대'):'전체 보기';
 $('zoom-fit').setAttribute('aria-pressed',String(ui.overview));
 render(shown,ui);
 lancerView?.update(shown,ui);
}
function clearAimNotice(){
 if($('notice').dataset.aim==='true')$('notice').style.display='none';
}
function clearTarget(){clearAimNotice();ui.groundAim=false;ui.target=null;ui.aimLocked=false;ui.hover=null;ui.weaponHover=null;ui.inspect=null;ui.message='';ui.menu=null;}
function openSelf(){const u=s.units[s.selected];if(!u||u.withdraw)return;ui.menu={kind:'self',cell:{x:u.x,y:u.y},stage:'choices'};ui.hover=null;persist();draw();}
function dismissMenu(){
 ui.menu=null;ui.inspect=null;ui.hover=null;ui.weaponHover=null;ui.target=null;ui.aimLocked=false;
 if(!['shield','jump'].includes(s.mode))s.mode='move';
 persist();draw();
}
function discardTrial(){
 if(!s.pendingMove)return;
 const log=s.log;s=undoMove(s,s.pendingMove.id).state;s.log=log;ui.draftMotion=null;
}
function select(id){
 const u=s.units[id];if(!u||u.hp<=0)return;
 // Selection and inspection remain available during effects, but never submit an action.
 if(u.team==='enemy'&&canControl(s,s.units[s.selected])){ui.inspect=id;draw();return;}
 if(s.pendingMove&&s.pendingMove.id!==id)discardTrial();
 ui.dockWeapon=null;ui.selectionEpoch++;s.selected=id;s.mode='move';clearTarget();ui.dir=u.facing||(u.team==='enemy'?'W':'E');ui.focus={x:u.x,y:u.y};persist();draw();if(!ui.overview)focusIfOutside(id);
}
async function present(result,before,speed=1){
 if(result.state===s)return false;
 camera.settle();
 ui.draftMotion=null;ui.dockWeapon=null;
 const replaySelection=s.selected,epoch=ui.selectionEpoch,cameraEpoch=ui.cameraEpoch,automatic=automaticSelection(before,result.state);
 s=result.state;
 if(automatic){
  s.selected=automatic;s.mode='move';
  const {x,y}=s.units[automatic];ui.focus={x,y};
 }
 ui.replaySelection=replaySelection;ui.replayEpoch=epoch;ui.busy=true;persist();
 try{
  const frames=result.frames||[{before,state:s,events:result.events}];
  for(const frame of frames){
   ui.hitHealth={};
   ui.displayState=frame.before;
   for(const event of frame.events){
    const attacker=frame.before.units[event.id];
    const attack=['salvo','beam','shot','melee','bash'].includes(event.kind);
    const dx=event.kind==='beam'?DIRS[event.dir][0]:attack?event.to.x-event.from.x:0;
    const direction=attack?(dx?spriteSide(attacker,dx):restingSpriteSide(attacker,Object.values(frame.before.units))):null;
    ui.attackFacing=direction?{id:event.id,direction}:null;
    lancerView?.begin(event,frame.before,speed);
    ui.animLabel=['melee','bash'].includes(event.kind)&&packaged(attacker)?attackName(attacker):LABELS[event.kind];ui.hiddenUnit=['move','jump'].includes(event.kind)?event.id:null;draw();
    await playEffect(event,frame.before,{speed,settings:battleImpact(),recoil:combatStyle.value!=='simple',lancerView,onCollapse:collapseTowers,projection:boardProjection(frame.before,ui.view,ui.rotation,ui.tilt),onHealth:(id,after)=>{ui.hitHealth[id]=after;}});
   }
   lancerView?.end();
   ui.hiddenUnit=null;ui.attackFacing=null;ui.displayState=frame.state;draw();
  }
 }finally{ui.hitHealth={};ui.hiddenUnit=null;ui.attackFacing=null;ui.displayState=null;ui.replaySelection=null;ui.busy=false;draw();
  if(automatic&&!ui.overview&&ui.selectionEpoch===epoch&&ui.cameraEpoch===cameraEpoch)focusNext(s.selected);
 }
 if(!s.outcome&&s.phase==='player'&&s.turn===before.turn&&readyUnits(before).length&&!readyUnits(s).length)offerTurnEnd(s);
 return true;
}
function showTrial(result){
 const id=s.selected,projection=boardProjection(s,ui.view,ui.rotation,ui.tilt);
 const hull=ui.draftMotion?.id===id&&$('board').querySelector('[data-unit="'+id+'"] > .unit-motion');
 const from=hull?new DOMPoint().matrixTransform(hull.getScreenCTM()).matrixTransform($('board').getScreenCTM().inverse()):projection.point(s.units[id]);
 const start=projection.point(s.units[id]),to=projection.point(result.state.units[id]);
 ui.draftMotion=from.x!==to.x||from.y!==to.y?trialMotion(s,id,result,{dx:from.x-start.x,dy:from.y-start.y},projection):null;
 ui.arrivalAt=performance.now()+Math.max(240,matchMedia('(prefers-reduced-motion: reduce)').matches?0:ui.draftMotion?.duration??0)+70;
 const log=s.log;s=result.state;s.log=log;
 persist();draw();
}
function moveTo(plan){
 const result=executeTrial(s,s.selected,plan.steps);
 if(result.state===s){ui.message='출발점 기준 이동 범위 밖이거나 길이 막혔습니다.';draw();return;}
 if(ui.dockWeapon==='attack')ui.dockWeapon=null;
 clearTarget();result.state.mode='move';showTrial(result);
}
async function aimAt(x,y,enemy){
 clearAimNotice();
 const u=s.units[s.selected],mode=ui.dockWeapon??'attack';
 const cell={x,y};
 const dir=dockBeamDirection(s,ui,cell);
 let travel=null;
 if(mode==='attack'&&enemy&&!shot(s,u.id,enemy.id)){
  const plan=approachPlan(s,u.id,enemy.id,'direct');
  if(plan?.needsMove)travel=executeTrial(s,u.id,plan.steps);
 }
 const projected=travel?.state??s;
 const ready=canFireAt(projected,u.id,mode,cell);
 const inRange=mode==='beam'?dir:mode==='salvo'?missilePlan(s,u.id,cell):ready;
 if(!inRange){
  ui.target=null;ui.aimLocked=false;persist();draw();notice('공격 범위 밖입니다.',true);return;
 }
 if(ui.aimLocked&&ui.target?.x===x&&ui.target?.y===y&&!travel){
  if(!ready){notice('범위 안에 적이나 건물이 없습니다.',true);return;}
  s.mode=mode;await commit({repeat:true});return;
 }
 s.mode='move';ui.dockWeapon=mode;ui.hover=null;ui.inspect=null;ui.weaponHover=null;ui.menu=null;
 ui.target=cell;ui.aimLocked=true;if(dir)ui.dir=dir;
 if(travel)showTrial(travel);
 else{persist();draw();}
}
// When two elevated floors overlap, an edge tap may be intended for the
// lower tile. Only the unambiguous footprint can spend the unit's action.
function ambiguousWait(pointer){
 if(!pointer||ui.view!=='angled')return false;
 const {clientX:x,clientY:y}=pointer;
 const floors=document.elementsFromPoint(x,y).filter(el=>el.matches('#board .cell [data-surface]'));
 if(floors.length<2)return false;
 const point=new DOMPoint(x,y).matrixTransform(floors[0].getScreenCTM().inverse());
 return Math.max(Math.abs(point.x-40),Math.abs(point.y-40))>24;
}
async function cell(x,y,pointer=null){
 if(ui.busy){const t=at(ui.displayState||s,x,y);if(t?.team==='ally'&&s.units[t.id]?.hp>0)select(t.id);return;}
 if(s.outcome)return;
 const u=s.units[s.selected],t=at(s,x,y);ui.focus={x,y};
 if(t?.team==='ally'&&t.id!==s.selected){select(t.id);return;}
 if(!$('context-menu').hidden){
  dismissMenu();return;
 }
 if(u?.withdraw&&canControl(s,u)){
  if(t?.id===u.id){setMode('wait',false);await commit();return;}
  if(t)return;
  const result=apply(s,{id:u.id,type:'withdraw',x,y});
  if(result.state!==s){clearTarget();await present(result,s);}
  return;
 }
 if(t?.id===s.selected&&t.team==='ally'){
  if(s.pendingMove?.id===t.id&&s.mode==='move'){
   if(ui.aimLocked||ui.groundAim){ui.dockWeapon=null;clearTarget();persist();draw();return;}
   if(performance.now()<(ui.arrivalAt??0)||pointer?.repeat||pointer?.inFlight||ambiguousWait(pointer))return;
   setMode('wait',false);await commit();return;
  }
  s.mode='move';clearTarget();openSelf();return;
 }
 if(canControl(s,u)&&!u.acted){
  if(t?.team==='enemy'){
   await aimAt(x,y,t);return;
  }
  if(!t&&(buildingAt(s,x,y)||ui.groundAim||ui.dockWeapon==='salvo'&&terrain(x,y,s)==='tank')){await aimAt(x,y);return;}
  if(!t||t.id===u.id){
   const {walk,jump}=trialOptions(s,u.id),same=p=>p.x===x&&p.y===y;
   const plan=(s.mode==='jump'?null:walk.find(same))??jump.find(same);
   if(plan)await moveTo(plan);
   else {ui.message='이동할 수 없는 칸입니다. 선택한 기체는 유지됩니다.';draw();}return;
  }
 }
 if(t)select(t.id);
}
function setMode(mode,context=true){
 const u=s.units[s.selected];if(ui.busy||!canControl(s,u)||u.acted)return;
 if(u.withdraw&&mode!=='wait')return;
 if(mode==='jump'&&u.travel==='jump'&&!s.pendingMove?.jump){notice('이번 턴 도약을 이미 사용했습니다.');return;}
 const anchor=ui.menu?.cell||{x:u.x,y:u.y};
 const keep=mode==='attack'&&s.mode==='attack';
 s.mode=mode;if(!keep)ui.target=null;ui.inspect=null;ui.aimLocked=false;ui.hover=null;ui.weaponHover=null;ui.message='';
 if(context){
  const enemy=!!ui.target&&mode==='attack';
  ui.menu={kind:enemy?'enemy':'action',cell:anchor,stage:enemy?'confirm':'aim'};
 }
 persist();draw();
}
async function cancel(){
 if(ui.busy)return;
 ui.weaponHover=null;
 if(ui.aimLocked||ui.dockWeapon){
  const ground=ui.groundAim&&ui.aimLocked;
  if(!ground)ui.dockWeapon=null;
  s.mode='move';clearTarget();ui.groundAim=ground;persist();draw();return;
 }
 if(s.pendingMove?.id===s.selected){
  if(ui.menu||s.mode!=='move'||ui.dockWeapon){ui.dockWeapon=null;s.mode='move';clearTarget();persist();draw();return;}
  discardTrial();clearTarget();persist();draw();return;
 }

 if(ui.inspect){ui.inspect=null;persist();draw();return;}
 if(ui.menu){
  if(ui.menu.kind==='enemy'&&ui.menu.stage==='confirm')ui.menu.stage='choices';
  else if(ui.menu.kind==='action'){s.mode='move';ui.target=null;ui.aimLocked=false;openSelf();return;}
  else ui.menu=null;
  ui.hover=null;persist();draw();return;
 }
 const level=cancelLevel(s,ui);
 if(level==='inspect')ui.inspect=null;
 else if(level==='target'){ui.target=null;ui.aimLocked=false;ui.hover=null;}
 else if(level==='mode'){s.mode='move';ui.hover=null;}
 else if(level==='move'){discardTrial();clearTarget();persist();draw();return;}
 else if(level==='selection'){s.selected=null;clearTarget();}
 ui.message='';persist();draw();
}
function arm(mode){
 const u=s.units[s.selected];
 if(ui.busy||!canControl(s,u)||u.acted)return;
 const ground=['salvo','beam'].includes(mode)&&!(ui.dockWeapon===mode&&ui.groundAim);
 ui.dockWeapon=ground?mode:null;s.mode='move';clearTarget();ui.groundAim=ground;persist();draw();
}
async function fireWeapon(mode){
 if(ui.busy)return;
 if(['attack','beam','salvo'].includes(mode)){arm(mode);return;}
 ui.dockWeapon=null;
 if(mode==='shield'){setMode(mode,false);await commit();return;}
 setMode(mode,true);
}
async function commit({confirmedFriendly=false,repeat=false}={}){
 if(ui.busy)return;const u=s.units[s.selected];if(!canControl(s,u)||u.acted)return;
 if(['attack','beam','salvo'].includes(s.mode)&&!repeat&&!(confirmedFriendly&&ui.menu?.stage==='warning'))return;
 if(['attack','beam','salvo'].includes(s.mode)&&!canFireAt(s,u.id,s.mode,ui.target))return;
 const cmd={id:u.id,type:s.mode,dir:ui.dir};
 if(s.mode==='salvo')Object.assign(cmd,ui.target);
 if(s.mode==='move')return;
 if(s.mode==='beam'&&!ui.aimLocked)return;
 if(s.mode==='jump'){
  const jump=ui.target&&trialOptions(s,u.id).jump.find(p=>p.x===ui.target.x&&p.y===ui.target.y);
  if(jump)await moveTo(jump);
  return;
 }
 if(s.mode==='attack'){if(!ui.target)return;const t=at(s,ui.target.x,ui.target.y);if(t)cmd.target=t.id;else Object.assign(cmd,ui.target);}
 if(['beam','salvo'].includes(s.mode)&&!confirmedFriendly){
  const plan=s.mode==='beam'?traceBeam(s,u.id,ui.dir):missilePlan(s,u.id,cmd);
  if(plan.hits.some(h=>h.damage&&s.units[h.id].team==='ally')){ui.weaponHover=null;ui.menu={kind:'action',cell:ui.menu?.cell||{x:u.x,y:u.y},stage:'warning',pointer:ui.menu?.pointer,cursorMenu:ui.menu?.kind==='enemy'||ui.menu?.cursorMenu};persist();draw();return;}
 }
 const before=s,result=apply(s,cmd);if(result.state===s){notice('지금은 실행할 수 없는 행동입니다.');return;}
 ui.lastActionAt=performance.now();clearTarget();result.state.mode='move';await present(result,before);
}
async function endTurn(){
 if(ui.busy||s.outcome)return;clearTarget();s.mode='move';
 if(s.pendingMove)discardTrial();
 const before=s;await present(enemyTurn(s),before,Number(enemySpeed.value)||1);
}
function offerTurnEnd(finished){
 if(s!==finished||ui.busy||s.outcome||readyUnits(s).length)return;
 const other=document.querySelector('dialog[open]');
 if(other){other.addEventListener('close',()=>offerTurnEnd(finished),{once:true});return;}
 $('turn-dialog').dataset.complete='true';
 $('turn-warning').textContent='모든 아군이 행동했습니다. 턴을 종료하시겠습니까?';
 $('cancel-turn').textContent='전장 확인';
 $('confirm-turn').textContent='턴 종료';
 $('turn-dialog').showModal();
 $('confirm-turn').focus({preventScroll:true});
}
$('turn-dialog').addEventListener('click',e=>{
 if(e.target!==$('turn-dialog'))return;
 const r=e.target.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
});
$('turn-dialog').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.repeat)e.preventDefault();
});
function askEndTurn(){
 if(ui.busy||s.outcome)return;
 $('turn-dialog').dataset.complete='false';
 $('cancel-turn').textContent='계속 지휘';
 $('confirm-turn').textContent='턴 종료 확정';
 const remaining=readyUnits(s).length;
 if(remaining||s.pendingMove){$('turn-warning').textContent=`아직 행동 가능한 기체 ${remaining}기${s.pendingMove?' · 확정하지 않은 이동은 취소됩니다.':''}`;$('turn-dialog').showModal();}
 else endTurn();
}
function applyOverview(){
 const v=$('map-viewport'),frame=fitFrame(boardProjection(s,ui.view,ui.rotation,ui.tilt));
 ui.cellSize=frame.zoom;draw();
 v.scrollLeft=frame.left;v.scrollTop=frame.top;
 updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);
}
function exitOverview(){
 ui.overview=false;ui.previous=null;
 $('zoom-fit').textContent='전체 보기';$('zoom-fit').setAttribute('aria-pressed','false');
}
function centerRelay(){
 if(trial)return centerTrial();
 const v=$('map-viewport'),projection=boardProjection(s,ui.view,ui.rotation,ui.tilt),scale=ui.cellSize/80;
 const p=projection.point(s.units[s.selected]??s.objective);
 v.scrollLeft=scale*(projection.width*scale<=v.clientWidth?projection.width/2:p.x);
 v.scrollTop=scale*(projection.height*scale<=v.clientHeight?projection.height/2:p.y);
}
function centerTrial(){
 const v=$('map-viewport'),p=boardProjection(s,ui.view,ui.rotation,ui.tilt);
 const a=p.point(s.units.trial),b=p.point(s.units[loaded.target]);
 const party=Object.values(s.units).filter(u=>u.team==='ally').map(u=>p.point(u)).concat(b);
 const k=ui.cellSize/80;
 // Centre the whole party when it fits, keep the combatants in frame when zoomed.
 const center=(axis,limit)=>{
  const values=party.map(q=>q[axis]),lo=Math.min(...values),hi=Math.max(...values);
  return (hi-lo+96)*k<=limit?(lo+hi)/2:(a[axis]+b[axis])/2;
 };
 v.scrollLeft=center('x',v.clientWidth)*k;
 v.scrollTop=(center('y',v.clientHeight-120)-24)*k;
}
function currentBattle(){
 if(loaded.retry)return loaded.retry;
 if(lancerField)return lancerInitial;
 if(depthField)return depthInitial;
 if(redField)return redCompanyBattle;
 if(s.scenario==='flank')return flankDrill;
 if(s.mapId==='factory')return factoryOperation;
 return s.mapId==='wide'?wideInitial:elevationInitial;
}
function reset(factory=elevationInitial){
 if(ui.busy||!confirm('현재 전투를 끝내고 새 전투를 시작할까요?'))return;
 camera.settle();ui.dockWeapon=null;ui.draftMotion=null;ui.arrivalAt=0;s=prepareOrders(factory());
 if(!loaded.retry&&!depthField&&!lancerField&&!redField){
  const battleUrl=s.mapId==='factory'?'./':'?field=resume';
  history.replaceState(null,'',battleUrl);
  if(window.frameElement?.id==='battle-screen')parent.history.replaceState(null,'',battleUrl);
  showResume(s);
 }
 ui.rotation=0;ui.tilt=DEFAULT_TILT;$('game-menu').close();
 if(canOrbitMap()){ui.view='angled';ui.cellSize=trial?trialZoom():relayCellSize();}
 ui.previous=null;ui.overview=!trial&&!lancerField&&!depthField;protectedSave=false;clearTimeout(noticeTimer);$('notice').style.display='none';clearTarget();
 const u=s.units[s.selected];ui.dir=u.facing;ui.focus={x:u.x,y:u.y};draw();
 if(ui.overview)applyOverview();else if(canOrbitMap())centerRelay();else focusIfOutside(s.selected);
 persist();
}

function changeView(view){
 if(ui.busy||view===ui.view)return;
 camera.settle();
 const v=$('map-viewport'),prior=boardProjection(s,ui.view,ui.rotation,ui.tilt),m=mapOf(s);
 const anchor=prior.inverse(v.scrollLeft*80/ui.cellSize,v.scrollTop*80/ui.cellSize);
 const clamp=(n,max)=>Math.max(0,Math.min(max,n));
 const next=boardProjection(s,view,ui.rotation,ui.tilt).ground(clamp(anchor.x,m.width*80),clamp(anchor.y,m.height*80));
 cancelAnimationFrame(hoverFrame);ui.cameraEpoch++;ui.view=view;ui.hover=null;ui.weaponHover=null;
 if(ui.menu)delete ui.menu.pointer;
 if(ui.overview){applyOverview();persist();return;}
 draw();v.scrollLeft=next.x*ui.cellSize/80;v.scrollTop=next.y*ui.cellSize/80;
 updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);positionContext(s,ui);persist();
}

function orbitAnchorAt(event){
 const projection=boardProjection(s,ui.view,ui.rotation,ui.tilt);
 const b=$('board').getBoundingClientRect(),v=$('map-viewport').getBoundingClientRect();
 const x=(event.clientX-b.left)*projection.width/b.width,y=(event.clientY-b.top)*projection.height/b.height;
 const wall=event.target.closest('[data-orbit-wall]'),wallCell=wall?.closest('.cell');
 const cell=wallCell?{x:Number(wallCell.dataset.x),y:Number(wallCell.dataset.y)}:boardPoint(event);
 let lift=cell?projection.lift(cell.x,cell.y):0;
 if(wall&&cell){
  const [ax,ay,bx,by,drop]=wall.dataset.orbitWall.split(',').map(Number);
  const a=projection.ground(ax,ay),b=projection.ground(bx,by);
  if(Math.abs(b.x-a.x)>.01){
   const t=Math.max(0,Math.min(1,(x-a.x)/(b.x-a.x)));
   lift=Math.max(lift-drop,Math.min(lift,a.y+(b.y-a.y)*t-y));
  }
 }
 return {...projection.inverse(x,y+lift),z:lift/projection.verticalScale,screenX:event.clientX-v.left,screenY:event.clientY-v.top};
}

function moveCamera(options){
 if(ui.busy)return;
 cancelAnimationFrame(hoverFrame);
 ui.cameraEpoch++;ui.hover=null;ui.weaponHover=null;
 if(ui.menu)delete ui.menu.pointer;
 if(options.zoom!==undefined)exitOverview();
 if(ui.overview)options.framing=fitFrame;
 camera.move(options);
}
function rotateBoard(turn){
 if(ui.view==='angled'&&canOrbitMap())moveCamera({turn});
}

document.addEventListener('click',async e=>{
 if(e.detail>1&&ui.menu?.stage==='warning')return;
 if(e.target.closest('#lancer-toggle button')&&!ui.busy){lancerView?.setStyle(e.target.closest('button').dataset.look);draw();return;}
 const toggle=$('field-toggle');
 if(e.target.closest('#field-toggle')){
  toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
  return;
 }
 if(toggle&&!e.target.closest('#field-options'))toggle.setAttribute('aria-expanded','false');
 if(e.target.closest('#show-objective')){$('objective-dialog').showModal();return;}
 if(e.target.id==='objective-dialog'){$('objective-dialog').close();return;}
 const badge=e.target.closest('[data-role-unit]');
 if(badge||e.target.closest('#squad .selected')){
  const u=s.units[badge?.dataset.roleUnit??s.selected];
  if(u&&!ui.busy&&!orbiting&&!camera.active)showTraits($('regulus-info'),s,u,portrait);
  return;
 }
 if(e.target.id==='regulus-info'||e.target.closest('#close-regulus')){$('regulus-info').close();return;}
 if(e.target.closest('#open-game-menu')){
   // 미공개 시나리오는 로컬 제작 서버에만 있다.
   const atlas=$('story-atlas-link');
   if(atlas)atlas.hidden=!['127.0.0.1','localhost','[::1]'].includes(location.hostname);
   $('game-menu').showModal();return;
 }
 if(e.target.closest('#close-game-menu')){$('game-menu').close();return;}
 if(e.target.closest('#help')){$('game-menu').close();$('help-dialog').showModal();return;}
 if(e.target.closest('#enemy-ranges')){ui.allEnemyRanges=!ui.allEnemyRanges;ui.hover=null;persist();draw();return;}
 const eventPath=e.composedPath();
 const viewButton=e.target.closest('[data-board-view]');
 if(viewButton){changeView(viewButton.dataset.boardView);return;}
 const turnButton=e.target.closest('[data-board-turn]');
 if(turnButton){rotateBoard(Number(turnButton.dataset.boardTurn)/2);return;}
 if(e.target.closest('#reset-board-angle')){moveCamera({reset:true});return;}
 if(!$('context-menu').hidden&&!eventPath.some(node=>['board','context-menu'].includes(node.id)))dismissMenu();
 const b=e.target.closest('button');
 if(!b){
  const inside=e.composedPath().some(node=>['board','context-menu','command'].includes(node.id));
  if(ui.menu&&!inside)dismissMenu();return;
 }
 if(b.disabled)return;
 if(b.id==='close-help'){$('help-dialog').close();return;}
 if(['zoom-in','zoom-out','zoom-fit'].includes(b.id)){zoom(b.id);return;}
 if(b.id==='cancel-turn'){$('turn-dialog').close();return;}
 if(b.id==='confirm-turn'){$('turn-dialog').close();await endTurn();return;}
 if(b.id==='restart'){reset(wideInitial);return;}
 if(b.id==='red-company-restart'||b.hasAttribute('data-new')){reset(currentBattle());return;}
 if(b.id==='flank-drill'){reset(flankDrill);return;}
 if(b.id==='factory-stage'){reset(factoryOperation);return;}
 if(b.id==='elevation-stage'){reset(elevationInitial);return;}
 if(b.dataset.select){select(b.dataset.select);return;}
 if(b.id==='inspect-target'){const t=ui.target&&at(s,ui.target.x,ui.target.y);ui.inspect=t?.id;draw();return;}
 if(b.id==='close-inspect'){ui.inspect=null;draw();return;}
 if(ui.busy)return;
 if(b.id==='unit-actions'){openSelf();return;}
 if(b.hasAttribute('data-context-close')){ui.menu=null;ui.inspect=null;persist();draw();return;}
 if(b.hasAttribute('data-context-back')){await cancel();return;}
 if(b.hasAttribute('data-context-next')){cycle(1);return;}
 if(b.hasAttribute('data-context-end')){askEndTurn();return;}
 if(b.hasAttribute('data-context-info-close')){ui.inspect=null;draw();return;}
 if(b.hasAttribute('data-context-info')){ui.inspect=ui.target&&at(s,ui.target.x,ui.target.y)?.id;draw();return;}
 if(b.hasAttribute('data-context-move')){clearTarget();s.mode='move';persist();draw();return;}
 if(b.hasAttribute('data-context-undo')){discardTrial();clearTarget();s.mode='move';persist();draw();return;}
 if(b.hasAttribute('data-context-wait')){
  if(e.detail>1||performance.now()-ui.lastActionAt<240)return;
  setMode('wait',false);await commit();return;
 }
 if(b.dataset.dockWeapon){
  arm(b.dataset.dockWeapon);return;
 }
 if(b.dataset.contextMode){await fireWeapon(b.dataset.contextMode);return;}
 if(b.dataset.contextDir){ui.dir=b.dataset.contextDir;ui.aimLocked=true;ui.hover=null;persist();draw();return;}
 if(b.hasAttribute('data-context-execute')){if(['beam','salvo'].includes(s.mode)&&ui.menu?.stage==='warning'&&e.detail>1)return;await commit({confirmedFriendly:['beam','salvo'].includes(s.mode)&&ui.menu?.stage==='warning'});return;}
 if(b.dataset.mode){fireWeapon(b.dataset.mode);return;}
 if(b.id==='auto-approach'){s.autoApproach=s.autoApproach===false;persist();draw();return;}
 if(b.id==='cancel'){await cancel();return;}
 if(b.id==='undo-move'){ui.dockWeapon=null;discardTrial();clearTarget();s.mode='move';persist();draw();return;}
 if(b.id==='execute'){await commit();return;}
 if(b.id==='end-turn')askEndTurn();
});
for(const event of ['pointerdown','wheel','keydown','resize']){
 window.addEventListener(event,()=>{
  stopFocus();
  if(event!=='keydown'||!ui.busy)ui.cameraEpoch++;
 },{capture:true,passive:true});
}
const board=$('board');
const boardPoint=e=>{
 if(ui.view==='angled'){
  const unit=e.target?.closest?.('#board [data-board-unit]');
  if(unit)return {x:Number(unit.dataset.boardX),y:Number(unit.dataset.boardY)};
  const belowWall=e.target?.closest?.('[data-orbit-wall]')&&document.elementsFromPoint(e.clientX,e.clientY)
   .find(node=>node.matches('#board .cell [data-surface]'));
  const tile=(belowWall||e.target)?.closest?.('#board .cell');
  return tile?{x:Number(tile.dataset.x),y:Number(tile.dataset.y)}:null;
 }
 const r=board.getBoundingClientRect(),m=mapOf(s);
 return {x:Math.floor((e.clientX-r.left)/r.width*m.width),y:Math.floor((e.clientY-r.top)/r.height*m.height)};
};
let press=null;
board.addEventListener('pointerdown',e=>{
 cancelAnimationFrame(hoverFrame);ui.pointerHeld=true;
 press=e.button===0?{point:boardPoint(e),epoch:ui.cameraEpoch,inFlight:performance.now()<ui.arrivalAt,
  blocked:ui.busy||orbiting||camera.active}:null;
});
document.addEventListener('pointerup',()=>{ui.pointerHeld=false;});
document.addEventListener('pointercancel',()=>{ui.pointerHeld=false;});
board.addEventListener('click',e=>{
 const down=press;press=null;
 if(e.target.closest("[data-role-unit]"))return;
 if(orbiting||camera.active||e.detail>1&&(ui.menu?.stage==='warning'||performance.now()-ui.lastActionAt<600))return;
 const p=boardPoint(e),r=board.getBoundingClientRect();
 if(!validPoint(p))return;
 if(e.detail&&(!down||down.epoch!==ui.cameraEpoch||down.point?.x!==p.x||down.point?.y!==p.y||down.blocked&&!ui.busy))return;
 cell(p.x,p.y,e.detail?{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height,
  clientX:e.clientX,clientY:e.clientY,repeat:e.detail>1,inFlight:down.inFlight}:null);
});
board.addEventListener('contextmenu',e=>{e.preventDefault();cancel();});
$('context-menu').addEventListener('contextmenu',e=>{e.preventDefault();cancel();});
const popup=$('context-menu');
const hoverWeapon=target=>{const b=target?.closest?.('[data-context-mode]');return b&&!b.disabled&&['attack','beam','salvo'].includes(b.dataset.contextMode)?b.dataset.contextMode:null;};
function weaponPreview(mode){if(ui.busy||ui.pointerHeld||ui.menuRendering||mode===ui.weaponHover)return;ui.weaponHover=mode;draw();}
popup.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')weaponPreview(hoverWeapon(e.target));});
popup.addEventListener('pointerout',e=>{if(e.pointerType!=='touch')weaponPreview(hoverWeapon(e.relatedTarget));});
popup.addEventListener('focusin',e=>weaponPreview(hoverWeapon(e.target)));
popup.addEventListener('focusout',e=>weaponPreview(hoverWeapon(e.relatedTarget)));
popup.addEventListener('pointerdown',()=>{ui.pointerHeld=true;});
board.addEventListener('pointermove',e=>{
 if(ui.busy||orbiting||camera.active||ui.pointerHeld||e.pointerType==='touch')return;
 const p=boardPoint(e);
 if(!validPoint(p)){if(ui.hover){cancelAnimationFrame(hoverFrame);ui.hover=null;draw();}return;}
 if(ui.hover?.x===p.x&&ui.hover?.y===p.y)return;
 cancelAnimationFrame(hoverFrame);hoverFrame=requestAnimationFrame(()=>{ui.hover=p;draw();});
});
board.addEventListener('pointerleave',()=>{cancelAnimationFrame(hoverFrame);ui.hover=null;if(!ui.busy&&!ui.pointerHeld)draw();});
board.addEventListener('keydown',e=>{
 const badge=e.target.closest('[data-role-unit]');
 if(badge){
  if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(!ui.busy&&!e.repeat)showTraits($('regulus-info'),s,s.units[badge.dataset.roleUnit],portrait);}
  return;
 }
 const dirs={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};
 if(dirs[e.key]){e.preventDefault();const [dx,dy]=dirs[e.key],m=mapOf(s);ui.focus={x:Math.max(0,Math.min(m.width-1,ui.focus.x+dx)),y:Math.max(0,Math.min(m.height-1,ui.focus.y+dy))};ui.hover=ui.focus;draw();const node=document.querySelector(`[data-x="${ui.focus.x}"][data-y="${ui.focus.y}"]`);node?.focus({preventScroll:true});focusNodeIfOutside(node,'nearest');}
 if((e.key==='Enter'||e.key===' ')&&!e.ctrlKey){e.preventDefault();if(e.repeat)return;cell(ui.focus.x,ui.focus.y);}
 if(e.key==='Tab'){e.preventDefault();cycle(e.shiftKey?-1:1);}
});
function cycle(delta){const units=readyUnits(s);if(!units.length)return;let index=units.findIndex(u=>u.id===s.selected);select(units[(index+delta+units.length)%units.length].id);}
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return;
 if(e.repeat&&['Enter','1','2'].includes(e.key))return;
 if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)&&!e.ctrlKey&&!e.altKey&&!e.metaKey)exitOverview();
 if(e.key==='Escape'&&$('field-toggle').getAttribute('aria-expanded')==='true'){$('field-toggle').setAttribute('aria-expanded','false');return;}
 if(e.key.toLowerCase()==='m'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();$('minimap').focus({preventScroll:true});$('minimap').scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return;}
 if(e.key==='Escape'){e.preventDefault();cancel();}
 if(e.key==='1')arm('attack');
 if(e.key==='2'){const u=s.units[s.selected];if(u){if(u.type==='shield')fireWeapon('shield');else if(CLASSES[u.type].skill)fireWeapon({scout:'jump',cannon:'beam',tempest:'salvo'}[u.type]);}}
 if(e.key==='Enter'&&e.ctrlKey){e.preventDefault();if(ui.weaponHover&&ui.menu?.kind==='enemy')fireWeapon(ui.weaponHover);else commit({confirmedFriendly:['beam','salvo'].includes(s.mode)&&ui.menu?.stage==='warning'});}
});
const selected=s.units[s.selected];
if(s.pendingMove)notice("임시 이동 복원 · 이동 취소로 출발점 복귀");
if(!selected||selected.team!=='ally'||selected.hp<=0||selected.acted){const next=nextReady(s,s.selected);if(next){ui.dockWeapon=null;s.selected=next;s.mode='move';clearTarget();}}
draw();
{
 const v=$('map-viewport'),m=mapOf(s),old=d?.camera,padded=old?.space==='padded';
 const ratio=savedCellSize>0?ui.cellSize/savedCellSize:1;
 v.scrollLeft=(Number.isFinite(old?.left)?old.left*ratio:0)+(padded?0:v.clientWidth/2-Math.max(0,(v.clientWidth-m.width*ui.cellSize)/2));
 v.scrollTop=(Number.isFinite(old?.top)?old.top*ratio:0)+(padded?0:v.clientHeight/2);
 if(ui.overview){
  if(old&&old.overview===undefined)ui.previous={zoom:ui.cellSize,left:v.scrollLeft,top:v.scrollTop,view:ui.view,rotation:ui.rotation,tilt:ui.tilt};
  applyOverview();
 }else if(!old&&canOrbitMap())centerRelay();
}
if(trial){
 const demo=document.createElement('button');
 demo.id='trial-demo';
 demo.textContent='이동 · '+attackName(s.units.trial);
 demo.title='편대를 다시 배치하고 이동과 공격을 시연합니다';
 $('field-toggle').after(demo);
 document.body.classList.add('field-trial');
 demo.addEventListener('click',async()=>{
  if(ui.busy||demo.disabled)return;
  camera.settle();
  if(s.revision&&Number(demo.dataset.replay)!==s.revision&&!confirm('시연 배치로 돌아갈까요?'))return;
  s=prepareOrders(loaded.retry());s.layout='dock';
  clearTarget();ui.draftMotion=null;ui.dockWeapon=null;ui.focus={...s.units.trial};
  ui.dir=s.units.trial.facing;
  if(!ui.overview)centerTrial();
  draw();
  if(demo.dataset.replay){
   delete demo.dataset.replay;demo.textContent='이동 · '+attackName(s.units.trial);return;
  }
  demo.disabled=true;
  try{
   const enemy=s.units[loaded.target];
   const path=trialOptions(s,'trial').walk.find(p=>p.x===loaded.destination.x&&p.y===loaded.destination.y);
   if(!path)return;
   moveTo(path);
   const moving=s;
   await new Promise(resolve=>setTimeout(resolve,Math.max(0,ui.arrivalAt-performance.now())));
   if(s!==moving||s.selected!=='trial'||ui.busy||ui.menu||ui.aimLocked||ui.dockWeapon||document.querySelector('dialog[open]'))return;
   await aimAt(enemy.x,enemy.y,enemy);
   const aimed=s,lock=ui.target;
   await new Promise(resolve=>setTimeout(resolve,370));
   if(s!==aimed||s.selected!=='trial'||!ui.aimLocked||ui.target!==lock||ui.busy||document.querySelector('dialog[open]'))return;
   await aimAt(enemy.x,enemy.y,enemy);
   if(s.units.trial.acted){demo.dataset.replay=String(s.revision);demo.textContent='다시 배치';}
  }finally{demo.disabled=false;}
 });
}
if(loaded.warning)notice(loaded.warning);else{persist();if(loaded.note)notice(loaded.note);}
updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);
if(!ui.overview&&!d?.camera)requestAnimationFrame(()=>focusIfOutside(s.selected));
window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{camera.settle();if(ui.overview)applyOverview();else draw();});});
window.addEventListener('scroll',()=>{positionContext(s,ui);updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);},{passive:true,capture:true});
$('map-viewport').addEventListener('scroll',()=>{lancerView?.refreshVisible();if(ui.aimLocked)fitForecasts();positionContext(s,ui);updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);if(!keyboardMoving)persist();},{passive:true});
function zoom(action){
 if(action!=='zoom-fit')return moveCamera({zoom:camera.zoom+(action==='zoom-in'?8:-8)});
 if(ui.busy)return;
 camera.settle();stopFocus();
 const v=$('map-viewport'),{view,rotation,tilt}=ui;
 if(!ui.overview){
  ui.previous={zoom:ui.cellSize,left:v.scrollLeft,top:v.scrollTop,view,rotation,tilt};
  ui.overview=true;
  moveCamera({framing:fitFrame});return;
 }
 const previous=ui.previous;
 const same=previous?.view===view&&previous.rotation===rotation&&previous.tilt===tilt;
 const zoom=clampZoom(Number.isFinite(previous?.zoom)?previous.zoom:Math.max(relayCellSize(),ui.cellSize*1.32));
 exitOverview();
 moveCamera({framing:p=>{
  const u=s.units[s.selected],point=p.point(u?.hp>0?u:s.objective);
  return {zoom,left:same&&Number.isFinite(previous.left)?previous.left:point.x*zoom/80,
   top:same&&Number.isFinite(previous.top)?previous.top:point.y*zoom/80};
 }});
}
let dragTurn,twistTurn;
function gestureZoom(factor,center,turn=0){
 if(ui.busy||orbiting)return;
 const target=document.elementFromPoint(center.x,center.y)||board;
 const anchor=orbitAnchorAt({target,clientX:center.x,clientY:center.y});
 if(turn&&factor===1)moveCamera({turn,anchor});
 else moveCamera({zoom:camera.zoom*factor,turn,anchor});
}
installMapGestures({viewport:$('map-viewport'),canPan:event=>{const p=boardPoint(event);return !validPoint(p)||!at(ui.displayState||s,p.x,p.y);},
 onStart:()=>{twistTurn=turnAccumulator();cancelAnimationFrame(hoverFrame);ui.pointerHeld=true;ui.hover=null;draw();},
 onTwist:(turn,factor,center)=>{
  const step=ui.view==='angled'&&canOrbitMap()?twistTurn(turn):0;
  if(step||Math.abs(factor-1)>.00001)gestureZoom(factor,center,step);
 },
 onEnd:moved=>{ui.pointerHeld=false;if(moved&&ui.overview&&!camera.active&&!document.querySelector('.minimap-panel').hidden)exitOverview();persist();},onZoom:gestureZoom});
installMapOrbit({viewport:$('map-viewport'),enabled:()=>!ui.busy&&ui.view==='angled'&&canOrbitMap(),anchorAt:orbitAnchorAt,onRightClick:()=>cancel(),
 onStart:()=>{dragTurn=turnAccumulator();orbiting=true;$('map-viewport').classList.add('map-dragging');},
 onOrbit:(delta,tiltDelta,anchor)=>{
  const turn=dragTurn(delta),pitch=tiltSetting.checked?tiltDelta:0;
  if(turn||pitch)moveCamera({turn,pitch,anchor});
 },
 onEnd:()=>{orbiting=false;ui.pointerHeld=false;$('map-viewport').classList.remove('map-dragging');persist();}});
installKeyboardCamera({viewport:$('map-viewport'),enabled:()=>!orbiting&&!ui.pointerHeld&&!document.querySelector('dialog[open]'),
 canOrbit:()=>!ui.busy&&ui.view==='angled'&&canOrbitMap(),onOrbit:rotateBoard,
 onStart:()=>{
  keyboardMoving=true;ui.cameraEpoch++;cancelAnimationFrame(hoverFrame);ui.hover=null;
  if(ui.menu)delete ui.menu.pointer;
  if(!ui.busy)draw();
 },onEnd:()=>{keyboardMoving=false;persist();}});
installMinimap({getState:()=>s,getCellSize:()=>ui.cellSize,getView:()=>ui.view,getRotation:()=>ui.rotation,getTilt:()=>ui.tilt,onStart:()=>{ui.pointerHeld=true;cancelAnimationFrame(hoverFrame);ui.hover=null;draw();},onEnd:()=>{ui.pointerHeld=false;updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);persist();},onNavigate:point=>{
 camera.settle();exitOverview();
 ui.cameraEpoch++;cancelAnimationFrame(hoverFrame);if(ui.hover!==null){ui.hover=null;draw();}
 const v=$('map-viewport'),center=boardProjection(s,ui.view,ui.rotation,ui.tilt).ground(point.x*80,point.y*80);v.scrollLeft=center.x*ui.cellSize/80;v.scrollTop=center.y*ui.cellSize/80;
 const r=v.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)v.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 updateMinimapView(s,ui.cellSize,ui.view,ui.rotation,ui.tilt);persist();
}});

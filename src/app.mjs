import {initial,DIRS,W,H} from './data.mjs';
import {at,alive,moveOptions,reachable,shot,apply,undoMove,canControl} from './rules.mjs';
import {suggestAttack,aimDirection,cancelLevel} from './planning.mjs';
import {enemyTurn} from './ai.mjs';
import {load,save} from './storage.mjs';
import {render} from './render.mjs';
import {playEffect,LABELS} from './effects.mjs';
import {positionContext} from './context-menu.mjs';
const $=id=>document.getElementById(id);
let storage;try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error();}};}
const loaded=load(storage);let s=loaded.state,protectedSave=!!loaded.warning;
const d=s.draft;
const validPoint=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<W&&p.y>=0&&p.y<H;
const ui={dir:DIRS[d?.dir]?d.dir:'E',target:validPoint(d?.target)?d.target:null,aimLocked:!!d?.aimLocked,
 hover:null,busy:false,inspect:null,focus:{x:2,y:4},message:'',hiddenUnit:null,displayState:null,
 fullControls:!!d?.fullControls,menu:validPoint(d?.menu?.cell)&&['enemy','self','action'].includes(d.menu.kind)?d.menu:null};
if(!ui.menu&&ui.target&&['attack','suppress'].includes(s.mode))ui.menu={kind:'enemy',cell:ui.target,stage:'choices'};
if(!ui.menu&&s.units[s.selected]&&s.mode!=='move')ui.menu={kind:'action',cell:ui.target||s.units[s.selected],stage:'aim'};
let noticeTimer,hoverFrame,resizeFrame;
function notice(text){$('notice').textContent=text;$('notice').style.display='block';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').style.display='none',4000);}
function persist(){if(protectedSave)return;if(!save(storage,s,{dir:ui.dir,target:ui.target,aimLocked:ui.aimLocked,menu:ui.menu,fullControls:ui.fullControls}))notice('저장 공간에 접근할 수 없습니다. 새로고침 시 복원되지 않습니다.');}
function draw(){render(ui.displayState?{...ui.displayState,selected:s.selected,mode:s.mode,layout:s.layout}:s,ui);}
function clearTarget(){ui.target=null;ui.aimLocked=false;ui.hover=null;ui.inspect=null;ui.message='';ui.menu=null;}
function openSelf(){const u=s.units[s.selected];if(!u)return;ui.menu={kind:'self',cell:{x:u.x,y:u.y},stage:'choices'};ui.hover=null;persist();draw();}
function select(id){
 const u=s.units[id];if(!u||u.hp<=0)return;
 // Selection and inspection remain available during effects, but never submit an action.
 if(u.team==='enemy'&&canControl(s,s.units[s.selected])){ui.inspect=id;draw();return;}
 s.selected=id;s.mode='move';clearTarget();ui.dir=u.team==='enemy'?'W':'E';ui.focus={x:u.x,y:u.y};persist();draw();
}
async function present(result,before){
 if(result.state===s)return false;
 s=result.state;ui.busy=true;persist();
 try{
  const frames=result.frames||[{before,state:s,events:result.events}];
  for(const frame of frames){
   ui.displayState=frame.before;
   for(const event of frame.events){
    ui.animLabel=LABELS[event.kind];ui.hiddenUnit=['move','jump'].includes(event.kind)?event.id:null;draw();
    await playEffect(event,frame.before);
   }
   ui.hiddenUnit=null;ui.displayState=frame.state;draw();
  }
 }finally{ui.hiddenUnit=null;ui.displayState=null;ui.busy=false;draw();}
 return true;
}
async function moveTo(x,y){
 const before=s,result=apply(s,{id:s.selected,type:'move',x,y});
 if(result.state===s){ui.message='출발점 기준 이동 범위 밖이거나 길이 막혔습니다.';draw();return;}
 clearTarget();result.state.mode='move';await present(result,before);
}
async function targetEnemy(t){
 const u=s.units[s.selected];if(!canControl(s,u)||u.acted){ui.inspect=t.id;draw();return;}
 const explicitWeapon=ui.menu?.kind==='action'||ui.menu?.kind==='enemy'&&ui.menu.stage==='confirm';
 const mode=s.mode==='suppress'?'suppress':'attack';s.mode=mode;ui.inspect=null;ui.hover=null;
 let result=null;
 if(!shot(s,u.id,t.id,mode==='suppress')&&s.autoApproach!==false){
  const plan=suggestAttack(s,u.id,t.id,mode==='suppress');
  if(plan&&(plan.x!==u.x||plan.y!==u.y))result=apply(s,{id:u.id,type:'move',x:plan.x,y:plan.y});
 }
 ui.target={x:t.x,y:t.y};ui.aimLocked=false;
 ui.menu={kind:'enemy',cell:{x:t.x,y:t.y},stage:explicitWeapon?'confirm':'choices'};
 ui.message=result?.state!==s&&result?'최소 이동 위치 제안 · 아직 공격하지 않았습니다.':'대상 선택 · 공격 확정 전까지 피해가 적용되지 않습니다.';
 if(result&&result.state!==s)await present(result,s);else{persist();draw();}
}
async function cell(x,y){
 if(ui.busy||s.outcome)return;
 const u=s.units[s.selected],t=at(s,x,y);ui.focus={x,y};
 if(t?.id===s.selected&&t.team==='ally'){
  s.mode='move';clearTarget();openSelf();return;
 }
 if(canControl(s,u)&&!u.acted){
  if(['beam','shield'].includes(s.mode)){
   if(x!==u.x||y!==u.y){ui.dir=aimDirection(u,{x,y});ui.aimLocked=true;ui.hover=null;ui.menu={kind:'action',cell:{x,y},stage:'confirm'};persist();draw();}return;
  }
  if(s.mode==='jump'){
   if(reachable(s,u.id,true).some(p=>p.x===x&&p.y===y)){ui.target={x,y};ui.hover=null;ui.menu={kind:'action',cell:{x,y},stage:'confirm'};persist();draw();}
   else {ui.message='도약 착지 불가 · 빈칸 3칸 이내를 선택하세요.';draw();}return;
  }
  if(t?.team==='enemy'){await targetEnemy(t);return;}
  if(!t||t.id===u.id){
   if(moveOptions(s,u.id).some(p=>p.x===x&&p.y===y)){
    if(u.x===x&&u.y===y){s.mode='move';clearTarget();persist();draw();}else await moveTo(x,y);
   }else {ui.message='이동할 수 없는 칸입니다. 선택한 기체는 유지됩니다.';draw();}return;
  }
 }
 if(t)select(t.id);
}
function setMode(mode,context=!ui.fullControls){
 const u=s.units[s.selected];if(ui.busy||!canControl(s,u)||u.acted)return;
 if(mode==='beam'&&u.moved){notice('이동을 취소해야 초고출력 빔을 사용할 수 있습니다.');return;}
 const previousTarget=ui.target,anchor=ui.menu?.cell||{x:u.x,y:u.y};
 const keep=['attack','suppress'].includes(mode)&&['attack','suppress'].includes(s.mode);
 s.mode=mode;if(!keep)ui.target=null;ui.inspect=null;ui.aimLocked=false;ui.hover=null;ui.message='';
 if(context){
  const enemy=!!ui.target&&['attack','suppress'].includes(mode);
  ui.menu={kind:enemy?'enemy':'action',cell:anchor,stage:enemy?'confirm':'aim'};
  if(mode==='beam'&&previousTarget){ui.dir=aimDirection(u,previousTarget)||ui.dir;ui.aimLocked=true;ui.menu.stage='confirm';}
  if(['attack','suppress','jump'].includes(mode)&&!ui.target)ui.message=mode==='jump'?'금색 범위의 착지 칸 클릭 · 우클릭으로 돌아가기':'공격할 적 클릭 · 우클릭으로 돌아가기';
 }
 persist();draw();
}
async function cancel(){
 if(ui.busy)return;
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
 else if(level==='move'){clearTarget();await present(undoMove(s,s.selected),s);return;}
 else if(level==='selection'){s.selected=null;clearTarget();}
 ui.message='';persist();draw();
}
async function commit(){
 if(ui.busy)return;const u=s.units[s.selected];if(!canControl(s,u)||u.acted)return;
 const cmd={id:u.id,type:s.mode,dir:ui.dir};
 if(s.mode==='move')return;
 if(['beam','shield'].includes(s.mode)&&!ui.aimLocked)return;
 if(s.mode==='jump'){if(!ui.target)return;Object.assign(cmd,ui.target);}
 if(['attack','suppress'].includes(s.mode)){if(!ui.target)return;const t=at(s,ui.target.x,ui.target.y);if(!t)return;cmd.target=t.id;}
 const before=s,result=apply(s,cmd);if(result.state===s){notice('지금은 실행할 수 없는 행동입니다.');return;}
 clearTarget();result.state.mode='move';await present(result,before);
}
async function endTurn(){
 if(ui.busy||s.outcome)return;clearTarget();s.mode='move';const before=s;await present(enemyTurn(s),before);
}
function askEndTurn(){
 const remaining=alive(s).filter(u=>u.team==='ally'&&!u.acted).length;
 if(remaining||s.pendingMove){$('turn-warning').textContent=`아직 행동 가능한 기체 ${remaining}기${s.pendingMove?' · 임시 이동은 현재 위치로 확정됩니다.':''}`;$('turn-dialog').showModal();}
 else endTurn();
}
function reset(){if(ui.busy)return;if(!confirm('현재 전투 저장을 지우고 첫 턴부터 다시 시작할까요?'))return;s=initial();protectedSave=false;clearTarget();ui.dir='E';persist();draw();}

document.addEventListener('click',async e=>{
 const b=e.target.closest('button');
 if(!b){
  const inside=e.composedPath().some(node=>['board','context-menu','command'].includes(node.id));
  if(ui.menu&&!inside){ui.menu=null;persist();draw();}return;
 }
 if(b.disabled)return;
 if(b.id==='help'){$('help-dialog').showModal();return;}
 if(b.id==='close-help'){$('help-dialog').close();return;}
 if(b.id==='cancel-turn'){$('turn-dialog').close();return;}
 if(b.id==='confirm-turn'){$('turn-dialog').close();await endTurn();return;}
 if(b.id==='layout'){s.layout=s.layout==='side'?'dock':'side';persist();draw();return;}
 if(b.id==='toggle-controls'){ui.fullControls=!ui.fullControls;ui.menu=null;persist();draw();return;}
 if(b.id==='restart'||b.hasAttribute('data-new')){reset();return;}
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
 if(b.hasAttribute('data-context-undo')){clearTarget();s.mode='move';await present(undoMove(s,s.selected),s);return;}
 if(b.hasAttribute('data-context-wait')){setMode('wait',true);await commit();return;}
 if(b.dataset.contextMode){setMode(b.dataset.contextMode,true);return;}
 if(b.dataset.contextDir){ui.dir=b.dataset.contextDir;ui.aimLocked=true;ui.hover=null;persist();draw();return;}
 if(b.hasAttribute('data-context-execute')){await commit();return;}
 if(b.dataset.mode){setMode(b.dataset.mode);return;}
 if(b.dataset.dir){ui.dir=b.dataset.dir;ui.aimLocked=true;ui.hover=null;persist();draw();return;}
 if(b.id==='auto-approach'){s.autoApproach=s.autoApproach===false;persist();draw();return;}
 if(b.id==='cancel'){await cancel();return;}
 if(b.id==='undo-move'){clearTarget();s.mode='move';await present(undoMove(s,s.selected),s);return;}
 if(b.id==='execute'){await commit();return;}
 if(b.id==='end-turn')askEndTurn();
});
const board=$('board');
const boardPoint=e=>{const r=board.getBoundingClientRect();return {x:Math.floor((e.clientX-r.left)/r.width*W),y:Math.floor((e.clientY-r.top)/r.height*H)};};
board.addEventListener('pointerdown',()=>{cancelAnimationFrame(hoverFrame);ui.pointerHeld=true;});
document.addEventListener('pointerup',()=>{ui.pointerHeld=false;});
document.addEventListener('pointercancel',()=>{ui.pointerHeld=false;});
board.addEventListener('click',e=>{const p=boardPoint(e);if(validPoint(p))cell(p.x,p.y);});
board.addEventListener('contextmenu',e=>{e.preventDefault();cancel();});
$('context-menu').addEventListener('contextmenu',e=>{e.preventDefault();cancel();});
board.addEventListener('pointermove',e=>{
 if(ui.busy||ui.pointerHeld||e.pointerType==='touch')return;
 const p=boardPoint(e);
 if(!validPoint(p)||(ui.hover?.x===p.x&&ui.hover?.y===p.y))return;
 cancelAnimationFrame(hoverFrame);hoverFrame=requestAnimationFrame(()=>{ui.hover=p;draw();});
});
board.addEventListener('pointerleave',()=>{cancelAnimationFrame(hoverFrame);ui.hover=null;if(!ui.busy)draw();});
board.addEventListener('keydown',e=>{
 const dirs={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};
 if(dirs[e.key]){e.preventDefault();const [dx,dy]=dirs[e.key];ui.focus={x:Math.max(0,Math.min(W-1,ui.focus.x+dx)),y:Math.max(0,Math.min(H-1,ui.focus.y+dy))};ui.hover=ui.focus;draw();document.querySelector(`[data-x="${ui.focus.x}"][data-y="${ui.focus.y}"]`)?.focus({preventScroll:true});}
 if((e.key==='Enter'||e.key===' ')&&!e.ctrlKey){e.preventDefault();cell(ui.focus.x,ui.focus.y);}
 if(e.key==='Tab'){e.preventDefault();cycle(e.shiftKey?-1:1);}
});
function cycle(delta){const units=alive(s).filter(u=>u.team==='ally'&&!u.acted);if(!units.length)return;let index=units.findIndex(u=>u.id===s.selected);select(units[(index+delta+units.length)%units.length].id);}
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'){e.preventDefault();cancel();}
 if(e.key==='1')setMode('attack');
 if(e.key==='2'){const u=s.units[s.selected];if(u)setMode({shield:'shield',scout:'jump',line:'suppress',cannon:'beam'}[u.type]);}
 if(e.key==='Enter'&&e.ctrlKey){e.preventDefault();commit();}
});
draw();if(loaded.warning)notice(loaded.warning);else persist();
window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(draw);});
window.addEventListener('scroll',()=>positionContext(ui),{passive:true,capture:true});

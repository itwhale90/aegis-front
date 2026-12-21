import {initial,DIRS,W,H} from './data.mjs';
import {at,reachable,shot,apply,canControl} from './rules.mjs';
import {enemyTurn} from './ai.mjs';
import {load,save} from './storage.mjs';
import {render,effects} from './render.mjs';
let storage;try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error();}};}
const loaded=load(storage);let s=loaded.state,protectedSave=!!loaded.warning;
const draft=s.draft;
const ui={dir:DIRS[draft?.dir]?draft.dir:'E',target:draft?.target&&Number.isInteger(draft.target.x)&&Number.isInteger(draft.target.y)&&draft.target.x>=0&&draft.target.x<W&&draft.target.y>=0&&draft.target.y<H?draft.target:null,busy:false,focus:{x:2,y:4}};
let noticeTimer,unlockTimer;
function notice(text){const el=document.getElementById('notice');el.textContent=text;el.style.display='block';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.style.display='none',4500);}
function persist(){if(protectedSave)return;if(!save(storage,s,{dir:ui.dir,target:ui.target}))notice('저장 공간에 접근할 수 없습니다. 이번 플레이는 새로고침 시 복원되지 않습니다.');}
function draw(){render(s,ui);}
function select(id){if(ui.busy)return;s.selected=id;s.mode='move';ui.target=null;ui.dir=s.units[id]?.team==='enemy'?'W':'E';persist();draw();}
function cell(x,y){
 if(ui.busy||s.outcome)return;
 const u=s.units[s.selected],t=at(s,x,y);ui.focus={x,y};
 if(canControl(s,u)&&!u.acted){
  if(['move','jump'].includes(s.mode)&&!(s.mode==='move'&&u.moved)&&reachable(s,u.id,s.mode==='jump').some(p=>p.x===x&&p.y===y)){ui.target={x,y};persist();draw();return;}
  if(['attack','suppress'].includes(s.mode)&&t&&shot(s,u.id,t.id,s.mode==='suppress')){ui.target={x,y};persist();draw();return;}
  if(['beam','shield'].includes(s.mode)){const dx=x-u.x,dy=y-u.y;if(dx||dy)ui.dir=Math.abs(dx)>=Math.abs(dy)?dx>0?'E':'W':dy>0?'S':'N';ui.target=null;persist();draw();return;}
 }
 if(t)select(t.id);else {ui.target=null;persist();draw();}
}
function commit(){
 if(ui.busy)return;const u=s.units[s.selected];if(!canControl(s,u)||u.acted)return;
 const cmd={id:u.id,type:s.mode,dir:ui.dir};
 if(['move','jump'].includes(s.mode)){if(!ui.target)return;Object.assign(cmd,ui.target);}
 if(['attack','suppress'].includes(s.mode)){if(!ui.target)return;const t=at(s,ui.target.x,ui.target.y);if(!t)return;cmd.target=t.id;}
 const r=apply(s,cmd);if(r.state===s){notice('지금은 실행할 수 없는 행동입니다.');return;}
 s=r.state;ui.target=null;s.mode='move';ui.busy=true;persist();draw();effects(r.events);
 clearTimeout(unlockTimer);unlockTimer=setTimeout(()=>{ui.busy=false;draw();},650);
}
function reset(){if(!confirm('현재 전투 저장을 지우고 첫 턴부터 다시 시작할까요?'))return;clearTimeout(unlockTimer);s=initial();protectedSave=false;ui.target=null;ui.dir='E';ui.busy=false;persist();draw();}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.id==='help'){document.getElementById('help-dialog').showModal();return;}
 if(b.id==='close-help'){document.getElementById('help-dialog').close();return;}
 if(b.id==='restart'||b.hasAttribute('data-new')){reset();return;}
 if(b.id==='layout'){s.layout=s.layout==='side'?'dock':'side';persist();draw();return;}
 if(ui.busy)return;
 if(b.dataset.select){select(b.dataset.select);return;}
 if(b.dataset.mode){s.mode=b.dataset.mode;ui.target=null;persist();draw();return;}
 if(b.dataset.dir){ui.dir=b.dataset.dir;persist();draw();return;}
 if(b.id==='cancel'){ui.target=null;s.mode='move';persist();draw();return;}
 if(b.id==='execute'){commit();return;}
 if(b.id==='end-turn'&&!s.outcome){
  ui.busy=true;ui.target=null;const r=enemyTurn(s);s=r.state;persist();draw();effects(r.events);
  unlockTimer=setTimeout(()=>{ui.busy=false;draw();},850);
 }
});
document.getElementById('board').addEventListener('click',e=>{const c=e.target.closest('[data-x]');if(c)cell(Number(c.dataset.x),Number(c.dataset.y));});
document.getElementById('board').addEventListener('keydown',e=>{
 const dirs={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};
 if(dirs[e.key]){e.preventDefault();const [dx,dy]=dirs[e.key];ui.focus={x:Math.max(0,Math.min(W-1,ui.focus.x+dx)),y:Math.max(0,Math.min(H-1,ui.focus.y+dy))};draw();document.querySelector(`[data-x="${ui.focus.x}"][data-y="${ui.focus.y}"]`)?.focus();}
 if(e.key==='Enter'||e.key===' '){e.preventDefault();cell(ui.focus.x,ui.focus.y);document.querySelector(`[data-x="${ui.focus.x}"][data-y="${ui.focus.y}"]`)?.focus();}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){ui.target=null;s.mode='move';persist();draw();}});
draw();if(loaded.warning)notice(loaded.warning);else persist();
let resizeFrame;
window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(draw);});

import {hasAbility} from '../../../core/battle/roster.mjs';
import {weaponDetail,hasTraits,roleText} from '../../../core/battle/traits.mjs';
import {CLASSES,attackName} from '../../../core/battle/data.mjs';
import {mapOf} from '../../../core/maps/stages.mjs';
import {alive,shot,trialOptions,canControl,beamDamage,healthAfterDamage,healthLabel} from '../../../core/battle/rules.mjs';
import {preview} from '../../../core/battle/planning.mjs';
import {placeMenu,placeCursorMenu} from './menu-layout.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=u=>u.name.split(' / ').at(-1);
function damagePreview(unit,damage){
 const after=healthAfterDamage(unit,damage);
 return `HP ${unit.hp} → ${after.hp}${unit.shieldHp?` · 쉴드 ${unit.shieldHp} → ${after.shieldHp}`:''}`;
}
const skillMode={tempest:'salvo',shield:'shield',scout:'jump',cannon:'beam'};
const renderedHTML=new WeakMap();

export function renderContext(s,ui){
 const host=document.getElementById('context-menu'),u=s.units[s.selected];
 if(!host)return;
 if(!ui.menu||!u||ui.busy||s.outcome){host.hidden=true;return;}
 // Do not cover potential targets/landing tiles while the player is choosing one.
 if(ui.menu.kind==='action'&&(['attack','jump'].includes(s.mode)&&!ui.target||['beam','shield'].includes(s.mode)&&!ui.aimLocked)){host.hidden=true;return;}
 const p=preview(s,ui),enemy=ui.menu.kind==='enemy',self=ui.menu.kind==='self';
 const title=enemy&&p.target?name(p.target):name(u);
 const button=(mode,label,detail,off=false)=>`<button data-context-mode="${mode}" ${off?'disabled':''} class="context-choice ${s.mode===mode&&ui.menu.stage==='confirm'?'chosen':''}"><b>${label}</b><small>${esc(detail)}</small></button>`;
 let body='',footer='';
 if(!canControl(s,u)||u.acted){
  body=alive(s).some(v=>v.team==='ally'&&!v.acted)?'<button data-context-next>다음 기체 →</button>':'<button data-context-end class="primary">턴 종료</button>';
 }else if(enemy){
  const t=p.target;
  if(t){
   const h=shot(s,u.id,t.id);
   const collision=h?.collision,blocker=s.units[collision?.targetId];
   const bump=collision?` (기본 ${h.damage-collision.damage} + 충돌 ${collision.damage})`:'';
   const detail=h?`${h.protectedId?'방어형 대신 피격 · ':''}피해 ${h.damage}${bump} · ${damagePreview(s.units[h.id],h.damage)}${h.anchored?' · 밀치기 무효':h.pushTo?' · 1칸 밀침':''}`:'사거리 밖 또는 잔해에 막힘';
   body+=button('attack',attackName(u),detail+(h?.parried?' · 검방 연계로 피해 −1':''),!h);
   if(collision)body+=`<p class="context-forecast${blocker?.team==='ally'?' context-warning':''}">${blocker?
    `${blocker.team==='ally'?'⚠ 아군 ':''}${esc(name(blocker))} 충돌 피해 ${collision.damage} · ${damagePreview(blocker,collision.damage)}`:
    '잔해 충돌 · 현재 칸에서 멈춤'}</p>`;
   if(u.type==='tempest')body+=button('salvo',CLASSES.tempest.skill,'중심 3 · 인접 2');
   if(u.type==='cannon'){
    body+=button('beam',beamDamage(u)===CLASSES.cannon.damage?'고출력 빔':'기동 빔',`직선 관통 ${beamDamage(u)} · 아군도 피격`);
    if(s.mapId==='elevation')body+='<p class="context-forecast" data-beam-hover-summary hidden></p>';
   }
  }else body='<p>대상을 다시 선택하세요.</p>';
 }else if(self){
  body=button('attack',attackName(u),weaponDetail(s,u,'attack')||`피해 ${CLASSES[u.type].shotDamage??CLASSES[u.type].damage}`);
  if(skillMode[u.type])body+=button(skillMode[u.type],CLASSES[u.type].skill,{tempest:weaponDetail(s,u,'salvo')||'중심 3 · 인접 2',shield:hasTraits(s)&&hasAbility(u,'repair')?'피해 절반 · 쉴드 1 회복':'받는 피해 절반 · 뒤의 기체 보호',scout:`최대 ${Math.max(1,3-(u.slow||0))}칸 · 착지 후 공격`,cannon:weaponDetail(s,u,'beam')||`관통 ${u.type==='cannon'?beamDamage(u):''} · 제자리 준비 후 ${CLASSES.cannon.damage}`}[u.type],u.type==='scout'&&u.travel==='jump'&&!s.pendingMove?.jump);
  body+=`<button data-context-wait class="context-choice"><b>대기</b></button>`;
  if(s.pendingMove?.id===u.id)body+='<button data-context-undo class="context-link">↶ 이동 취소</button>';
 }else{
  let ready=false,confirm='확정';
  if(['beam','shield'].includes(s.mode)){
   if(s.mode==='shield'){
    body+=`<p class="context-forecast">${p.shield.blocks}회 차단 · ${p.shield.protectedIds.length}기 보호</p>`;
    confirm='방패 강화';
   }else{
    const warning=p.beam.hits.some(h=>h.damage&&s.units[h.id].team==='ally');
    const hits=p.beam.hits.filter(h=>h.damage),allies=hits.filter(h=>s.units[h.id].team==='ally').length;
    body+=`<p class="context-forecast ${warning?'context-warning':''}">${hits.length}기 피격${allies?` · ⚠ 아군 ${allies}기`:''}${p.beam.stop?' · 차단':''}</p>`;
    confirm=warning?'⚠ 빔 발사':'빔 발사';
   }
   ready=ui.aimLocked;
  }else if(s.mode==='salvo'&&ui.menu.stage==='warning'){
   ready=ui.aimLocked;
   body+='<p class="context-warning">탱크 폭발로 아군도 피해를 받습니다.</p>';
   confirm='미사일 발사';
  }else if(s.mode==='jump'){
   ready=!!ui.target&&trialOptions(s,u.id).jump.some(v=>v.x===ui.target.x&&v.y===ui.target.y);
   body+='<p>착지 후 근접 공격 가능</p>';confirm='도약';
  }else if(s.mode==='attack')body+='<p>공격할 적을 클릭하세요.<br>선택한 아군은 유지됩니다.</p>';
  else if(s.mode==='wait'){ready=true;confirm='대기 / 점령 확정';body+='<p>현재 위치에서 행동을 종료합니다.</p>';}
  footer+=`<button id="ctx-execute" data-context-execute class="primary" ${ready?'':'disabled'}>${confirm}</button>`;
 }
 if(ui.inspect&&s.units[ui.inspect]){
  const t=s.units[ui.inspect];body=`<p>${esc(t.name)}<br>${healthLabel(t)}</p><p>${roleText(s,t)}</p><button data-context-info-close>정보 닫기</button>`;footer='';
 }
 const html=`<div class="context-heading"><strong>${esc(title)}</strong></div><div class="context-body">${body}</div>${footer?`<div class="context-footer">${footer}</div>`:''}`;
 const focused=host.contains(document.activeElement)?document.activeElement?.outerHTML:null;
 if(renderedHTML.get(host)!==html){
  ui.menuRendering=true;renderedHTML.set(host,html);
  try{host.innerHTML=html;
   if(focused){const candidate=[...host.querySelectorAll('button')].find(b=>b.outerHTML===focused);candidate?.focus({preventScroll:true});}
  }finally{ui.menuRendering=false;}
 }
 const beamHover=host.querySelector('[data-beam-hover-summary]');
 if(beamHover){
  const active=ui.weaponHover==='beam'&&p.beam;
  beamHover.hidden=!active;
  if(active){
   const stop={elevation:'▲ 단차 차단',shield:'◆ 방패 차단',wreck:'잔해 차단'}[p.beam.stop?.kind];
   const hits=p.beam.hits.map(hit=>`${name(s.units[hit.id])} −${hit.damage}`);
   const protectedUnits=p.beamProtected?.map(id=>name(s.units[id])).join('·');
   beamHover.textContent=[stop,...hits,protectedUnits?`${protectedUnits} 보호`:null].filter(Boolean).join(' · ')||'피격 없음';
  }
 }
 host.hidden=false;if(!ui.weaponHover||host.dataset.viewport!==`${innerWidth},${innerHeight}`)positionContext(s,ui);
}

export function positionContext(s,ui){
 const host=document.getElementById('context-menu'),board=document.getElementById('board');
 if(!ui.menu||!host||host.hidden||!board)return;
 const r=board.getBoundingClientRect(),cell=ui.menu.cell;
 const {width:cols,height:rows}=mapOf(s);
 const screen=u=>{
  const unit=board.querySelector(`[data-unit="${u.id}"]`),cell=board.querySelector(`[data-x="${u.x}"][data-y="${u.y}"]`);
  const rect=(unit??cell)?.getBoundingClientRect();
  if(ui.view==='angled'&&rect)return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
  return {x:r.left+(u.x+.5)/cols*r.width,y:r.top+(u.y+.5)/rows*r.height};
 };
 const pointer=ui.menu.pointer,validPointer=pointer&&Number.isFinite(pointer.x)&&Number.isFinite(pointer.y)&&pointer.x>=0&&pointer.x<=1&&pointer.y>=0&&pointer.y<=1;
 const client=pointer&&Number.isFinite(pointer.clientX)&&Number.isFinite(pointer.clientY);
 const center=screen(cell);
 const x=client?pointer.clientX:validPointer?r.left+pointer.x*r.width:center.x,y=client?pointer.clientY:validPointer?r.top+pointer.y*r.height:center.y;
 host.style.width=`${Math.min(194,innerWidth-16)}px`;
 host.style.maxHeight=`${Math.max(120,Math.min(300,innerHeight-16))}px`;
 const bounds=host.getBoundingClientRect();
 if(ui.menu.kind==='enemy'||ui.menu.cursorMenu){
  const placed=placeCursorMenu({viewport:{width:innerWidth,height:innerHeight},width:bounds.width,height:bounds.height,anchor:{x,y}});
  host.style.left=`${placed.x}px`;host.style.top=`${placed.y}px`;host.dataset.anchor=`${cell.x},${cell.y}`;host.dataset.viewport=`${innerWidth},${innerHeight}`;return;
 }
 const p=preview(s,ui),priority=new Set([s.selected,p.target?.id,...(p.beam?.hits.map(h=>h.id)||[]),...(p.shield?.protectedIds||[]),...(p.shield?.paths.map(v=>v.id)||[])]);
 const tile=u=>{
  if(ui.view==='angled'){
   const bounds=board.querySelector(`[data-unit="${u.id}"]`)?.getBoundingClientRect();
   if(bounds)return {x:bounds.left-5,y:bounds.top-5,width:bounds.width+10,height:bounds.height+10};
  }
  return {x:r.left+u.x/cols*r.width-5,y:r.top+u.y/rows*r.height-9,width:r.width/cols+10,height:r.height/rows+16};
 };
 const primary=alive(s).filter(u=>priority.has(u.id)).map(tile),soft=alive(s).filter(u=>!priority.has(u.id)).map(tile);
 const corridors=[];
 const addLine=(u,last)=>{if(!last)return;const a=screen(u),b=screen(last);corridors.push({x:Math.min(a.x,b.x)-7,y:Math.min(a.y,b.y)-7,width:Math.abs(a.x-b.x)+14,height:Math.abs(a.y-b.y)+14});};
 if(p.beam?.cells.length)addLine(s.units[s.selected],p.beam.cells.at(-1));
 for(const path of p.shield?.paths||[])addLine(s.units[path.id],path.cells.at(-1));
 const placed=placeMenu({viewport:{width:innerWidth,height:innerHeight},width:bounds.width,height:bounds.height,anchor:{x,y},protectedRects:primary,softRects:soft,corridors,preferredRect:{x:r.left,y:r.top,width:r.width,height:r.height}});
 host.style.left=`${placed.x}px`;host.style.top=`${placed.y}px`;
 host.dataset.anchor=`${cell.x},${cell.y}`;
 host.dataset.viewport=`${innerWidth},${innerHeight}`;
}

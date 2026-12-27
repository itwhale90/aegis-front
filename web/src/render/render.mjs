import {cardBadge,fieldBadge} from '../ui/class-icons.mjs';
import {roleText,weaponDetail,tactical,hasTraits,mechOf} from '../../../core/battle/traits.mjs';
import {enemyForecast} from '../../../core/battle/ai.mjs';
import {salvoOrder} from '../../../core/battle/orders.mjs';
import {readyUnits} from '../../../core/battle/selection.mjs';
import {trialLegs,projectFlight} from '../effects/trial-flight.mjs';
import {renderFringe} from '../terrain/industrial-fringe.mjs';
import {renderTerrain} from '../terrain/battle-terrain.mjs';
import {rangeOutline} from './range-outline.mjs';
import {hasAbility,packaged,artPath} from '../../../core/battle/roster.mjs';
import {CLASSES,chassis,DIRS,MAX_TURN,attackName} from '../../../core/battle/data.mjs';
import {intactBuildings,terrain,mapOf,elevationAt,key} from '../../../core/maps/stages.mjs';
import {executeTrial,alive,trialOptions,shot,canControl,beamDamage,healthAfterDamage,healthLabel,totalHealth} from '../../../core/battle/rules.mjs';
import {canFireAt,preview,rangePreview,weaponRange,shieldForecast,enemyRanges} from '../../../core/battle/planning.mjs';
import {icon,shieldArc,spriteGroundOffset,spriteOrientation} from '../mechs/sprites.mjs';
import {animateFlightJets,hoverSprite} from '../effects/boost.mjs';
import {renderContext} from '../ui/context-menu.mjs';
import {threatPreview,announcedBeams} from './threats.mjs';
import {dockHeight} from '../camera/overview.mjs';
import {renderMinimap} from '../camera/minimap.mjs';
import {stopBeamKick} from '../effects/beam-kick.mjs';
import {boardProjection} from '../camera/board-projection.mjs';
import {factorySurface} from '../terrain/factory-surface.mjs';
import {fireCost} from '../../../core/maps/industrial.mjs';
import {relaySurface} from '../terrain/relay-terrain.mjs';
import {relayScenery} from '../terrain/relay-scenery.mjs';
import {unitDepthDisplay} from './unit-depth-display.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
const coords=({x,y})=>`${x},${y}`;
const groundCorners='M-34,-18 V-34 H-18 M18,-34 H34 V-18 M34,18 V34 H18 M-18,34 H-34 V18';
const targetBrackets='M-26,-33 H-34 V-25 M26,-33 H34 V-25 M34,25 V33 H26 M-26,33 H-34 V25 M-40,-8 L-32,0 L-40,8 M40,-8 L32,0 L40,8';

function damageLabel(unit,hit){
 const after=healthAfterDamage(unit,hit.damage);
 const shield=unit.shieldHp?'◆'+unit.shieldHp+'→'+after.shieldHp+' ':'';
 return (unit.team==='ally'?'⚠ ':'')+shield+'HP '+unit.hp+'→'+after.hp;
}

function healthMeter(unit,damage=0){
 const max=CLASSES[unit.type],after=healthAfterDamage(unit,damage);
 const x=-((max.hp*7.5-1.5)/2);
 const row=(count,current,remaining,y,isShield=false)=>{
  const width=count*7.5-1.5;
  const slots=Array.from({length:count},(_,i)=>{
   const status=i>=current?'empty':i>=remaining?'loss':'filled';
   return `<rect class="hp-slot ${status}${isShield?' extra':''}" x="${x+i*7.5}" y="${y}" width="6" height="7" rx="1"/>`;
  }).join('');
  return `<rect class="hp-meter-bg" x="${x-1}" y="${y-1}" width="${width+2}" height="9" rx="2"/>${slots}`;
 };
 const shield=max.shieldHp?row(max.shieldHp,unit.shieldHp,after.shieldHp,-12,true):'';
 return `<g class="hp-meter hp-${unit.team}${damage?' predicted-damage':''}"${damage?` data-after="${totalHealth(after)}"`:''}>${shield}${row(max.hp,unit.hp,after.hp,-3)}</g>`;
}

const activeFlight=new Set();
export function render(s,ui){
 for(const animation of activeFlight)animation.cancel();
 activeFlight.clear();
 stopBeamKick(document.getElementById('board'));
 document.body.dataset.busy=String(ui.busy);
 const {width:W,height:H}=mapOf(s);
 $('mission-name').textContent=mapOf(s).name?mapOf(s).name:s.scenario==='flank'?'돌파 훈련 · 방패의 뒤편':s.mapId==='depth'?'광역 기동 시험장':s.mapId==='wide'?'광역 중계 기지':s.mapId==='elevation'?'고가 중계소':'침묵의 중계 기지';
 const marks=!!mapOf(s).orbit,rotation=marks?ui.rotation:0;
 const projection=boardProjection(s,ui.view,rotation,ui.tilt);
 document.body.dataset.map=s.mapId;
 const size=ui.cellSize||56,wrap=$('board-wrap'),width=projection.width*size/80,height=projection.height*size/80;
 wrap.style.width=`${width}px`;wrap.style.height=`${height}px`;
 const viewport=$('map-viewport'),stage=$('map-stage');stage.style.width=`${width}px`;stage.style.height=`${height}px`;stage.style.padding=`${viewport.clientHeight/2}px ${viewport.clientWidth/2}px`;
 $('board').setAttribute('viewBox',projection.viewBox);$('board').setAttribute('aria-label',`전술 전장 ${W}열 ${H}행`);$('board').dataset.view=ui.view;
 for(const button of document.querySelectorAll('[data-board-view]')){button.setAttribute('aria-pressed',String(button.dataset.boardView===ui.view));button.disabled=ui.busy;}
 $('board').dataset.rotation=String(projection.iso?rotation:0);
 $('board').dataset.tilt=String(projection.iso?ui.tilt:90);
 const resetAngle=$('reset-board-angle');resetAngle.hidden=!projection.iso||!marks;resetAngle.disabled=ui.busy;
 for(const button of document.querySelectorAll('[data-board-turn]')){
  button.hidden=!projection.iso||!marks;button.disabled=ui.busy;
 }
 const focusCell=document.activeElement?.closest?.('[data-x]');
 const focusPosition=focusCell?{x:focusCell.dataset.x,y:focusCell.dataset.y}:null;
 document.body.classList.remove('side');
 const board=$('board');
 const scene=battleScene(s,ui,projection,width<650);
 const {scenery,u,risk,range,showEnemyRanges}=scene;
 $('enemy-ranges').setAttribute('aria-pressed',String(ui.allEnemyRanges));
 $('enemy-range-key').hidden=!showEnemyRanges;
 const legend=$('enemy-range-key').firstElementChild;
 const keyText=ui.allEnemyRanges&&tactical(s)&&!ui.aimLocked&&!ui.groundAim?'━ 적 공격권  ·  '+(s.pendingMove?'여기서 대기 시':'현 배치')+' 예상 피해':'━ 적 공격권';
 if(legend.textContent!==keyText)legend.textContent=keyText;
 renderFringe(board,s,projection,size,mapOf(s));
 renderTerrain(board,s,projection,rotation,ui.tilt,scenery?.fadedIds);
 updateBoard(board,scene);
 const motion=ui.draftMotion;
 if(motion&&motion.id===s.selected&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const elapsed=performance.now()-motion.started;
  if(elapsed<motion.duration){
   const points=projectFlight(motion,projection);
   const hull=board.querySelector('[data-unit="'+motion.id+'"] > .unit-motion');
   const run=(node,frames)=>{
    const anim=node.animate(frames,{duration:motion.duration,id:'trial-flight'});
    activeFlight.add(anim);
    anim.currentTime=elapsed;
    return anim;
   };
   const dest=projection.point(s.units[motion.id]);
   const animation=run(hull,points.map(({x,y,lift,offset})=>({translate:(x-dest.x)+'px '+(y-lift-dest.y)+'px',offset})));
   // Keep the footprint and shadow on the projected ground during takeoff.
   const ground=points.map(({lift,offset})=>({transform:'translateY('+lift+'px)',offset}));
   for(const node of hull.querySelectorAll(':scope > .world-fixed:first-child,.ground-shadow,.hover-shadow'))run(node,ground);
   animateFlightJets(hull,s.units[motion.id].type,points,motion.duration,elapsed);
   const route=board.querySelector('[data-draft-route]');
   if(route){
    route.setAttribute('visibility','hidden');
    animation.finished.then(()=>route.removeAttribute('visibility'),()=>{});
   }
  }
 }
 board.dataset.rangeOwner=range.owner||'';board.dataset.rangeWeapon=range.mode||'';
 const riskStatus=$('risk-status');riskStatus.hidden=!risk||!(ui.allEnemyRanges||risk.possibleCount||risk.beamCount||risk.blockedCount);
 riskStatus.textContent=risk?[risk.possibleCount?`공격 가능 적 ${risk.possibleCount}기`:null,risk.beamCount?`고정 빔 ${risk.beamCount}기`:null,risk.blockedCount?`차단 ${risk.blockedCount}`:null].filter(Boolean).join(' · ')||'적 공격 범위 밖':'';
 board.style.setProperty('--label-scale',Math.max(1,80/size));board.dataset.overview=String(size<34);
 if(focusPosition)board.querySelector(`[data-x="${focusPosition.x}"][data-y="${focusPosition.y}"]`)?.focus({preventScroll:true});
 content($('turn'),`${s.turn} / ${MAX_TURN}턴${s.outcome?'<small>작전 종료</small>':ui.busy?'<small>진행 중</small>':`<small>행동 가능 ${readyUnits(s).length} / ${alive(s).filter(v=>v.team==='ally').length}</small>`}`);
 $('mission-time').textContent='현재 '+s.turn+'턴 / 제한 '+MAX_TURN+'턴';
 $('show-objective').classList.toggle('urgent',!s.outcome&&MAX_TURN-s.turn<3);
 $('end-turn').disabled=ui.busy||!!s.outcome;
 const focused=document.activeElement?.id;
 const commands=command(s,ui,u,scene.directHit);
 // A forecast at the lower edge would otherwise lose its HP text below the map.
 if(ui.aimLocked)fitForecasts();
 content($('command'),commands);
 $('command').hidden=!commands;
 if(focused&&['execute','cancel'].includes(focused))$(focused)?.focus({preventScroll:true});
 const squad=$('squad'),cards=Object.values(s.units).filter(v=>v.team==='ally').map(v=>{
  const mech=CLASSES[v.type],custom=s.mapId==='custom',hero=packaged(v);
  const title=hero||custom?esc(v.name):mech.name;
  const pilot=hero||custom||v.type==='tempest'?'':esc(v.name.split(' / ')[0])+' · ';
  const label=hasTraits(s)?mechOf(v).name+(custom?' '+v.id.slice(1):''):title;
  const active=v.id===s.selected,details=pilot+(v.hp>0?healthLabel(v):'전투 불능');
  const estimate=scene.forecastLoss?.get(v.id);
  const info=(active?' · 기체 정보':'')+(estimate?' · 예상 피해 '+estimate.loss+(estimate.defeat?' 격파 위험':''):'');
  return `<div class="squad-slot"><button data-select="${v.id}" data-face="${hero?'package':chassis(v.type)}" ${hero?`style="--package-face:url('${artPath(hero,hero.face)}')"`:''} aria-pressed="${active}" class="${active?'selected':''}${v.acted?' spent':''}" title="${label} · ${details}${info}" aria-label="${label} · ${details}${v.acted?' · 행동 완료':''}${info}" ${v.hp<=0?'disabled':''}>
   <span class="face" aria-hidden="true"></span><b>${label}</b>
   ${estimate?'<span class="squad-risk'+(estimate.defeat?' lethal':'')+'">'+(estimate.defeat?'격파 위험':'−'+estimate.loss)+'</span>':''}
   <svg class="squad-health" viewBox="-28 -13 56 18" aria-hidden="true">${healthMeter(v,estimate?.loss)}</svg>
  </button>${cardBadge(v)}</div>`;
 }).join('');
 if(squad.dataset.selection!==s.selected||squad._cards!==cards){
  const changed=squad.dataset.selection!==s.selected;
  const left=squad.scrollLeft;
  squad.innerHTML=cards;squad._cards=cards;squad.dataset.selection=s.selected??'';
  squad.scrollLeft=left;
  const selected=squad.querySelector('.selected');
  if(changed&&selected&&squad.scrollWidth>squad.clientWidth)
   squad.scrollLeft=selected.parentElement.offsetLeft+(selected.offsetWidth-squad.clientWidth)/2;
 }
 $('latest').textContent=s.log[0];content($('log'),s.log.map(l=>`<li>${esc(l)}</li>`).join(''));
 $('result').hidden=!s.outcome||ui.busy;
 if(s.outcome)$('result').innerHTML=`<h2>${s.outcome==='victory'?'작전 성공':'작전 실패'}</h2><p>${s.turn}턴 · 생존 ${alive(s).filter(v=>v.team==='ally').length}/${Object.values(s.units).filter(v=>v.team==='ally').length}기</p><button data-new class="primary">재도전</button>`;
 $('command').classList.add('compact-command');
 renderContext(s,ui);
 renderMinimap(s,ui);
}

export function fitForecasts(){
 const badges=$('board').querySelectorAll('.forecast-badge.hit-hp');
 if(!badges.length)return;
 const bottom=$('map-viewport').getBoundingClientRect().bottom;
 const buffer=dockHeight()+12;
 for(const badge of badges){
  const pos=badge.closest('.unit-motion').getScreenCTM();
  badge.classList.toggle('lift-forecast',pos.f>bottom-buffer);
 }
}

function command(s,ui,u,directHit){
 if(!canControl(s,u)||u.acted||ui.busy)return '';
 if(u.withdraw)return '<div class="selection-strip"><div><span class="withdraw-hint">이탈할 1칸 선택</span><button data-context-wait>제자리 대기</button></div></div>';
 const mech=CLASSES[u.type],pending=s.pendingMove?.id===u.id;
 const equipped=ui.dockWeapon??'attack';
 const weapon=(mode,name)=>{
  const active=equipped===mode,ground=active&&ui.groundAim;
  const range=mode==='beam'?'직선 '+mech.range:'사거리 '+(mode==='salvo'?mech.salvoRange:mech.shotRange??mech.range);
  const blocked=active&&ui.aimLocked&&mode==='attack'&&directHit?.protectedId;
  const detail=blocked?'방어형 대신 피격':active&&ui.aimLocked&&directHit?.parried?'검방 연계 · 피해 −1':active&&ui.aimLocked?(canFireAt(s,u.id,mode,ui.target)?'같은 칸을 눌러 공격':'피격 대상 없음')
   :ground&&mode==='salvo'?'조준 '+mech.salvoRange+'칸':ground?'지면 조준':weaponDetail(s,u,mode)||range+'칸';
  return '<button title="'+roleText(s,u)+'" data-dock-weapon="'+mode+'" aria-pressed="'+active+'" data-ground="'+ground+'">'+(ground?'◎ ':'')+name+'<small>'+detail+'</small></button>';
 };
 return `<div class="selection-strip"><div>
  ${weapon('attack',attackName(u))}
  ${u.type==='tempest'?weapon('salvo',mech.skill):''}
  ${u.type==='cannon'?weapon('beam','관통 빔'):''}
  ${u.type==='shield'?'<button data-context-mode="shield">방어<small>'+(hasTraits(s)&&hasAbility(u,'repair')&&u.shieldHp<CLASSES.shield.shieldHp?'쉴드 +1 · 피해 절반':'받는 피해 절반')+'</small></button>':''}
  <button data-context-wait>대기</button>${pending?'<button id="undo-move">이동 취소</button>':''}
 </div></div>`;
}

export function portrait(u){
 return `<svg class="unit-portrait" viewBox="-40 -34 80 68" aria-hidden="true">${icon(u,[],null,'E')}</svg>`;
}

// Preserve live sprite layers and their animation clocks across camera frames.
function syncUnit(node,next){
 for(const name of node.getAttributeNames()){
  if(!next.hasAttribute(name))node.removeAttribute(name);
 }
 for(const attr of next.attributes){
  if(node.getAttribute(attr.name)!==attr.value)node.setAttribute(attr.name,attr.value);
 }
 if(node.matches('.mech-sprite'))return;
 if(!node.querySelector('.mech-sprite')){
  if(!node.isEqualNode(next))node.replaceChildren(...next.childNodes);
  return;
 }
 const children=[...next.children];
 if(node.children.length!==children.length||children.some((child,i)=>child.tagName!==node.children[i].tagName)){
  node.replaceChildren(...children);
  return;
 }
 children.forEach((child,i)=>syncUnit(node.children[i],child));
}

function content(node,html){
 if(node._source===html)return;
 node.innerHTML=html;
 node._source=html;
}

function insert(parent,node,cursor){
 if(node===cursor)return;
 if(node.isConnected&&parent.moveBefore)parent.moveBefore(node,cursor);
 else parent.insertBefore(node,cursor);
}

// Keep cells, unit canvases and ambient animation clocks alive. Only the
// projected matrix and exposed wall faces change on most orbit frames.
export function updateBoard(board,scene){
 const {cells,defs,ground,buildings,guides,units,rear}=scene;
 let cache=board._layers;
 if(!cache||cache.world.parentNode!==board){
  board.innerHTML='<defs></defs><g class="board-world"><g class="tiles"></g><g></g><g class="relay-buildings" pointer-events="none"></g><g class="world-fixed tactical-guides" pointer-events="none"></g><g class="world-fixed rear-unit-markers" pointer-events="none" aria-hidden="true"></g></g>';
  const world=board.lastElementChild;
  const [tiles,base,art,guide,markers]=world.children;
  cache=board._layers={world,tiles,base,art,guide,markers,cells:new Map(),units:new Map(),staging:board.ownerDocument.createElementNS(board.namespaceURI,'svg')};
 }
 const {world,tiles,base,art,guide,markers,staging}=cache;
 content(board.firstElementChild,defs);
 content(base,ground);content(art,buildings);content(guide,guides);content(markers,rear);
 let cursor=tiles.firstElementChild;
 const live=new Map();
 for(const cell of cells){
  const id=key(cell.x,cell.y);
  let node=cache.cells.get(id);
  if(!node||node._local!==cell.local){
   staging.innerHTML=tileMarkup(cell);
   node=staging.firstElementChild;
   node._local=cell.local;
  }else{
   if(node._matrix!==cell.matrix)node.children[1].setAttribute('transform',cell.matrix);
   if(node._walls!==cell.rims)node.firstElementChild.innerHTML=cell.rims;
  }
  node._matrix=cell.matrix;node._walls=cell.rims;
  live.set(id,node);
  insert(tiles,node,cursor);
  cursor=node.nextElementSibling;
 }
 while(cursor){const stale=cursor;cursor=cursor.nextElementSibling;stale.remove();}
 cache.cells=live;
 cursor=guide.nextElementSibling;
 const next=new Map();
 for(const {id,html} of units){
  let node=cache.units.get(id);
  if(!node||node._source!==html||scene.busy){
   staging.innerHTML=html;
   if(node)syncUnit(node,staging.firstElementChild);
   else node=staging.firstElementChild;
   // HP and hit flashes may be changed directly while effects play.
   node._source=scene.busy?null:html;
  }
  insert(world,node,cursor);
  cursor=node.nextElementSibling;
  next.set(id,node);
 }
 while(cursor!==markers){const stale=cursor;cursor=cursor.nextElementSibling;stale.remove();}
 cache.units=next;
}

function tileMarkup({start,rims,matrix,end}){
 return start+'<g class="legacy-walls">'+rims+'</g><g transform="'+matrix+'">'+end;
}

function teamRing(team,iso,mask){
 const y=iso?0:26;
 const common=mask+'class="team-ring" fill="none" stroke-width="2" vector-effect="non-scaling-stroke"';
 if(team==='enemy'){
  return `<polygon ${common} data-team="enemy" transform="translate(0,${y})" points="-25,0 -13,-10 13,-10 25,0 13,10 -13,10" stroke="#ff6654"/>`;
 }
 return `<ellipse ${common} data-team="ally" rx="24" ry="9" cy="${y}" stroke="#60c6ff"/>`;
}

const fireFrames=Array.from({length:60},(_,i)=>-96*i).join(";");
function groundFire(f,projection,scenery){
 const {x,y}=projection.point(f),phase=(f.x*17+f.y*31)%60;
 const mask=scenery?.covered.get(f.id)?.length?'mask="url(#cover-'+f.id+')"':'';
 const animation=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'':
  '<animate attributeName="y" dur="3s" repeatCount="indefinite" begin="-'+phase/20+'s" calcMode="discrete" values="'+fireFrames+'"/>';
 return '<g transform="translate('+x+' '+y+')" '+mask+' pointer-events="none">'+
  '<svg data-pixel-fx="ground-fire" overflow="hidden" x="-48" y="-79" width="96" height="96">'+
  '<image href="assets/pixelfx/ground-fire.png" width="96" height="5760" style="image-rendering:pixelated">'+animation+'</image></svg></g>';
}
export function battleScene(s,ui,projection,short,combined=true){
 const {width:W,height:H,orbit:marks}=mapOf(s);
 const point=p=>coords(projection.point(p));
 const size=ui.cellSize||56;
 const east=projection.vector(1,0),south=projection.vector(0,1);
 const groundAxes=`matrix(${east.x},${east.y},${south.x},${south.y},0,0)`;
 const groundMark=(kind,color)=>{
  const selected=kind==='selected-corners';
  return `<path class="${kind}" d="${selected?groundCorners:targetBrackets}" transform="${groundAxes}" fill="none" stroke="${color}" stroke-width="${selected?3.5:2.5}" vector-effect="non-scaling-stroke" stroke-linecap="round"/>`;
 };
 const depth=p=>projection.vector(p.x,p.y).y;
 const sideFor=side=>projection.iso&&projection.vector(1,0).x<0?(side==='W'?'E':'W'):side;
 const footprint=projection.iso?[[-33,-33],[33,-33],[33,33],[-33,33]].map(([x,y])=>coords(projection.vector(x,y))).join(' '):'';
 const beamPoint=(source,target)=>{
  const p=projection.point(target);
  p.y+=projection.lift(target.x,target.y)-projection.lift(source.x,source.y);
  return coords(p);
 };
 const u=s.units[s.selected],control=canControl(s,u),p=preview(s,ui);
 const pending=control&&!u.acted&&!ui.busy&&s.pendingMove?.id===u.id;
 const options=!ui.groundAim&&control&&!u.acted&&!ui.busy&&(pending||!ui.weaponHover&&['move','jump'].includes(s.mode))?trialOptions(s,u.id):{walk:[],jump:[]};
 const moves=s.mode==='jump'?options.jump:[...options.walk,...options.jump];
 const hoveredMove=ui.aimLocked?null:moves.find(v=>same(v,ui.target||ui.hover));
 const hoveredEnemy=!ui.busy&&!ui.menu&&ui.hover&&alive(s).find(v=>v.team==='enemy'&&same(v,ui.hover));
 const enemyInspection=control&&!u.acted?null:hoveredEnemy;
 const showEnemyRanges=!ui.busy&&!s.outcome&&(ui.allEnemyRanges||enemyInspection);
 const ranges=showEnemyRanges?enemyRanges(s,ui.allEnemyRanges?null:enemyInspection.id):null;
 const focusedRanges=ranges&&ui.allEnemyRanges&&enemyInspection?enemyRanges(s,enemyInspection.id):null;
 const risk=ui.groundAim||ui.aimLocked||p.beam||hoveredEnemy?null:threatPreview(s,ui);
 const draftWeapon=ui.dockWeapon??'attack';
 const range=(pending||ui.aimLocked||ui.groundAim)&&control&&!u.acted&&!ui.busy&&!ui.weaponHover&&['move','attack'].includes(s.mode)
  ?{owner:u.id,mode:draftWeapon,cells:weaponRange(s,u.id,draftWeapon)}
  :rangePreview(s,risk?.approach||hoveredEnemy&&!enemyInspection?{...ui,hover:null}:ui,risk?.approach||hoveredMove);
 const choosingAttack=pending||ui.groundAim||ui.aimLocked||ui.weaponHover||s.mode==='beam'||s.mode==='attack';
 const rangeCells=new Set(choosingAttack&&(pending||!enemyInspection)?range.cells.map(v=>`${v.x},${v.y}`):[]);
 const walk=new Set(),reachable=new Set();
 for(const m of moves){
  const id=key(m.x,m.y);
  reachable.add(id);
  if(m.moveType!=='jump')walk.add(id);
 }
 if(moves.length){
  const origin=s.pendingMove?.origin??u;
  walk.add(key(origin.x,origin.y));
  reachable.add(key(origin.x,origin.y));
  reachable.add(key(u.x,u.y));
  if(!s.pendingMove?.jump)walk.add(key(u.x,u.y));
 }
 if(rangeCells.size&&range.mode!=='salvo')rangeCells.add(key(u.x,u.y));
 const aiming=ui.aimLocked||ui.groundAim;
 const outline=(name,d,color,width,dash='',extra='')=>d?
  '<path class="'+name+'" d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-dasharray="'+(dash||'none')+'" vector-effect="non-scaling-stroke" '+extra+'/>':'';
 const inset=Math.min(14,Math.max(6,760/size));
 // Keep holes and disconnected regions. Counts belong in the tile readout.
 const threatBorders=(area,focus=false)=>{
  if(!area)return '';
  const opacity=focus?1:focusedRanges ? .22 : aiming ? .4 : .9;
  const individual=focus||!ui.allEnemyRanges;
  const path=rangeOutline(new Set(area.attack.keys()),projection,3);
  const paths=(individual?outline('enemy-move-range',rangeOutline(area.move,projection,7),'#ffdc89',1.7,'2 5'):'')+
   outline('threat-edge',path,'#38121e',4.5,'','opacity=".72"')+
   outline('enemy-attack-range',path,'#ff585d',focus?3.2:2.6);
  return '<g opacity="'+opacity+'">'+paths+'</g>';
 };
 const borders='<g class="range-outlines" pointer-events="none">'+
  threatBorders(ranges)+threatBorders(focusedRanges,true)+
  '<g opacity="'+(aiming ? .42 : .68)+'">'+
  outline('move-boundary',rangeOutline(walk,projection),'#56c5ff',aiming?2.2:2.8)+
  outline('jump-boundary',rangeOutline(reachable,projection,0,walk),'#ffda66',2.6,'3 5')+'</g>'+
  outline('attack-range',rangeOutline(rangeCells,projection,inset),'#ff746b',aiming?2.8:2,'8 5',
   'opacity="'+(aiming ? .72 : .5)+'" data-weapon="'+range.mode+'" data-owner="'+range.owner+'"')+'</g>';
 const affected=new Set([...(p.salvo?.hits??[]),...(p.beam?.hits??[]),p.hit].filter(Boolean).map(h=>h.id));
 if(p.hit?.collision?.targetId)affected.add(p.hit.collision.targetId);
 const hitCells=new Set([...affected].map(id=>key(s.units[id].x,s.units[id].y)));
 for(const h of p.structures??[])hitCells.add(key(h.x,h.y));
 const beam=p.beam;
 const cells=[],terrainFaces=[],fires=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const cellKey=key(x,y);
  const t=terrain(x,y,s),selected=same(ui.target,{x,y});
  const lift=projection.lift(x,y);
  if(marks&&projection.iso&&lift){
   const points=[[0,0],[80,0],[80,80],[0,80]].map(([dx,dy])=>{
    const p=projection.ground(x*80+dx,y*80+dy);return {x:p.x,y:p.y-lift,depth:p.y};
   });
   terrainFaces.push({points,height:lift,source:'terrain-top'});
  }
  const rims=projection.iso&&lift?[[1,0,80,0,80,80],[0,1,0,80,80,80],[0,-1,0,0,80,0],[-1,0,0,0,0,80]].map(([dx,dy,x1,y1,x2,y2])=>{
   const drop=lift-projection.lift(x+dx,y+dy);if(drop<=0)return '';
   const steep=elevationAt(s,x,y)-elevationAt(s,x+dx,y+dy)>=2;
   const a=projection.ground(x*80+x1,y*80+y1),b=projection.ground(x*80+x2,y*80+y2);
   const edge=`M${a.x},${a.y-lift} L${b.x},${b.y-lift}`;
   const facing=projection.vector(dx,dy);
   if(marks&&facing.y>0)terrainFaces.push({source:'terrain-wall',points:[{x:a.x,y:a.y-lift,depth:a.y},{x:b.x,y:b.y-lift,depth:b.y},{x:b.x,y:b.y-lift+drop,depth:b.y},{x:a.x,y:a.y-lift+drop,depth:a.y}]});
   return `${facing.y>0?`<path data-orbit-wall="${x*80+x1},${y*80+y1},${x*80+x2},${y*80+y2},${drop}" d="${edge} v${drop} L${a.x},${a.y-lift+drop} Z" fill="${facing.x<0?'#46595d':'#394a4f'}" stroke="#27373c"/>`:''}<path d="${edge}" fill="none" stroke="${steep?'#e5cc99':'#aebfbc'}" stroke-width="${steep?2.3:1.4}" ${steep?'':'stroke-dasharray="4 3"'}/>`;
  }).join(''):'';
  const level=elevationAt(s,x,y);
  const surface=mapOf(s).tiles?factorySurface(x,y,t,mapOf(s)):marks?relaySurface(x,y,t,s.mapId):null;
  const start=`<g class="cell" role="button" tabindex="${same(ui.focus,{x,y})?0:-1}" aria-label="${x+1}열 ${y+1}행 ${surface?.name?surface.name:t==='wreck'?'잔해':t==='cover'?'엄폐':''}${level?` 높이 ${level/2}칸`:''}" data-x="${x}" data-y="${y}">`;
  const end=`
   <rect class="tile-surface" data-surface="${surface?.kind??'grid'}" x="${marks?0:1}" y="${marks?0:1}" width="${marks?80.1:78}" height="${marks?80.1:78}" rx="${marks?0:3}" fill="${surface?.fill??(t==='wreck'?'#24303b':(x+y)%2?'#17232c':'#1a2831')}" stroke="${marks?'none':'#2c3b45'}"/>
   <g class="${t==='fire'?'burn-mark':t==='furnace'?'hazard':'legacy-detail'}">${surface?.detail??''}</g>
   ${(ui.aimLocked&&p.salvo?.cells.some(c=>c.x===x&&c.y===y))||hitCells.has(cellKey)?'<rect class="impact-zone" x="2" y="2" width="76" height="76" fill="#ff892d" fill-opacity="'+(hitCells.has(cellKey) ? .52 : .24)+'" stroke="#ffc178" stroke-width="2" pointer-events="none"/>':''}
   ${ui.dockWeapon&&ui.aimLocked&&same(ui.target,{x,y})?'<rect class="aim-lock" x="4" y="4" width="72" height="72" fill="none" stroke="#fff6c0" stroke-width="5" pointer-events="none"/>':''}
   <g class="legacy-detail">${marks?'':t==='wreck'?'<path d="M13,52 L17,20 L47,13 L67,33 L61,61 L29,67 Z" fill="#3d4c54" stroke="#5e6a6d" stroke-width="2"/><path d="M17,20 L39,40 L67,33 M39,40 L29,67" stroke="#212e38" stroke-width="4"/>':t==='cover'?'<path d="M13,49 L22,36 H64 V51 L55,58 H13 Z" fill="#687267" stroke="#8f9989" stroke-width="2"/>':''}</g>
   ${x===s.objective.x&&y===s.objective.y?'<path d="M40,12 L67,40 L40,68 L13,40 Z" fill="#e5b95615" stroke="#ffd27a" stroke-dasharray="5 4" stroke-width="2"/><text x="40" y="74" fill="#ffd27a" font-size="10" text-anchor="middle">RELAY</text>':''}
   ${selected&&!marks?'<rect x="5" y="5" width="70" height="70" rx="4" fill="none" stroke="#ffd27a" stroke-width="3"/>':''}
   ${projection.iso||marks?'':`<text x="6" y="13" fill="#607582" font-size="9">${String.fromCharCode(65+x)}${y+1}</text>`}</g>${projection.iso&&level&&!marks?`<text x="${projection.point({x,y}).x+16}" y="${projection.point({x,y}).y+4}" fill="#e0ece8" font-size="12">${['0','½','1','1½','2'][level]}</text>`:''}</g>`;
  if(t==='fire')fires.push({x,y,id:'fire-'+x+'-'+y,effect:true});
  cells.push({x,y,start,end,local:start+end,rims,matrix:projection.tile(x,y)});
 }
 const fixed=risk?.beams||announcedBeams(s);
 const moving=!ui.weaponHover&&['move','jump'].includes(s.mode);
 const protectedIds=new Set(p.shield?.protectedIds??[]);
 if(p.hit?.protectedId)protectedIds.add(p.hit.protectedId);
 const protectedTiles=new Map();
 const showProtected=(plan,ids)=>{
  const [dx,dy]=DIRS[plan.dir];
  for(const id of ids){
   const unit=s.units[id],x=unit.x-plan.stop.x,y=unit.y-plan.stop.y,n=x*dx+y*dy;
   if(n<=0||x*dy!==y*dx)continue;
   protectedIds.add(id);
   for(let i=1;i<=n;i++){
    const x=plan.stop.x+dx*i,y=plan.stop.y+dy*i;
    protectedTiles.set(`${x},${y}`,{x,y});
   }
  }
 };
 if(projection.iso&&(s.mapId==='elevation'||mapOf(s).tiles)&&!ui.busy&&!s.outcome){
  for(const plan of fixed){
   const id=plan.stop?.id;if(s.units[id]?.team!=='ally')continue;
   showProtected(plan,shieldForecast(s,id).protectedIds);
  }
 }
 if(marks&&beam?.stop&&p.beamProtected?.length)showProtected({...beam,dir:p.dir},p.beamProtected);
 const warn=tactical(s)&&!ui.busy&&!s.outcome&&!ui.aimLocked&&!ui.groundAim;
 const forecastLoss=warn&&ui.allEnemyRanges?enemyForecast(s):null;
 const lines=(ui.busy||s.outcome||moving&&!(warn&&ui.allEnemyRanges)?[]:fixed).map(plan=>{
  const e=s.units[plan.sourceId],forecast=p.shield?.paths.find(v=>v.id===e.id)||plan,last=forecast.cells.at(-1)||e;
  return `<path class="committed-beam" data-source="${e.id}" d="M${point(e)} L${beamPoint(e,last)}" fill="none" stroke="#ef92ee" stroke-width="4" opacity=".8"/>${projection.iso&&forecast.stop?.kind==='elevation'?`<text transform="translate(${point(forecast.stop)})" y="-17" fill="#ffd27a" font-size="13" text-anchor="middle">▲ 단차 차단</text>`:''}`;
 }).join('');
 const livingUnits=alive(s);if(projection.iso)livingUnits.sort((a,b)=>depth(a)-depth(b));
 const draft=!ui.busy?s.pendingMove:null;
 const physical=livingUnits;
 const depthDisplay=unitDepthDisplay(physical.filter(unit=>ui.hiddenUnit!==unit.id),projection,W,H,ui.depthScale);
 const rearUnits=physical.filter(unit=>depthDisplay.get(unit.id)?.obscured);
 const markerScale=Math.max(.85,Math.min(2.4,80/size));
 const placed=[];
 const rearMarkers=rearUnits.map(unit=>{
  const {x}=projection.point(unit);
  let y=depthDisplay.get(unit.id).markerTop-13*markerScale;
  const spacing=16*markerScale;
  while(placed.some(p=>Math.abs(p.x-x)<spacing&&Math.abs(p.y-y)<spacing))y-=spacing;
  placed.push({x,y});
  const ally=unit.team==='ally';
  const shape=ally?'M0 -6 L6 0 0 6 -6 0Z':'M-7 -5 H7 L0 7Z';
  return `<path data-rear-marker="${unit.id}" data-team="${unit.team}" transform="translate(${x} ${y}) scale(${markerScale})"
    d="${shape}" fill="${ally?'#62caff':'#ff6458'}" stroke="#101a24" stroke-width="1.6" stroke-linejoin="round"/>`;
 }).join('');
 const scenery=(s.mapId==='elevation'||mapOf(s).buildings)&&projection.iso?relayScenery(projection,[...physical,...fires],terrainFaces,intactBuildings(s),moves):null;
 const destination=p.beam?null:risk?.approach?.needsMove?risk.approach:hoveredMove;
 const autoJump=destination?.moveType==='jump';
 let guides=[...protectedTiles.values()].map(({x,y})=>`<g transform="${projection.tile(x,y)}"><rect class="protected-beam-tile" data-protected="${x},${y}" x="6" y="6" width="68" height="68" fill="#7ae7b822" stroke="#a4efca" stroke-width="2" stroke-dasharray="5 4"/></g>`).join('');
 if(warn){
  if(moving&&!ui.allEnemyRanges)for(const plan of fixed){
   const source=s.units[plan.sourceId],last=plan.cells.at(-1);
   if(last)guides+='<path class="ordered-ray" data-source="'+source.id+'" d="M'+point(source)+' L'+beamPoint(source,last)+'" fill="none" stroke="#f4adff" opacity=".82" stroke-dasharray="7 4" stroke-width="1.8" vector-effect="non-scaling-stroke"/>';
  }
  for(const enemy of livingUnits){
   if(enemy.team!=='enemy')continue;
   const order=salvoOrder(s,enemy);
   if(!order)continue;
   for(const tile of order.cells)guides+='<g class="ordered-salvo" transform="'+projection.tile(tile.x,tile.y)+'"><path d="M6 6H74V74H6Z" fill="#fe933324" stroke="#ffbb64" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>'+(same(tile,order.to)?'<path d="M20 20L60 60M60 20L20 60" stroke="#ffc577" stroke-width="6"/>':'')+'</g>';
  }
 }
 if(hoveredEnemy)guides+=`<g transform="${projection.tile(hoveredEnemy.x,hoveredEnemy.y)}"><rect class="enemy-hover-outline" x="2" y="2" width="76" height="76" fill="none" stroke="#ffd1af" stroke-width="3.5" vector-effect="non-scaling-stroke"/></g>`;
 const collision=p.hit?.collision;
 if(p.hit?.pushTo&&p.target){
  const from=p.target,to=p.hit.pushTo;
  guides+=`<path class="push-preview" d="M${point(from)} L${point(to)}" fill="none" stroke="#a2ffe0" stroke-width="3" stroke-dasharray="5 3" marker-end="url(#arrow)"/>`;
 }else if(collision&&p.target){
  const a=projection.point(collision),b=projection.point(p.target),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  guides+=`<path class="collision-preview" d="M${x-8},${y-8}l16,16m0,-16l-16,16" stroke="#ffbd70" stroke-width="4"/>`;
 }

 if(risk&&!moving){
  guides+=risk.ordinary.map(t=>`<path class="possible-threat" data-source="${t.sourceId}" d="M${point(s.units[t.sourceId])} L${point(risk.position)}" fill="none" stroke="#ffbb72" stroke-width="2.5" stroke-dasharray="9 7" opacity=".85"/>`).join('');
  const color=risk.beamCount?'#ef92ee':risk.possibleCount?'#ffbb72':'#9de5d2';
  guides+=`<g class="risk-destination" data-risk-x="${risk.position.x}" data-risk-y="${risk.position.y}" transform="translate(${point(risk.position)})">${marks?'':`<rect x="-36" y="-33" width="72" height="72" rx="7" fill="none" stroke="${color}" stroke-width="4"/>`}<path d="M-7,-18 L7,-18 L0,-7 Z" fill="${color}"/></g>`;
 }
 if(u&&!ui.busy&&s.mode==='beam'&&!ui.aimLocked){
  const angles=Object.values(DIRS).map(([x,y])=>{
   const v=projection.vector(x,y);return Math.atan2(v.y,v.x)*180/Math.PI;
  });
  guides+=`<g class="map-aim" transform="translate(${point(u)})" fill="#a1ffe0" opacity=".8">${angles.map(angle=>`<path transform="rotate(${angle})" d="M56,0 L45,-7 L45,7 Z"/>`).join('')}</g>`;
 }
 if(destination&&!same(destination,u)){
  if(marks)guides+=`<g transform="${projection.tile(destination.x,destination.y)}"><rect class="destination-footprint" x="7" y="7" width="66" height="66" rx="2" fill="none" stroke="${autoJump?'#ffdc91':'#9df2ff'}" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/></g>`;
 }
 const result=destination?.steps&&!same(destination,u)?executeTrial(s,u.id,destination.steps):null;
 const trip=result?trialLegs(s,u.id,result):[];
 const legs=trip.length?trip:draft&&!aiming?[
  {kind:'move',path:draft.jump?draft.path.slice(0,-1):draft.path},
  ...(draft.jump?[{kind:'jump',path:draft.path.slice(-2)}]:[])
 ]:[];
 if(legs.length){
  const route=legs.map(({kind,path})=>{
   if(path.length<2)return '';
   const points=path.map(projection.point),a=points[0],b=points.at(-1),jump=kind==='jump';
   const d=jump?`M${coords(a)} Q${(a.x+b.x)/2},${Math.min(a.y,b.y)-55} ${coords(b)}`:'M'+points.map(coords).join(' L');
   return `<path class="move-path${jump?' jump-path':''}" d="${d}" fill="none" stroke="${jump?'#ffd164':'#71ceff'}" stroke-width="2.4" stroke-dasharray="${jump?'6 4':'1 5'}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  }).join('');
  guides+=`<g ${trip.length?'data-preview-route':'data-draft-route'}>${route}</g>`;
  const burn=result&&fireCost(result.state,result.state.pendingMove?.path??[]);
  if(burn)guides+=`<g data-fire-cost="${burn}" transform="translate(${point(destination)})"><rect x="-27" y="-37" width="54" height="19" rx="4" fill="#391e16"/><text text-anchor="middle" y="-23" fill="#ffb071" font-size="12">화염 −${burn}</text></g>`;
 }
 if(u&&p.attackLine){
  const {kind,to}=p.attackLine,isBeam=kind==='beam';
  const end=isBeam?beamPoint(u,to):point(to);
  const path=`M${point(u)} L${end}`;
  guides+=`<g class="attack-line ${isBeam?'beam-preview':'shot-line'}" data-from="${u.x},${u.y}" data-to="${to.x},${to.y}">
   <path d="${path}" fill="none" stroke="#291b26" stroke-width="5" opacity=".7" vector-effect="non-scaling-stroke"/>
   <path d="${path}" fill="none" stroke="${isBeam?'#ebadff':'#ffac94'}" stroke-width="2.5" ${isBeam?'':'stroke-dasharray="2 5"'} stroke-linecap="round" vector-effect="non-scaling-stroke"/>
   <circle transform="translate(${end})" r="6" fill="none" stroke="${isBeam?'#ebadff':'#ffac94'}" stroke-width="2" vector-effect="non-scaling-stroke"/>
  </g>`;
 }
 const origin=u&&s.pendingMove?.id===u.id?s.pendingMove.origin:null;
 if(origin)guides+=`<g transform="translate(${point(origin)})"><rect x="-30" y="-28" width="60" height="60" rx="6" fill="none" stroke="#9edecf" stroke-dasharray="4 4"/><text y="8" text-anchor="middle" fill="#9edecf" font-size="13">출발</text></g>`;
 const units=physical.map(v=>{
  const c=CLASSES[v.type],selected=v.id===s.selected,healthUnit={...v,...ui.hitHealth?.[v.id]};
  let hit=p.salvo?.hits.find(h=>h.id===v.id)||beam?.hits.find(h=>h.id===v.id)||(p.hit?.id===v.id?p.hit:collision?.targetId===v.id?{damage:collision.damage}:null);
  const targetable=!!hit;
  const label=packaged(v)?mechOf(v).name:size<34?{tempest:'템',shield:'방',scout:'기',line:'전',cannon:'관',sniper:'저'}[v.type]:short?{tempest:'템페',shield:'방패',scout:'기동',line:'전열',cannon:'관통',sniper:'저격'}[v.type]:c.name;
  if(s.pendingMove?.id===v.id){
   const burn=fireCost(s,s.pendingMove.path);
   if(burn)hit={damage:(hit?.damage??0)+burn};
  }
  const loss=size>=38&&forecastLoss?.get(v.id);
  const damage=hit?.damage||0;
  const badgeWidth=(v.shieldHp?119:68)*Math.max(1,80/size);
  const facing=ui.attackFacing?.id===v.id?ui.attackFacing.direction:selected&&beam?p.dir:null;
  const screenSide=projection.iso?sideFor(spriteOrientation(v,livingUnits,selected?p.target:null,facing)):facing;
  const heightOffset=projection.iso?spriteGroundOffset(v.type):0;
  const meterY=combined?(projection.iso?-62:-30):(projection.iso?12:31);
  const covered=!!scenery?.covered.get(v.id)?.length;
  const ringMask=covered?`mask="url(#cover-${v.id})" `:"";
  const {scale=1,obscured=false}=depthDisplay.get(v.id)??{};
  // Only projection owns this anchor. Temporary flight and impact offsets
  // belong to its child, even when the same SVG survives a camera change.
  const anchor=projection.point(v);
  return {id:v.id,html:`<g class="map-unit ${ui.hiddenUnit===v.id?'anim-hidden':''}" data-unit="${v.id}" data-occluded="${covered}" data-rear-obscured="${obscured}" pointer-events="none" style="transform:translate(${anchor.x}px,${anchor.y}px)!important;translate:none!important">
   <g class="unit-motion">
   <g class="world-fixed">
   ${combined?teamRing(v.team,projection.iso,ringMask):marks?`<ellipse ${ringMask}class="team-ring" data-team="${v.team}" rx="24" ry="${projection.iso?9:12}" cy="${projection.iso?0:26}" fill="none" stroke="${v.team==='enemy'?'#ffad94':'#a7edff'}" ${v.team==='enemy'?'stroke-dasharray="5 3"':''} stroke-width="2" vector-effect="non-scaling-stroke"/>`:projection.iso?`<polygon class="unit-footprint" points="${footprint}" fill="#10222c60" stroke="${selected?'#8ff7dc':v.team==='enemy'?'#e68d89':'#759e9a'}" stroke-width="${selected?2:1.2}"/>`:selected?'<rect x="-36" y="-33" width="72" height="72" rx="7" fill="#6dddc312" stroke="#8ff7dc" stroke-width="2"/>':range.owner===v.id?'<rect x="-34" y="-31" width="68" height="68" rx="5" fill="none" stroke="#edb9bb" stroke-dasharray="4 4" stroke-width="2"/>':''}
   ${(combined||marks)&&selected?groundMark('selected-corners',combined?'#ffcf56':'#a8fbe3'):''}
   ${marks&&!selected&&hit?groundMark('target-brackets','#ff9c91'):!marks&&targetable?'<path d="M-30,-26 h10 M-30,-26 v10 M30,-26 h-10 M30,-26 v10" fill="none" stroke="#ffd27a" stroke-width="3"/>':''}
   ${!moving&&hoveredEnemy?.id!==v.id&&risk?.ordinary.some(t=>t.sourceId===v.id)?'<g class="threat-source possible-source"><rect x="-35" y="-32" width="70" height="70" rx="6" fill="none" stroke="#ffbb72" stroke-width="3" stroke-dasharray="6 4"/><path d="M-32,-20 L-23,-4 L-41,-4 Z" fill="#ffbb72"/></g>':''}
   ${!moving&&risk?.beams.some(t=>t.sourceId===v.id&&t.relevant)?'<g class="threat-source beam-source"><path d="M-32,-23 L-22,-13 L-32,-3 L-42,-13 Z" fill="#ef92ee"/></g>':''}
   </g>${covered?`<g class="covered-hull" mask="url(#cover-${v.id})">`:'<g>'}${hoverSprite(v,livingUnits,selected?p.target:null,screenSide,projection.iso,scale)}${shieldArc(selected&&p.shield?{...v,guarding:true}:v,projection.iso)}</g><g class="world-fixed">
   ${v.team==='ally'&&v.acted?'<g class="spent-mark" transform="translate(26,-14)"><circle/><text text-anchor="middle" dominant-baseline="central">✓</text></g>':''}
   <g class="unit-readout">
   <g transform="translate(0,${meterY})" role="img" aria-label="${healthLabel(healthUnit)}${damage?` · 예상 ${healthLabel({...healthUnit,...healthAfterDamage(healthUnit,damage)})}`:''}">${healthMeter(healthUnit,damage)}${v.guarding?'<path class="guard-badge" aria-label="방어 중" transform="translate(33,-3)" d="M0 -8L8 -5V1L5 6L0 9L-5 6L-8 1V-5Z" fill="#6ce5ff" stroke="#10233c" stroke-width="2"/>':''}</g>
   ${v.bladeGuard?`<path class="guard-badge" aria-label="검방 연계 준비" transform="translate(33,${meterY-3})" d="M0 -8L8 -5V1L5 6L0 9L-5 6L-8 1V-5Z" fill="#bc9aff" stroke="#402c5c" stroke-width="2"><title>검방 연계 · 첫 직사 또는 근접 피해 −1</title></path>`:''}
   ${fieldBadge(v,meterY,size)}
   <text class="unit-label ${v.team==='enemy'?'enemy-label':''}" x="0" y="${(v.type==='shield'?-37:-32)+heightOffset}" text-anchor="middle">${v.type==='cannon'&&size>=34?`관통 ${beamDamage(v)}`:label}${v.team==='enemy'&&size>=34?' ▾':''}</text>
   <text aria-hidden="true" class="hp-label" x="32" y="${meterY+4}">${healthUnit.hp}</text></g>
   ${loss?'<g class="forecast-badge danger-estimate" data-loss="'+loss.loss+'"><rect x="-'+22*markerScale+'" width="'+44*markerScale+'" rx="3"/><text class="forecast-label" text-anchor="middle" style="fill:#ffbc93">'+(loss.defeat?'격파 위험':'−'+loss.loss)+'</text></g>':''}
   ${v.slow&&!ui.busy?'<text x="21" y="-19" fill="#ffd56b" font-size="15" stroke="#131a22" stroke-width="3" paint-order="stroke">↓'+v.slow+'</text>':''}
   ${hit&&!loss?`<g class="forecast-badge hit-hp"><rect x="-${badgeWidth/2}" width="${badgeWidth}" rx="3"/><text class="forecast-label ${v.team==='ally'&&damage?'friendly-warning':''}" x="0" text-anchor="middle">${damageLabel(v,hit)}</text></g>`:''}
   ${protectedIds.has(v.id)&&!hit&&!loss?'<g class="forecast-badge"><rect x="-37" width="74" rx="3"/><text class="forecast-label" x="0" text-anchor="middle" fill="#97ffe2">◆ 보호</text></g>':''}
   </g>${projection.iso&&s.pendingMove?.id!==v.id?`<rect data-board-unit="${v.id}" data-board-x="${v.x}" data-board-y="${v.y}" x="-14" y="-25" width="28" height="36" fill="transparent" pointer-events="all" style="cursor:pointer"/>`:''}</g></g>`};
 });
 if(beam?.stop)guides+=`<g transform="translate(${point(beam.stop)})"><circle class="beam-stop" r="${projection.iso?22:34}" fill="none" stroke="#ffd27a" stroke-width="3" stroke-dasharray="5 4"/>${beam.stop.kind==='elevation'?'<text text-anchor="middle" y="-26" fill="#ffd27a" font-size="12">▲ 단차 차단</text>':beam.stop.kind==='wreck'&&!beam.structures?'<text text-anchor="middle" y="-26" fill="#ffd27a" font-size="12">잔해 차단</text>':beam.stop.kind==='shield'?'<text text-anchor="middle" y="22" fill="#ffd27a" font-size="12">◆ 방패 차단</text>':''}</g>`;
 if(projection.iso)cells.sort((a,b)=>depth(a)-depth(b));
 if(!ui.busy)for(const h of p.structures??[]){
  const pos=projection.point(h),label=h.after?'내구 '+h.hp+'→'+h.after:'파괴 '+h.hp+'→0';
  guides+=`<g transform="translate(${point(h)})">${groundMark('target-brackets','#ffb557')}</g>`;
  guides+='<g data-structure-preview="'+h.x+','+h.y+'" transform="translate('+pos.x+' '+(pos.y-(projection.iso?29:0))+')"><rect x="-34" y="-11" width="68" height="22" rx="4" fill="#26180e" stroke="#ffb557"/><text text-anchor="middle" y="4" fill="#ffda92" font-size="12" font-weight="bold">'+label+'</text></g>';
 }
 const defs=`${scenery?.masks??''}<marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#a2ffe0"/></marker><pattern id="hp-loss" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f3a09b"/><path d="M0,6 L6,0" stroke="#702d43" stroke-width="2"/></pattern><pattern id="shield-loss" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#8fc9ff"/><path d="M0,6 L6,0" stroke="#264c78" stroke-width="2"/></pattern>`;
 const ground=`${fires.map(f=>groundFire(f,projection,scenery)).join('')}${borders}`;
 return {cells,defs,ground,buildings:scenery?.art??"",guides:lines+guides,units,rear:rearMarkers,busy:ui.busy,scenery,u,risk,range,showEnemyRanges,forecastLoss,directHit:p.hit,
  get markup(){return `<defs>${defs}</defs><g class="board-world">${cells.map(tileMarkup).join('')}${ground}<g class="relay-buildings" pointer-events="none">${scenery?.art??''}</g><g class="world-fixed tactical-guides" pointer-events="none">${lines}${guides}</g>${units.map(unit=>unit.html).join('')}<g class="world-fixed rear-unit-markers" pointer-events="none" aria-hidden="true">${rearMarkers}</g></g>`;
 }};
}

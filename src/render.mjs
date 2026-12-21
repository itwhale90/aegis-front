import {W,H,CLASSES,DIRS,terrain,MAX_TURN} from './data.mjs';
import {alive,reachable,moveOptions,movePath,shot,inShotRange,traceBeam,canControl} from './rules.mjs';
import {preview,cancelLabel} from './planning.mjs';
import {icon,shieldArc} from './sprites.mjs';
import {renderContext} from './context-menu.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
const point=p=>`${p.x*80+40},${p.y*80+37}`;

export function render(s,ui){
 document.body.dataset.busy=String(ui.busy);
 const focusCell=document.activeElement?.closest?.('[data-x]');
 const focusPosition=focusCell?{x:focusCell.dataset.x,y:focusCell.dataset.y}:null;
 document.body.classList.toggle('side',s.layout==='side');
 const u=s.units[s.selected],control=canControl(s,u),p=preview(s,ui);
 const moves=control&&!u.acted&&!ui.busy?(s.mode==='jump'?reachable(s,u.id,true):s.mode==='move'?moveOptions(s,u.id):[]):[];
 const hoveredMove=s.mode==='move'&&ui.hover?moves.find(v=>same(v,ui.hover)):null;
 const rangeSource=hoveredMove?{...u,x:hoveredMove.x,y:hoveredMove.y}:u;
 const beam=p.beam,board=$('board'),short=board.getBoundingClientRect().width<650;
 const cells=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const t=terrain(x,y),m=moves.some(v=>v.x===x&&v.y===y),selected=same(ui.target,{x,y});
  cells.push(`<g class="cell" role="button" tabindex="${same(ui.focus,{x,y})?0:-1}" aria-label="${x+1}열 ${y+1}행 ${t==='wreck'?'잔해':t==='cover'?'엄폐':''}" data-x="${x}" data-y="${y}" transform="translate(${x*80},${y*80})">
   <rect x="1" y="1" width="78" height="78" rx="3" fill="${t==='wreck'?'#24303b':(x+y)%2?'#17232c':'#1a2831'}" stroke="#2c3b45"/>
   ${m?`<rect x="4" y="4" width="72" height="72" rx="3" fill="${s.mode==='jump'?'#ffd27a':'#60c8bc'}" opacity=".17"/><${s.mode==='jump'?'path d="M40,32 L48,40 L40,48 L32,40 Z"':'circle cx="40" cy="40" r="3"'} fill="${s.mode==='jump'?'#ffd27a':'#83e9d0'}"/>`:''}
   ${control&&!ui.busy&&!u.acted&&['move','attack','suppress'].includes(s.mode)&&t!=='wreck'&&inShotRange(s,rangeSource,{x,y})?'<rect class="shot-range" x="10" y="10" width="60" height="60" rx="3" fill="none" stroke="#d0a978" stroke-dasharray="3 5" opacity=".45"/>':''}
   ${beam?.cells.some(v=>v.x===x&&v.y===y)?'<rect x="7" y="7" width="66" height="66" fill="#dcabff" opacity=".18"/>':''}
   ${t==='wreck'?'<path d="M13,52 L17,20 L47,13 L67,33 L61,61 L29,67 Z" fill="#3d4c54" stroke="#5e6a6d" stroke-width="2"/><path d="M17,20 L39,40 L67,33 M39,40 L29,67" stroke="#212e38" stroke-width="4"/>':t==='cover'?'<path d="M13,49 L22,36 H64 V51 L55,58 H13 Z" fill="#687267" stroke="#8f9989" stroke-width="2"/>':''}
   ${x===s.objective.x&&y===s.objective.y?'<path d="M40,12 L67,40 L40,68 L13,40 Z" fill="#e5b95615" stroke="#ffd27a" stroke-dasharray="5 4" stroke-width="2"/><text x="40" y="74" fill="#ffd27a" font-size="10" text-anchor="middle">RELAY</text>':''}
   ${selected?'<rect x="5" y="5" width="70" height="70" rx="4" fill="none" stroke="#ffd27a" stroke-width="3"/>':''}
   <text x="6" y="13" fill="#607582" font-size="9">${String.fromCharCode(65+x)}${y+1}</text></g>`);
 }
 const lines=alive(s).filter(v=>v.team==='enemy'&&v.type==='cannon').map(e=>{
  const forecast=p.shield?.paths.find(v=>v.id===e.id)||traceBeam(s,e.id,'W'),last=forecast.cells.at(-1)||e;
  return `<path class="threat-line" d="M${point(e)} L${point(last)}" fill="none" stroke="#de7870" stroke-width="2" stroke-dasharray="7 6" opacity=".65"/>`;
 }).join('');
 const activePath=hoveredMove?movePath(s,u.id,hoveredMove):null;
 let guides='';
 if(hoveredMove&&!same(hoveredMove,u))guides+=`<g class="destination-ghost" transform="translate(${point(hoveredMove)})" opacity=".3">${icon(u)}</g>`;
 if(activePath?.length>1)guides+=`<polyline class="move-path" points="${activePath.map(point).join(' ')}" fill="none" stroke="#a2ffe0" stroke-width="3" stroke-dasharray="5 3" marker-end="url(#arrow)"/>`;
 const jumpEnd=s.mode==='jump'?(ui.target||ui.hover):null;
 if(u&&jumpEnd&&moves.some(v=>same(v,jumpEnd)))guides+=`<path class="jump-path" d="M${point(u)} Q${(u.x+jumpEnd.x+1)*40},${Math.min(u.y,jumpEnd.y)*80-20} ${point(jumpEnd)}" fill="none" stroke="#ffd27a" stroke-width="3" stroke-dasharray="5 4"/>`;
 if(u&&beam?.cells.length)guides+=`<polyline class="beam-preview" points="${[u,...beam.cells].map(point).join(' ')}" fill="none" stroke="#dfb2ff" stroke-width="9" opacity=".55"/>`;
 const origin=u&&s.pendingMove?.id===u.id?s.pendingMove.origin:null;
 if(origin)guides+=`<g transform="translate(${point(origin)})"><rect x="-30" y="-28" width="60" height="60" rx="6" fill="none" stroke="#9edecf" stroke-dasharray="4 4"/><text y="8" text-anchor="middle" fill="#9edecf" font-size="13">출발</text></g>`;
 const units=alive(s).map(v=>{
  const c=CLASSES[v.type],selected=v.id===s.selected;
  const hit=beam?.hits.find(h=>h.id===v.id)||(p.hit?.id===v.id?p.hit:null);
  const targetable=control&&!u.acted&&v.team==='enemy'&&shot(s,u.id,v.id,s.mode==='suppress');
  const label=short?{shield:'방패',scout:'기동',line:'전열',cannon:'포격'}[v.type]:c.name;
  const damage=hit?.damage||0;
  return `<g class="map-unit ${ui.hiddenUnit===v.id?'anim-hidden':''}" data-unit="${v.id}" pointer-events="none" transform="translate(${point(v)})" opacity="${v.acted&&v.team==='ally'?'.65':'1'}">
   ${selected?'<rect x="-36" y="-33" width="72" height="72" rx="7" fill="#6dddc312" stroke="#8ff7dc" stroke-width="2"/>':''}
   ${targetable?'<path d="M-30,-26 h10 M-30,-26 v10 M30,-26 h-10 M30,-26 v10" fill="none" stroke="#ffd27a" stroke-width="3"/>':''}
   ${icon(v)}${shieldArc(selected&&p.shield?{...v,shield:{dir:p.dir,charge:2}}:v)}
   <rect class="hp-bg" x="-27" y="29" width="54" height="5" fill="#091219"/>
   <rect class="hp-fill" x="-27" y="29" width="${54*v.hp/c.hp}" height="5" fill="${v.team==='ally'?'#76dfba':'#f68c84'}"/>
   ${damage?`<rect class="hp-fill predicted-damage" x="${-27+54*Math.max(0,v.hp-damage)/c.hp}" y="29" width="${54*Math.min(v.hp,damage)/c.hp}" height="5" fill="#ffe7a4"/>`:''}
   <text class="unit-label" x="0" y="-29" text-anchor="middle">${label}${v.team==='enemy'?' ▾':''}</text>
   <text class="hp-label" x="29" y="34">${v.hp}</text>
   ${hit?`<g class="forecast-badge"><rect x="-37" width="74" rx="3"/><text class="forecast-label ${v.team==='ally'&&damage?'friendly-warning':''}" x="0" text-anchor="middle">${hit.blocked?'◆ 차단':`${v.team==='ally'?'⚠ ':''}−${damage}`}</text></g>`:''}
   ${p.shield?.protectedIds.includes(v.id)?'<g class="forecast-badge"><rect x="-37" width="74" rx="3"/><text class="forecast-label" x="0" text-anchor="middle" fill="#97ffe2">◆ 보호</text></g>':''}
   </g>`;
 }).join('');
 if(beam?.stop)guides+=`<circle class="beam-stop" cx="${beam.stop.x*80+40}" cy="${beam.stop.y*80+37}" r="34" fill="none" stroke="#ffd27a" stroke-width="3" stroke-dasharray="5 4"/>`;
 board.innerHTML=`<defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#a2ffe0"/></marker></defs>${cells.join('')}<g pointer-events="none">${lines}${guides}</g>${units}`;
 board.style.setProperty('--label-scale',Math.max(1,960/board.getBoundingClientRect().width));
 if(focusPosition)board.querySelector(`[data-x="${focusPosition.x}"][data-y="${focusPosition.y}"]`)?.focus({preventScroll:true});
 $('turn').innerHTML=`TURN ${String(s.turn).padStart(2,'0')} / ${MAX_TURN}<small>${s.outcome?'작전 종료':ui.busy?'행동 연출 중':'아군 행동 단계'}</small>`;
 $('status').textContent=ui.busy?(ui.animLabel||'행동 재생 중'):ui.message||'클릭 이동 · 적 클릭 공격 준비 · 우클릭 / Esc 한 단계 뒤로';
 $('end-turn').disabled=ui.busy||!!s.outcome;
 $('layout').textContent=`UI 시안: ${s.layout==='side'?'옆 패널형':'하단형'}`;
 const focused=document.activeElement?.id;
 $('command').innerHTML=command(s,ui,u,p);
 if(focused&&['execute','cancel'].includes(focused))$(focused)?.focus({preventScroll:true});
 $('squad').innerHTML=Object.values(s.units).filter(v=>v.team==='ally').map(v=>`<button data-select="${v.id}" class="${v.id===s.selected?'selected':''}" ${v.hp<=0?'disabled':''}><b style="color:${CLASSES[v.type].color}">${CLASSES[v.type].name} ${v.acted?'✓':''}</b><small>${esc(v.name.split(' / ')[0])} · ${v.hp>0?`HP ${v.hp}/${CLASSES[v.type].hp}`:'전투 불능'}</small></button>`).join('');
 $('latest').textContent=s.log[0];$('log').innerHTML=s.log.map(l=>`<li>${esc(l)}</li>`).join('');
 $('result').hidden=!s.outcome||ui.busy;
 if(s.outcome)$('result').innerHTML=`<span class="eyebrow">OPERATION REPORT</span><h2>${s.outcome==='victory'?'MISSION CLEAR':'MISSION FAILED'}</h2><p>${s.outcome==='victory'?'중계 기지 확보. 통신망이 연결되었습니다.':'다른 사선으로 접근해보세요.'}</p><p>${s.turn}턴 · 생존 ${alive(s).filter(v=>v.team==='ally').length}/4기</p><button data-new class="primary">다른 전술로 재도전</button>`;
 $('command').classList.toggle('compact-command',!ui.fullControls);
 renderContext(s,ui);
}

function command(s,ui,u,p){
 if(!u)return '<div class="empty-command"><b>지휘할 아군을 선택하세요</b><p>기체 클릭 · Tab 다음 아군 · 우클릭 / Esc 취소</p></div>';
 const c=CLASSES[u.type],control=canControl(s,u),disabled=ui.busy||!control||u.acted;
 const btn=(mode,title,sub,off=false)=>`<button data-mode="${mode}" class="${s.mode===mode?'active':''}" ${disabled||off?'disabled':''}>${title}<small>${sub}</small></button>`;
 let actions=btn('move','↗ 이동',`${Math.max(1,c.move-u.slow)}칸 · 클릭으로 재배치`,moveOptions(s,u.id).length<=1);
 actions+=btn('attack','1 · 기본 사격',`실탄 ${c.shotDamage??c.damage} · 사거리 ${c.shotRange??c.range}`);
 const skillMode={shield:'shield',scout:'jump',line:'suppress',cannon:'beam'}[u.type];
 actions+=btn(skillMode,`2 · ${c.skill}`,u.type==='scout'?'3칸 도약 · 행동 종료':c.description,u.type==='cannon'&&u.moved);
 actions+=btn('wait','✓ 대기 / 점령','현재 위치·행동 확정');
 let title='이동할 칸을 클릭하세요',description='범위는 출발점 기준입니다. 적을 클릭하면 사격 가능한 최소 이동 위치를 제안합니다.';
 let button='행동 선택',ready=false;
 if(!control){title=u.hp<=0?'전투 불능':'적 기체 정보';description=u.hp<=0?'다른 아군을 선택해 지휘를 계속하세요.':c.description;}
 else if(u.acted){title='행동 완료';description='다른 아군을 선택하세요. Tab으로 다음 기체를 고를 수 있습니다.';}
 else if(s.mode==='move'&&u.moved){title=s.pendingMove?.id===u.id?'이동 위치 재지정 가능':'이동 확정됨';description=s.pendingMove?.id===u.id?'출발점 기준 범위 안을 다시 클릭하세요. 이동 취소로 원위치에 복귀합니다.':'다른 전투 행동이 진행되어 이전 이동은 확정되었습니다.';}
 if(!disabled){
  if(['attack','suppress'].includes(s.mode)){
   title=p.target?`${p.target.name} 사격 예상`:'적을 클릭하세요';
   description=p.hit?`HP ${p.target.hp} → ${Math.max(0,p.target.hp-p.hit.damage)} · 피해 ${p.hit.damage}${p.hit.slow?' · 다음 이동 −2':''}`:'현재 턴에 공격할 수 있는 위치를 찾습니다. 공격 전까지 피해는 적용되지 않습니다.';
   if(p.target&&!p.hit)description='사거리 또는 사선이 닿지 않습니다. 다른 위치나 대상을 선택하세요.';
   button=s.mode==='suppress'?'견제 사격 확정':'공격 확정';ready=!!p.hit;
  }else if(s.mode==='jump'){
   title='도약 · 행동 종료';description='금색 착지 칸을 선택하세요. 곡선 궤적은 장애물·기체를 넘어갑니다.';
   ready=!!ui.target&&reachable(s,u.id,true).some(v=>same(v,ui.target));button='여기로 도약 · 행동 종료';
  }else if(s.mode==='shield'){
   title=`방패 ${ui.aimLocked?'방향 고정':'방향 미리보기'}`;
   description=`예고 빔 ${p.shield.blocks}회 차단 · 내구 2 → ${p.shield.charge} / ${p.shield.protectedIds.map(id=>s.units[id].name.split(' / ').at(-1)).join(', ')||'보호 대상 없음'}`;
   button='방패 전개 확정';ready=ui.aimLocked;
  }else if(s.mode==='beam'){
   title=`빔 ${ui.aimLocked?'사선 고정':'조준 중 · 방향을 클릭해 고정'}`;
   description=p.beam.hits.map(h=>`${s.units[h.id].team==='ally'?'⚠ 아군 ':''}${CLASSES[s.units[h.id].type].name} ${h.blocked?'차단':`−${h.damage}`}`).join(' / ')||'피격 대상 없음';
   if(p.beam.stop?.kind==='wreck')description+=' · 잔해 차단';
   button=p.beam.hits.some(h=>s.units[h.id].team==='ally'&&h.damage)?'⚠ 아군 포함 빔 발사':'빔 발사 확정';ready=ui.aimLocked&&!u.moved;
  }else if(s.mode==='wait'){title='현재 위치에서 행동을 종료합니다';description='임시 이동을 확정합니다. 중계기에 있다면 점령합니다.';button='대기 / 점령 확정';ready=true;}
 }
 if(ui.busy){title=ui.animLabel||'행동 재생 중';description='전투 결과는 저장되었습니다. 연출 중에도 다른 기체의 정보를 살펴볼 수 있습니다.';button='연출 재생 중';ready=false;}
 const dirs=!disabled&&['beam','shield'].includes(s.mode)?`<div class="directions">${Object.keys(DIRS).map((d,i)=>`<button data-dir="${d}" class="${p.dir===d?'active':''}" aria-label="${['북쪽','동쪽','남쪽','서쪽'][i]}">${['↑','→','↓','←'][i]}</button>`).join('')}</div>`:'';
 const inspected=ui.inspect&&s.units[ui.inspect];
 const compact=`<div class="selection-strip"><div><b style="color:${c.color}">${c.name}</b> <span>HP ${u.hp}/${c.hp} · ${u.acted?'행동 완료':'행동 가능'}</span><small>${ui.busy?esc(title):'기체 재클릭: 대기·고유 행동 / 적 클릭: 공격 메뉴'}</small></div><div><button id="unit-actions" ${disabled?'disabled':''}>행동 ⋯</button>${s.pendingMove?.id===u.id?`<button id="undo-move" ${ui.busy?'disabled':''}>↶ 이동 취소</button>`:''}<button id="toggle-controls" aria-expanded="${!!ui.fullControls}">${ui.fullControls?'명령 접기':'전체 명령'}</button></div></div>`;
 return compact+`<div class="full-command" ${!ui.fullControls?'hidden':''}><div class="unit-info"><div class="unit-title" style="color:${c.color}">${c.name} <span class="unit-code">${c.label}</span></div><div class="unit-meta">${esc(u.name)}</div><div class="hp-track"><i style="width:${u.hp/c.hp*100}%"></i></div><div class="unit-meta">HP ${u.hp}/${c.hp} · ${u.acted?'행동 완료':u.moved?'이동 중 · 행동 가능':'행동 가능'}</div><button id="auto-approach" class="mini" aria-pressed="${s.autoApproach!==false}">적 클릭 자동 접근: ${s.autoApproach===false?'끔':'켬'}</button></div>
  <div class="actions">${actions}</div><div class="preview"><div><strong>${esc(title)}</strong><p>${esc(description)}</p>${p.target?'<button id="inspect-target" class="mini">대상 정보</button>':''}${inspected?`<div class="inspect">${esc(inspected.name)} · HP ${inspected.hp}/${CLASSES[inspected.type].hp}<br>${CLASSES[inspected.type].description}<button id="close-inspect" class="mini">닫기</button></div>`:''}</div>${dirs}<div class="confirm"><button id="cancel">${cancelLabel(s,ui)}</button><button id="execute" class="primary" ${!ready||disabled?'disabled':''}>${button} →</button></div></div></div>`;
}

import {CLASSES,DIRS} from './data.mjs';
import {alive,shot,reachable,moveOptions,canControl} from './rules.mjs';
import {preview} from './planning.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=u=>u.name.split(' / ').at(-1);
const skillMode={shield:'shield',scout:'jump',line:'suppress',cannon:'beam'};

export function renderContext(s,ui){
 const host=document.getElementById('context-menu'),u=s.units[s.selected];
 if(!host)return;
 if(!ui.menu||!u||ui.busy||s.outcome){host.hidden=true;return;}
 // Do not cover potential targets/landing tiles while the player is choosing one.
 if(ui.menu.kind==='action'&&['attack','suppress','jump'].includes(s.mode)&&!ui.target){host.hidden=true;return;}
 const p=preview(s,ui),enemy=ui.menu.kind==='enemy',self=ui.menu.kind==='self';
 const title=enemy&&p.target?name(p.target):name(u);
 const button=(mode,label,detail,off=false)=>`<button data-context-mode="${mode}" ${off?'disabled':''} class="context-choice ${s.mode===mode&&ui.menu.stage==='confirm'?'chosen':''}"><b>${label}</b><small>${esc(detail)}</small></button>`;
 let body='',footer='',subtitle=enemy&&p.target?`HP ${p.target.hp}/${CLASSES[p.target.type].hp} · ${name(u)}의 행동`:`HP ${u.hp}/${CLASSES[u.type].hp} · 현재 칸에서 행동`;
 if(!canControl(s,u)||u.acted){
  body='<p>이 기체의 행동이 끝났습니다.</p>'+(alive(s).some(v=>v.team==='ally'&&!v.acted)?'<button data-context-next>다음 행동 가능한 아군 →</button>':'<button data-context-end class="primary">아군 턴 종료 →</button>');
 }else if(enemy){
  const t=p.target;
  if(t){
   for(const mode of u.type==='line'?['attack','suppress']:['attack']){
    const h=shot(s,u.id,t.id,mode==='suppress');
    const selected=s.mode===mode&&ui.menu.stage==='confirm'&&h;
    body+=`<div class="context-action-row">${button(mode,mode==='suppress'?'견제 사격':'기본 사격',h?`피해 ${h.damage} · HP ${t.hp} → ${Math.max(0,t.hp-h.damage)}${h.slow?' · 이동 −2':''}`:'사거리 밖 또는 잔해에 막힘',!h)}${selected?`<button id="ctx-execute" data-context-execute class="primary" aria-label="${mode==='suppress'?'견제 사격':'기본 사격'} 확정">확정</button>`:''}</div>`;
   }
   if(u.type==='cannon')body+=button('beam','초고출력 빔',u.moved?'이동 후 사용 불가':'직선 관통 · 아군도 피격',u.moved);
   footer+='<p class="context-hint">무장 선택 → 피해 확인 → 바로 옆에서 확정</p>';
   footer+='<div class="context-links"><button data-context-info class="context-link">대상 정보</button><button data-context-move class="context-link">이동 위치 다시 선택</button></div>';
  }else body='<p>대상을 다시 선택하세요.</p>';
 }else if(self){
  body=button('attack','기본 사격','적을 선택해 피해 확인');
  body+=button(skillMode[u.type],CLASSES[u.type].skill,u.type==='scout'?'착지 칸 선택 · 행동 종료':CLASSES[u.type].description,u.type==='cannon'&&u.moved);
  body+='<button data-context-wait class="context-choice"><b>✓ 대기 / 점령</b><small>현재 위치에서 행동 종료</small></button>';
  body+=`<div class="context-links"><button data-context-move class="context-link" ${moveOptions(s,u.id).length<=1?'disabled':''}>이동 재지정</button>${s.pendingMove?.id===u.id?'<button data-context-undo class="context-link">↶ 이동 취소</button>':''}</div>`;
 }else{
  let ready=false,confirm='확정';
  if(['beam','shield'].includes(s.mode)){
   body+=`<p class="context-hint">${s.mode==='beam'?'빔':'방패'} 방향 선택 · 전장 클릭으로도 지정 가능</p><div class="context-directions">${Object.keys(DIRS).map((d,i)=>`<button data-context-dir="${d}" aria-label="${['북쪽','동쪽','남쪽','서쪽'][i]}" class="${p.dir===d?'chosen':''}">${['↑','→','↓','←'][i]}</button>`).join('')}</div>`;
   if(s.mode==='shield'){
    body+=`<p class="context-forecast">예고 빔 <b>${p.shield.blocks}회 차단</b><br>${p.shield.protectedIds.map(id=>esc(name(s.units[id]))).join(', ')||'현재 보호 대상 없음'}${p.shield.protectedIds.length?' 보호':''}</p>`;
    confirm='방패 전개 확정';
   }else{
    const warning=p.beam.hits.some(h=>h.damage&&s.units[h.id].team==='ally');
    body+=`<p class="context-forecast ${warning?'context-warning':''}">${p.beam.hits.map(h=>`${s.units[h.id].team==='ally'&&h.damage?'⚠ 아군 ':''}${esc(name(s.units[h.id]))} ${h.blocked?'차단':`−${h.damage}`}`).join('<br>')||'피격 대상 없음'}${p.beam.stop?.kind==='wreck'?'<br>잔해에서 차단':''}</p>`;
    confirm=warning?'⚠ 아군 포함 빔 발사':'빔 발사 확정';
   }
   ready=ui.aimLocked;
  }else if(s.mode==='jump'){
   ready=!!ui.target&&reachable(s,u.id,true).some(v=>v.x===ui.target.x&&v.y===ui.target.y);
   body+=`<p>${ready?'이 칸으로 도약합니다.':'금색 범위에서 착지 칸을 클릭하세요.'}<br><b>도약 후 행동 종료</b></p>`;confirm='도약 · 행동 종료';
  }else if(['attack','suppress'].includes(s.mode))body+='<p>공격할 적을 클릭하세요.<br>선택한 아군은 유지됩니다.</p>';
  else if(s.mode==='wait'){ready=true;confirm='대기 / 점령 확정';body+='<p>현재 위치에서 행동을 종료합니다.</p>';}
  footer+=`<button id="ctx-execute" data-context-execute class="primary" ${ready?'':'disabled'}>${confirm}</button>`;
 }
 if(ui.inspect&&s.units[ui.inspect]){
  const t=s.units[ui.inspect];body=`<p>${esc(t.name)}<br>HP ${t.hp}/${CLASSES[t.type].hp}</p><p>${CLASSES[t.type].description}</p><button data-context-info-close>정보 닫기</button>`;footer='';
 }
 const html=`<div class="context-heading"><div><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></div><button data-context-close aria-label="현장 메뉴 닫기">×</button></div><div class="context-body">${body}</div><div class="context-footer">${footer}<button data-context-back>${enemy&&ui.menu.stage==='confirm'?'무장 다시 선택':'닫기 · 우클릭 / Esc'}</button></div>`;
 const focused=host.contains(document.activeElement)?document.activeElement?.outerHTML:null;
 if(host.innerHTML!==html){
  host.innerHTML=html;
  if(focused){const candidate=[...host.querySelectorAll('button')].find(b=>b.outerHTML===focused);candidate?.focus({preventScroll:true});}
 }
 host.hidden=false;positionContext(ui);
}

export function positionContext(ui){
 const host=document.getElementById('context-menu'),board=document.getElementById('board');
 if(!ui.menu||!host||host.hidden||!board)return;
 const r=board.getBoundingClientRect(),cell=ui.menu.cell;
 const x=r.left+(cell.x+.5)/12*r.width,y=r.top+(cell.y+.5)/9*r.height;
 const gap=16,spaceRight=innerWidth-10-x-gap,spaceLeft=x-gap-10;
 const sideSpace=Math.max(spaceRight,spaceLeft);
 host.style.width=`${Math.min(242,Math.max(180,sideSpace))}px`;
 host.style.maxHeight=`${Math.max(150,Math.min(380,innerHeight-20))}px`;
 const bounds=host.getBoundingClientRect();
 const left=x+gap+bounds.width<=innerWidth-10?x+gap:x-gap-bounds.width;
 host.style.left=`${Math.max(10,Math.min(innerWidth-bounds.width-10,left))}px`;
 const top=sideSpace<180?(y-gap-bounds.height>=10?y-gap-bounds.height:y+gap):y-22;
 host.style.top=`${Math.max(10,Math.min(innerHeight-bounds.height-10,top))}px`;
 host.dataset.anchor=`${cell.x},${cell.y}`;
}

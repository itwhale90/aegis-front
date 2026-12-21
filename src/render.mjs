import {W,H,CLASSES,DIRS,terrain,MAX_TURN} from './data.mjs';
import {alive,reachable,traceBeam,shot,canControl} from './rules.mjs';
import {intention} from './ai.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(u)=>{
 const color=u.team==='enemy'?'#e78983':CLASSES[u.type].color;
 const base=`fill="${color}" stroke="#101c27" stroke-width="3" stroke-linejoin="round"`;
 const torso=u.type==='scout'?'M-13,-8 L0,-18 L13,-8 L9,12 L-9,12 Z':'M-17,-10 L-10,-17 L10,-17 L17,-10 L14,13 L-14,13 Z';
 return `<g class="unit-shape"><path d="M-14,12 L-5,12 L-7,25 L-19,25 Z M5,12 L14,12 L19,25 L7,25 Z" ${base}/><path d="${torso}" ${base}/><path d="M-6,-22 L6,-22 L8,-13 L-8,-13 Z" ${base}/><path d="M-4,-18 H5" stroke="#efffff" stroke-width="3"/>${u.type==='shield'?`<path d="M-28,-13 L-13,-17 L-12,10 L-20,22 L-29,10 Z" ${base}/><path d="M-23,-7 V9" stroke="#edfff9" stroke-width="2"/>`:u.type==='cannon'?`<path d="M7,-10 L28,-25 L33,-17 L16,2 Z" ${base}/><path d="M26,-22 L31,-17" stroke="#f7e6ff" stroke-width="4"/>`:u.type==='scout'?`<path d="M-20,-6 L-29,-19 L-25,4 M20,-6 L29,-19 L25,4" fill="none" stroke="${color}" stroke-width="5"/>`:`<path d="M11,-2 H32 V6 H12 Z" ${base}/>`}</g>`;
};
function shieldArc(u){if(!u.shield)return '';const angles={N:0,E:90,S:180,W:270};return `<g transform="rotate(${angles[u.shield.dir]})"><path d="M-30,-30 Q0,-48 30,-30" fill="none" stroke="#8ef6e4" stroke-width="6"/><path d="M-22,-28 L0,-38 L22,-28" fill="none" stroke="#ddfff6" stroke-width="2"/></g>`;}
export function render(s,ui){
 document.body.classList.toggle('side',s.layout==='side');
 const u=s.units[s.selected],control=canControl(s,u),moves=control&&!u.acted&&((s.mode==='move'&&!u.moved)||s.mode==='jump')?reachable(s,u.id,s.mode==='jump'):[];
 const beam=control&&s.mode==='beam'?traceBeam(s,u.id,ui.dir):null;
 const threats=alive(s).filter(v=>v.team==='enemy'&&v.type==='cannon').flatMap(v=>intention(s,v).cells);
 const cells=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const t=terrain(x,y),m=moves.some(p=>p.x===x&&p.y===y),b=beam?.cells.some(p=>p.x===x&&p.y===y),danger=threats.some(p=>p.x===x&&p.y===y);
  const selected=ui.target?.x===x&&ui.target?.y===y;
  cells.push(`<g class="cell" role="button" tabindex="${x===ui.focus.x&&y===ui.focus.y?0:-1}" aria-label="${x+1}열 ${y+1}행 ${t==='wreck'?'잔해':t==='cover'?'엄폐':''}" data-x="${x}" data-y="${y}" transform="translate(${x*80},${y*80})"><rect x="1" y="1" width="78" height="78" rx="3" fill="${t==='wreck'?'#24303b':(x+y)%2?'#17232c':'#1a2831'}" stroke="#2c3b45" stroke-width="1"/>${danger?'<path d="M0,40 H80" stroke="#de7870" stroke-width="2" stroke-dasharray="7 6" opacity=".7"/>':''}${m?'<rect x="4" y="4" width="72" height="72" rx="3" fill="#60c8bc" opacity=".17"/><circle cx="40" cy="40" r="3" fill="#83e9d0"/>':''}${b?'<rect x="5" y="27" width="70" height="26" fill="#dcabff" opacity=".35"/>':''}${t==='wreck'?'<path d="M13,52 L17,20 L47,13 L67,33 L61,61 L29,67 Z" fill="#3d4c54" stroke="#5e6a6d" stroke-width="2"/><path d="M17,20 L39,40 L67,33 M39,40 L29,67" stroke="#212e38" stroke-width="4"/><path d="M21,24 L43,19" stroke="#8b9896" stroke-width="3"/>':t==='cover'?'<path d="M13,49 L22,36 H64 V51 L55,58 H13 Z" fill="#687267" stroke="#8f9989" stroke-width="2"/><path d="M22,36 V49 H13 M22,49 H64" fill="none" stroke="#333f3e" stroke-width="2"/>':''}${x===s.objective.x&&y===s.objective.y?'<path d="M40,12 L67,40 L40,68 L13,40 Z" fill="#e5b95615" stroke="#ffd27a" stroke-dasharray="5 4" stroke-width="2"/><text x="40" y="74" fill="#ffd27a" font-size="10" text-anchor="middle">RELAY</text>':''}${selected?'<rect x="5" y="5" width="70" height="70" rx="4" fill="none" stroke="#ffd27a" stroke-width="3"/>':''}<text x="6" y="13" fill="#607582" font-size="9">${String.fromCharCode(65+x)}${y+1}</text></g>`);
 }
 const units=alive(s).map(v=>{const c=CLASSES[v.type],selected=v.id===s.selected; const shortLabel=document.getElementById('board').getBoundingClientRect().width<650; const label=shortLabel?{shield:'방패',scout:'기동',line:'전열',cannon:'포격'}[v.type]:c.name;const canHit=control&&['attack','suppress'].includes(s.mode)&&shot(s,u.id,v.id,s.mode==='suppress');return `<g pointer-events="none" transform="translate(${v.x*80+40},${v.y*80+37})" opacity="${v.acted&&v.team==='ally'?'.58':'1'}">${selected?'<rect x="-36" y="-33" width="72" height="72" rx="7" fill="#6dddc312" stroke="#8ff7dc" stroke-width="2"/>':''}${canHit?'<path d="M-30,-26 h10 M-30,-26 v10 M30,-26 h-10 M30,-26 v10 M-30,24 h10 M30,24 h-10" fill="none" stroke="#ffd27a" stroke-width="3"/>':''}${icon(v)}${shieldArc(v)}<rect class="hp-bg" x="-27" y="29" width="54" height="5" fill="#091219"/><rect class="hp-fill" x="-27" y="29" width="${54*v.hp/c.hp}" height="5" fill="${v.team==='ally'?'#76dfba':'#f68c84'}"/><text class="unit-label" x="0" y="-28" text-anchor="middle">${label}${v.team==='enemy'?' ▾':''}</text><text class="hp-label" x="29" y="34">${v.hp}</text>${v.shield?`<text x="0" y="21" text-anchor="middle" font-size="10" fill="#072e2c">◆${v.shield.charge}</text>`:''}</g>`;}).join('');
 const stop=beam?.stop?`<g pointer-events="none" transform="translate(${beam.stop.x*80+40},${beam.stop.y*80+40})"><circle r="33" fill="none" stroke="#ffd27a" stroke-width="3" stroke-dasharray="5 4"/><text y="5" text-anchor="middle" fill="#fff2ba" font-size="13" stroke="#172332" stroke-width="3" paint-order="stroke">차단</text></g>`:'';
 $('board').innerHTML=cells.join('')+units+stop;
 $('board').style.setProperty('--label-scale',Math.max(1,960/$('board').getBoundingClientRect().width));
 $('turn').innerHTML=`TURN ${String(s.turn).padStart(2,'0')} <span class="muted">/ ${MAX_TURN}</span><small>${s.outcome?'작전 종료':ui.busy?'적 행동 처리 중':'아군 행동 단계'}</small>`;
 $('status').textContent=ui.busy?'적 행동 재생 중':s.outcome?'OPERATION CLOSED':`${alive(s).filter(v=>v.team==='ally').length} ALLIES / ${alive(s).filter(v=>v.team==='enemy').length} HOSTILES`;
 $('end-turn').disabled=ui.busy||!!s.outcome;
 document.body.classList.toggle('side',s.layout==='side');$('layout').textContent=`UI 시안: ${s.layout==='side'?'옆 패널형':'하단형'}`;
 $('command').innerHTML=command(s,ui,u,beam);
 $('squad').innerHTML=Object.values(s.units).filter(v=>v.team==='ally').map(v=>`<button data-select="${v.id}" class="${v.id===s.selected?'selected':''}" ${v.hp<=0?'disabled':''}><b style="color:${CLASSES[v.type].color}">${CLASSES[v.type].name} ${v.acted?'✓':''}</b><small>${esc(v.name.split(' / ')[0])} · ${v.hp>0?`HP ${v.hp}/${CLASSES[v.type].hp}`:'전투 불능'}</small></button>`).join('');
 $('latest').textContent=s.log[0];$('log').innerHTML=s.log.map(l=>`<li>${esc(l)}</li>`).join('');
 $('result').hidden=!s.outcome;if(s.outcome)$('result').innerHTML=`<span class="eyebrow">OPERATION REPORT</span><h2>${s.outcome==='victory'?'MISSION CLEAR':'MISSION FAILED'}</h2><p>${s.outcome==='victory'?'중계 기지 확보. 다음 작전을 위한 통신망이 연결되었습니다.':'부대를 재편성하고 다른 사선으로 접근해보세요.'}</p><p>${s.turn}턴 · 생존 ${alive(s).filter(v=>v.team==='ally').length}/4기</p><button data-new class="primary">다른 전술로 재도전</button>`;
}
function command(s,ui,u,beam){
 if(!u)return '<p>기체를 선택하세요.</p>';
 const c=CLASSES[u.type],control=canControl(s,u),disabled=ui.busy||!control||u.acted;
 const btn=(mode,title,sub,off=false)=>`<button data-mode="${mode}" class="${s.mode===mode?'active':''}" ${disabled||off?'disabled':''}>${title}<small>${sub}</small></button>`;
 let actions=btn('move','↗ 이동',`${Math.max(1,c.move-u.slow)}칸 · 이동 후 행동`,u.moved)+btn('attack','⌖ 기본 사격',`실탄 ${c.shotDamage??c.damage} · 사거리 ${c.shotRange??c.range}`);
 const mode={shield:'shield',scout:'jump',line:'suppress',cannon:'beam'}[u.type];
 actions+=btn(mode,`◇ ${c.skill}`,c.description,u.type==='cannon'&&u.moved)+btn('wait','✓ 대기','행동 종료');
 let title='이동할 칸을 선택하세요',description='민트색 칸으로 이동할 수 있습니다. 기체를 누르면 선택이 바뀝니다.';
 if(!control){title='적 기체 정보';description=u.type==='cannon'?'다음 적 턴: 서쪽으로 관통 빔 발사. 조준선에서 피하거나 동쪽을 향한 방패로 막으세요.':c.description;}
 else if(u.acted){title='행동 완료';description='다른 아군을 선택하거나 턴을 종료하세요.';}
 else if(s.mode==='move'&&u.moved){title='이동 완료 · 행동을 선택하세요';description='기본 사격 또는 고유 행동을 사용할 수 있습니다.';}
 else if(s.mode==='attack'||s.mode==='suppress'){title='사격할 적을 선택하세요';description='금색 표식은 사거리 안의 적입니다. 잔해는 사격을 차단합니다.';}
 else if(s.mode==='jump'){title='도약할 칸을 선택하세요';description='3칸 이내 빈칸으로 도약합니다. 행동이 종료됩니다.';}
 else if(s.mode==='shield'){title='방패가 바라볼 방향';description='적이 오는 방향을 고르세요. 정면 빔 2회 차단 · 자기 턴에 해제.';}
 else if(s.mode==='beam'){title='빔 사선 미리보기';description=beam.hits.map(h=>`${s.units[h.id].team==='ally'?'[아군] ':''}${CLASSES[s.units[h.id].type].name} ${h.blocked?'차단':`−${h.damage}`}`).join(' / ')||'피격 대상 없음';if(beam.stop?.kind==='wreck')description+=' · 잔해에서 차단';}
 else if(s.mode==='wait'){title='이 기체의 행동을 종료합니다';description='남은 이동·행동을 사용하지 않고 대기합니다.';}
 if(ui.target&&['attack','suppress'].includes(s.mode)){const t=Object.values(s.units).find(v=>v.hp>0&&v.x===ui.target.x&&v.y===ui.target.y),hit=t&&shot(s,u.id,t.id,s.mode==='suppress');if(hit){title=`${t.name} 타격`;description=`HP ${t.hp} → ${Math.max(0,t.hp-hit.damage)} · 피해 ${hit.damage}${hit.slow?' · 다음 이동 −2':''}`;}}
 if(ui.target&&['move','jump'].includes(s.mode)){title=`${String.fromCharCode(65+ui.target.x)}${ui.target.y+1} ${s.mode==='jump'?'도약':'이동'}`;description='표시된 목적지로 이동합니다. 실행 후 되돌릴 수 없습니다.';}
 const directional=control&&!disabled&&['shield','beam'].includes(s.mode);
 const dirs=directional?`<div class="directions">${Object.keys(DIRS).map((d,i)=>`<button data-dir="${d}" class="${ui.dir===d?'active':''}" aria-label="${['북쪽','동쪽','남쪽','서쪽'][i]}">${['↑','→','↓','←'][i]}</button>`).join('')}</div>`:'';
 const ready=control&&!disabled&&(['shield','beam','wait'].includes(s.mode)||!!ui.target);
 return `<div class="unit-info"><div class="unit-title" style="color:${c.color}">${c.name} <span style="font:10px monospace;color:#829caf">${c.label}</span></div><div class="unit-meta">${esc(u.name)} · ${u.team==='ally'?'아군':'적군'}</div><div class="hp-track"><i style="width:${u.hp/c.hp*100}%"></i></div><div class="unit-meta">HP ${u.hp}/${c.hp} · ${u.moved?'이동 완료':'이동 가능'} · ${u.acted?'행동 완료':'행동 가능'}${u.shield?` · 방패 ${u.shield.charge}`:''}${u.slow?' · 이동 −2':''}</div></div><div class="actions">${actions}</div><div class="preview"><div><strong>${esc(title)}</strong><p>${esc(description)}</p></div>${dirs}<div class="confirm"><button id="cancel">취소</button><button id="execute" class="primary" ${!ready?'disabled':''}>${s.mode==='beam'?'빔 발사':'실행'} →</button></div></div>`;
}
export function effects(events){
 const fx=$('fx');fx.replaceChildren();
 for(const e of events){if(e.kind==='beam'&&e.cells.length){const last=e.cells.at(-1),dx=last.x-e.from.x,dy=last.y-e.from.y;const el=document.createElement('div');el.className='beam-flash';el.style.left=`${(e.from.x+.5)/W*100}%`;el.style.top=`${(e.from.y+.5)/H*100}%`;el.style.width=`${Math.hypot(dx,dy)/W*100}%`;el.style.transform=`rotate(${Math.atan2(dy,dx)*180/Math.PI}deg)`;fx.append(el);}const p=e.to||e.stop;if(p){const el=document.createElement('div');el.className='flash';el.style.left=`${(p.x+.5)/W*100}%`;el.style.top=`${(p.y+.5)/H*100}%`;fx.append(el);}}
 setTimeout(()=>fx.replaceChildren(),800);
}

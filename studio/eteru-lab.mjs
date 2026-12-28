// Live Eteru showcase and its own provenance-backed Survival effect bank.
// These references are not exported into the Godot battle.
const origin='https://sunnev.github.io/Eteru-ThreeJS-VFX/';
const scenes=[
 {id:'lance',title:'창 관통 · 실드 파손',use:'돌진과 방패 관통의 참고 장면',preview:'duel-clash.gif',query:'?combat=space&weaponId=5029&fieldId=5017&response=break&attacker=shrike&defender=caldera&seed=731',cue:['wind_slash_1.ogg','impact_seismic_1.ogg']},
 {id:'block',title:'방패 차단 · 충돌',use:'방어막의 빛과 명중 반응 참고',preview:'space-shield.gif',query:'?combat=space&weaponId=5039&fieldId=5018&response=absorb&attacker=arbalest&defender=manta&seed=731',cue:['block_1.ogg','impact_staff_1.ogg']},
 {id:'beam',title:'빔 포격 · 명중',use:'빛줄기와 명중 반응 참고',preview:'space-battle.gif',query:'?combat=space&tactic=titans&fieldId=5061&counterFieldId=5059&seed=219',cue:['sonic_boom_1.ogg','impact_lightning_1.ogg']},
 {id:'burst',title:'연사 · 피격',use:'연속 포격의 밀도와 리듬 참고',preview:'spell-4806-broadside.gif',query:'?combat=volley&variant=fan&motion=dash&count=1&shots=16&enemies=4&protector=2&fortitude=10&distance=10&impact=recoil&force=102&skin=ice&seed=702&barrierId=802&mist=0&camera=cinema',cue:['fire_1.ogg','impact_staff_2.ogg']},
 {id:'dash',title:'고속 기동 · 제동',use:'고속 동작의 흐름 참고',preview:'duel-counter.gif',query:'?combat=space&tactic=belt&seed=105',cue:['blink_teleport_1.ogg','wind_slash_2.ogg']},
 {id:'blades',title:'쌍날 통과 베기',use:'광선날 궤적과 통과 타이밍 참고',preview:'spell-2742-comet-edge.gif',query:'?combat=space&tactic=pincer&seed=391',cue:['wind_slash_3.ogg','impact_staff_3.ogg']},
 {id:'crater',title:'착지 · 지면 충격',use:'넓게 퍼지는 충격의 밀도 참고',preview:'spell-4601-heart-of-the-asteroid.gif',query:'?fx=4926&view=cinema&repeat=1',cue:['crater_1.ogg','impact_seismic_2.ogg']},
 {id:'ultimate',title:'대형 필살기',use:'후반부 보스기의 연출 밀도 참고',preview:'angelic-strike.gif',query:'?fx=4927&view=cinema&repeat=1',cue:['thunder_strike_1.ogg','sonic_boom_1.ogg']}
];
const safe=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
export function mountEteruLab(root){
 let active=scenes[0],audio,paused=false,selected='',dead=false;
 root.innerHTML='<section class="eteru-lab"><div class="eteru-heading"><div><small>ETERU · OFFICIAL ANIMATED PREVIEWS</small><h2>전투 이펙트 레퍼런스</h2><p>Eteru가 배포한 실제 애니메이션 샘플입니다. 아래 장면은 제작 참고용이며 Godot 전장에는 연결되지 않았습니다.</p></div><a href="'+origin+'" target="_blank" rel="noopener">Eteru 전체 프리셋 ↗</a></div><div class="eteru-cases"></div><div class="eteru-view"><img alt="Eteru 효과 애니메이션" loading="lazy"><div class="eteru-help"><strong></strong><span></span><a target="_blank" rel="noopener">공식 데모에서 크게 열기 ↗</a></div><div class="eteru-cues"></div></div><div class="eteru-audio"><div><h3>효과음 47종</h3><p>Eteru Survival의 원본 효과음입니다. 한 번에 한 소리씩 듣고 출처 매니페스트를 확인할 수 있습니다. 게임 전투에는 아직 적용되지 않았습니다.</p></div><label>검색 <input type="search" placeholder="파일명 또는 설명"></label><div class="eteru-sound-list"></div><p><a href="/art/vfx/eteru-audio/source.json" target="_blank">개별 파일 출처</a> · <a href="/art/vfx/eteru-audio/NOTICE.txt" target="_blank">NOTICE</a> · <a href="/art/vfx/eteru-audio/LICENSE.txt" target="_blank">라이선스</a></p></div></section>';
 const $=s=>root.querySelector(s),frame=$('.eteru-view img');
 $('.eteru-cases').innerHTML=scenes.map(s=>'<button data-scene="'+s.id+'"><b>'+s.title+'</b><small>'+s.use+'</small></button>').join('');
 function stop(){audio?.pause();if(audio)audio.currentTime=0}
 function play(file){
  if(dead)return;
  if(selected===file&&!audio?.paused){stop();selected='';mark();return}
  stop();selected=file;audio=new Audio('/art/vfx/eteru-audio/'+encodeURIComponent(file));
  audio.onended=()=>{selected='';mark()};
  audio.play().catch(()=>{selected='';mark()});mark();
 }
 function mark(){root.querySelectorAll('[data-sound]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sound===selected)))}
 function choose(s){
  if(dead)return;
  stop();selected='';mark();active=s;
  const url=origin+s.query;
  frame.src='/art/vfx/eteru-previews/'+s.preview;
  frame.alt='Eteru 공식 샘플 · '+s.title;
  $('.eteru-help strong').textContent=s.title;
  $('.eteru-help span').textContent=s.use+' · Eteru 공식 애니메이션 샘플';
  $('.eteru-help a').href=url;
  $('.eteru-cues').innerHTML='<span>추천 효과음</span>'+s.cue.map(file=>'<button data-cue="'+file+'">▶ '+file.replaceAll('_',' ').replace('.ogg','')+'</button>').join('');
  root.querySelectorAll('[data-cue]').forEach(b=>b.onclick=()=>play(b.dataset.cue));
  root.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===s.id)));
 }
 root.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>choose(scenes.find(s=>s.id===b.dataset.scene)));
 choose(active);
 fetch('/art/vfx/eteru-audio/source.json').then(r=>r.json()).then(bank=>{
  if(dead)return;
  const items=bank.files.filter(f=>f.file.endsWith('.ogg'));
  const box=$('.eteru-sound-list'),input=$('.eteru-audio input');
  const cue=new Set(scenes.flatMap(s=>s.cue));
  function render(){
   const q=input.value.trim().toLowerCase();
   const found=items.filter(f=>!q||(f.file+' '+f.description).toLowerCase().includes(q));
   box.innerHTML=found.map(f=>'<button data-sound="'+safe(f.file)+'" aria-pressed="false"><span>▶</span><b>'+safe(f.file.replaceAll('_',' ').replace('.ogg',''))+'</b><small>'+safe(f.description)+'</small>'+(cue.has(f.file)?'<em>추천</em>':'')+'</button>').join('');
   box.querySelectorAll('button').forEach(b=>b.onclick=()=>play(b.dataset.sound));mark();
  }
  input.oninput=render;render();
 }).catch(()=>{$('.eteru-sound-list').textContent='효과음 목록을 읽지 못했습니다.'});
 return {
  pause(){paused=true;stop();frame.removeAttribute('src')},
  resume(){if(paused){paused=false;choose(active)}},
  dispose(){dead=true;stop();frame.removeAttribute('src')}
 };
}

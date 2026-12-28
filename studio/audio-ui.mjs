import {mountCombatAudio} from './combat-audio.mjs';
import {mountVoices} from './voice-ui.mjs';

const dbText=value=>(value>0?'+':'')+value.toFixed(1)+' dB';

export function mountAudio(main,{host,api,hosted,data,notify}){
 main.innerHTML=`
  <div class="wb-title"><div><small>ALPHA 2 · AUDIO</small><h1>사운드 연구실</h1></div>
   <div class="wb-line">${hosted?'공개 테스트 · 듣기 전용':`
    <select aria-label="테스트 장면">${Array.from({length:13},(_,i)=>{
     const n=String(i+1).padStart(2,'0');
     return '<option value="'+n+'">장면 '+n+'</option>';
    }).join('')}</select><button class="aud-run">Godot 실행 ↗</button>
    <button class="primary aud-save">변경 저장</button>`}</div>
  </div>
  <section class="wb-card combat-lab"></section>
  <details class="wb-card voice-lab"><summary>한국어 음성 연구실 · 황제 연설과 제국군 복창</summary><div></div></details>
  <div class="wb-line aud-mix">
   <strong>장면 비교</strong>
   <select aria-label="비교할 효과음" class="aud-event"></select>
   <select aria-label="배경 구간" class="aud-bed"><option value="empire">발테르</option><option value="roen">로엔</option></select>
   <select aria-label="배경 시작 위치" class="aud-offset"><option value="0">도입 · 0초</option><option value="8">중반 · 8초</option></select>
   <select aria-label="비교 버전" class="aud-rev"><option value="B">B 적용</option><option value="A">A 원본</option></select>
   <button data-listen="bgm">음악만</button><button data-listen="sfx">효과음만</button><button data-listen="both">함께 듣기</button>
   <small>7초 비교 · 1.5초에 효과음 재생</small>
  </div>
  <div class="wb-line aud-bar">
   <button data-kind="" aria-pressed="true">전체</button><button data-kind="sfx" aria-pressed="false">효과음</button>
   <button data-kind="bgm" aria-pressed="false">배경음악</button>
   <input type="search" placeholder="이름 · 장면 검색" aria-label="이름 또는 장면 검색">
   <span role="status"></span><button class="aud-stop" disabled>■ 정지</button>
  </div>
  <p class="aud-help">A는 원본, B는 조정한 음량으로 재생합니다. 배경음악은 반복됩니다. ${hosted?'음량은 로컬 Studio에서 변경할 수 있습니다.':'저장하면 다음 Godot 실행부터 반영됩니다.'}</p>
  <div class="aud-list"></div><p class="aud-empty" hidden>일치하는 소리가 없습니다.</p>`;
 const $=s=>main.querySelector(s);
 const save=$('.aud-save'),run=$('.aud-run'),stopButton=$('.aud-stop'),status=$('[role=status]');
 let context,gain,source,media,active,kind='',busy=false;
 const rows=[];
 const samples=new Map(),scheduled=[];
 let generation=0,timer,voiceDirty=false,voiceBusy=false;
 const voices=mountVoices($('.voice-lab'),{api,hosted,notify,stop,dbText,
  audio:()=>context??=new AudioContext(),
  changed(dirty,saving){voiceDirty=dirty;voiceBusy=saving;update()}
 });
 const combat=mountCombatAudio($('.combat-lab'),{hosted,notify,stop,context:()=>context??=new AudioContext(),sample,music:data.items.find(i=>i.id==='empire')});
 const eventPick=$('.aud-event');
 for(const item of data.items.filter(i=>i.kind==='sfx'))eventPick.add(new Option(item.name,item.id));
 eventPick.value='column';
 async function sample(url){
  if(!samples.has(url))samples.set(url,fetch(url).then(r=>{if(!r.ok)throw Error(url);return r.arrayBuffer()}).then(b=>context.decodeAudioData(b)).catch(e=>{samples.delete(url);throw e}));
  return samples.get(url);
 }
 async function compare(button){
  stop();
  const tag=generation;
  active=button;button.setAttribute('aria-pressed','true');stopButton.disabled=false;
  try{
   context??=new AudioContext();
   await context.resume();
   const ids=[$('.aud-bed').value,eventPick.value];
   const tracks=await Promise.all(ids.map(async id=>{
    const row=rows.find(r=>r.item.id===id);
    const original=$('.aud-rev').value==='A'&&row.item.original;
    return {row,original,buffer:await sample(original||row.item.src)};
   }));
   if(tag!==generation)return;
   const start=context.currentTime+.07;
   for(const {row,original,buffer} of tracks){
    const {item,input}=row;
    if(!['both',item.kind].includes(button.dataset.listen))continue;
    const sound=context.createBufferSource(),level=context.createGain(),envelope=context.createGain();
    sound.buffer=buffer;sound.connect(level).connect(envelope).connect(context.destination);
    level.gain.value=10**((item.base+(original?0:input.valueAsNumber))/20);
    const bg=item.kind==='bgm';
    if(bg){
     sound.loop=true;
     envelope.gain.setValueAtTime(0,start).linearRampToValueAtTime(1,start+.1).setValueAtTime(1,start+6.7).linearRampToValueAtTime(0,start+7);
    }
    sound.start(start+(bg?0:1.5),bg?Number($('.aud-offset').value):0);
    sound.stop(start+7);
    scheduled.push({sound,level,row,original});
   }
   timer=setTimeout(stop,7140);
  }catch{if(tag===generation){stop();notify('비교 음원을 불러올 수 없습니다.')}}
 }
 for(const button of main.querySelectorAll('[data-listen]'))button.onclick=()=>compare(button);
 for(const selector of main.querySelectorAll('.aud-mix select'))selector.onchange=stop;
 function stop(keepScore){
  combat.stop(keepScore===true);
  voices.stop();
  generation++;clearTimeout(timer);
  for(const {sound} of scheduled.splice(0)){sound.stop();sound.disconnect()}
  if(media){
   media.pause();
   source?.disconnect();
   source=null;
   media.removeAttribute('src');
   media.load();
   media=null;
  }
  active?.setAttribute('aria-pressed','false');
  active=null;
  stopButton.disabled=true;
 }
 host.onLeave=stop;
 const visibility=()=>{if(document.hidden)stop()};
 document.addEventListener('visibilitychange',visibility);
 host.dispose=()=>{
  stop();
  document.removeEventListener('visibilitychange',visibility);
  combat.dispose();
  context?.close();
 };
 stopButton.onclick=stop;
 function volume(db){
  gain.gain.setTargetAtTime(10**(db/20),context.currentTime,.008);
 }
 async function play(button,item,src,db){
  stop();
  let audio;
  try{
   context??=new AudioContext();
   if(!gain){
    gain=context.createGain();
    gain.connect(context.destination);
   }
   gain.gain.cancelScheduledValues(context.currentTime);
   gain.gain.value=10**((item.base+db)/20);
   media=audio=new Audio(src);
   source=context.createMediaElementSource(audio);
   source.connect(gain);
   audio.loop=item.kind==='bgm';
   audio.onended=()=>{if(media===audio)stop()};
   active=button;
   active.setAttribute('aria-pressed','true');
   stopButton.disabled=false;
   await Promise.all([context.resume(),audio.play()]);
  }catch{
   if(audio&&media!==audio)return;
   stop();
   notify(item.name+' 재생 실패 · 음원과 브라우저 설정을 확인하세요.');
  }
 }
 function update(){
  const count=rows.filter(r=>r.item.db!==r.input.valueAsNumber).length;
  if(count||voiceDirty)host.dataset.dirty='true';else delete host.dataset.dirty;
  status.textContent=busy?'처리 중…':count?'미저장 '+count+'건':rows.filter(r=>!r.row.hidden).length+'개';
  if(!hosted){
   save.disabled=busy||!count;
   run.disabled=busy||!!count||voiceDirty||voiceBusy;
   run.title=count||voiceDirty?'변경을 먼저 저장하세요.':'진행 기록 없이 선택한 장면 실행';
  }
  for(const {row,item,input,reset} of rows){
   input.disabled=hosted||busy;
   reset.disabled=busy||input.valueAsNumber===item.db;
   row.classList.toggle('aud-changed',input.valueAsNumber!==item.db);
  }
 }
 for(const item of data.items){
  const row=document.createElement('article');
  row.className='aud-row';
  row.innerHTML=`
   <div><small></small><h3></h3><span></span></div>
   <div class="aud-pair"><button aria-pressed="false">▶ A 원본</button><button aria-pressed="false">▶ B 적용</button></div>
   <div class="aud-level"><input type="range" min="-18" max="6" step="0.5"><output></output><button>되돌리기</button></div>`;
  const [a,b,reset]=row.querySelectorAll('button'),input=row.querySelector('input');
  row.querySelector('small').textContent=(item.kind==='bgm'?'BGM':'SFX')+'  /  '+item.id;
  row.querySelector('h3').textContent=item.name;
  row.querySelector('span').textContent=[item.scene,'기본 '+dbText(item.base)].filter(Boolean).join(' · ');
  if(!item.original){a.disabled=true;a.textContent='원본 없음'}
  a.onclick=()=>play(a,item,item.original,0);
  b.onclick=()=>play(b,item,item.src,input.valueAsNumber);
  input.value=item.db;
  input.setAttribute('aria-label',item.name+' 음량 보정');
  reset.hidden=hosted;
  const display=()=>row.querySelector('output').textContent=dbText(input.valueAsNumber);
  display();
  input.oninput=()=>{
   display();
   for(const t of scheduled)if(t.row.item===item&&!t.original)t.level.gain.setTargetAtTime(10**((item.base+input.valueAsNumber)/20),context.currentTime,.01);
   if(active===b)volume(item.base+input.valueAsNumber);
   update();
  };
  reset.onclick=()=>{input.value=item.db;input.oninput()};
  rows.push({row,item,input,reset});
  $('.aud-list').append(row);
 }
 const search=$('[type=search]');
 function filter(){
  const query=search.value.trim().toLowerCase();
  for(const {row,item} of rows){
   row.hidden=!!kind&&kind!==item.kind||![item.name,item.id,item.scene].join(' ').toLowerCase().includes(query);
   if(row.hidden&&active&&row.contains(active))stop();
  }
  $('.aud-empty').hidden=rows.some(r=>!r.row.hidden);
  update();
 }
 search.oninput=filter;
 const filters=main.querySelectorAll('[data-kind]');
 for(const button of filters)button.onclick=()=>{
  kind=button.dataset.kind;
  for(const other of filters)other.setAttribute('aria-pressed',String(other===button));
  filter();
 };
 filter();
 if(hosted)return;
 async function submit(action){
  if(busy)return;
  busy=true;
  update();
  try{
   if(action==='playScene'){
    stop();
    notify((await api(action,{scene:$('[aria-label="테스트 장면"]').value})).message);
   }else{
    const gains=Object.fromEntries(rows.map(({item,input})=>[item.id,input.valueAsNumber]));
    const result=await api(action,{revision:data.revision,gains});
    data.revision=result.revision;
    for(const {item} of rows)item.db=result.items.find(r=>r.id===item.id).db;
    notify('음량을 저장했습니다.');
   }
  }catch(error){notify(error.message)}
  finally{busy=false;update()}
 }
 run.onclick=()=>submit('playScene');
 save.onclick=()=>submit('audio-save');
}

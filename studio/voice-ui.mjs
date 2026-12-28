const root='/art/audio/voices/';
const chorus=id=>id==='01_chorus';
const plaza=id=>chorus(id)||id==='01_lead';
const names={A:'A',B:'B',C:'C',small:'소규모',large:'대규모'};

// Approximate the game's buses for browser auditions. Keep the source files dry.
function route(context,source,level,mode){
 if(mode==='radio'){
  for(const [type,hz] of [['highpass',180],['lowpass',4300]]){
   const filter=context.createBiquadFilter();
   filter.type=type;filter.frequency.value=hz;
   source=source.connect(filter);
  }
 }else if(mode==='plaza'){
  for(const [seconds,amount] of [[.055,.15],[.11,.095],[.185,.065],[.29,.04],[.42,.025]]){
   const delay=context.createDelay(),wet=context.createGain();
   delay.delayTime.value=seconds;wet.gain.value=amount;
   source.connect(delay).connect(wet).connect(level);
  }
 }
 source.connect(level);
}

// Preview only. Use a recording selected by the operator.
async function ensemble(buffer,size){
 const large=size==='large',count=large?27:6;
 const mix=new OfflineAudioContext(2,Math.ceil((buffer.duration*1.04+.2)*buffer.sampleRate),buffer.sampleRate);
 for(let i=0;i<count;i++){
  const voice=mix.createBufferSource(),pan=mix.createStereoPanner(),gain=mix.createGain();
  voice.buffer=buffer;
  voice.playbackRate.value=i?1+.032*Math.sin(i*2.4):1;
  pan.pan.value=i?Math.cos(i*4)*(large?.85:.42):0;
  gain.gain.value=i?1/Math.sqrt(count):.6;
  voice.connect(pan).connect(gain).connect(mix.destination);
  voice.start((large?.12:.035)*i/count);
 }
 const out=await mix.startRendering();
 let peak=.01;
 for(let i=0;i<2;i++)for(const sample of out.getChannelData(i))peak=Math.max(peak,Math.abs(sample));
 for(let i=0;i<2;i++){
  const channel=out.getChannelData(i);
  for(let j=0;j<channel.length;j++)channel[j]*=.72/peak;
 }
 return out;
}

export function mountVoices(panel,{api,hosted,notify,audio,stop,changed,dbText}){
 const body=panel.querySelector('div'),$=s=>body.querySelector(s);
 let loading=false,data,session;
 function cancel(){
  if(!session)return;
  clearTimeout(session.timer);
  for(const {source,level} of session.tracks){source.stop();level.disconnect()}
  session.button.setAttribute('aria-pressed','false');
  session=null;
  $('.voice-stop').disabled=true;
  $('.voice-status').textContent='';
 }
 panel.ontoggle=async()=>{
  if(!panel.open){cancel();return}
  if(loading||data)return;
  loading=true;
  body.textContent='대사 불러오는 중…';
  try{
   data=hosted?await fetch(root+'catalog.json').then(r=>r.json()):await api('voices');
   render();
  }catch{
   data=null;
   body.textContent='음성 목록을 불러오지 못했습니다. 닫았다가 다시 열어 주세요.';
  }finally{loading=false}
 };

 function render(){
  body.innerHTML=`
   <div class="wb-line">
    <label>황제 <select name="cast"><option value="A">A · 위엄 있는 군주</option><option value="B">B · 거친 야전 지휘관</option><option value="C">C · 냉철한 설득가</option></select></label>
    <label>군중 <select name="crowd"><option value="small">소규모</option><option value="large">대규모</option></select></label>
    <label><input type="checkbox" name="space"> 장면별 공간 효과</label>
    ${hosted?'':'<button class="voice-reset">되돌리기</button><button class="primary voice-save">음성 설정 저장</button>'}
    <span class="voice-state"></span>
   </div>
   <div class="voice-levels">${['voiceDb','crowdDb'].map((key,i)=>`
    <label class="aud-level">${i?'군중':'황제'} 음량<input name="${key}" type="range" min="-18" max="6" step="0.5"><output></output></label>`).join('')}
   </div>
   <div class="wb-line">
    <button class="voice-all" aria-pressed="false">▶ 연설 전체 듣기</button>
    <button class="voice-stop" disabled>■ 정지</button>
    <label>미리듣기 <select class="voice-mode"><option value="scene">설정대로</option><option value="dry">원음</option><option value="radio">무전</option><option value="plaza">광장</option></select></label>
    <span class="voice-status" role="status"></span>
   </div>
   <small>대사 옆 버튼으로 배역을 비교하세요. 전체 듣기는 위에서 고른 배역을 사용합니다. 무전과 광장은 브라우저에서 근사한 효과입니다.</small>
   <label>제국군 복창 녹음 <input class="chant" type="file" accept="audio/*"></label><small>직접 녹음한 “하나의 대륙, 하나의 질서!”를 선택하면 소규모·대규모 효과를 비교합니다. 이 파일은 미리미리듣기 전용이며 없으면 연설만 재생됩니다.</small>
   <div class="voice-lines"></div>
   <div class="wb-line">
    <label>내 음원 <input type="file" accept="audio/*"></label>
    <select aria-label="내 음원 역할"><option value="01_border">황제 · 무전</option><option value="01_lead">황제 · 광장</option><option value="01_chorus">군중 · 광장</option></select>
    <button class="voice-file" disabled aria-pressed="false">▶ 파일 듣기</button>
   </div>
   <small>내 음원은 이 브라우저에서만 재생하며 업로드하거나 저장하지 않습니다.</small>`;
  const field=k=>$('[name='+k+']'),mode=$('.voice-mode'),file=$('input[type=file]:not(.chant)'),chant=$('.chant');
  chant.onchange=()=>{cancel();for(const b of body.querySelectorAll('.crowd-play'))b.disabled=!chant.files.length};
  const sliders=['voiceDb','crowdDb'],save=$('.voice-save'),reset=$('.voice-reset');
  let busy=false;
  const settings=()=>({cast:field('cast').value,crowd:field('crowd').value,space:field('space').checked,
   voiceDb:field('voiceDb').valueAsNumber,crowdDb:field('crowdDb').valueAsNumber});
  function update(){
   const mix=settings(),dirty=Object.keys(mix).some(k=>mix[k]!==data[k]);
   for(const key of sliders)field(key).nextElementSibling.textContent=dbText(mix[key]);
   for(const key of Object.keys(mix))field(key).disabled=busy;
   $('.voice-state').textContent=hosted?'듣기 전용':busy?'저장 중…':dirty?'음성 설정 미저장':'';
   if(save)save.disabled=reset.disabled=busy||!dirty;
   changed(!hosted&&dirty,busy);
  }
  function restore(){
   cancel();
   for(const key of ['cast','crowd',...sliders])field(key).value=data[key];
   field('space').checked=data.space;
   update();
  }
  restore();
  if(save){
   reset.onclick=restore;
   save.onclick=async()=>{
    busy=true;update();
    try{
     data=await api('voices-save',{revision:data.revision,...settings()});
     notify('음성 설정을 저장했습니다.');
    }catch(error){notify(error.message)}
    finally{busy=false;update()}
   };
  }
  for(const key of ['cast','crowd','space'])field(key).onchange=()=>{cancel();update()};
  for(const key of sliders)field(key).oninput=()=>{
   update();
   for(const track of session?.tracks||[])if(track.key===key)
    track.level.gain.setTargetAtTime(10**(settings()[key]/20),track.source.context.currentTime,.01);
  };
  mode.onchange=cancel;
  $('.voice-stop').onclick=cancel;
  $('.voice-all').onclick=e=>play(e.currentTarget,data.lines);
  file.onchange=()=>{cancel();$('.voice-file').disabled=!file.files.length};
  $('[aria-label="내 음원 역할"]').onchange=cancel;
  $('.voice-file').onclick=e=>play(e.currentTarget,[{id:$('[aria-label="내 음원 역할"]').value,file:file.files[0]}]);
  for(const {id,text} of data.lines){
   const row=document.createElement('div');
   row.className='voice-line';
   row.innerHTML='<div><small></small><span></span></div><div class="wb-line"></div>';
   row.querySelector('small').textContent=(chorus(id)?'군중':'황제')+' · '+(plaza(id)?'광장':'무전');
   row.querySelector('span').textContent=text;
   for(const cast of chorus(id)?['small','large']:['A','B','C']){
    const button=document.createElement('button');
    button.textContent='▶ '+names[cast];
    button.setAttribute('aria-pressed','false');
    if(chorus(id)){button.className="crowd-play";button.disabled=true}
    button.onclick=()=>play(button,[{id,cast}]);
    row.lastChild.append(button);
   }
   $('.voice-lines').append(row);
  }

  async function play(button,lines){
   stop();
   const recording=chant.files[0];
   lines=lines.filter(line=>!chorus(line.id)||line.file||recording);
   const job=session={button,tracks:[]},mix=settings();
   button.setAttribute('aria-pressed','true');
   $('.voice-stop').disabled=false;
   $('.voice-status').textContent='음원 준비 중…';
   try{
    const context=audio();
    await context.resume();
    if(session!==job)return;
    const buffers=await Promise.all(lines.map(async({id,cast,file})=>{
     const actor=cast||(chorus(id)?mix.crowd:mix.cast);
     if(chorus(id)&&!file){
      if(recording.size>12000000)throw Error(id);
      const buffer=await context.decodeAudioData(await recording.arrayBuffer());
      if(buffer.duration>15)throw Error(id);
      return ensemble(buffer,actor);
     }
     const input=file||await fetch(root+actor+'/'+id+'.wav');
     if(!file&&!input.ok)throw Error(id);
     return context.decodeAudioData(await input.arrayBuffer());
    }));
    if(session!==job)return;
    let start=context.currentTime+.04;
    lines.forEach(({id},i)=>{
     const source=context.createBufferSource(),level=context.createGain(),key=chorus(id)?'crowdDb':'voiceDb';
     const effect=mode.value==='scene'?(mix.space?(plaza(id)?'plaza':'radio'):'dry'):mode.value;
     source.buffer=buffers[i];
     level.gain.value=10**(mix[key]/20);
     route(context,source,level,effect);
     level.connect(context.destination);
     source.start(start);
     job.tracks.push({source,level,key});
     start+=source.buffer.duration+(id==='01_lead'?.38:.8);
     if(i===lines.length-1)source.onended=()=>{
      if(session===job)job.timer=setTimeout(cancel,effect==='plaza'?450:0);
     };
    });
    $('.voice-status').textContent='재생 중 · '+button.textContent.slice(2);
   }catch{
    if(session===job){cancel();notify('음성을 재생하지 못했습니다. 파일 형식을 확인하세요. 복창은 15초, 12MB 이하입니다.')}
   }
  }
 }
 return {stop:cancel};
}

const base='/art/audio/furnace/';
const dips={rifle:1.5,blades:2.5,sniper:3,cannon:4,beam:4,charged:5,blast:4,bash:2.5,block:2.5,missile:1.5,detonate:3};
const amplitude=db=>10**(db/20);
const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');

export function mountFurnaceScore(panel,{context,notify,music,phone,duck,stopOther}){
 panel.innerHTML=`<div class="wb-line"><strong>용광로 횡단 작전 · BGM</strong><output></output></div>
 <div class="score-options"></div>
 <div class="score-time"><button class="score-play primary" disabled>음악 재생</button>
 <input type="range" min="0" max="1" step=".0001" value="0" aria-label="음악 위치"><span></span></div>
 <div class="wb-line"><label><input type="checkbox" name="scoreLoop" checked>곡 반복</label>
 <select name="phase" aria-label="교전 상태"><option value="normal">일반</option><option value="danger">위기</option><option value="offense">공세</option></select>
 <button data-sting="sortie">출격</button><button data-sting="victory">승리</button><button data-sting="defeat">패배</button></div>`;
 const $=q=>panel.querySelector(q),play=$('.score-play'),seek=$('[type=range]'),loop=$('[name=scoreLoop]'),phase=$('[name=phase]');
 let ctx,input,bed,filters,disposed=false,track,live,sting,position=0,serial=0,stingId=0,pending=false,timer,controller;
 function eq(){
  filters?.forEach((filter,i)=>{
   const frequency=(phone.checked?[220,7300]:[5,ctx.sampleRate/2])[i];
   if(ctx.currentTime===0)filter.frequency.value=frequency;
   else filter.frequency.setTargetAtTime(frequency,ctx.currentTime,.01);
  });
 }
 function output(){
  if(input)return input;
  ctx=context();
  input=ctx.createGain();bed=ctx.createGain();bed.connect(input);
  filters=['highpass','lowpass'].map(type=>{const f=ctx.createBiquadFilter();f.type=type;return f});
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-4;limiter.knee.value=2;limiter.ratio.value=16;limiter.attack.value=.001;
  input.connect(filters[0]).connect(filters[1]).connect(limiter).connect(ctx.destination);
  eq();return input;
 }
 function release(){
  if(!bed)return;
  const v=bed.gain;
  v.cancelScheduledValues(ctx.currentTime);
  v.setTargetAtTime(1,ctx.currentTime,.025);
 }
 function duckEvents(events,zero,rate){
  release();
  if(!duck.checked||!events.length)return;
  const hits=events.filter(e=>dips[e.key]);
  if(!hits.length)return;
  const first=zero+Math.min(...hits.map(e=>e.at))/rate,last=zero+Math.max(...hits.map(e=>e.at))/rate;
  const level=amplitude(-Math.max(...hits.map(e=>dips[e.key])));
  bed.gain.setValueAtTime(1,first-.028).linearRampToValueAtTime(level,first)
   .setValueAtTime(level,last+.2).linearRampToValueAtTime(1,last+.55);
 }
 phone.onchange=eq;duck.onchange=release;
 function progress(){
  if(!live)return position;
  const value=live.offset+Math.max(0,ctx.currentTime-live.start)/live.duration;
  return loop.checked?value%1:Math.min(1,value);
 }
 function tick(){
  if(!track)return;
  const p=progress();
  seek.value=p;
  $('span').textContent=clock(track.seconds*p)+' / '+clock(track.seconds);
 }
 function display(){
  if(!track)return;
  play.textContent=pending?'취소':live?'일시 정지':'음악 재생';
  for(const b of panel.querySelectorAll('[data-track]'))b.setAttribute('aria-pressed',b.dataset.track===track.id);
  $('output').textContent=track.title+' · '+track.bpm+' BPM'+(track.bytes?' · '+(track.bytes/1048576).toFixed(2)+' MB':'');
  phase.disabled=track.id!=='D';
  tick();
 }
 async function read(url,signal){
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error(url);
  return ctx.decodeAudioData(await response.arrayBuffer());
 }
 function retire(group){
  if(!group)return;
  const t=ctx.currentTime;
  group.volume.gain.cancelScheduledValues(t);group.volume.gain.setTargetAtTime(0,t,.01);
  for(const src of group.sources)src.stop(t+.06);
  setTimeout(()=>group.volume.disconnect(),90);
 }
 function stop(){
  serial++;stingId++;controller?.abort();pending=false;
  position=progress();retire(live);retire(sting);live=sting=null;
  clearInterval(timer);release();display();
 }
 async function start(next,at){
  stopOther();output();
  const token=++serial;
  controller?.abort();controller=new AbortController();
  const mode=next.id==='D'?phase.value:'normal';
  pending=true;display();
  try{
   await ctx.resume();
   if(token!==serial)return;
   // Keep only the current arrangement decoded. All stems run on one audio clock.
   const buffers=await Promise.all([live?.id===next.id?live.sources[0].buffer:read(next.src||base+next.id+'.ogg',controller.signal),
    mode==='normal'?null:read(base+mode+'.ogg',controller.signal)]);
   if(token!==serial)return;
   const duration=buffers[0].duration,start=ctx.currentTime+.015,offset=(at??progress())%1;
   const volume=ctx.createGain();volume.connect(bed);
   volume.gain.setValueAtTime(0,start).linearRampToValueAtTime(amplitude(next.db??-6),start+.045);
   const sources=buffers.filter(Boolean).map(buffer=>{
    const src=ctx.createBufferSource();src.buffer=buffer;src.loop=loop.checked;
    src.connect(volume);src.start(start,offset*duration);return src;
   });
   retire(live);live={id:next.id,mode,volume,sources,duration,start,offset};track=next;
   sources[0].onended=()=>{if(live?.sources===sources){stop();position=0;tick()}};
   clearInterval(timer);timer=setInterval(tick,180);
  }catch{
   if(token===serial){phase.value=live?.mode||'normal';notify('전투 음악을 재생할 수 없습니다.')}
  }finally{if(token===serial){pending=false;display()}}
 }
 play.onclick=()=>pending||live?stop():start(track);
 loop.onchange=()=>{
  if(!live)return;
  const t=ctx.currentTime;
  live.offset=(live.offset+(t-live.start)/live.duration)%1;live.start=t;
  for(const src of live.sources)src.loop=loop.checked;
 };
 seek.oninput=()=>{
  clearInterval(timer);
  $('span').textContent=clock(track.seconds*seek.valueAsNumber)+' / '+clock(track.seconds);
 };
 seek.onchange=()=>{position=seek.valueAsNumber;if(live||pending)start(track,position)};
 phase.onchange=()=>start(track);
 for(const button of panel.querySelectorAll('[data-sting]'))button.onclick=async()=>{
  stopOther();output();
  const id=++stingId;
  try{
   await ctx.resume();
   const buffer=await read(base+button.dataset.sting+'.ogg');
   if(id!==stingId)return;
   retire(sting);
   const src=ctx.createBufferSource(),volume=ctx.createGain();
   src.buffer=buffer;volume.gain.value=amplitude(-7);
   src.connect(volume).connect(bed);
   sting={sources:[src],volume};src.start();
   src.onended=()=>{volume.disconnect();if(sting?.volume===volume)sting=null};
  }catch{if(id===stingId)notify('신호음을 재생할 수 없습니다.')}
 };
 seek.disabled=phase.disabled=true;
 fetch(base+'catalog.json').then(r=>r.json()).then(({tracks})=>{
  if(disposed)return;
  track=tracks.find(t=>t.id==='D');
  if(music)tracks.unshift({id:'original',title:'발테르',seconds:20,bpm:96,src:music.src,db:music.base+music.db});
  for(const item of tracks){
   const b=document.createElement('button');
   b.dataset.track=item.id;
   b.textContent=item.id==='original'?'기존':item.id+' · '+({A:'군악',B:'산업',C:'전자',D:'혼합'})[item.id];
   b.onclick=()=>start(item);
   $('.score-options').append(b);
  }
  seek.disabled=play.disabled=false;display();
 }).catch(()=>{if(!disposed)$('output').textContent='음악 목록을 불러올 수 없습니다.'});
 return {output,release,duckEvents,stop,dispose(){disposed=true;stop();input?.disconnect()}};
}

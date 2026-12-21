export const AUDIO_KEY='aegis-front:audio:v1';
export const MAX_VOICES=6;
export const SOUNDS={
 shot:{duration:.09,priority:30},swing:{duration:.12,priority:30},ram:{duration:.10,priority:30},
 charge:{duration:.24,priority:10},beam:{duration:.24,priority:60},
 hit:{duration:.10,priority:40},block:{duration:.17,priority:70},break:{duration:.19,priority:80},defeat:{duration:.25,priority:100}
};
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export function readAudioSettings(storage){
 try{const s=JSON.parse(storage?.getItem(AUDIO_KEY));if(s?.version===1&&typeof s.muted==='boolean'&&Number.isFinite(s.volume)&&s.volume>=0&&s.volume<=1)return s;}catch{}
 return {version:1,muted:false,volume:.35};
}
// Small deterministic buffers, synthesized once per context; no network or battle RNG.
export function soundSamples(name,rate=48000){
 const spec=SOUNDS[name];if(!spec)throw Error('Unknown sound');
 const samples=new Float32Array(Math.ceil(spec.duration*rate));let seed=1743,low=0,phase=0;
 for(let i=0;i<samples.length;i++){
  const t=i/rate,p=t/spec.duration;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=seed/2147483648-1;low+=.12*(noise-low);
  const env=Math.min(1,t/.002)*Math.pow(1-p,name==='charge'?.5:2.3);let value=0;
  if(name==='shot')value=.65*noise*Math.exp(-t*65)+.45*Math.sin(2*Math.PI*(170*t-430*t*t));
  if(name==='swing')value=(noise-low)*Math.sin(Math.PI*p)*.8+.2*Math.sin(2*Math.PI*(290*t+1100*t*t));
  if(name==='ram')value=.8*Math.sin(2*Math.PI*(100*t-210*t*t))+.6*low;
  if(name==='charge'){phase+=2*Math.PI*(160+490*p)/rate;value=.5*Math.sin(phase)+.2*Math.sin(phase*2.01);}
  if(name==='beam'){phase+=2*Math.PI*(155-45*p)/rate;value=.5*Math.sin(phase)+.25*Math.sin(phase*2.03)+.3*low;}
  if(name==='hit')value=.55*noise*Math.exp(-t*90)+.3*Math.sin(2*Math.PI*920*t)+.2*Math.sin(2*Math.PI*1373*t);
  if(name==='block')value=.45*Math.sin(2*Math.PI*340*t)+.25*Math.sin(2*Math.PI*681*t)+.12*Math.sin(2*Math.PI*1181*t);
  if(name==='break')value=.65*(noise-low)+.35*Math.sin(2*Math.PI*(2100*t-3200*t*t))*Math.pow(Math.sin(t*160),2);
  if(name==='defeat')value=1.1*low+.65*Math.sin(2*Math.PI*(72*t-65*t*t));
  samples[i]=clamp(value*env,-.85,.85);
 }
 return samples;
}
export function impactBatch(batch){
 const finish=batch.defeat?'defeat':batch.break?'break':null;
 return [...(batch.block?['block']:!finish?['hit']:[]),...(finish?[finish]:[])];
}
function localStorageOrNull(){try{return globalThis.localStorage;}catch{return null;}}
export function createAudio({storage=localStorageOrNull(),contextFactory=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)()}={}){
 let settings=readAudioSettings(storage),context,master,compressor,limiter,resuming=null,batch=null,batchTimer=null,visible=true;
 const buffers=new Map(),voices=new Set(),timers=new Set(),listeners=new Set(),last=new Map();
 const history=[];let peakVoices=0,dropped=0;
 const record=event=>{history.push(event);if(history.length>96)history.shift();};
 const silent=()=>settings.muted||settings.volume===0||!visible;
 function silence(){
  for(const timer of timers)clearTimeout(timer);timers.clear();batch=null;batchTimer=null;
  for(const voice of voices){try{voice.gain.gain.cancelScheduledValues(context.currentTime);voice.gain.gain.setTargetAtTime(0,context.currentTime,.002);voice.source.stop(context.currentTime+.008);}catch{}}
  voices.clear();last.clear();
 }
 function update(){
  if(master){const now=context.currentTime;master.gain.cancelScheduledValues(now);master.gain.setTargetAtTime(silent()?0:settings.volume*.8,now,.005);}
  if(silent())silence();
  try{storage?.setItem(AUDIO_KEY,JSON.stringify(settings));}catch{}
  listeners.forEach(fn=>fn({...settings}));
 }
 async function unlock(){
  if(silent())return false;
  try{
   if(!context){
    context=contextFactory();compressor=context.createDynamicsCompressor();compressor.threshold.value=-12;compressor.knee.value=12;compressor.ratio.value=8;compressor.attack.value=.003;compressor.release.value=.09;
    limiter=context.createWaveShaper();limiter.curve=Float32Array.from({length:2049},(_,i)=>.85*Math.tanh((i/1024-1)*1.4));limiter.oversample='2x';
    master=context.createGain();master.gain.value=settings.volume*.8;compressor.connect(limiter);limiter.connect(master);master.connect(context.destination);
   }
   if(context.state==='suspended'){if(!resuming)resuming=context.resume().finally(()=>{resuming=null;});await resuming;}
   return context.state==='running';
  }catch{return false;}
 }
 function play(name,{gain=1,delay=0}={}){
  if(silent()||!context||context.state!=='running'||!SOUNDS[name])return false;
  try{
   const now=context.currentTime,at=now+Math.max(0,delay),spec=SOUNDS[name],gap=name==='shot'?.04:.065;
   if(at-(last.get(name)??-Infinity)<gap){dropped++;return false;}
   for(const voice of [...voices])if(voice.end<=now)voices.delete(voice);
   let start=at;
   if(voices.size>=MAX_VOICES){
    const victim=[...voices].sort((a,b)=>a.priority-b.priority||a.end-b.end)[0];
    if(victim.priority>=spec.priority){dropped++;return false;}
    victim.gain.gain.setTargetAtTime(0,now,.001);victim.source.stop(now+.004);voices.delete(victim);start=Math.max(start,now+.004);
   }
   if(!buffers.has(name)){const samples=soundSamples(name,context.sampleRate),buffer=context.createBuffer(1,samples.length,context.sampleRate);buffer.copyToChannel(samples,0);buffers.set(name,buffer);}
   const source=context.createBufferSource(),node=context.createGain();source.buffer=buffers.get(name);node.gain.value=.45*clamp(gain);source.connect(node);node.connect(compressor);
   const voice={source,gain:node,end:start+spec.duration,priority:spec.priority};voices.add(voice);peakVoices=Math.max(peakVoices,voices.size);last.set(name,start);
   source.onended=()=>{voices.delete(voice);source.disconnect();node.disconnect();};source.start(start);
   record({name,time:start,voices:voices.size,gain:node.gain.value});return true;
  }catch{return false;}
 }
 function schedule(fn,ms){
  if(silent()||!context||context.state!=='running')return;
  const timer=setTimeout(()=>{timers.delete(timer);if(!silent())try{fn();}catch{}},ms);timers.add(timer);return timer;
 }
 function impact(type,{blocked=false,light=false}={}){
  if(silent()||!context||context.state!=='running')return;
  batch||={};batch[type==='shield-break'?'break':['shield','blocked'].includes(type)?'block':type]=true;
  if(blocked)batch.block=true;if(!light)batch.strong=true;
  if(batchTimer)return;
  batchTimer=schedule(()=>{const ready=batch;batch=null;batchTimer=null;if(!ready)return;impactBatch(ready).forEach((name,i)=>play(name,{gain:ready.strong?1:.32,delay:i*.04}));},12);
 }
 return {
  unlock,play,impact,schedule,stop:silence,
  get settings(){return {...settings};},
  setMuted(value){settings={...settings,muted:!!value};update();},
  setVolume(value){if(!Number.isFinite(value))return;settings={...settings,volume:clamp(value)};update();},
  setVisible(value){visible=!!value;if(!visible)silence();if(master)master.gain.setTargetAtTime(silent()?0:settings.volume*.8,context.currentTime,.005);},
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  inspect(){return {state:context?.state||'locked',visible,active:voices.size,peakVoices,dropped,history:[...history]};}
 };
}
export const audio=createAudio();

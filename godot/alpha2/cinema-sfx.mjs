import {writeFileSync,existsSync,readFileSync} from 'node:fs';

// Deterministic mono PCM. Keep the bass independent of battle playback pitch.
export function buildCinemaSounds(){
 const rate=44100, {exp,sin,PI,tanh}=Math;
 const wave=x=>sin(2*PI*x);
 const ramp=x=>Math.min(1,Math.max(0,x));
 let seed=23471,air=0,body=0;
 function render(name,duration,signal){
  const n=Math.round(duration*rate), buf=Buffer.alloc(44+n*2);
  buf.write('RIFF'); buf.writeUInt32LE(buf.length-8,4); buf.write('WAVEfmt ',8);
  [16,65537,rate,rate*2,1048578].forEach((v,i)=>buf.writeUInt32LE(v,16+i*4));
  buf.write('data',36); buf.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){
   const t=i/rate;
   const noise=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1;
   air+=.31*(noise-air);body+=.045*(air-body);
   const x=signal(t,noise-air);
   buf.writeInt16LE(Math.round(29500*tanh(x)*ramp(t*800)*ramp((duration-t)*25)),44+i*2);
  }
  const file='game/sfx/'+name+'.wav';
  if(!existsSync(file)||!readFileSync(file).equals(buf))writeFileSync(file,buf);
 }
 for(const heavy of [false,true]){
  render(heavy?'slam':'punch',heavy?1.12:.54,(t,h)=>{
   const edge=(h*.76+wave(2187*t)*.27+wave(3489*t)*.19)*exp(-54*t);
   const ring=(wave(731*t)+.5*wave(1247*t))*.18*exp(-14*t);
   const kick=wave(100*t+.93*(1-exp(-95*t)))*.83*exp(-t*(heavy?12:19));
   const sub=wave(40*t+.41*(1-exp(-38*t)))*ramp(t*64)*exp(-t*(heavy?4.9:10));
   return edge+ring+kick+sub*(heavy?1:.56)+body*exp(-7*t);
  });
 }
 render('sync',2.35,(t,h)=>{
  // A capacitive click for each bar, following the instrument's smoothstep.
  const x=t/2.95, bars=27*x*x*(3-2*x), tick=bars%1;
  const pulse=exp(-tick*8)*ramp(tick*65);
  return ramp(t*6)*ramp((2.35-t)*6)*(
   .075*wave(187*t)+.048*wave(563*t)+.045*wave(927*t)+
   pulse*(.19*wave(1493*t)+.09*wave(2681*t)+.075*h)+
   .19*wave(1170*t)*exp(-t*6));
 });
 render('hailen',7,t=>{
  const u=t-3,v=t-5;
  let city=(body*.77+air*.04+.055*wave(498*t-13*t*t)+.06*wave(880*t))*ramp(t*2)*ramp(3.8-t);
  for(const at of [.31,.54,1.25,1.64,2.3]){
   const s=t-at;
   if(s>0&&s<.17)city+=.085*wave((2170+at*342)*s+28*wave(s*3.6))*sin(PI*s/.17)**2;
  }
  const wheel=t%.47;
  city+=ramp(t*2)*ramp(3-t)*(.14*body+.074*wave(162*t))*
   (exp(-wheel*25)+.75*exp(-((wheel+.36)%.47)*25));
  const engine=ramp(u/1.95)**2*ramp((7-t)*1.4)*(.45*wave(40*t+.15*wave(.7*t))+.31*wave(100*t)+1.4*body+.1*wave(271*t-5*t*t));
  const phase=370*v+83*v*v;
  const alarm=ramp(v*4)*ramp((7-t)*2)*(.25*wave(phase)+.08*wave(phase*2)+.04*wave(phase*3));
  return city+engine+alarm;
 });
 render('rain',2,(t,h)=>ramp(t*12)*ramp((2-t)*5)*(.36*air+.32*body+.05*h+.055*exp(-85*(t%.173))*wave(1080*t)));

 // SynthDive renders are shipped so game builds need no Python runtime.
 for(const id of ['boots','tune','cinders','salute','column','switch']){
  const wav=readFileSync('../../art/audio/prologue/'+id+'.wav');
  const dest='game/sfx/'+id+'.wav';
  if(!existsSync(dest)||!readFileSync(dest).equals(wav))writeFileSync(dest,wav);
 }
}

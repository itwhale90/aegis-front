// One deterministic stereo take for the Foundry and Alpha 2.
// Run node godot/alpha2/blade-sound.mjs after editing the synthesis.
export const bladeRate=48000,bladeDuration=1.45;
const {sin,exp,tanh,PI}=Math,tau=2*PI;
const sweep=(t,hz,slope)=>sin(tau*t*(hz+.5*slope*t));
const thump=(t,hz)=>sin(tau*(hz*t+3.2*(1-exp(-54*t))));

export function bladeSamples(){
 const frames=Math.round(bladeRate*bladeDuration);
 const left=new Float32Array(frames),right=new Float32Array(frames);
 let seed=2911,low=0,mid=0,high=0;
 // Build each layer at its own sample offset. Keep short tails across cuts.
 function layer(start,length,voice){
  const offset=Math.round(start*bladeRate),count=Math.round(length*bladeRate);
  for(let i=0;i<count;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1;
   low+=.021*(noise-low);mid+=.13*(noise-mid);high+=.55*(noise-high);
   const [value,pan]=voice(i/bladeRate,i/count,low*9,(mid-low)*4,(high-mid)*2);
   const v=value*Math.min(1,i/32,(count-1-i)/760);
   left[offset+i]+=v*Math.sqrt(1-pan);
   right[offset+i]+=v*Math.sqrt(1+pan);
  }
 }
 // Actuator winding down under load, then the lock catching.
 layer(0,.16,(t,p,l,m,h)=>{
  const motor=.11*sweep(t,730,-2800)+.05*sweep(t,1430,-5410)+.065*m;
  const latch=Math.max(0,t-.093);
  return [motor*(1-p)*(.78+.22*sin(292*t))+.21*exp(-25*t)*thump(t,91)
   +(latch>0?exp(-110*latch)*(.32*h+.21*l):0),-.12];
 });
 // Coupled power coils accelerate slightly out of step.
 layer(.12,.12,(t,p,l,m,h)=>[
  p**.7*(.115*sweep(t,890,10400)+.09*sweep(t,929,10830)+.055*h),.14]);
 layer(.235,.22,(t,p,l,m,h)=>[
  (.54*h+.32*m+.32*sweep(t,3450,-21000))*exp(-45*t)
   +.54*thump(t,73)*exp(-16*t)+.095*l*(1-p),0]);
 // Compressor whine above the exhaust, receding past the target.
 layer(.31,.50,(t,p,l,m)=>[
  (1-exp(-85*t))*(1-p**1.5)*(.22*l+.11*m+.085*sweep(t,344,2310)+.043*sweep(t,701,4650)),
  1.15*p-.56]);
 // Air moves past the listener once. The delayed armor fracture stays
 // at the target, so it doesn't sound like a second swing.
 layer(.41,.26,(t,p,l,m,h)=>[
  (.18*l+.26*m+.085*h)*exp(-190*(t-.14)**2),.73*tanh(22*(t-.14))]);
 layer(.55,.15,(t,p,l,m,h)=>[
  exp(-16*t)*(.31*m+.21*h+.30*sweep(t,2170,-10200)+.20*sweep(t,520,-2270)),
  .71*tanh(28*(t+.01))]);
 layer(.70,.42,(t,p,l,m,h)=>{
  const tear=(.48*h+.31*m)*(.82+.18*sin(437*t))*exp(-19*t);
  const plate=.21*sweep(t,492,-157)+.17*sweep(t,1216,-453)+.11*sweep(t,3147,-982);
  return [tear+plate*exp(-10*t)+.21*l*exp(-13*t),-.10];
 });
 layer(.70,.36,t=>[.88*thump(t,49)*exp(-9*t)+.31*thump(t,109)*exp(-18*t),0]);
 // Wheel chatter and brake squeal settle into the final bleed of current.
 layer(.815,.33,(t,p,l,m,h)=>[
  (1-p)*(.17*m+.10*h+.13*l+.08*sweep(t,1640,-3210))*(.8+.2*sweep(t,57,-151)),
  .31*(1-p)]);
 layer(1.045,.26,(t,p,l,m,h)=>[
  (1-p)**2*(.10*h+.075*m+.12*sweep(t,1180,-5280)+.08*sweep(t,266,-1080)),0]);
 for(const channel of [left,right]){
  let dc=0;
  for(let i=0;i<frames;i++){
   dc+=.002*(channel[i]-dc);
   channel[i]=.84*tanh(channel[i]-dc)*Math.min(1,(frames-1-i)/650);
  }
 }
 return [left,right];
}

let context,buffer,source,start;
export function stopBladeSound(){
 if(!source)return;
 source.stop();
 source.disconnect();
 source=null;
}
export function bladeSoundPhase(){
 if(!source||context.state!=='running')return null;
 return ((context.currentTime-start)/bladeDuration)%1;
}
export function playBladeSound(phase=0){
 stopBladeSound();
 if(document.hidden||!navigator.userActivation?.hasBeenActive)return;
 try{
  if(!buffer){
   context??=new AudioContext();
   buffer=context.createBuffer(2,Math.round(bladeRate*bladeDuration),bladeRate);
   bladeSamples().forEach((samples,c)=>buffer.copyToChannel(samples,c));
   document.addEventListener('visibilitychange',()=>{if(document.hidden)stopBladeSound()});
   window.addEventListener('pagehide',stopBladeSound);
  }
  const clip=context.createBufferSource(),output=context.createGain();
  if(context.state==='suspended')context.resume().catch(()=>{if(source===clip)stopBladeSound()});
  clip.buffer=buffer;clip.loop=true;clip.connect(output);
  output.gain.value=.35;
  output.connect(context.destination);
  clip.onended=()=>output.disconnect();
  const offset=phase*bladeDuration;
  start=context.currentTime-offset;
  clip.start(0,offset);
  source=clip;
 }catch{stopBladeSound()}
}

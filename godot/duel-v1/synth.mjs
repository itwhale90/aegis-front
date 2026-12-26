import fs from "node:fs";
const rate=48000, tau=Math.PI*2, {sin,exp,tanh}=Math;
let seed=375;
const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296*2-1;
fs.mkdirSync("game/sfx",{recursive:true});
function render(name,duration,peak,voice){
 const n=Math.round(rate*duration), data=new Float64Array(n*2);
 let low=0,mid=0,hi=0,dc=0,max=0;
 for(let i=0;i<n;i++){
  const t=i/rate,w=rand();
  low+=.019*(w-low); mid+=.12*(w-mid); hi+=.52*(w-hi);
  const [v,pan]=voice(t,low*9,(mid-low)*4,(hi-mid)*2);
  dc+=.003*(v-dc);
  const sample=tanh(v-dc)*Math.min(1,i/16,(n-i)/1500);
  for(let c=0;c<2;c++){
   const k=i*2+c, delay=c?2971:1997;
   data[k]=sample*Math.sqrt(1+(c?pan:-pan))+(i>delay?.17*data[k-delay*2+1-2*c]:0);
   max=Math.max(max,Math.abs(data[k]));
  }
 }
 const b=Buffer.alloc(44+n*4);
 b.write("RIFF");b.writeUInt32LE(b.length-8,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);
 b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);
 b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n*4,40);
 data.forEach((x,i)=>b.writeInt16LE(Math.round(x/max*peak*32767),44+i*2));
 fs.writeFileSync("game/sfx/"+name+".wav",b);
}
for(let i=0;i<3;i++){
 const dir=i===1?-1:1, heavy=i===2, claw=i===1;
 render("jet"+i,.83,heavy?.34:.26,(t,l,m,h)=>{
  const p=t/.83,env=(1-exp(-55*t))*(1-p**4)*(1+.1*sin(127*t));
  return [env*(.69*l+.27*m+.09*h+.095*sin(tau*((claw?510:330)*t+590*t*t)))+.5*exp(-19*t)*sin(tau*(52*t-3*exp(-35*t))),dir*(p-.62)];
 });
 render("weapon"+i,.51,heavy?.52:.42,(t,l,m,h)=>{
  let v=0;
  if(claw){
   for(let k=0;k<3;k++){
    const u=t-.042*k;
    if(u>=0)v+=exp(-(((u-.185)/.048)**2))*(.26*m+.41*h+.13*sin(tau*((3350+k*540)*u-4500*u*u)));
   }
  }else{
   const u=t-.236;
   v=exp(-((u/.099)**2))*(l*.72+m*.39+h*.18+.25*sin(tau*(640*t+1390*t*t)))+.33*exp(-((u/.058)**2))*sin(tau*(181*t-125*t*t));
  }
  return [v,dir*Math.tanh((t-.16)*11)*.48];
 });
 const metal=[313,548,911,1481,2279,3821,6113].map((f,k)=>[f*(claw?1.32:heavy?.82:1),rand()*3,.15+k*.016]);
 render("impact"+i,1.58,heavy?.94:.83,(t,l,m,h)=>{
  let v=(1.08*h+.83*m)*exp(-87*t)+.82*l*exp(-10*t);
  v+=.86*sin(tau*((heavy?44:62)*t-4.8*exp(-39*t)))*exp(-(heavy?8:13)*t);
  for(const [f,p,d] of metal)v+=.19*sin(tau*f*t+p)*exp(-t/d*1.53);
  const u=t-(heavy?.088:.045);
  if(u>0)v+=(.52*m+.48*l+.33*sin(tau*126*u))*exp(-31*u);
  for(let k=1;k<=7;k++){
   const a=t-.11-.012*k*k;
   if(a>0)v+=.095*(h+sin(tau*(1630+431*k)*a))*exp(-51*a)/Math.sqrt(k);
  }
  return [v,dir*.21];
 });
}

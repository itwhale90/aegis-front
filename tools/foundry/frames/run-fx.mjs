import {clamp} from './run-motion.mjs';

// Projected contact points come from the animated rig. Keep the wake a pure
// function of clip time so a paused or reversed preview gives the same pixels.
const fract=x=>x-Math.floor(x);
const seed=i=>fract(Math.sin(17.73*i+3.12)*43758.5453);
const particles=Array.from({length:2},(_,side)=>Array.from({length:24},(_,i)=>{
 const n=side*100+i*4;
 return {offset:seed(n),reach:seed(n+1),rise:seed(n+2),rate:seed(n+3)};
}));

function bloom(ctx,x,y,r,color,alpha){
 const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
 gradient.addColorStop(0,color+'ed');
 gradient.addColorStop(.45,color+'65');
 gradient.addColorStop(1,color+'00');
 ctx.fillStyle=gradient;
 ctx.globalAlpha=alpha;
 ctx.fillRect(x-r,y-r,2*r,2*r);
}

// X follows travel. Dust and sparks rise vertically even on diagonal roads.
export function drawWake(ctx,{roller,ms,power,brake,launch,unit,dir,anchors,amount=1,front=false}){
 if(ms<0||amount<=0||unit<=0)return;
 const burst=roller?Math.max(brake,launch*.72):launch;
 const energy=Math.min(1,Math.max(power,burst));
 if(energy<=0)return;
 const [dx,dy]=dir,scale=unit/100,opacity=ctx.globalAlpha*Math.min(1,amount)*energy;
 const strength=Math.sqrt(amount);
 ctx.save();
 for(const [side,[x,y]] of anchors.entries()){
  const motes=particles[side],pulse=.94+.06*Math.sin(ms*.071+side*2);
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.scale(scale,scale);
  function dot(u,v,w,color,alpha){
   ctx.fillStyle=color;
   ctx.globalAlpha=opacity*alpha;
   ctx.fillRect(Math.round(dx*u-w/2),Math.round(dy*u+v-w/2),w,w);
  }
  function line(u,v,len,h,color,alpha){
   ctx.fillStyle=color;
   ctx.globalAlpha=opacity*alpha;
   ctx.fillRect(Math.round(u-len),Math.round(v-h/2),Math.round(len),h);
  }
  if(front){
   // Only a tiny contact glint crosses the silhouette.
   ctx.globalCompositeOperation='lighter';
   bloom(ctx,0,0,roller?6+7*burst:8,roller?'#ff8922':'#00caff',opacity*pulse*(roller ? .25+.48*burst : .4));
   ctx.rotate(Math.atan2(dy,dx));
   line(2,0,roller?6+7*burst:6,2,roller?'#ffec91':'#ebffff',pulse);
   ctx.restore();
   continue;
  }
  if(roller){
   // Low, faceted puffs kick up at the rear tires and separate as they cool.
   for(let i=0;i<8;i++){
    const p=motes[i],t=fract(ms/(245+145*p.rate)+p.offset);
    const u=-t*(26+63*power)*(1+p.reach*.58);
    const v=-t*(4+p.rise*(10+16*burst))+Math.sin(i*43)*2;
    const w=Math.round((2+t*(5+p.reach*9))*(1+.55*burst)*strength);
    const fade=(1-t)**1.6*(.48+.34*burst);
    dot(u,v,w,'#776a5a',fade);
    dot(u+3,v-w*.33,w,'#dbc6a2',fade);
    dot(u-3,v-w*.48,Math.ceil(w*.65),'#ffe5bd',fade*.72);
   }
  }
  ctx.globalCompositeOperation='lighter';
  ctx.save();
  ctx.rotate(Math.atan2(dy,dx));
  // Long, broken streaks echo lane markings without covering either pilot.
  for(let i=0;i<5;i++){
   const p=motes[i+10],t=fract(ms/(130+90*p.rate)+p.offset);
   const u=-14-t*(82+65*p.reach);
   const v=(p.rise-.5)*(roller?11:21);
   line(u,v,(10+32*p.reach)*power*strength,1,roller?'#ffc05b':'#49bfff',.7*Math.sin(t*Math.PI)*power);
  }
  if(roller){
   bloom(ctx,-4,0,13+10*burst,'#ff6a12',opacity*(.24+.45*burst));
   line(0,0,(18+45*power)*pulse,2,'#ff8624',.48);
   line(1,0,9+7*burst,2,'#ffe28a',.92);
  }else{
   const length=(9+47*power+14*launch)*pulse*strength;
   bloom(ctx,-8,0,16+6*power,'#009fff',opacity*.55);
   for(const [portion,width,color,brightness] of [
    [1,2,'#1684ff',.52],[.76,4,'#0aaffe',.59],[.43,6,'#1acaff',.76],
    [.25,8,'#4bffff',.77],[.55,2,'#eeffff',.95],[.25,4,'#ffffff',.92]
   ])line(1,0,length*portion,width,color,brightness);
  }
  ctx.restore();
  const count=Math.min(motes.length,Math.round((roller?11+12*burst:7)*strength));
  for(let i=0;i<count;i++){
   const p=motes[i],t=fract(ms/(124+118*p.rate)+p.offset);
   const range=(16+54*p.reach)*(roller ? .65+.55*power : 1.45);
   const u=-t*range;
   const height=(4+27*p.rise)*(.64+.56*burst);
   const v=roller?-4*height*t*(1-t):(p.rise-.5)*(4+24*t);
   const fade=(1-t)*(.6+.4*p.rate);
   if(roller){
    // Short hot cores follow the parabolic path, not the camera angle.
    const steps=2+Math.round(4*burst);
    for(let k=1;k<=steps;k++){
     const h=Math.max(0,t-k*.018);
     dot(-range*h,-4*height*h*(1-h),1,'#ff7621',fade*(1-k/(steps+1)));
    }
   }
   dot(u,v,i%3?2:3,roller?'#ffb938':'#23caff',fade);
   dot(u,v,1,roller?'#fff1aa':'#d3ffff',fade);
  }
  ctx.restore();
 }
 ctx.restore();
}

// Both lanes share the camera. Thin peripheral wind lines convey speed
// without shaking the terrain or obscuring the units in the middle.
export function drawSlipstream(ctx,{unit,ms,dir,amount,power}){
 if(!amount||power<.3)return;
 const {width,height}=ctx.canvas;
 ctx.save();
 ctx.translate(width/2,height/2);
 ctx.rotate(Math.atan2(dir[1],dir[0]));
 ctx.fillStyle='#cbf6ff';
 for(let i=0;i<24;i++){
  const p=particles[0][i];
  const phase=fract(ms/(210+100*p.rate)+p.offset);
  const y=(height*(.23+.41*p.rise))*(i%2?1:-1);
  ctx.globalAlpha=.28*power**2*Math.min(amount,1.5)*Math.sin(Math.PI*phase);
  ctx.fillRect((.65-1.32*phase)*width,y,-(p.reach+.23)*unit*power,Math.max(1,unit*.009));
 }
 ctx.restore();
}

export function drawTracks(ctx,{unit,dir,anchors,amount,ms},motion){
 if(!amount||motion.t<.61)return;
 const fade=clamp((motion.t-.61)/.15)*clamp(1-(ms-motion.duration)/750);
 const length=unit*1.42*clamp((motion.t-.61)/.26);
 if(length<1||fade<=0)return;
 ctx.save();
 ctx.globalAlpha=.74*fade*Math.min(1,amount);
 for(const [x,y] of anchors){
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dir[1],dir[0]));
  const skid=ctx.createLinearGradient(-length,0,0,0);
  skid.addColorStop(0,'#0c111500');skid.addColorStop(.28,'#111923b8');skid.addColorStop(1,'#070c13');
  ctx.fillStyle=skid;
  for(const offset of [-.023,.005])ctx.fillRect(-length,offset*unit,length,.02*unit);
  ctx.restore();
 }
 ctx.restore();
}

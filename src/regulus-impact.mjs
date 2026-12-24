import {Vector3} from '../assets/three/three.module.min.js';
import {bladePoint} from './regulus-strike.mjs';

const unit=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const polar=([x,y],a,d)=>[Math.round(x+Math.cos(a)*d),Math.round(y+Math.sin(a)*d)];
const hot='#fffbd8',gold='#ffbc38',fire='#ff5023';
function shard(g,a,b,width,color){
 const tilt=Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI/2;
 const m=mix(a,b,.24);
 g.fillStyle=color;
 g.beginPath();g.moveTo(...a);g.lineTo(...polar(m,tilt,width));
 g.lineTo(...b);g.lineTo(...polar(m,tilt,-width));g.closePath();g.fill();
}
function halo(g,p,r,alpha,color){
 if(r<=0||alpha<=0)return;
 const grad=g.createRadialGradient(...p,0,...p,r);
 grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
 g.save();g.globalAlpha=alpha;g.globalCompositeOperation='lighter';
 g.fillStyle=grad;g.fillRect(p[0]-r,p[1]-r,r*2,r*2);g.restore();
}
export function impactMarks(g,state,root,point,project,scale,contact,hitSheet,path){
 const {seconds:s,hold,rush,load,power,launch}=state.attack;
 const tip=project(bladePoint(root)),base=project(bladePoint(root,48)),hit=project(contact);
 const energy=load*.65+power;
 const direction=Math.atan2(tip[1]-base[1],tip[0]-base[0]);
 g.save();
 // Trails and ignition stay behind armour, even when foreshortened.
 g.globalCompositeOperation='destination-over';
 if(power>.01){
  for(const side of ['L','R']){
   const exit=project(point('nozzle'+side)),mount=project(point('jetMount'+side));
   const end=mix(mount,exit,1+power*(rush?3.8:2.5));
   shard(g,exit,end,4*scale,fire);shard(g,exit,mix(exit,end,.81),2*scale,gold);
  }
  const a=project(point('waist'));
  g.globalAlpha=power*.46;
  for(let i=0;i<22;i++){
   const p=polar(a,direction+Math.PI/2,((i*79)%136-68)*scale);
   const b=polar(p,direction,(1800+s*440+i*41)%190*scale-135*scale);
   shard(g,b,polar(b,direction+Math.PI,(6+i%7*4)*scale),.62,i%4?'#799cd4':gold);
  }
 }
 g.restore();
 if(energy>.01){
  halo(g,base,15*scale,Math.min(.84,energy),fire);
  g.save();g.globalAlpha=Math.min(1,energy);
  shard(g,base,tip,1.55*scale,hot);
  if(launch<1){
   for(let i=0;i<12;i++){
    const angle=i*2.4+s*3.5,progress=(i*.33+s*3+10)%1;
    const radius=scale*(4+22*(1-progress));
    shard(g,polar(base,angle,radius),polar(base,angle,radius*.6),.9,i%2?gold:hot);
   }
  }
  g.restore();
 }
 if(rush&&s>.09&&s<.48){
  // Sweep the sampled edge only while the tip is rising.
  g.save();g.globalCompositeOperation='lighter';
  for(let i=1;i<path.length;i++){
   const p=path[i],q=path[i-1],age=s-p.seconds;
   if(age<0||age>.146||q.tip.y>=p.tip.y)continue;
   const fade=1-age/.146;
   const a=project(p.tip),b=project(q.tip);
   const u=mix(a,project(p.inner),fade),v=mix(b,project(q.inner),fade);
   g.globalAlpha=.41*fade;g.fillStyle=fire;
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...v);g.lineTo(...u);g.fill();
   g.globalAlpha=fade*.86;g.strokeStyle=gold;g.lineWidth=2;
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
  }
  g.restore();
 }
 if(s<0||s>.51)return;
 const f=unit(s/.43),flash=1-unit(s/(hold+.05)),size=scale*(rush?1.18:.91);
 const front=1-(1-f)**3;
 // Local flash only. The shock wave stays where the original contact occurred.
 halo(g,hit,size*(33+14*front),flash*.89,fire);
 g.save();
 if(f<.7){
  g.globalAlpha=1-f/.7;g.strokeStyle='#ffd973';g.lineWidth=Math.max(1,scale*2*(1-f/.7));
  g.beginPath();g.ellipse(...hit,size*(4+8*front),size*(8+38*front),direction,0,Math.PI*2);g.stroke();
 }
 g.globalAlpha=1-f;
 for(let i=0;i<36;i++){
  const a=i%3?i*2.4:direction+Math.PI+Math.sin(i)*.76;
  const r=(21+((i*23)%47))*size;
  const far=polar(hit,a,r*(.50+.5*front)),near=polar(hit,a,r*(.014+.96*front*front));
  far[1]+=Math.round(f*f*13*size);near[1]+=Math.round(f*f*13*size);
  shard(g,near,far,(i%4?1.05:2.18)*size,i%2?gold:fire);
  shard(g,near,mix(near,far,.65),.75*size,hot);
 }
 if(f<1)hitSheet(g,hit,.09+.9*f,size*.9);
 if(flash>0){
  g.globalAlpha=flash;
  for(let i=0;i<8;i++){
   const len=(i%2?13:26)*size*(.82+.3*flash);
   shard(g,hit,polar(hit,i*Math.PI/4+.17,len),size*3.2,hot);
  }
  g.fillStyle=hot;g.beginPath();g.arc(...hit,6*size*flash,0,Math.PI*2);g.fill();
 }
 g.restore();
}

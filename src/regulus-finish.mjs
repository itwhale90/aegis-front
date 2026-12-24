import {Vector3} from '../assets/three/three.module.min.js';
import {bladePoint} from './regulus-strike.mjs';

const TAU=Math.PI*2;
const forward=new Vector3(0,0,1);
const white='#fffbd5',gold='#ffcb57',red='#ff4a30',ice='#a3faff';
// World-space pressure fronts perpendicular to the travel vector. Leave
// breaks in the rim so a head-on ring never becomes an opaque disc.
function wave(g,project,center,axis,radius,fade,phase,scale){
 const x=axis.clone().cross(new Vector3(0,1,0)).normalize();
 const y=x.clone().cross(axis);
 for(let k=0;k<3;k++){
  g.beginPath();
  for(let i=0;i<=19;i++){
   const a=phase+k*TAU/3+i*.091;
   const p=center.clone().addScaledVector(x,radius*Math.cos(a)).addScaledVector(y,radius*Math.sin(a));
   g.lineTo(...project(p));
  }
  g.globalAlpha=fade*.38;g.lineWidth=4*scale;g.strokeStyle='#53cfff';g.stroke();
  g.globalAlpha=fade;g.lineWidth=1.2*scale;g.strokeStyle=ice;g.stroke();
 }
}

export function finishEffects(g,t,state,project,at,root,scale,contact){
 const {attack,speed,brake=0}=state;
 const thrust=Math.max(speed,brake);
 const line=(a,b,color,w,alpha)=>{
  g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=Math.max(1,w*scale);
  g.beginPath();g.moveTo(...project(a));g.lineTo(...project(b));g.stroke();
 };
 g.save();
 g.globalCompositeOperation='destination-over';
 if(thrust>.01){
  for(const side of ['L','R']){
   const nozzle=at('nozzle'+side),dir=nozzle.clone().sub(at('jetMount'+side)).normalize();
   const end=nozzle.clone().addScaledVector(dir,42*thrust);
   line(nozzle,end,white,2.2,thrust);
   line(nozzle,end,gold,4,thrust*.73);
   line(nozzle,end,red,8,thrust*.37);
   for(let i=0;i<12;i++){
    const f=(t*9+i*.243)%1;
    const tail=nozzle.clone().addScaledVector(dir,(28+48*f)*thrust);
    tail.x+=Math.cos(i*21)*f*10;tail.y+=Math.sin(i*4)*f*11;
    line(tail,tail.clone().addScaledVector(dir,-10*thrust),i%3?gold:white,1.2,(1-f)*thrust);
   }
  }
  const launch=attack?(attack.seconds+.18)/.28:(t-.085)/.28;
  const f=brake>.08?(t-.58)/.28:launch;
  if(f>0&&f<1)wave(g,project,at('waist').addScaledVector(forward,-65*f+16),forward,19+38*f,Math.sin(f*Math.PI)*.9,f*2,scale);
 }
 g.restore();
 if(!attack)return;
 const {seconds:s,hold,rush}=attack;
 const tip=bladePoint(root),dir=tip.clone().sub(at('gripL')).normalize();
 g.save();
 if(s<0&&s>-.39){
  const f=(s+.39)/.39;
  const from=bladePoint(root,42+50*f);
  line(bladePoint(root,39+50*f),from,white,4,.95);
  wave(g,project,from,dir,15-10*f,Math.sin(Math.PI*f),f*4,scale);
 }
 // Twin jets of displaced air peel away from the point during hit-stop.
 if(s>=0&&s<hold+.085){
  const fade=1-Math.max(0,s-hold)/.085;
  const reach=(rush?1:.66)*(1+s*1.7);
  for(const sign of [-1,1]){
   const wing=contact.clone().add(new Vector3(0,sign*38*reach,-29*reach));
   const edge=contact.clone().lerp(wing,.67);
   edge.z-=9*reach;
   line(contact,edge,ice,3,fade*.85);
   line(edge,wing,white,1.1,fade);
   const shard=contact.clone().add(new Vector3(0,sign*18*reach,32*reach));
   line(contact,shard,ice,1.2,fade*.94);
  }
 }
 if(s>=hold&&s<hold+.29){
  const f=(s-hold)/.29;
  wave(g,project,contact.clone().addScaledVector(forward,f*26),forward,
    (rush?58:40)*Math.sqrt(f)+8,(1-f)**1.3,-f*2,scale);
  for(let i=0;i<11;i++){
   const spin=i*2.4,d=18+2*i;
   const ray=new Vector3(Math.sin(spin)*d,Math.cos(spin)*d,42+3*i);
   line(contact.clone().addScaledVector(ray,.84*f),contact.clone().addScaledVector(ray,Math.sqrt(f)),i%3?ice:white,1.4,1-f);
  }
 }
 g.restore();
}

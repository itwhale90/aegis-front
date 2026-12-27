import {shaftAxis,weaponLength} from './setup.mjs';
import {impactMarks} from './impact.mjs';
import {Vector3} from '../../../assets/three/three.module.min.js';

import {loadPixelSheet} from '../../../web/src/effects/pixel-fx.mjs';
const [impact,hit,explosion]=await Promise.all(['hit-spark','blunt-hit','collapse'].map(loadPixelSheet));
const axis=shaftAxis();
const mix=(a,b,t)=>a.map((x,i)=>Math.round(x+(b[i]-x)*t));
const polar=([x,y],a,d)=>[Math.round(x+Math.cos(a)*d),Math.round(y+Math.sin(a)*d)];
// Screen-space marks originate at 3D sockets. No frame history or random draws.
export function effects(g,id,t,state,project,point,root,scale,contact,path){
 const {force,speed,aim,stab,peak,flash,burst}=state;
 const line=(a,b,w,c)=>{
  g.strokeStyle=c;g.lineWidth=Math.max(1,Math.round(w*scale));
  g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
 };
 const star=(p,size)=>{
  for(let i=0;i<8;i++){
   const d=size*(i%2 ? .44 : 1)*scale;
   line(p,polar(p,i*Math.PI/4+.13,d),1.6,'#ff933c');
   line(p,polar(p,i*Math.PI/4+.13,d*.67),1,'#fff5bc');
  }
 };
 const sparks=(p,f,n,size)=>{
  if(f<0||f>=1)return;
  for(let i=0;i<n;i++){
   const a=i*2.4,r=size*scale*(.54+.21*Math.sin(i*61))*(1-(1-f)**3);
   const tip=polar(p,a,r),tail=polar(p,a,r*(.48+.52*f));
   tip[1]+=Math.round(12*scale*f*f);
   tail[1]+=Math.round(12*scale*f*f);
   line(tail,tip,i%3?1:2,i%2?'#ffae42':'#ff6136');
  }
 };
 g.save();
 g.globalCompositeOperation='destination-over';
 if(force>.02&&burst===0){
  for(const side of ['L','R']){
   const start=project(point('jetMount'+side)),exit=project(point('nozzle'+side));
   // Leave the solid 3D plume to the depth buffer. Only draw detached embers.
   for(let i=0;i<5;i++){
    const f=(t*7+i*.2)%1;
    const tip=mix(start,exit,1+force*(.9+f*.64));
    tip[0]+=Math.round(Math.sin(i*7)*2.5*scale);
    g.fillStyle=i%2?'#ffaa3a':'#ffe798';
    g.fillRect(...tip,1,1);
   }
  }
 }
 if(speed>.24){
  const origin=point('waist');
  g.globalAlpha=speed*.62;
  for(let i=0;i<16;i++){
   const p=origin.clone().add(new Vector3(30*Math.cos(i*3),((i*71)%119)-62,-20-(i*23+t*200)%68));
   line(project(p),project(p.add(new Vector3(0,-1,-(i%6+4)*speed*2))),.9,i%3?'#a3b9ff':'#ffbd66');
  }
  g.globalAlpha=1;
 }
 g.restore();
 if(state.attack)return impactMarks(g,state,root,point,project,scale,contact,impact,path);
 if(aim>0){
  const lance=root.getObjectByName('lance');
  const tip=project(lance.localToWorld(axis.clone().multiplyScalar(weaponLength)));
  const tail=project(lance.localToWorld(axis.clone().multiplyScalar(68)));
  if(stab>.48){
   g.globalAlpha=stab;
   line(tail,tip,1.6,'#fff5bf');
   line(tip,mix(tail,tip,1+.18*stab),1,'#ffcf51');
   g.globalAlpha=1;
  }
  if(t<peak)star(tip,aim*(2+3*stab));
  const f=(t-peak)/.19;
  if(f>=0&&f<1){
   star(tip,16*(1-f));
   impact(g,tip,.1+.9*f,scale*.65);
   sparks(tip,f,15,41);
  }
 }
 if(id==='hit'||id==='down'){
  const p=project(point('waist').add(new Vector3(-10,9,15)));
  if(flash)star(p,flash*18);
  hit(g,p,(t-.17)/.33,scale*.71);
  sparks(p,(t-.19)/.26,17,47);
  if(id==='down'&&t>.42){
   const center=project(new Vector3(0,36,-14));
   const f=(t-.42)/.58;
   if(f<.45)star(center,32*Math.sin(f/.45*Math.PI));
   sparks(center,(f-.16)/.78,33,98);
   explosion(g,polar(center,Math.PI/2,scale*36),f,scale*.64);
   // A fragmented shell, fading behind the dust during the final fall.
   for(let i=0;i<13;i++){
    const age=(f-.19-(i%4)*.034)/.58;
    if(age<0||age>=1)continue;
    const q=polar(center,i*2.4,scale*(30+4*(i%7))*Math.sqrt(age));
    q[1]+=Math.round(scale*(22*age*age-15*age));
    const edge=polar(q,i+age*8,(6+i%4)*scale*(1-age));
    line(q,edge,3,'#291a2e');line(q,edge,1,i%2?'#b72942':'#f1b577');
   }
   if(f>.13&&f<.58){
    const power=Math.sin((f-.13)/.45*Math.PI);
    g.globalCompositeOperation='lighter';star(center,29*power);
    g.globalCompositeOperation='source-over';
   }
   for(let i=0;i<8;i++){
    const life=(f-.16-(i%6)*.041)/.62;
    if(life<0||life>=1)continue;
    const pos=polar(center,i*2.4,scale*(i%4+1)*12*Math.sqrt(life));
    pos[1]-=Math.round(37*scale*life);
    const radius=scale*(5+i%4)*Math.sin(life*Math.PI)**.6;
    for(const [s,color] of [[1,'#291a2e'],[.83,'#663442'],[.69,'#d34026'],[.5,'#ff9830'],[.29,'#ffe494']]){
     if(life>s+.03)continue;
     const r=Math.floor(radius*s);
     g.fillStyle=color;
     for(let y=-r;y<=r;y+=2){
      const h=Math.floor(Math.sqrt(r*r-y*y));
      g.fillRect(pos[0]-h,pos[1]+y,2*h,2);
     }
    }
   }
  }
 }
}

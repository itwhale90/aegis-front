import {legend,buildMap} from './factory-map.mjs';
import {MAPS} from './stages.mjs';
import {factorySurface} from './factory-surface.mjs';
import {relayScenery} from './relay-scenery.mjs';

const rows=['..hhhh..','..hhhh#.','.#.s....','.#..c=..','========','..r..=c.','.T..r=#.','.....=..'];
const tiles=rows.map(r=>Array.from(r,k=>legend[k]));
export const map=buildMap({tiles,heights:tiles.map(row=>row.map(t=>t==='high'?2:t==='stairs'?1:0))});
MAPS.study=map;
export const pilots=[
 ['shield',2,4],['line',1,5],['cannon',4,1],['scout',5,4]
].map(([type,x,y],i)=>({type,id:'m'+i,x,y,team:i<2?'ally':'enemy'}));
export const grid=tiles.flatMap((row,y)=>row.map((kind,x)=>({x,y,kind,h:map.heights[y][x]})));
const road=(x,y)=>tiles[y]?.[x]==='road';
function pavement({x,y,kind}){
 const c=document.createElement('canvas');c.width=c.height=48;
 const g=c.getContext('2d');
 let seed=(x+1)*2311+y*3137;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const rect=(color,...args)=>{g.fillStyle=color;g.fillRect(...args);};
 const asphalt=road(x,y);
 rect(asphalt?'#424e59':kind==='high'?'#85969a':'#838989',0,0,48,48);
 if(asphalt){
  for(let i=0;i<4;i++){
   const dx=[0,1,0,-1][i],dy=[-1,0,1,0][i];
   if(!road(x+dx,y+dy)&&tiles[y+dy]?.[x+dx]){
    rect('#303e46',0,0,48,3);rect('#afbab3',0,0,48,1);rect('#d6d2b2',0,5,48,1);
   }else{
    rect('#dbaa54',23,0,2,11);rect('#252d3450',11,0,3,22);rect('#252d343b',34,0,3,22);
   }
   g.translate(48,0);g.rotate(Math.PI/2);
  }
  if(road(x-1,y)&&road(x,y+1))for(let i=0;i<6;i++)rect('#d7d8caaa',5+i*7,36,4,6);
 }else{
  rect('#606d70',0,0,48,1);rect('#9ba59e',0,1,48,1);
  let joint=(y%2)*24;
  rect('#626d70',joint,0,1,48);rect('#9da6a1',joint+1,2,1,46);
  if((x+y*3)%7===0){
   rect('#b2bab1',4,6,17,10);rect('#45545a',4,5,17,10);
   for(let i=0;i<5;i++)rect('#202b32',6+3*i,7,2,6);
  }
  if((x*7+y)%3===0){
   let u=30;for(let i=0;i<20;i++){u+=Math.floor(rand()*3)-1;rect('#36404a88',u,i,1,1);}
  }
  if(kind==='high'&&y===1&&x!==3){
   rect('#28343a',0,43,48,5);
   for(let i=0;i<48;i+=8)for(let n=0;n<4;n++)rect('#efb85d',i+n,43+n,4,1);
  }
  if(kind==='stairs')for(let i=0;i<6;i++){
   rect('#47585e',0,8*i,48,4);rect('#ced0b8',0,8*i+4,48,1);rect('#f4b652',3,8*i,2,8);
  }
  if(y===5||y===3)rect('#dccba4',0,y===5?3:44,48,1);
 }
 for(let i=0;i<240;i++)rect(rand()<.5?'#11142318':'#f6f6dd15',rand()*48|0,rand()*48|0,i%5?1:3,1);
 for(const b of map.buildings){
  const d=Math.abs(Math.floor(b.x)-x)+Math.abs(Math.floor(b.y)-y);
  if(d!==1)continue;
  for(let i=0;i<9;i++)rect('#10182619',Math.floor(b.x)>x?48-i:0,Math.floor(b.y)>y?48-i:0,Math.floor(b.x)===x?48:i,Math.floor(b.y)===y?48:i);
 }
 return c;
}
for(const cell of grid){cell.canvas=pavement(cell);cell.url=cell.canvas.toDataURL();}
const poly=(pts,fill,stroke='none')=>'<polygon points="'+pts.map(p=>p.x+','+p.y).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'"/>';
function depot(p,b){
 const h=b.height;
 const at=(u,v,z)=>{const pt=p.ground((b.x+u*b.w)*80,(b.y+v*b.d)*80);return {...pt,y:pt.y-z*h};};
 let art='';
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  if(p.vector(dx,dy).y<=0)continue;
  const face=(u,z)=>dx?at(dx>0?1:0,u,z):at(u,dy>0?1:0,z);
  function panel(l,t,r,b,color){art+=poly([face(l,t),face(r,t),face(r,b),face(l,b)],color);}
  panel(0,0,1,1,dx>0?'#566776':'#405262');
  panel(0,0,1,.12,'#283743');panel(.17,.04,.83,.63,'#212d39');
  for(let i=0;i<6;i++)panel(.2,.08+i*.08,.8,.14+i*.08,'#657782');
  for(let i=0;i<5;i++)panel(.06+i*.18,.73,.21+i*.18,.86,i===3?'#ffd594':'#263647');
  for(const l of [.02,.9])panel(l,0,l+.06,.98,'#899090');
  panel(0,.9,1,.97,'#daa252');
 }
 const roof=(l,t,r,v,color)=>{art+=poly([[l,t],[r,t],[r,v],[l,v]].map(([a,b])=>at(a,b,1)),color,'#39454d');};
 roof(0,0,1,1,'#c1bdb0');roof(.06,.06,.94,.94,'#788689');
 roof(.13,.14,.61,.67,'#384652');
 for(let i=0;i<5;i++)roof(.16,.16+.095*i,.58,.21+.095*i,'#a4aaa3');
 roof(.7,.15,.83,.86,'#daa154');
 return art;
}
export function svgField(p,styled){
 let art='';
 const depth=c=>p.ground(c.x*80,c.y*80).y;
 for(const c of [...grid].sort((a,b)=>depth(a)-depth(b))){
  const {x,y,kind,h}=c,t=factorySurface(x,y,kind);
  const box=(u,v,z)=>{const a=p.ground(80*(x+u),80*(y+v));return {...a,y:a.y-z*21};};
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const base=map.heights[y+dy]?.[x+dx]??0;
   if(h<=base||p.vector(dx,dy).y<=0)continue;
   const pt=(u,z)=>dx?box(dx>0?1:0,u,z):box(u,dy>0?1:0,z);
   art+=poly([pt(0,h),pt(1,h),pt(1,base),pt(0,base)],dx?'#46595d':'#394a4f','#27373c');
   if(styled)for(const u of [.05,.89])art+=poly([pt(u,h),pt(u+.06,h),pt(u+.06,base),pt(u,base)],'#81939a');
  }
  const detail=styled?'<image href="'+c.url+'" width="80.4" height="80.4" style="image-rendering:pixelated"/>'+(['cover','rubble','tank'].includes(kind)?t.detail:''):'<rect width="80.3" height="80.3" fill="'+t.fill+'"/>'+t.detail;
  art+='<g transform="'+p.tile(x,y)+'">'+detail+'</g>';
 }
 const buildings=[...map.buildings].sort((a,b)=>depth(a)-depth(b));
 return art+(styled?buildings.map(b=>depot(p,b)).join(''):relayScenery(p,[],[],buildings).art);
}

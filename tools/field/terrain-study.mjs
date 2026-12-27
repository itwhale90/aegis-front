import {pavement} from '../../web/src/terrain/pavement.mjs';
import {legend,buildMap} from '../../core/maps/factory-map.mjs';
import {MAPS} from '../../core/maps/stages.mjs';
import {factorySurface} from '../../web/src/terrain/factory-surface.mjs';
import {relayScenery} from '../../web/src/terrain/relay-scenery.mjs';

const rows=['..hhhh..','..hhhh#.','.#.s....','.#..c=..','========','..r..=c.','.T..r=#.','.....=..'];
const tiles=rows.map(r=>Array.from(r,k=>legend[k]));
export const map=buildMap({tiles,heights:tiles.map(row=>row.map(t=>t==='high'?2:t==='stairs'?1:0))});
MAPS.study=map;
export const pilots=[
 ['shield',2,4],['line',1,5],['cannon',4,1],['scout',5,4]
].map(([type,x,y],i)=>({type,id:'m'+i,x,y,team:i<2?'ally':'enemy'}));
export const grid=tiles.flatMap((row,y)=>row.map((kind,x)=>({x,y,kind,h:map.heights[y][x]})));
for(const cell of grid){cell.canvas=pavement(cell,map);cell.url=cell.canvas.toDataURL();}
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

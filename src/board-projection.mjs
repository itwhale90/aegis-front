import {elevationAt,mapOf} from './data.mjs';

const angleX=.72,angleY=.38,rise=21;
const quarterTurns=[[1,0],[0,1],[-1,0],[0,-1]];
export const normalizeRotation=turn=>Number.isInteger(turn)?(turn%4+4)%4:0;

export function boardProjection(state,view,rotation=0){
 const map=mapOf(state),iso=view==='angled';
 const [cos,sin]=quarterTurns[iso?normalizeRotation(rotation):0];
 const vector=(x,y)=>iso?{
  x:((cos-sin)*x-(sin+cos)*y)*angleX,
  y:((cos+sin)*x+(cos-sin)*y)*angleY
 }:{x,y};
 const corners=[[0,0],[map.width*80,0],[0,map.height*80],[map.width*80,map.height*80]].map(([x,y])=>vector(x,y));
 const ox=iso?36-Math.min(...corners.map(p=>p.x)):0,oy=iso?92-Math.min(...corners.map(p=>p.y)):0;
 const width=iso?(map.width+map.height)*80*angleX+72:map.width*80;
 const height=iso?(map.width+map.height)*80*angleY+124:map.height*80;
 const ground=(x,y)=>{const p=vector(x,y);return {x:ox+p.x,y:oy+p.y};};
 const inverse=(x,y)=>{
  if(!iso)return {x,y};
  const a=((x-ox)/angleX+(y-oy)/angleY)/2,b=((y-oy)/angleY-(x-ox)/angleX)/2;
  return {x:cos*a+sin*b,y:-sin*a+cos*b};
 };
 const lift=(x,y)=>iso?elevationAt(state,x,y)*rise:0;
 const point=({x,y})=>{
  const p=ground(x*80+40,y*80+(iso?40:37));
  return {x:p.x,y:p.y-lift(x,y)};
 };
 const tile=(x,y)=>{
  const p=ground(x*80,y*80);
  const dx=vector(1,0),dy=vector(0,1);
  return iso?`matrix(${dx.x},${dx.y},${dy.x},${dy.y},${p.x},${p.y-lift(x,y)})`:`translate(${p.x},${p.y})`;
 };
 return {iso,width,height,viewBox:`0 0 ${width} ${height}`,ground,inverse,lift,point,tile,vector};
}

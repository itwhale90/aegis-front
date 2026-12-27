import {elevationAt,mapOf} from '../../../core/maps/stages.mjs';

const angleX=.72,rise=21;
export const DEFAULT_TILT=Math.asin(.38/angleX)*180/Math.PI;
export const clampTilt=tilt=>Number.isFinite(tilt)?Math.min(66,Math.max(18,tilt)):DEFAULT_TILT;
export const normalizeRotation=turn=>Number.isFinite(turn)?(turn%4+4)%4:0;

export function boardProjection(state,view,rotation=0,tilt=DEFAULT_TILT){
 const map=mapOf(state),iso=view==='angled';
 const pitch=clampTilt(tilt)*Math.PI/180;
 const angleY=angleX*Math.sin(pitch),verticalScale=Math.cos(pitch)/Math.cos(DEFAULT_TILT*Math.PI/180);
 const angle=iso?normalizeRotation(rotation)*Math.PI/2:0;
 const cos=Number(Math.cos(angle).toFixed(12)),sin=Number(Math.sin(angle).toFixed(12));
 const vector=(x,y)=>iso?{
  x:((cos-sin)*x-(sin+cos)*y)*angleX,
  y:((cos+sin)*x+(cos-sin)*y)*angleY
 }:{x,y};
 const corners=[[0,0],[map.width*80,0],[0,map.height*80],[map.width*80,map.height*80]].map(([x,y])=>vector(x,y));
 const minX=Math.min(...corners.map(p=>p.x)),minY=Math.min(...corners.map(p=>p.y));
 const ox=iso?36-minX:0,oy=iso?92-minY:0;
 const width=iso?Math.max(...corners.map(p=>p.x))-minX+72:map.width*80;
 const height=iso?Math.max(...corners.map(p=>p.y))-minY+124:map.height*80;
 const ground=(x,y)=>{const p=vector(x,y);return {x:ox+p.x,y:oy+p.y};};
 const inverse=(x,y)=>{
  if(!iso)return {x,y};
  const a=((x-ox)/angleX+(y-oy)/angleY)/2,b=((y-oy)/angleY-(x-ox)/angleX)/2;
  return {x:cos*a+sin*b,y:-sin*a+cos*b};
 };
 const lift=(x,y)=>iso?elevationAt(state,x,y)*rise*verticalScale:0;
 const point=({x,y})=>{
  const p=ground(x*80+40,y*80+(iso?40:37));
  return {x:p.x,y:p.y-lift(x,y)};
 };
 const tile=(x,y)=>{
  const p=ground(x*80,y*80);
  const dx=vector(1,0),dy=vector(0,1);
  return iso?`matrix(${dx.x},${dx.y},${dy.x},${dy.y},${p.x},${p.y-lift(x,y)})`:`translate(${p.x},${p.y})`;
 };
 return {iso,width,height,corners:corners.map(({x,y})=>({x:x+ox,y:y+oy})),viewBox:`0 0 ${width} ${height}`,ground,inverse,lift,point,tile,vector,verticalScale};
}

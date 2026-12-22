import {elevationAt,mapOf} from './data.mjs';

const angleX=.72,angleY=.38,rise=21;

export function boardProjection(state,view){
 const map=mapOf(state),iso=view==='angled';
 const ox=iso?map.height*80*angleX+36:0,oy=iso?76:0;
 const width=iso?(map.width+map.height)*80*angleX+72:map.width*80;
 const height=iso?(map.width+map.height)*80*angleY+108:map.height*80;
 const ground=(x,y)=>iso?{x:ox+(x-y)*angleX,y:oy+(x+y)*angleY}:{x,y};
 const inverse=(x,y)=>iso?{x:((x-ox)/angleX+(y-oy)/angleY)/2,y:((y-oy)/angleY-(x-ox)/angleX)/2}:{x,y};
 const lift=(x,y)=>iso?elevationAt(state,x,y)*rise:0;
 const point=({x,y})=>{
  const p=ground(x*80+40,y*80+(iso?40:37));
  return {x:p.x,y:p.y-lift(x,y)};
 };
 const tile=(x,y)=>{
  const p=ground(x*80,y*80);
  return iso?`matrix(${angleX},${angleY},${-angleX},${angleY},${p.x},${p.y-lift(x,y)})`:`translate(${p.x},${p.y})`;
 };
 return {iso,width,height,viewBox:`0 0 ${width} ${height}`,ground,inverse,lift,point,tile};
}

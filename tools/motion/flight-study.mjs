import {buildMap} from '../../core/maps/factory-map.mjs';

export {pilots,flightPose,duration} from '../../web/src/effects/flight-motion.mjs';

export function studyMap(width,height){
 const mid=height/2;
 const tiles=Array.from({length:height},()=>Array(width).fill('floor'));
 const heights=tiles.map(row=>row.map(()=>0));
 const put=(x,y,t,h=0)=>{tiles[y][x]=t;heights[y][x]=h};
 for(let x=0;x<width;x++){
  put(x,mid,'road');
  if(x>1&&x<width-2)put(x,mid+4,'road');
 }
 for(let y=0;y<height;y++){
  put(9,y,'road');put(width-4,y,'road');
  if(y>1&&y<height-1)put(1,y,'road');
 }
 for(let x=3;x<width-5;x++)for(let y=1;y<=mid-5;y++){
  if(x!==9)put(x,y,'high',2);
 }
 for(const x of [4,8,12,width-6])put(x,mid-4,'stairs',1);
 for(const [x,y,t,h] of [
  [3,2,'relay',2],[6,2,'depot',2],[11,2,'wreck',2],[width-6,2,'silo',2],
  [2,mid-3,'depot'],[7,mid-3,'silo'],[10,mid-3,'cover'],[12,mid-2,'wreck'],
  [13,mid-2,'relay'],[15,mid-1,'tank'],[11,mid+1,'cover'],[12,mid+2,'depot'],
  [3,mid+3,'pad'],[6,mid+3,'cover'],[10,mid+3,'tank'],[13,mid+3,'rubble'],
  [4,mid+5,'silo'],[5,mid+5,'silo'],[7,mid+5,'grate'],[11,mid+5,'wreck'],
  [width-3,mid-3,'silo'],[width-2,mid-3,'depot'],[width-3,mid+2,'relay'],
  [width-2,mid+3,'wreck'],[width-3,mid+5,'pad'],[3,height-2,'depot']
 ])put(x,y,t,h);
 for(let y=mid+5;y<height-1;y++)put(13,y,'furnace');
 if(width>20){
  for(let y=2;y<height-2;y++)if(y!==mid&&y!==mid+4)put(17,y,'road');
  for(const x of [15,16,18])put(x,mid+6,'depot');
  put(15,mid-3,'relay');put(18,mid+2,'silo');put(2,mid+6,'tank');
 }
 return buildMap({tiles,heights,objective:{x:width-3,y:mid},name:'산업단지 확장'});
}

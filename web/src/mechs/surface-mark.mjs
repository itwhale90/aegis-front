import {seats} from './finish-seats.mjs';
import {featherPaths} from './feather.mjs';
import {duchyPaths} from './roen-marks.mjs';

// 32 scan lines in the plane of the armour. The feather's outer vanes,
// forked tip and quill are traced from the left shoulder in the main artwork.
const shapes={
 duchy:duchyPaths,
 feather:featherPaths,
 bars:[0,13].map(x=>[[x+10,4],[x+18,4],[x+9,28],[x+1,28]]),
 chevron:[[[1,6],[16,15],[31,6],[31,16],[16,26],[1,16]]],
 diamond:[[[16,0],[31,16],[16,32],[1,16]],[[16,9],[22,16],[16,23],[10,16]]],
 star:[Array.from({length:10},(_,i)=>{
  const a=i*Math.PI/5,r=i%2?7:16;
  return [16+Math.sin(a)*r,16-Math.cos(a)*r];
 })],none:[]
};
function inside(path,x,y){
 let hit=false;
 for(let i=0,j=path.length-1;i<path.length;j=i++){
  const [a,b]=path[i],[c,d]=path[j];
  if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))hit=!hit;
 }
 return hit;
}
export const masks=Object.fromEntries(Object.entries(shapes).map(([id,paths])=>{
 const rows=new Int32Array(32);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  if(paths.reduce((hit,path)=>hit!==inside(path,x+.5,y+.5),false))rows[y]|=1<<x;
 }
 return [id,rows];
}));

// No extra geometry or draw call. Each mesh carries its own fixed local
// projection. Encode side in the unused light channel of the emblem pixels.
export const markShader=`
 uniform vec4 badgeSeat;
 uniform vec4 badgePlane;
 uniform vec4 badgeTransform;
 uniform vec2 badgeSize;
 uniform int badgeRows[32];
 varying vec3 localPoint;
 bool marked(){
  vec2 offset=vec2(badgeSeat.w*localPoint.x,localPoint.y)-badgeSeat.xy;
  if(abs(localPoint.z-badgeSeat.z-dot(offset,badgePlane.xy))>badgePlane.z)return false;
  vec2 p=-offset/badgeSize+badgeTransform.xy;
  vec2 uv=mat2(badgeTransform.z,-badgeTransform.w,badgeTransform.w,badgeTransform.z)*p+.5;
  ivec2 cell=ivec2(floor(uv*32.));
  if(cell.x<0||cell.x>=32||cell.y<0||cell.y>=32)return false;
  return (badgeRows[cell.y] & (1<<cell.x))!=0;
 }
`;
export function surfaceMark(id,o){
 const seat=seats[id];
 if(!seat?.mesh.test(o.name))return;
 const {x,y,z,width,height,slopeX,slopeY,tolerance=1.35}=seat;
 const sign=seat===seats['05-regulus']?Math.sign(o.geometry.attributes.position.getX(0)):o.parent.name.endsWith('L')?-1:1;
 const side=sign<0?'L':'R';
 const uniforms={
  badgeSeat:{value:[x,y,z,sign]},badgePlane:{value:[slopeX,slopeY,tolerance,0]},
  badgeSize:{value:[width,height]},badgeTransform:{value:[0,0,1,0]},badgeRows:{value:masks.none}
 };
 return {side,uniforms,update(marks){
  const mark=marks[side],angle=mark.rotation*Math.PI/180;
  uniforms.badgeRows.value=mark.id==='custom'?new Int32Array(mark.rows):masks[mark.id]??masks.none;
  uniforms.badgeTransform.value=[mark.x*.26,mark.y*.26,Math.cos(angle)/mark.scale,Math.sin(angle)/mark.scale];
 }};
}

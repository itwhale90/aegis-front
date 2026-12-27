import {seats} from './finish-seats.mjs';
import {featherPaths} from './feather.mjs';

// 32 scan lines in the plane of the armour. The feather's outer vanes,
// forked tip and quill are traced from the left shoulder in the main artwork.
const shapes={
 duchy:[[[13.25,12.375],[11.75,11.375],[10,10],[8.125,8.125],[6.375,6],[4.75,3.875],[3.5,1.75],[2.625,4.25],[2.375,5.5],[2.5,6.625],[3.125,7.75],[4.25,8.75],[6.375,10.25],[9.125,11.75],[6.375,10.875],[3.75,9.375],[1.125,7.5],[1.5,9.625],[2.25,11.125],[3.25,12.125],[5,12.875],[8.5,13.75],[6.125,13.75],[3.875,13.375],[1.75,12.75],[2.875,14.5],[4.25,15.625],[6,16.125],[8.75,15.875],[6.5,16.875],[3.875,17.25],[5.5,18.625],[7,19],[8.5,18.75],[10.375,17.625],[9.375,19],[6.875,20.125],[8.25,20.875],[9.625,21],[11,20.25],[12.25,18.75],[11.75,20.5],[10.75,21.875],[12.25,22.5],[13.25,20.25]],[[18.75,12.375],[20.25,11.375],[22,10],[23.875,8.125],[25.625,6],[27.25,3.875],[28.5,1.75],[29.375,4.25],[29.625,5.5],[29.5,6.625],[28.875,7.75],[27.75,8.75],[25.625,10.25],[22.875,11.75],[25.625,10.875],[28.25,9.375],[30.875,7.5],[30.5,9.625],[29.75,11.125],[28.75,12.125],[27,12.875],[23.5,13.75],[25.875,13.75],[28.125,13.375],[30.25,12.75],[29.125,14.5],[27.75,15.625],[26,16.125],[23.25,15.875],[25.5,16.875],[28.125,17.25],[26.5,18.625],[25,19],[23.5,18.75],[21.625,17.625],[22.625,19],[25.125,20.125],[23.75,20.875],[22.375,21],[21,20.25],[19.75,18.75],[20.25,20.5],[21.25,21.875],[19.75,22.5],[18.75,20.25]],[[16,1],[17.375,3],[16.625,3.125],[16.625,8.25],[21,10.5],[17.5,10.75],[17.125,27.25],[16,31],[14.875,27.25],[14.5,10.75],[11,10.5],[15.375,8.25],[15.375,3.125],[14.625,3]],[[16,6.625],[16.5,9.5],[18.875,10.25],[16.5,10.5],[16,13.75],[15.5,10.5],[13.125,10.25],[15.5,9.5]]],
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

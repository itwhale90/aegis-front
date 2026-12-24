export const sides=[[0,-1],[1,0],[0,1],[-1,0]];
export const structures=['wreck','depot','relay','silo'];
export function edges(map,x,y){
 const h=(map.heights?.[y]?.[x]??0),kind=map.tiles[y][x];
 return sides.map(([dx,dy])=>{
  const tile=map.tiles[y+dy]?.[x+dx],other=map.heights?.[y+dy]?.[x+dx]??0;
  return {dx,dy,road:kind==='road'&&tile==='road'&&h===other,
   lip:tile!=='stairs'&&(h>other||(!tile&&kind==='high')),
   drop:Math.max(0,h-other)};
 });
}
export function paintGround(map,x,y,kind){
 const prev=map.tiles[y][x],height=map.heights[y][x];
 if(prev===kind)return false;
 map.tiles[y][x]=kind;
 if(kind==='high'&&!height){
  const nearby=sides.map(([dx,dy])=>map.tiles[y+dy]?.[x+dx]==='high'?map.heights[y+dy][x+dx]:0);
  map.heights[y][x]=Math.max(...nearby)||2;
 }else if(kind==='stairs'&&!height)map.heights[y][x]=1;
 else if(kind==='floor'&&(prev==='high'||prev==='stairs'))map.heights[y][x]=0;
 return true;
}

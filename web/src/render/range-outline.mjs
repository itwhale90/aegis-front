import {key} from '../../../core/maps/stages.mjs';

// Walk clockwise. Extend inset edges at concave corners, trim at convex ones.
// Project each edge on its own tile so high ground keeps its actual height.
const normals=[[0,-1],[1,0],[0,1],[-1,0]];
export function rangeOutline(cells,projection,inset=0,exclude=null){
 const lines=[],corners=new Map();
 for(const id of cells){
  if(exclude?.has(id))continue;
  const [x,y]=id.split(',').map(Number);
  const lift=projection.lift(x,y);
  for(const [nx,ny] of normals){
   if(cells.has(key(x+nx,y+ny)))continue;
   const end=sign=>{
    const dx=-ny*sign,dy=nx*sign;
    const adjacent=cells.has(key(x+dx,y+dy));
    const turn=!adjacent?-1:cells.has(key(x+dx+nx,y+dy+ny))?1:0;
    const a=40-inset,b=40+inset*turn;
    const gx=x*80+40+nx*a+dx*b,gy=y*80+40+ny*a+dy*b;
    const p=projection.ground(gx,gy),point=[p.x,p.y-lift];
    // Only bridge matching world corners, never unrelated edges crossing on screen.
    if(projection.iso){
     const corner=key(Math.round(gx*100),Math.round(gy*100));
     const previous=corners.get(corner);
     if(previous){
      if(previous[1]!==point[1])lines.push('M'+previous+'L'+point);
      corners.delete(corner);
     }else corners.set(corner,point);
    }
    return point;
   };
   lines.push('M'+end(-1)+'L'+end(1));
  }
 }
 return lines.join('');
}

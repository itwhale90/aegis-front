export const overlapArea=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function placeCursorMenu({viewport,width,height,anchor}){
 const pad=8,gap=12,w=Math.min(width,viewport.width-2*pad),h=Math.min(height,viewport.height-2*pad);
 const right=anchor.x+gap,left=anchor.x-w-gap;
 const x=right+w<=viewport.width-pad?right:left>=pad?left:clamp(right,pad,viewport.width-w-pad);
 return {x:clamp(x,pad,viewport.width-w-pad),y:clamp(anchor.y,pad,viewport.height-h-pad),width:w,height:h};
}

// Screen-space geometry only. Keep the actor, target and announced shot unobscured.
export function placeMenu({viewport,width,height,anchor,protectedRects=[],softRects=[],corridors=[],preferredRect=null}){
 const pad=8,gap=10,w=Math.min(width,viewport.width-pad*2),h=Math.min(height,viewport.height-pad*2);
 const xs=new Set([pad,viewport.width-w-pad,anchor.x+gap,anchor.x-w-gap,anchor.x-w/2]);
 const ys=new Set([pad,viewport.height-h-pad,anchor.y+gap,anchor.y-h-gap,anchor.y-h/2]);
 for(const r of [...protectedRects,...corridors]){xs.add(r.x-w-gap);xs.add(r.x+r.width+gap);ys.add(r.y-h-gap);ys.add(r.y+r.height+gap);}
 // A bounded grid handles several protected units without relying on just left/right.
 for(let x=pad;x<=viewport.width-w-pad;x+=40)xs.add(x);
 for(let y=pad;y<=viewport.height-h-pad;y+=40)ys.add(y);
 let best=null,bestScore=Infinity;
 for(const x0 of xs)for(const y0 of ys){
  const x=clamp(x0,pad,viewport.width-w-pad),y=clamp(y0,pad,viewport.height-h-pad),r={x,y,width:w,height:h};
  const blocked=protectedRects.reduce((n,p)=>n+overlapArea(r,p),0);
  const line=corridors.reduce((n,p)=>n+overlapArea(r,p),0);
  const clutter=softRects.reduce((n,p)=>n+overlapArea(r,p),0);
  const dx=Math.max(x-anchor.x,0,anchor.x-x-w),dy=Math.max(y-anchor.y,0,anchor.y-y-h);
  const outside=preferredRect?w*h-overlapArea(r,preferredRect):0;
  const score=blocked*100000+line*1000+clutter*2+outside+Math.hypot(dx,dy);
  if(score<bestScore){bestScore=score;best=r;}
 }
 return best;
}

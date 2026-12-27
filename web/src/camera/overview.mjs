// The SVG has transparent headroom above the terrain. Frame the actual floor,
// leaving room for the roster and for sprites on the most distant ledge.
export function overviewFrame(p,width,height,dock=74,rail=0,header=0){
 const head=Math.max(header,height<=560?52:Math.min(84,Math.max(60,height*.15)));
 const top=p.iso?92:0,bottom=p.iso?32:0;
 const pad=height<=560?8:16;
 const zoom=Math.max(1,Math.min(112,80*(width-2*pad)/p.width,
  80*(height-dock-head-pad)/(p.height-top-bottom)));
 const mid=(p.height+top-bottom)/2;
 const offset=(dock+pad-head)/2;
 let scale=zoom/80,shift=0;
 if(rail){
  // Reserve the maximum weapon stack, even for a unit with one weapon.
  // Only offset the view when a projected edge reaches that corner.
  const compact=height<=560||width<=930;
  const cutoff=mid+(height/2+offset-dock-(compact?84:140))/scale;
  let right=0;
  for(const [i,j] of [[0,1],[1,3],[3,2],[2,0]]){
   const a=p.corners[i],b=p.corners[j];
   if(a.y>=cutoff)right=Math.max(right,a.x);
   if((a.y>=cutoff)!==(b.y>=cutoff))
    right=Math.max(right,a.x+(b.x-a.x)*(cutoff-a.y)/(b.y-a.y));
  }
  const excess=(right-p.width/2)*scale+rail-width/2;
  if(excess>0){
   scale=Math.max(1/80,Math.min(scale,(width-rail-pad)/p.width));
   shift=Math.min(excess,(width-p.width*scale)/2-pad);
  }
 }
 return {zoom:scale*80,left:p.width/2*scale+shift,top:mid*scale+offset};
}

export function dockHeight(){
 const dock=document.querySelector('.bottom');
 return dock?Math.max(0,innerHeight-dock.getBoundingClientRect().top):0;
}

export function coversMap(p,viewport,size,dock){
 const k=size/80,dx=viewport.clientWidth/2-viewport.scrollLeft,dy=viewport.clientHeight/2-viewport.scrollTop;
 const x=p.iso?36:0;
 return dx+x*k>=-2&&dx+(p.width-x)*k<=viewport.clientWidth+2&&
  dy+(p.iso?92:0)*k>=-2&&dy+(p.height-(p.iso?32:0))*k<=viewport.clientHeight-dock+2;
}

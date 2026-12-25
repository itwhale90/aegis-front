// The atlas crop and masks share the original artwork coordinates.
export async function loadAegisSource(){
 const crop = {x:77,y:63,width:520,height:512};
 const atlas = new Image();
 atlas.src = new URL('../../assets/mechs-retro-boost.png',import.meta.url).href;
 await atlas.decode();
 const source = document.createElement('canvas');
 source.width=crop.width;
 source.height=crop.height;
 const ctx=source.getContext('2d');
 ctx.drawImage(atlas,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height);
 const pixels=ctx.getImageData(0,0,crop.width,crop.height);
 
 function mask(points){
  return new Path2D('M'+points.map(point=>point.join(',')).join('L')+'Z');
 }
 const masks = [
  ['shield',mask([[380,114],[446,110],[519,253],[520,512],[406,512],[368,377],[353,320],[338,260],[335,225],[326,181],[328,150]])],
  ['shoulder',mask([[37,72],[92,68],[131,84],[174,97],[199,120],[200,155],[183,195],[162,224],[119,247],[92,310],[0,354],[0,135]])],
  ['hull',mask([[0,0],[520,0],[520,226],[335,226],[322,251],[283,257],[244,249],[210,239],[177,243],[0,252]])]
 ];
 const names=['legs','hull','shoulder','shield'];
 const layers=Object.fromEntries(names.map(name=>[name,ctx.createImageData(crop.width,crop.height)]));
 for(let y=0;y<crop.height;y++){
  for(let x=0;x<crop.width;x++){
   const i=(y*crop.width+x)*4;
   if(!pixels.data[i+3])continue;
   const name=masks.find(([,path])=>ctx.isPointInPath(path,x+.5,y+.5))?.[0] || 'legs';
   layers[name].data.set(pixels.data.subarray(i,i+4),i);
  }
 }
 return {crop,source,names,layers};
}

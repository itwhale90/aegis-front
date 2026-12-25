const frameWidth=520;
const frameHeight=512;

async function loadPart(name){
 const image=new Image();
 image.src=new URL(`../../assets/aegis-classic/${name}.png`,import.meta.url);
 await image.decode();
 const sample=document.createElement('canvas');
 sample.width=image.width;
 sample.height=image.height;
 const context=sample.getContext('2d',{willReadFrequently:true});
 context.drawImage(image,0,0);
 const {data}=context.getImageData(0,0,sample.width,sample.height);
 let left=sample.width,top=sample.height,right=0,bottom=0;
 for(let y=0;y<sample.height;y++){
  for(let x=0;x<sample.width;x++){
   if(data[(y*sample.width+x)*4+3]<32) continue;
   left=Math.min(left,x);
   top=Math.min(top,y);
   right=Math.max(right,x+1);
   bottom=Math.max(bottom,y+1);
  }
 }
 return {image,crop:[left,top,right-left,bottom-top]};
}

export async function aegisSwapViews(aegis,warden){
 const [arm,socket]=await Promise.all([loadPart('hidden-arm'),loadPart('shoulder-socket')]);
 const wardenArm=warden.parts.find(({id})=>id==='far').canvas;
 const part=id=>aegis.parts.find(entry=>entry.id===id).canvas;
 // Coordinates are local to each original boost frame. Both far arms attach here.
 const mount={x:344,y:124};

 function render(mode){
  const canvas=document.createElement('canvas');
  canvas.width=frameWidth;
  canvas.height=frameHeight;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.imageSmoothingEnabled=false;
  const paint=({image,crop},...destination)=>context.drawImage(image,...crop,...destination);
  if(mode==='socket'){
   paint(socket,306,118,47,59);
  }else if(mode==='swap'){
   // Take the intact hand and rifle with the arm, below the Warden booster.
   paint(socket,317,111,46,67);
   context.drawImage(wardenArm,243,103,150,218,mount.x-18,mount.y-9,135,196);
  }else{
   paint(socket,317,111,46,67);
   paint(arm,mount.x-20,mount.y-4,117,180);
  }
  context.drawImage(part('legs'),0,0);
  if(mode!=='socket') context.drawImage(part('far'),0,0);
  context.drawImage(part('torso'),0,0);
  if(mode==='socket') paint(socket,164,135,59,76);
  else context.drawImage(part('near'),0,0);
  return canvas;
 }

 return [
  ['전체 조립',aegis.assemble()],
  ['방패 제거',render('arm')],
  ['양팔 제거',render('socket')],
  ['워든 팔 장착',render('swap')]
 ];
}

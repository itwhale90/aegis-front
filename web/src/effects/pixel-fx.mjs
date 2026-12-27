const sheetRoot=new URL('../../../assets/pixelfx/',import.meta.url);
const sheets={
 'collapse':{size:[240,212],anchor:[120,186],columns:6,frames:36},
 'sword-slash':{size:[136,104],anchor:[68,66],columns:4,frames:16},
 'muzzle-pistol':{size:[96,72],anchor:[44,40],columns:6,frames:37},
 'bullet-impact':{size:[152,100],anchor:[116,60],columns:5,frames:29},
 'blunt-hit':{size:[128,88],anchor:[64,49],columns:4,frames:19},
 'hit-spark':{size:[136,80],anchor:[44,44],columns:3,frames:11},
 'shield-block':{size:[148,104],anchor:[40,66],columns:5,frames:23},
 'spell-charge':{size:[120,86],anchor:[59,58],columns:5,frames:32},
 'arcane-beam':{size:[264,100],anchor:[41,60],columns:4,frames:24},
 'heavy-landing':{size:[176,80],anchor:[88,60],columns:4,frames:33}
};
const ns='http://www.w3.org/2000/svg';

// Deterministic frame sampling for scrub-able canvas previews.
export async function loadPixelSheet(name){
 const image=new Image();
 image.src=new URL(name+'.png',sheetRoot).href;
 await image.decode();
 const {size:[w,h],anchor:[ax,ay],columns,frames}=sheets[name];
 return (context,point,progress,scale)=>{
  if(progress<0||progress>=1)return;
  const index=Math.floor(progress*frames);
  context.save();
  context.imageSmoothingEnabled=false;
  context.drawImage(image,index%columns*w,Math.floor(index/columns)*h,w,h,
   Math.round(point[0]-ax*scale),Math.round(point[1]-ay*scale),Math.round(w*scale),Math.round(h*scale));
  context.restore();
 };
}

export async function pixelEffect(svg,name,point,{
 duration=300,scale=.65,angle=0,stretch=1,start=0,end=sheets[name].frames,
 fade=false,clipBeam=false
}={}){
 const {size:[width,height],anchor:[ax,ay],columns,frames}=sheets[name];
 const layer=document.createElementNS(ns,'g');
 layer.setAttribute('transform',`translate(${point.x} ${point.y}) rotate(${angle}) scale(${scale*stretch} ${scale})`);
 layer.dataset.pixelFx=name;
 const frame=document.createElementNS(ns,'foreignObject');
 const margin=clipBeam?4:ax;
 frame.setAttribute('x',-margin);
 frame.setAttribute('y',-ay);
 frame.setAttribute('width',clipBeam?176:width);
 frame.setAttribute('height',height);
 const pixels=document.createElement('div');
 pixels.className='pixel-effect';
 pixels.style.backgroundImage=`url('${new URL(name+'.png',sheetRoot).href}')`;
 pixels.style.backgroundSize=`${width*columns}px ${height*Math.ceil(frames/columns)}px`;
 frame.append(pixels);layer.append(frame);svg.append(layer);
 const keyframes=Array.from({length:end-start+1},(_,i)=>{
  const n=Math.min(start+i,end-1);
  return {backgroundPosition:`${margin-ax-(n%columns)*width}px ${-Math.floor(n/columns)*height}px`,
   offset:i/(end-start),easing:'steps(1, end)',opacity:fade?Math.min(1,(1-i/(end-start))*3):1};
 });
 try{await pixels.animate(keyframes,{duration,fill:'both'}).finished;}
 catch{/* A closed tab or canceled effect does not change combat. */}
 finally{layer.remove();}
}

export function preloadPixelFx(){
 for(const name of Object.keys(sheets)){
  const image=new Image();
  image.src=new URL(name+'.png',sheetRoot).href;
 }
}

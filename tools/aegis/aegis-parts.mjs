import {loadAegisSource} from './aegis-source.mjs';
import {paintAegisSocket} from './shield-damage-preview.mjs';

const {crop,layers}=await loadAegisSource();
function surface(width=crop.width,height=crop.height){
 const canvas=document.createElement('canvas');
 canvas.width=width;
 canvas.height=height;
 return canvas;
}
const originals=Object.fromEntries(Object.entries(layers).map(([id,pixels])=>{
 const canvas=surface();
 canvas.getContext('2d').putImageData(pixels,0,0);
 return [id,canvas];
}));

// The adjoining arm leaves small disconnected strokes in the original leg mask.
const legContext=originals.legs.getContext('2d');
const legPixels=legContext.getImageData(0,0,crop.width,crop.height);
const visited=new Uint8Array(crop.width*crop.height);
for(let start=0;start<visited.length;start++){
 if(visited[start]||legPixels.data[start*4+3]<32)continue;
 const region=[start];
 visited[start]=1;
 for(let cursor=0;cursor<region.length;cursor++){
  const index=region[cursor],x=index%crop.width,y=Math.floor(index/crop.width);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(x+dx<0||x+dx>=crop.width||y+dy<0||y+dy>=crop.height)continue;
   const neighbor=index+dy*crop.width+dx;
   if(visited[neighbor]||legPixels.data[neighbor*4+3]<32)continue;
   visited[neighbor]=1;
   region.push(neighbor);
  }
 }
 if(region.length<280)for(const index of region)legPixels.data[index*4+3]=0;
}
legContext.putImageData(legPixels,0,0);

const socket=surface();
paintAegisSocket(socket.getContext('2d'));
// Split the pods along their armor seams. The chest keeps the central
// collar and its top plate, including the edge that meets the backpack.
const backpack=surface();
const backpackContext=backpack.getContext('2d');
const backpackMask=new Path2D('M0 0H420V119L378 124L339 133L323 106L294 86L263 71L227 78L201 112L169 102L138 88L0 87Z');
backpackContext.save();
backpackContext.clip(backpackMask);
backpackContext.drawImage(originals.hull,0,0);
backpackContext.restore();
// A shared mounting rail completes the hidden underside of the detached pods.
backpackContext.globalCompositeOperation='destination-over';
backpackContext.fillStyle='#211c29';
backpackContext.fill(new Path2D('M161 71L202 62L296 66L342 83L338 102L202 100L173 91Z'));
backpackContext.fillStyle='#54475a';
backpackContext.fill(new Path2D('M155 68L201 58L298 61L347 80L344 106L328 108L295 91L204 90L173 98L154 88Z'));
backpackContext.globalCompositeOperation='source-over';
const breastplate=surface();
const breastplateContext=breastplate.getContext('2d');
breastplateContext.drawImage(originals.hull,0,0);
breastplateContext.globalCompositeOperation='destination-out';
breastplateContext.fill(backpackMask);
breastplateContext.globalCompositeOperation='source-over';
const exposedTorso=surface();
const torsoContext=exposedTorso.getContext('2d');
// Finish the portion of the chest hidden by the foreground arm.
for(const [color,path] of [
 ['#211c29','M141 101 L181 84 L220 113 L227 174 L211 215 L177 226 L148 205 L131 173 L132 126 Z'],
 ['#b7a0a4','M143 113 L181 91 L208 111 L195 133 L150 150 L137 141 Z'],
 ['#786674','M137 146 L150 153 L195 137 L211 114 L219 172 L203 208 L178 219 L153 200 L138 172 Z'],
 ['#4f4254','M173 157 L196 145 L204 171 L193 195 L167 207 L151 188 Z']
]){
 torsoContext.fillStyle=color;
 torsoContext.fill(new Path2D(path));
}
torsoContext.drawImage(breastplate,0,0);
// This viewing angle only exposes the foreground joint. The far arm
// attaches behind the chest, where its socket is occluded by armor.
const foregroundSocket=surface();
const socketContext=foregroundSocket.getContext('2d');
socketContext.translate(508,0);
socketContext.scale(-1,1);
socketContext.drawImage(socket,0,0);

// Keep the elbow and gauntlet pixels. The far shoulder has its own planes
// so its bevels follow the torso lighting and its inner edge sits behind it.
const nearArm=surface();
const nearContext=nearArm.getContext('2d');
nearContext.translate(361,148);
nearContext.rotate(.17);
nearContext.scale(-.61,.84);
nearContext.translate(-139,-129);
const elbowStart=181;
nearContext.drawImage(originals.shoulder,0,elbowStart,crop.width,crop.height-elbowStart,0,elbowStart,crop.width,crop.height-elbowStart);
nearContext.resetTransform();
nearContext.globalCompositeOperation='source-atop';
nearContext.fillStyle='#34283c30';
nearContext.fillRect(0,0,crop.width,crop.height);
nearContext.globalCompositeOperation='source-over';
for(const [color,path] of [
 ['#211b28','M327 148L343 129L369 115L391 113L409 125L424 148L428 171L417 189L396 201L365 202L341 190L328 170Z'],
 ['#b6a0a2','M333 148L347 134L371 120L390 118L402 127L403 136L384 144L358 152L338 160Z'],
 ['#cfb7aa','M351 133L372 120L390 118L399 124L378 132L363 142L346 145Z'],
 ['#877485','M338 160L358 152L384 144L403 136L407 158L401 181L388 194L366 197L345 185Z'],
 ['#66576d','M403 136L410 133L420 151L423 169L414 184L388 194L401 181L407 158Z'],
 ['#594a60','M345 185L366 197L388 194L396 190L391 201L366 205L348 198Z'],
 ['#4d4054','M374 122L379 121L373 137L368 150L366 162L361 161L364 149L369 135Z'],
 ['#ac939d','M370 152L384 146L399 140L401 145L385 151L369 157Z']
]){
 nearContext.fillStyle=color;
 nearContext.fill(new Path2D(path));
}

const anchors={
 torso:{part:'root',body:[260,236],rearShoulder:[139,129],shieldShoulder:[361,148],hips:[258,247],backMount:[258,95]},
 rearArm:{part:'rearShoulder',joint:[139,129]},
 nearArm:{part:'shieldShoulder',joint:[361,148],hand:[385,293]},
 legs:{part:'hips',joint:[258,247]},
 backpack:{part:'backMount',joint:[258,95]},
 shield:{part:'hand',joint:[385,293]}
};
const parts=[
 ['torso','몸통 · 흉부 장갑',exposedTorso],
 ['rearArm','화면 왼팔 · 앞쪽',originals.shoulder],
 ['nearArm','화면 오른팔 · 뒤쪽',nearArm],
 ['legs','다리 · 원본',originals.legs],
 ['backpack','등 장비 · 부스터',backpack],
 ['shield','방패 · 원본',originals.shield]
];
const paintOrder=['legs','backpack','nearArm','torso','rearArm','shield'];
const sprites={legs:originals.legs,backpack,nearArm,torso:exposedTorso,rearArm:originals.shoulder,shield:originals.shield};
// Retain the existing part identifiers for previously exported art.
const metadata={unit:'Aegis',facing:'east',sourceSize:[crop.width,crop.height],paintOrder,
 screenSides:{left:'rearArm',right:'nearArm'},parts:{}};
function trim(canvas){
 const {width,height}=canvas;
 const data=canvas.getContext('2d').getImageData(0,0,width,height).data;
 let left=width,right=0,top=height,bottom=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!data[(y*width+x)*4+3])continue;
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 const result=surface(right-left+1,bottom-top+1);
 result.getContext('2d').drawImage(canvas,left,top,result.width,result.height,0,0,result.width,result.height);
 return {canvas:result,offset:[left,top]};
}
const partGrid=document.getElementById('parts');
for(const [id,label,canvas] of parts){
 const trimmed=trim(canvas);
 const article=document.createElement('article');
 article.className='card';
 const heading=document.createElement('h3');
 heading.textContent=label;
 const frame=document.createElement('div');
 frame.className='art';
 const img=new Image();
 img.alt=label;
 img.src=trimmed.canvas.toDataURL();
 const link=document.createElement('a');
 link.className='asset-link';
 link.href=img.src;
 link.download=id+'.png';
 link.textContent='PNG 저장';
 frame.append(img);
 article.append(heading,frame,link);
 partGrid.append(article);
 const {part,...points}=anchors[id];
 metadata.parts[id]={mount:part,offset:trimmed.offset,size:[trimmed.canvas.width,trimmed.canvas.height],
  anchors:Object.fromEntries(Object.entries(points).map(([name,[x,y]])=>[name,[x-trimmed.offset[0],y-trimmed.offset[1]]]))};
}
const anchorLink=document.getElementById('anchor-download');
anchorLink.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(metadata,null,2));

const states=[
 ['intact','전체 조립'],
 ['shield','방패 분리'],
 ['arm','오른팔 분리'],
 ['armless','양팔 분리']
];
const hiddenByState={intact:[],shield:['shield'],arm:['shield','nearArm'],armless:['shield','nearArm','rearArm']};
const gallery=document.getElementById('assemblies');
for(const [state,label] of states){
 const article=document.createElement('article');
 article.className='card';
 const heading=document.createElement('h2');
 heading.textContent=label;
 const frame=document.createElement('div');
 frame.className='art';
 const canvas=surface();
 canvas.dataset.state=state;
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',label+' 아이기스');
 const ctx=canvas.getContext('2d');
 for(const id of paintOrder){
  if(!hiddenByState[state].includes(id)){
   ctx.drawImage(sprites[id],0,0);
   if(id==='torso'&&state==='armless')ctx.drawImage(foregroundSocket,0,0);
  }
 }
 frame.append(canvas);
 article.append(heading,frame);
 gallery.append(article);
}

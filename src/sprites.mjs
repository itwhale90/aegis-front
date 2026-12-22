import {restingSpriteSide,spriteSide} from './rules.mjs';

const atlasUrl=new URL('../assets/mechs-retro.png',import.meta.url).href;
const atlasSize=1254;
const walkUrl=new URL('../assets/mechs-retro-walk.png',import.meta.url).href;
const boostUrl=new URL('../assets/mechs-retro-boost.png',import.meta.url).href;
const attackUrl=new URL('../assets/mechs-retro-attack.png',import.meta.url).href;
const cannonAttackUrl=new URL('../assets/mech-cannon-horizontal.png',import.meta.url).href;
const striderBladeUrl=new URL('../assets/strider-amber-blade.png',import.meta.url).href;
const striderBladeFrames={
 ready:{crop:[196,151,385,572],anchor:[353,689],scale:.096},
 attack:{crop:[878,212,853,485],anchor:[1135,685],scale:.105}
};
const attackFrames={
 shield:[57,108,548,417],
 scout:[659,122,581,403],
 line:[93,711,473,451],
 cannon:[87,230,1113,820]
};
const muzzlePixels={line:[555,835],cannon:[1157,384]};
const boostFrames={
 shield:[77,63,520,512],
 scout:[692,81,434,488],
 line:[141,671,393,484],
 cannon:[638,676,543,476]
};
export function boostSpriteSource(type){
 if(type==='scout')return {url:striderBladeUrl,frame:[...striderBladeFrames.ready.crop]};
 return {url:boostUrl,frame:[...boostFrames[type]]};
}
export function attackSpriteSource(type){
 if(type==='scout')return {url:striderBladeUrl,frame:[...striderBladeFrames.attack.crop]};
 return {url:type==='cannon'?cannonAttackUrl:attackUrl,frame:[...attackFrames[type]]};
}
const stride={
 shield:{beat:110,pace:168,frames:[[63,30,278,275],[369,23,592,272],[675,38,900,275],[996,21,1213,272]]},
 scout:{beat:67,pace:99,frames:[[43,332,270,591],[359,328,580,585],[669,338,896,592],[985,328,1207,585]]},
 line:{beat:86,pace:126,frames:[[58,645,267,904],[383,638,574,900],[690,652,887,900],[1009,637,1202,897]]},
 cannon:{beat:118,pace:177,frames:[[46,974,288,1207],[366,963,597,1202],[660,983,912,1210],[989,959,1218,1195]]}
};
const walkWidth=64,walkHeight=57;
const walkScale=type=>52/Math.max(...stride[type].frames.map(([,top,,bottom])=>bottom-top));

function walkPosition(type,frame){
 const [left,,right,bottom]=stride[type].frames[frame];
 const scale=walkScale(type);
 return `${walkWidth/2-(left+right)*scale/2}px ${walkHeight-3-bottom*scale}px`;
}

export function walkDuration(type,steps){
 return Math.min(1050,Math.max(160,steps*stride[type].pace));
}

export function walkCycle(sprite,type,duration){
 const count=duration?Math.max(2,Math.round(duration/stride[type].beat)):4;
 const frames=Array.from({length:count+1},(_,i)=>({
  backgroundPosition:walkPosition(type,i%4),offset:i/count,easing:'steps(1, end)'
 }));
 return sprite.animate(frames,{duration:duration||stride[type].beat*4,iterations:duration?1:Infinity,fill:'both'});
}

const frames={
 shield:[82,68,500,493],
 scout:[710,66,421,493],
 line:[146,668,393,494],
 cannon:[660,681,520,480]
};

function spriteDirection(unit,units,target){
 if(target?.team!==unit.team&&target?.hp>0)return target.x!==unit.x?spriteSide(unit,target.x-unit.x):restingSpriteSide(unit,units);
 return restingSpriteSide(unit,units);
}

const frameScale=(width,height)=>Math.min(66/width,53/height);
const footLevel=type=>type==='shield'?18:24;
export const spriteGroundOffset=type=>-footLevel(type)-5;

export function attackMount(type,direction){
 const [left,top,width,height]=attackFrames[type];
 const [x,y]=muzzlePixels[type];
 const scale=frameScale(width,height);
 return {
  x:(x-left-width/2)*scale*(direction==='W'?-1:1),
  y:footLevel(type)+(y-top-height)*scale
 };
}

export function spriteOrientation(unit,units,target,forcedDirection){
 return (forcedDirection==='W'||forcedDirection==='E')?forcedDirection:forcedDirection?restingSpriteSide(unit,units):spriteDirection(unit,units,target);
}

export function icon(unit,units,target,forcedDirection,pose='idle'){
 const direction=spriteOrientation(unit,units,target,forcedDirection);
 const state=unit.team==='enemy'?'unit-enemy':unit.acted?'unit-spent':'';
 const walking=pose==='walk';
 const blade=unit.type==='scout'&&!walking?striderBladeFrames[pose==='attack'?'attack':'ready']:null;
 const [left,top,width,height]=blade?.crop??(pose==='attack'?attackFrames:pose==='boost'?boostFrames:frames)[unit.type];
 const imageUrl=blade?striderBladeUrl:pose==='attack'?(unit.type==='cannon'?cannonAttackUrl:attackUrl):pose==='boost'?boostUrl:atlasUrl;
 const scale=blade?.scale??frameScale(width,height);
 const w=walking?walkWidth:width*scale,h=walking?walkHeight:height*scale;
 const baseline=footLevel(unit.type);
 const anchorX=blade?(blade.anchor[0]-left)*scale:w/2;
 const x=direction==='W'?anchorX-w:-anchorX;
 const y=blade?baseline-(blade.anchor[1]-top)*scale:baseline-h;
 const atlasStyle=walking
 ?`background-image:url('${walkUrl}');background-size:${atlasSize*walkScale(unit.type)}px;background-position:${walkPosition(unit.type,0)}`
 :`background-image:url('${imageUrl}');background-size:${(blade?1774:atlasSize)*scale}px;background-position:${-left*scale}px ${-top*scale}px`;
 return `<g class="unit-shape ${state}"><foreignObject x="${x}" y="${y}" width="${w}" height="${h}" aria-hidden="true"><div xmlns="http://www.w3.org/1999/xhtml" class="mech-sprite" data-mech="${unit.type}" data-pose="${pose}"${walking?' data-walking="true"':''} data-sprite-facing="${direction==='W'?'left':'right'}" style="${atlasStyle}"></div></foreignObject></g>`;
}

export function shieldArc(u){if(u.type!=='shield')return '';return `<rect class="shield-barrier" x="-32" y="-28" width="64" height="55" rx="14" fill="none" stroke="#8ef6e4" stroke-width="${u.guarding?5:2}" stroke-dasharray="${u.guarding?'':'7 5'}" opacity=".8"/>`;}

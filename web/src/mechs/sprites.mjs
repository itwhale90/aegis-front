import {packaged,artPath} from '../../../core/battle/roster.mjs';
import {chassis} from '../../../core/battle/data.mjs';
import {restingSpriteSide,spriteSide} from '../../../core/battle/rules.mjs';

const atlasSize=1254;
const walkUrl=new URL('../../../assets/mechs-retro-walk.png',import.meta.url).href;
const boostUrl=new URL('../../../assets/mechs-retro-boost.png',import.meta.url).href;
const attackUrl=new URL('../../../assets/mechs-retro-attack.png',import.meta.url).href;
const cannonAttackUrl=new URL('../../../assets/mech-cannon-horizontal.png',import.meta.url).href;
const striderBladeUrl=new URL('../../../assets/strider-amber-blade.png',import.meta.url).href;
// One immutable ready pose per class, shared by hover, travel and attacks.
const baseSprites={
 tempest:{url:new URL('../../../assets/tempest-idle.png',import.meta.url).href,crop:[0,0,104,104],mount:[92,54],sheetSize:104},
 shield:{url:boostUrl,crop:[77,63,520,512],mount:[560,340],sheetSize:1254},
 scout:{url:striderBladeUrl,crop:[196,151,385,572],anchor:[353,689],scale:.096,mount:[520,645],sheetSize:1774,sheetHeight:887},
 line:{url:attackUrl,crop:[93,711,473,451],mount:[555,835],sheetSize:1254},
 cannon:{url:cannonAttackUrl,crop:[87,230,1113,820],mount:[1157,384],sheetSize:1254}
};
export function baseSpriteSource(type){
 const spec=baseSprites[chassis(type)];
 return {url:spec.url,frame:[...spec.crop]};
}
export function spriteSheetSize(type){
 const {sheetSize=atlasSize,sheetHeight=sheetSize}=baseSprites[chassis(type)];
 return {width:sheetSize,height:sheetHeight};
}
export const boostSpriteSource=baseSpriteSource;
export const attackSpriteSource=baseSpriteSource;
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
 return Math.min(1050,Math.max(160,steps*(stride[type]?.pace??150)));
}

export function walkCycle(sprite,type,duration){
 if(type==='tempest')return sprite.animate([{opacity:1},{opacity:1}],{duration});
 const count=duration?Math.max(2,Math.round(duration/stride[type].beat)):4;
 const frames=Array.from({length:count+1},(_,i)=>({
  backgroundPosition:walkPosition(type,i%4),offset:i/count,easing:'steps(1, end)'
 }));
 return sprite.animate(frames,{duration:duration||stride[type].beat*4,iterations:duration?1:Infinity,fill:'both'});
}

function spriteDirection(unit,units,target){
 if(target?.team!==unit.team&&target?.hp>0)return target.x!==unit.x?spriteSide(unit,target.x-unit.x):restingSpriteSide(unit,units);
 return restingSpriteSide(unit,units);
}

const frameScale=(width,height)=>Math.min(66/width,53/height);
const footLevel=type=>type==='shield'?18:24;
export const spriteGroundOffset=type=>-footLevel(type)-5;

export function attackMount(type,direction){
 const spec=baseSprites[chassis(type)], [left,top,width,height]=spec.crop;
 const [x,y]=spec.mount;
 const scale=spec.scale??frameScale(width,height);
 const anchorX=spec.anchor?spec.anchor[0]-left:width/2;
 const anchorY=spec.anchor?spec.anchor[1]-top:height;
 return {
  x:(x-left-anchorX)*scale*(direction==='W'?-1:1),
  y:footLevel(type)+(y-top-anchorY)*scale
 };
}

export function spriteOrientation(unit,units,target,forcedDirection){
 return (forcedDirection==='W'||forcedDirection==='E')?forcedDirection:forcedDirection?restingSpriteSide(unit,units):spriteDirection(unit,units,target);
}

export function icon(unit,units,target,forcedDirection,pose='idle'){
 const direction=spriteOrientation(unit,units,target,forcedDirection);
 const state=unit.team==='enemy'?'unit-enemy':unit.acted?'unit-spent':'';
 const model=packaged(unit);
 if(model)return `<g class="unit-shape ${state}"><foreignObject x="-32" y="-32" width="64" height="64" aria-hidden="true"><div xmlns="http://www.w3.org/1999/xhtml" class="mech-sprite" data-package="" data-mech="${model.id}" style="--package-original:url('${artPath(model,model.original)}')" data-pose="${pose}" data-sprite-facing="${direction==='W'?'left':'right'}"></div></foreignObject></g>`;
 if(chassis(unit.type)!==unit.type)unit={...unit,type:chassis(unit.type)};
 const walking=pose==='walk'&&unit.type!=='tempest';
 const spec=baseSprites[unit.type];
 const [left,top,width,height]=spec.crop;
 const scale=spec.scale??frameScale(width,height);
 const w=walking?walkWidth:width*scale,h=walking?walkHeight:height*scale;
 const baseline=footLevel(unit.type);
 const anchorX=spec.anchor&&!walking?(spec.anchor[0]-left)*scale:w/2;
 const x=direction==='W'?anchorX-w:-anchorX;
 const y=spec.anchor&&!walking?baseline-(spec.anchor[1]-top)*scale:baseline-h;
 const atlasStyle=walking
 ?`background-image:url('${walkUrl}');background-size:${atlasSize*walkScale(unit.type)}px;background-position:${walkPosition(unit.type,0)}`
 :`background:var(--paint-${unit.type}-${unit.team}, url('${spec.url}') ${-left*scale}px ${-top*scale}px / ${spec.sheetSize*scale}px no-repeat)`;
 return `<g class="unit-shape ${state}"><foreignObject x="${x}" y="${y}" width="${w}" height="${h}" aria-hidden="true"><div xmlns="http://www.w3.org/1999/xhtml" class="mech-sprite" data-mech="${unit.type}" data-pose="${pose}"${walking?' data-walking="true"':''} data-sprite-facing="${direction==='W'?'left':'right'}" style="${atlasStyle}"></div></foreignObject></g>`;
}

export function shieldArc(u,iso=false){
 if(u.type!=='shield'||!u.guarding)return '';
 return '<g transform="translate(0 '+(iso?spriteGroundOffset(u.type):0)+')"><path class="shield-barrier" d="M0 -37L32 -18V18L0 37L-32 18V-18Z" fill="#41baff" fill-opacity=".10" stroke="#87eaff" stroke-width="2"/></g>';
}

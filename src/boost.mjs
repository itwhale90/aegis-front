import {icon,spriteGroundOffset,spriteOrientation} from './sprites.mjs';

export const boosterSpecs={
 tempest:{duration:2300,nozzle:[-18,8],color:"#64eafa",light:"#e4ffff"},
 shield:{duration:2600,nozzle:[-14,1],color:'#7ce6e0',light:'#e5fff7'},
 scout:{duration:1970,nozzle:[-13,10],color:'#ffb14c',light:'#fff4bc'},
 line:{duration:2220,nozzle:[-10,-22],color:'#69bcff',light:'#eafaff'},
 cannon:{duration:2770,nozzle:[-25,10],color:'#bc8cff',light:'#f6e4ff'}
};

export const hoverShadow='<ellipse class="hover-shadow" cy="27" rx="22" ry="4" fill="#071019" opacity=".55"/>';
export const groundShadow='<ellipse class="ground-shadow" cx="0" cy="0" rx="18" ry="5" fill="#050d14" opacity=".78"/>';

export function boosterPlume(type,side='E',heading=0,flight=false){
 const {color,light,nozzle:[nx,ny]}=boosterSpecs[type];
 const x=side==='W'?-nx:nx;
 return `<g class="booster-glow" transform="translate(${x} ${ny})">
  ${flight?`<g class="flight-flame" data-boost-thrust transform="rotate(${heading}) translate(11 -7)">
   <path fill="${color}" d="M-11 1H-26V-1H-42V2H-57V4H-71V8H-56V11H-43V14H-25V12H-11Z"/>
   <path fill="${light}" d="M-12 4H-32V5H-49V8H-31V10H-12Z"/>
  </g>`:''}
  <path class="idle-flame" fill="${color}" transform="translate(11 -7)" d="M-15 5H-9V11H-11V17H-13V13H-15Z M-19 10H-16V15H-18V17H-19Z"/>
 </g>`;
}

export function hoverSprite(unit,units,target,forcedDirection,grounded=false,hullScale=1){
 const side=spriteOrientation(unit,units,target,forcedDirection);
 const air=`<g class="hover-air">${boosterPlume(unit.type,side)}${icon(unit,units,null,side,'boost')}</g>`;
 return grounded?`${groundShadow}<g class="grounded-sprite" transform="scale(${hullScale}) translate(0,${spriteGroundOffset(unit.type)})">${air}</g>`:`${hoverShadow}${air}`;
}

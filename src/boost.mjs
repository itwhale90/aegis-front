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

// The origin is the moving hull center. Rotate the nozzles together with the exhaust.
function jets(type){
 const {color,light}=boosterSpecs[type],gap=type==='tempest'?11:type==='scout'?4:6;
 return [-1,1].map(side=>`<g transform="translate(-9 ${side*gap}) scale(${side===1 ? .8 : 1} 1)">
  <path fill="${color}" opacity=".32" d="M0 -7H-24V-5H-39V-3H-53V3H-39V5H-24V7H0Z"/>
  <path fill="${color}" d="M0 -4H-25V-2H-43V-1H-58V1H-43V2H-25V4H0Z"/>
  <path fill="${light}" d="M0 -2H-22V-1H-35V1H-22V2H0Z"/>
 </g>`).join('');
}
export function animateFlightJets(hull,type,points,duration,easing,elapsed){
 const glow=hull.querySelector('.hover-air .booster-glow');
 if(!glow)return;
 const idle=glow.cloneNode(true);
 glow.removeAttribute('transform');
 glow.innerHTML='<g class="flight-flame" data-boost-thrust><g>'+jets(type)+'</g></g>';
 const jet=glow.firstElementChild;
 const headings=points.slice(1).map((p,i)=>Math.atan2(p.y-points[i].y,p.x-points[i].x));
 const rotations=[...headings,headings.at(-1)].map((angle,i)=>({
  transform:'rotate('+angle+'rad)',offset:i/headings.length,easing:'steps(1,end)'
 }));
 jet.animate(rotations,{duration,easing}).currentTime=elapsed;
 const pulse=jet.firstElementChild.animate([
  {transform:'scale(.28)',opacity:0},
  {transform:'scale(1.12)',opacity:1,offset:.15},
  {transform:'scale(1)',opacity:1,offset:.72},
  {transform:'scale(.18)',opacity:0}
 ],{duration,fill:'both'});
 pulse.currentTime=elapsed;
 pulse.finished.then(()=>{if(glow.firstElementChild===jet)glow.replaceWith(idle)},()=>{});
}
export function boosterPlume(type,side='E',heading=0,flight=false){
 if(flight)return `<g class="booster-glow"><g class="flight-flame" data-boost-thrust transform="rotate(${heading})">${jets(type)}</g></g>`;
 const {color,nozzle:[nx,ny]}=boosterSpecs[type];
 const x=side==='W'?-nx:nx;
 return `<g class="booster-glow" transform="translate(${x} ${ny})">
  <path class="idle-flame" fill="${color}" transform="translate(11 -7)" d="M-15 5H-9V11H-11V17H-13V13H-15Z M-19 10H-16V15H-18V17H-19Z"/>
 </g>`;
}

export function hoverSprite(unit,units,target,forcedDirection,grounded=false,hullScale=1){
 const side=spriteOrientation(unit,units,target,forcedDirection);
 const air=`<g class="hover-air">${boosterPlume(unit.type,side)}${icon(unit,units,null,side,'boost')}</g>`;
 return grounded?`${groundShadow}<g class="grounded-sprite" transform="scale(${hullScale}) translate(0,${spriteGroundOffset(unit.type)})">${air}</g>`:`${hoverShadow}${air}`;
}

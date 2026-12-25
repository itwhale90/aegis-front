import {aegisFaces, makeLighting} from './shield-depth-preview.mjs';

// Both attachments use the original crop coordinates. The socket stays
// under the arm so the two damaged states share the same body silhouette.
const socketArt = [
 ['#221e2a','326,143 355,121 383,135 392,163 375,198 340,194 323,177'],
 ['#c6aba6','331,147 356,127 382,141 381,155 355,151 338,166'],
 ['#605460','338,165 355,147 378,154 383,170 369,188 344,184'],
 ['#211c29','346,165 359,155 374,162 374,172 363,182 348,178'],
 ['#f4a55e','352,170 358,161 365,165 362,175 357,182 365,190 361,195 351,183'],
 ['#75dbce','365,165 371,168 363,178 370,185 367,191 358,178']
];
const armArt = [
 ['#201c28','334,145 355,129 389,132 409,157 404,197 391,218 404,245 419,273 413,309 395,334 366,328 347,302 347,266 351,241 333,215 323,178'],
 ['#ebd4c3','332,154 354,137 386,140 400,156 387,177 355,182 330,173'],
 ['#ab9295','330,173 355,182 387,177 400,156 396,193 379,210 351,206 334,192'],
 ['#544753','351,206 379,210 391,224 393,243 372,249 352,233'],
 ['#98737b','359,215 377,214 386,224 382,238 368,241 357,229'],
 ['#e7cdbb','355,253 380,243 398,254 411,274 397,283 365,288 354,275'],
 ['#a8898c','354,275 365,288 397,283 411,274 405,302 384,312 361,301'],
 ['#514555','363,302 384,312 404,303 395,322 375,323 363,314'],
 ['#78ded1','371,259 381,255 384,261 374,267']
];
const innerFaces=[
 {points:socketArt[1][1],normal:[-.55,-.62,.56]},
 {points:socketArt[2][1],normal:[-.35,.26,.90]},
 {points:armArt[1][1],normal:[-.38,-.62,.69]},
 {points:armArt[2][1],normal:[.34,.08,.94]},
 {points:armArt[5][1],normal:[-.44,-.49,.75]},
 {points:armArt[6][1],normal:[.37,.28,.89]}
];
function paintAttachment(context, art){
 for(const [color,points] of art){
  context.fillStyle=color;
  context.fill(new Path2D('M'+points.replaceAll(' ','L')+'Z'));
 }
}
export function paintAegisSocket(context){
 paintAttachment(context,socketArt);
}
export function installDamagePreview(layers, paintFire){
 const cards=[...document.querySelectorAll('[data-damage]')].map(stage=>{
  const source=document.createElement('canvas');
  source.width=520;
  source.height=512;
  const context=source.getContext('2d');
  const stamp=document.createElement('canvas');
  stamp.width=source.width;
  stamp.height=source.height;
  const stampContext=stamp.getContext('2d');
  function addLayer(name){
   stampContext.putImageData(layers[name],0,0);
   context.drawImage(stamp,0,0);
  }
  const state=stage.dataset.damage;
  for(const name of ['legs','hull','shoulder'])addLayer(name);
  if(state!=='intact')paintAttachment(context,socketArt);
  if(state==='shield')paintAttachment(context,armArt);
  if(state==='intact')addLayer('shield');

  stage.innerHTML='<canvas class="fire" width="28" height="40" hidden></canvas><div class="zoom"><div class="shadow"></div><canvas class="part" width="96" height="96"></canvas></div>';
  const canvas=stage.querySelector('.part');
  const width=53*520/512;
  Object.assign(canvas.style,{width:width+'px',height:'53px',left:-width/2+'px',top:'-53px'});
  const faces=state==='intact'?aegisFaces:[...aegisFaces.slice(0,3),...innerFaces.slice(0,state==='shield'?6:2)];
  return {canvas,zoom:stage.querySelector('.zoom'),fire:stage.querySelector('.fire'),light:makeLighting(source,{faces})};
 });
 const controls=[...document.querySelectorAll('[data-damage-light]')];
 function render(level){
  for(const card of cards){
   card.fire.hidden=!level;
   paintFire(card.fire,.65,level);
   card.light(card.canvas,level?-1.3:.45,level?.26:-.6,!!level,{amount:[0,.95,1.55][level]});
  }
 }
 controls.forEach(button=>button.addEventListener('click',()=>{
  controls.forEach(option=>option.setAttribute('aria-pressed',String(option===button)));
  render(Number(button.dataset.damageLight));
 }));
 render(0);
 return scale=>cards.forEach(card=>{card.zoom.style.transform=`scale(${scale})`;});
}

// Keys match the original GLB material channels. The recipe stores resolved
// colours, so both exporters and old designs work without a palette database.
export const armorTones=['crimson','steel','ivory'];
// A common ceramic shell is a fixed destination, never a fourth palette input.
export const ceramic='#e2ecf6';
export const finishes=[...armorTones,'ceramic'];
export const simpleTones=[...armorTones,'ion'];
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
export function validAssignments(map,slots){
 return record(map)&&Object.entries(map).every(([id,row])=>slots.includes(id)&&record(row)&&
  Object.entries(row).every(([a,b])=>armorTones.includes(a)&&finishes.includes(b)));
}
export function assign(r,slot,from,to){
 if(from===to){
  if(!r.assignments?.[slot])return;
  delete r.assignments[slot][from];
  if(!Object.keys(r.assignments[slot]).length)delete r.assignments[slot];
  if(!Object.keys(r.assignments).length)delete r.assignments;
 }else{
  r.assignments??={};
  (r.assignments[slot]??={})[from]=to;
 }
}
export function basicColors({crimson,steel,ivory,ion}){
 const core=ion.replace(/[\da-f]{2}/gi,s=>Math.round(139+parseInt(s,16)*116/255).toString(16));
 return {crimson,steel,ivory,ion,core,joint:'#353744',mask:'#161723'};
}
export function applyBasic(r,colors){
 r.colors=basicColors(colors);
 r.mark.color=colors.ivory;
 return r;
}
const schemes={
 zephyr:{
  palette:['#22b7a9','#344f76','#e5faff','#ffb239'],
  layout:{shoulderL:{crimson:'steel'},shoulderR:{crimson:'steel'},feet:{steel:'crimson'},thigh:{steel:'crimson'}}
 },
 vesper:{
  palette:['#725ac9','#33325b','#ffcf77','#ffac42'],
  layout:{thigh:{ivory:'crimson'},waist:{ivory:'steel'},handL:{crimson:'steel'},handR:{crimson:'steel'},
   shin:{ivory:'steel'},jets:{ivory:'crimson'}}
 },
 mammoth:{
  palette:['#f48628','#414f63','#fff0cf','#50faff'],
  layout:{weapon:{crimson:'steel'},feet:{steel:'crimson',crimson:'steel'},thigh:{steel:'crimson'},
   waist:{ivory:'steel'},shin:{ivory:'steel'}}
 }
};
export function repaint(id,recipe){
 if(!Object.hasOwn(schemes,id))throw Error('등록되지 않은 도색');
 const {palette,layout}=schemes[id];
 const r=structuredClone(recipe);
 delete r.panelStyle;
 r.assignments=structuredClone(layout);
 return applyBasic(r,Object.fromEntries(simpleTones.map((key,i)=>[key,palette[i]])));
}

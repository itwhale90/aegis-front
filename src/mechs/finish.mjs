// Original models retain their own material keys, lighting ramps and rig.
// Bind an immutable edit to a single output canvas. The motion adapters
// stay independent of the editor, including frozen production packages.
const edits=new WeakMap();
export const previewFinish=(canvas,finish)=>edits.set(canvas,finish);
export const canvasFinish=canvas=>edits.get(canvas);

export const channels={crimson:'주 장갑',steel:'주 장갑',ivory:'보조 장갑',gold:'금속 장식',ion:'센서',amber:'발광부',core:'발광 코어',joint:'프레임',mask:'관절'};
const velka={crimson:'#f24148',steel:'#666274',ivory:'#ffefd4',ion:'#63ffd5',core:'#cbfff2',joint:'#554f64',mask:'#302c40'};
const defaults={
 '41-regulus-royal':{crimson:'#3455b8',ivory:'#f2f0e9',gold:'#e8bc60',amber:'#ffbf21',core:'#fff097',joint:'#544856',mask:'#292433'},
 '05-regulus':{crimson:'#b02b46',ivory:'#ffe2c9',gold:'#ffc75b',amber:'#ffbf21',core:'#fff097',joint:'#725062',mask:'#482439'},
 '09-fenrir':{steel:'#907b9d',ivory:'#dbcddb',ion:'#52e5ff',core:'#d6fbff',joint:'#62516f',mask:'#362844'},
 '10-paladin':{steel:'#6d5094',ivory:'#f9dfcd',gold:'#ffd57b',ion:'#ac6bff',core:'#fffaff',joint:'#58405d',mask:'#382c49'},
 '18-rampart':{steel:'#4a62ac',ivory:'#e9d2d0',gold:'#ffc52d',ion:'#0ceeff',amber:'#ffbf21',core:'#baffff',joint:'#645474',mask:'#3a334c'},
 '37-flint':velka,'38-crag':velka,'39-swift':velka,'40-spire':velka
};
export const emblems=Object.entries({duchy:'수호의 검',feather:'깃털',bars:'사선 두 줄',chevron:'갈매기',star:'별',diamond:'마름모',none:'없음'}).map(([id,label])=>({id,label}));
export function finishDefaults(id){
 if(!Object.hasOwn(defaults,id))return null;
 const mark={id:id==='05-regulus'?'feather':'none',color:defaults[id].crimson?'#ffc45e':'#363260',scale:1,x:0,y:0,rotation:0};
 if(id==='41-regulus-royal')Object.assign(mark,{id:'duchy',color:'#e8bc60'});
 return {colors:{...defaults[id]},marks:{L:{...mark},R:{...mark}}};
}

// Keep each channel's authored shadow/highlight contrast around its lit swatch.
const rgb=hex=>parseInt(hex.slice(1),16);
function tint(ramp,hex){
 const target=rgb(hex);
 return ramp.map(value=>{
  let result=0;
  for(const shift of [16,8,0]){
   const src=value>>shift&255,mid=ramp[3]>>shift&255,dst=target>>shift&255;
   const c=src===mid?dst:src<mid?src*dst/mid:dst+(src-mid)*(255-dst)/(255-mid);
   result|=Math.round(c)<<shift;
  }
  return result;
 });
}
export function finishPalette(original,base,finish){
 if(!base||!finish)return original;
 const result={...original};
 for(const [key,hex] of Object.entries(base.colors)){
  const color=finish.colors[key];
  if(color===hex||!original[key])continue;
  result[key]=tint(original[key],color);
  if(key==='amber'){
   result.hot=tint([0x701a24,0xf17a0b,0xffab12,0xffbf21,0xffdf54],color);
   result.lens=tint([0x341021,0x701a24,0xdb540a,0xffbf21,0xffdf54],color);
  }
 }
 result.badge=[rgb(finish.marks.L.color),rgb(finish.marks.R.color)];
 return result;
}

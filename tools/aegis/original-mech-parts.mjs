import {boostSpriteSource} from '../../web/src/mechs/sprites.mjs';

// Trace visible regions in atlas coordinates. Earlier regions own shared edges.
export const mechs={
 aegis:{label:'방패기 · 아이기스',type:'shield',regions:[
  ['gear','방패',[[412,204],[447,177],[543,168],[605,434],[608,552],[475,550],[444,451],[428,365],[410,298],[402,250]]],
  ['near','앞팔 · 부스터',[[74,252],[101,220],[103,135],[174,116],[176,55],[302,56],[307,123],[277,159],[275,207],[261,253],[234,274],[197,308],[175,345],[155,405],[76,405]]],
  ['far','뒤쪽 어깨 · 부스터',[[321,122],[338,76],[439,77],[437,143],[471,147],[479,177],[440,194],[412,203],[402,193],[415,162],[390,157],[364,134]]],
  ['legs','하체',[[154,323],[230,303],[278,307],[319,314],[367,312],[415,300],[460,337],[468,577],[142,577]]]
 ]},
 warden:{label:'전열기 · 워든',type:'line',regions:[
  ['near','앞팔 · 부스터',[[138,855],[168,839],[167,767],[188,746],[185,698],[269,694],[282,743],[271,760],[293,779],[298,810],[278,843],[249,861],[225,891],[222,979],[138,988]]],
  ['far','뒤팔 · 소총 · 부스터',[[325,719],[327,694],[413,695],[415,746],[398,773],[451,773],[465,834],[438,850],[432,860],[477,862],[541,918],[543,999],[414,1004],[408,928],[392,886],[404,854],[407,811],[387,778],[389,750],[364,727]]],
  ['legs','하체',[[229,903],[269,876],[302,880],[326,874],[345,891],[380,891],[402,870],[425,894],[427,1161],[148,1161],[152,1028]]]
 ]},
 strider:{label:'기동기 · 스트라이더',type:'scout',regions:[
  ['near','앞팔 · 칼날 · 부스터',[[687,409],[754,316],[785,266],[811,231],[785,213],[783,136],[812,126],[888,129],[903,167],[918,192],[911,222],[891,234],[863,234],[835,272],[815,324],[784,370],[721,423]]],
  ['far','뒤팔 · 칼날 · 부스터',[[993,175],[1031,172],[1053,214],[1043,271],[1071,307],[1129,415],[1101,429],[1039,367],[1018,330],[1003,300],[982,269],[997,234],[1001,202]]],
  ['legs','하체',[[767,389],[826,344],[850,299],[880,276],[912,273],[929,256],[956,275],[982,276],[1007,301],[1021,569],[757,573]]]
 ]},
 lancer:{label:'포격기 · 랜서',type:'cannon',regions:[
  ['gear','상부 빔 캐논',[[704,735],[773,702],[875,703],[897,722],[1125,675],[1186,676],[1189,783],[952,820],[869,824],[833,847],[794,837],[786,811],[780,792],[706,796]]],
  ['near','앞팔 · 추진기',[[678,818],[723,787],[782,786],[790,824],[843,849],[876,883],[879,933],[859,978],[819,1005],[745,1079],[630,1064],[635,914],[679,900]]],
  ['far','뒤팔 · 추진기',[[977,837],[1024,837],[1063,870],[1056,934],[1106,967],[1113,1068],[1025,1075],[1027,1006],[1005,963],[1001,934],[995,905],[979,880]]],
  ['legs','하체',[[738,1024],[826,987],[863,986],[885,1021],[931,1022],[959,994],[998,977],[1036,1010],[1040,1157],[697,1157]]]
 ]}
};

function contains(points,x,y){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [ax,ay]=points[i], [bx,by]=points[j];
  if((ay>y)!==(by>y)&&x<ax+(bx-ax)*(y-ay)/(by-ay)) inside=!inside;
 }
 return inside;
}

function canvasFor(pixels){
 const canvas=document.createElement('canvas');
 canvas.width=pixels.width;
 canvas.height=pixels.height;
 canvas.getContext('2d',{willReadFrequently:true}).putImageData(pixels,0,0);
 return canvas;
}

export function splitMech(atlas,{type,regions}){
 const {frame:[left,top,width,height]}=boostSpriteSource(type);
 const source=document.createElement('canvas');
 source.width=width;
 source.height=height;
 const context=source.getContext('2d',{willReadFrequently:true});
 context.drawImage(atlas,left,top,width,height,0,0,width,height);
 const original=context.getImageData(0,0,width,height);
 const masks=[...regions,['torso','몸통']].map(([id,label])=>({id,label,pixels:new ImageData(width,height)}));
 for(let y=0;y<height;y++){
  for(let x=0;x<width;x++){
   const index=y*width+x, offset=index*4;
   if(!original.data[offset+3]) continue;
   const region=regions.findIndex(([, ,points])=>contains(points,left+x+.5,top+y+.5));
   const owner=region<0?masks.length-1:region;
   masks[owner].pixels.data[offset+3]=255;
  }
 }
 const parts=masks.map(({id,label,pixels})=>{
  const mask=canvasFor(pixels);
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const layer=canvas.getContext('2d',{willReadFrequently:true});
  layer.drawImage(source,0,0);
  layer.globalCompositeOperation='destination-in';
  layer.drawImage(mask,0,0);
  return {id,label,canvas};
 });
 function assemble(hidden=[]){
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const layer=canvas.getContext('2d',{willReadFrequently:true});
  for(const part of parts){
   if(!hidden.includes(part.id)) layer.drawImage(part.canvas,0,0);
  }
  return canvas;
 }
 return {source,parts,assemble};
}


import {plate} from '../plate.mjs';

// +Z follows the barrel, +Y runs up the grip. Mirror in hand space.
export function fist(items,side,weapon){
 const s=side==='L'?-1:1,parts=[],template=items[0];
 function add(name,tone,outline,depth){
  parts.push({...template,name:'Hand_'+name,tone,sourceTone:tone,...plate(outline,depth,.15)});
 }
 function ring(name,tone,path,y,h){
  add(name,tone,path.map(([x,z])=>[s*x,y,z]),[0,h,0]);
 }
 const gun=weapon==='rifle'&&side==='L',support=weapon==='rifle'&&side==='R';
 ring('Palm','joint',[[.2,-3.6],[2.5,-3.6],[3.65,-2.4],[3.65,2],[1.6,3],[.25,2]],3.15,6.4);
 add('Plate','steel',[[-2.5,2],[-1.6,2.85],[1.3,2.85],[2.25,1.8],[1.7,-1.9],[-1.7,-2.6],[-2.55,-1]].map(([z,y])=>[s*4,y,z]),[s*.95,0,0]);
 for(let i=0;i<4;i++){
  const k=[.16,0,.23,.7][i],y=3.03-i*1.61+(i===0&&gun?.35:0);
  const reach=gun&&i===0?.56:0;
  ring('Knuckle'+i,'steel',[[3.54-k,1.3],[3.54-k,3],[2.6-k,4.09-k+reach],[.1,4.27-k+reach],[-1.18,3.72-k+reach],[-1,2.12-k*.4]],y,1.51-i*.04);
  ring('Curl'+i,'joint',[[-.53,3.97-k+reach],[-2.55+k,3.42-k],[-3.1+k,2.4-k],[-2.72+k,gun?.35:-.6],[-1.33+k*.5,gun?.29:-.43]],y-.12,1.32-i*.04);
 }
 // Thumb crosses the proximal fingers. Keep the centre open around the handle.
 add('Thumb','joint',[[.72,3.26],[-1.7,3.32],[-3.7,2.08],[-4.02,.39],[-2.12,-.41]].map(([x,y])=>[s*x,y,-.25]),[0,0,3.04]);
 add('ThumbTip','steel',[[-1.25,2.06],[.48,1.57],[2.21,-.32],[1.66,-1.52],[.18,-1.14],[-1.66,.47]].map(([z,y])=>[s*(-3.97+.17*z),y,z]),[s*-1.63,0,0]);
 if(support)ring('Pad','joint',[[-3.65,-2.45],[-4.39,-1.59],[-4.35,1.24],[-3.34,2.11],[-2.19,.51],[-2.43,-1.8]],2.36,3.05);
 return parts;
}

// Rigid geometry, orthographic projection, one scale for ALL drawings across A and C.
import {writeFileSync} from 'node:fs';
import {loadGLB} from '../../../../scripts/mech/final-plan.mjs';
import {geometry,project,views} from '../../../../scripts/mech/orthographic.mjs';
import {Vector3} from '../../../../assets/three/three.module.min.js';
const u=4,base=570;
for(const letter of process.argv.length>2?process.argv.slice(2):['a','c']){
 if(!['a','c'].includes(letter))throw Error('Unknown variant');
 const folder=new URL('../../42-heron-'+letter+'/',import.meta.url);
 const {scene}=await loadGLB(new URL('04-model/model.glb',folder));
 scene.getObjectByName('weapon').removeFromParent();
 scene.updateMatrixWorld(true);
 const outlet=scene.getObjectByName('vernierL')?'vernierL':'nozzleL';
 const joint=name=>scene.getObjectByName(name==='nozzleL'?outlet:name).getWorldPosition(new Vector3()).toArray();
 const tris=geometry(scene);
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1520" height="748" viewBox="0 0 1520 748">
 <rect width="100%" height="100%" fill="#0a1323"/>
 <style>text{font:15px 'Malgun Gothic',sans-serif;fill:#cee0f4}.title{font-size:24px;font-weight:bold;fill:#ffce78}.label{font-size:14px;fill:#83dfef}</style>
 <text class="title" x="30" y="41">42${letter.toUpperCase()}　HERON　 /　비무장 중립 실측도</text>
 <text x="1490" y="40" text-anchor="end">SD-02　　전 투영 동일 축척　　1 U = 4 px</text>`;
 const dims=[];
 for(const [id,x,label] of [['FRONT',306,'정면'],['LEFT',636,'좌측면'],['BACK',947,'후면'],['RIGHT',1258,'우측면']]){
  const view=views[id],p=project(tris,view,768);
  const scale=u*Math.max(p.width,p.height)/(768-26);
  const [ox,oy]=p.project([0,0,0]);
  svg+=`<image href="data:image/png;base64,${p.image}" x="${x-ox*scale}" y="${base-oy*scale}" width="${768*scale}" height="${768*scale}"/>
  <path d="M${x} 80V580" stroke="#9dc9e8" stroke-opacity=".45" stroke-dasharray="3 6"/>
  <text x="${x}" y="611" text-anchor="middle">${label}　${id}</text>`;
  if(id==='FRONT'||id==='LEFT')dims.push(p.width.toFixed(1));
  const names=['neck','shoulderL','elbowL','gripL','waist','hipL','nozzleL','kneeL','ankleL'];
  for(const k of names){
   const [dx,dy]=view(joint(k));
   svg+=`<circle cx="${x+dx*u}" cy="${base+dy*u}" r="4" fill="#091e31" stroke="${k==='nozzleL'?'#ffc85e':'#64f5ff'}" stroke-width="1.7"/>`;
  }
 }
 for(const [id,name] of [['neck','목'],['shoulderL','어깨'],['waist','허리'],['hipL','고관절'],['nozzleL','추진구'],['kneeL','무릎'],['ankleL','발목']]){
  const at=joint(id)[1],y=base-u*at;
  if(id==='nozzleL'&&Math.abs(at-joint('ankleL')[1])*u<20){
   svg+='<path d="M115 '+y+'H1484l10 -15" stroke="#ffc85e" fill="none" stroke-opacity=".62" stroke-dasharray="3 5"/><text x="1490" y="'+(y-20)+'" text-anchor="end" style="fill:#ffc85e">추진구　'+at.toFixed(1)+' U</text>';
   continue;
  }
  svg+=`<path d="M115 ${y}H1484" stroke="#66dcff" stroke-opacity=".40" stroke-dasharray="6 6"/><text class="label" x="105" text-anchor="end" y="${y+4}">${name}　${at} U</text>`;
 }
 svg+=`<path d="M30 642H1490" stroke="#355575"/>
 <text x="42" y="679">장갑 포함 폭　${dims[0]} U　　 앞뒤 깊이　${dims[1]} U　　 어깨 축 간격　${joint('shoulderR')[0]-joint('shoulderL')[0]} U</text>
 <text x="42" y="714" class="label">청록점은 중앙축과 기체 왼쪽 관절, 금색점은 왼쪽 추진구입니다. 수직 기준선은 원점을 지나며 수평선은 관절 높이를 표시합니다.</text></svg>`;
 writeFileSync(new URL('02-blueprint/armor.svg',folder),svg);
}

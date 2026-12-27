import {writeFileSync} from 'node:fs';
import {Vector3} from '../../../assets/three/three.module.min.js';
import {geometry,project,views} from '../../../scripts/mech/orthographic.mjs';
import {loadGLB} from '../../../scripts/mech/final-plan.mjs';

// F01's neutral mesh, before the changes to armor and claws. Use one scale for both projections.
const {scene}=await loadGLB(new URL('../04-model/f01.glb',import.meta.url));
scene.updateMatrixWorld(true);
const tris=geometry(scene);
const pos=name=>scene.getObjectByName(name).getWorldPosition(new Vector3()).toArray();
const marks=[['boosterL','부스터 축'],['neck','목'],['shoulderL','어깨'],['elbowL','팔꿈치'],['waist','허리'],['hipL','골반'],['gripL','손'],['nozzleL','추진구'],['kneeL','무릎'],['ankleL','발목']];
const round=n=>n.toFixed(2);
const base=764, scale=4.75;
const svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="1680" height="880" viewBox="0 0 1680 880" font-family="Consolas,system-ui,sans-serif" fill="#ecf4ff">
<defs><pattern id="grid" width="23.75" height="23.75" patternUnits="userSpaceOnUse"><path d="M23.75 0H0V23.75" stroke="#294254" stroke-width="1" fill="none"/></pattern></defs>
<rect width="1680" height="880" fill="#091220"/>
<text x="40" y="62" font-size="35" font-weight="bold">09　FENRIR　 /　 F01　초기 설계도</text>
<text x="1640" y="59" text-anchor="end" fill="#82e9dc" font-size="19">NEUTRAL　 /　 ORTHOGRAPHIC　 /　 U</text>
<rect x="32" y="96" width="1136" height="718" rx="10" fill="#112338"/>
<rect x="32" y="160" width="1136" height="638" fill="url(#grid)"/>
<rect x="1184" y="96" width="464" height="718" rx="10" fill="#112338"/>
<g font-size="21" fill="#87ebe0"><text x="60" y="138">01　정면　/　X · Y</text><text x="622" y="138">02　측면　/　Z · Y</text><text x="1212" y="138">03　기준점　/　L</text></g>`];
for(const [cx,view] of [[313,views.FRONT],[877,views.LEFT]]){
 const {image,project:pixel}=project(tris,view,850);
 const [u,v]=pixel([0,0,0]);
 const ratio=scale/(v-pixel([0,1,0])[1]);
 svg.push(`<image x="${cx-u*ratio}" y="${base-v*ratio}" width="${850*ratio}" height="${850*ratio}" href="data:image/png;base64,${image}"/>`);
 for(const [i,[key]] of marks.entries()){
  const [x,y]=view(pos(key));
  const dx=view===views.LEFT?(i%2?26:-26):(x===0?26:-26);
  svg.push(`<g transform="translate(${cx+x*scale},${base+y*scale})"><path d="M0 0h${dx}" stroke="#93eade" stroke-width="2"/><circle r="5" fill="#83f6ec" stroke="#0a1929" stroke-width="2"/><circle cx="${dx}" r="13" fill="#0c1524" stroke="#87ebe0"/><text x="${dx}" y="6" font-size="17" text-anchor="middle">${i+1}</text></g>`);
 }
}
for(const key of ['shoulderL','nozzleL','kneeL','ankleL']){
 const y=base-pos(key)[1]*scale;
 svg.push(`<path d="M49 ${y}H1150" stroke="#9fe5ec" opacity=".5" stroke-dasharray="6 7"/>`);
}
svg.push('<text x="1212" y="193" font-size="17" fill="#a2bcd1">관절</text>');
for(const [i,k] of ['X','Y','Z'].entries())svg.push(`<text x="${1430+i*93}" y="193" text-anchor="end" font-size="18" fill="#a2bcd1">${k}</text>`);
for(const [i,[key,label]] of marks.entries()){
 svg.push(`<g transform="translate(0,${237+i*47})" font-size="19"><path d="M1212 -30H1622" stroke="#25445d"/><text x="1212" fill="#83f6ec">${String(i+1).padStart(2,'0')}</text><text x="1250">${label}</text>`);
 pos(key).forEach((n,j)=>svg.push(`<text x="${1430+j*93}" text-anchor="end">${round(n)}</text>`));
 svg.push('</g>');
}
svg.push(`<text x="1212" y="735" font-size="18" fill="#a2bcd1">어깨 축 간격</text><text x="1616" y="735" text-anchor="end" font-size="23" fill="#87ebe0">${round(pos('shoulderR')[0]-pos('shoulderL')[0])} U</text>
<text x="1212" y="780" font-size="18" fill="#a2bcd1">무릎 높이</text><text x="1616" y="780" text-anchor="end" font-size="23" fill="#87ebe0">${round(pos('kneeL')[1])} U</text>
<text x="40" y="851" font-size="17" fill="#acc4d1">F01 중립 모델에서 추출　 ·　 격자 5 U　 ·　 정면과 측면 동일 축척</text></svg>`);
writeFileSync(new URL('../../../mechs/09-fenrir/02-blueprint/blueprint.svg',import.meta.url),svg.join('\n')+'\n');

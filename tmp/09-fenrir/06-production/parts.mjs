import {writeFileSync} from 'node:fs';
import {loadGLB} from '../../../scripts/mech/final-plan.mjs';
import {geometry,views,project} from '../../../scripts/mech/orthographic.mjs';
import {Vector3} from '../../../assets/three/three.module.min.js';

const dir=new URL(process.argv.includes('--published')?'../../../mechs/09-fenrir/':'../',import.meta.url);
const {scene}=await loadGLB(new URL('04-model/model.glb',dir));
scene.updateMatrixWorld(true);
const sheet=['<svg xmlns="http://www.w3.org/2000/svg" width="1660" height="2619" viewBox="0 0 1660 2619" font-family="system-ui" fill="#e6f4ff">',
 '<rect width="100%" height="100%" fill="#0a0e1b"/><text x="44" y="62" font-weight="bold" font-size="30">펜리르　 /　 F23　부품별 완성 도면</text><text x="1610" y="62" text-anchor="end" font-size="19" fill="#86dbff">09　FENRIR　 /　 GLB　 ·　 U</text>'];
const plates=(joint,names)=>scene.getObjectByName(joint).children
 .filter(o=>o.isMesh&&names.includes(o.name.replace(/\d+$/,''))).map(o=>o.name);
const rows=[
 ['투구와 안면','neck',['neck']],
 ['왼쪽 등 부스터','boosterL',['boosterL']],
 ['어깨 장갑','mantleL',['mantleL']],
 ['가슴 상단 장갑과 발광판','waist',plates('waist',['Core','Breast','Pectoral','Rib','RibSeat','Grille','Slits','KeelPlate','Throat'])],
 ['골반과 허벅지 덮개','hipL',['Pelvis','Guard','Apron',...['hipL','hipR'].flatMap(j=>plates(j,['Hip','HipRail','HipCap','CapSeal','Haunch']))]],
 ['왼손과 클로','gripL',['gripL']],
 ['무릎과 정강이','kneeL',['KneeShell','KneeBorder','KneeStripe','kneeL']],
 ['다리 추진구','nozzleL',['jetMountL']]
];
for(const [i,[label,key,names]] of rows.entries()){
 const coords=scene.getObjectByName(key).getWorldPosition(new Vector3()).toArray().map(v=>v.toFixed(2));
 const tris=names.flatMap(n=>geometry(scene.getObjectByName(n)));
 sheet.push(`<g transform="translate(36 ${94+313*i})"><rect width="1588" height="296" rx="13" fill="#131f32" stroke="#364660"/>
 <text x="25" y="47" font-size="18" fill="#82e4ff">0${i+1}　 /　 ${key}</text><text x="25" y="96" font-weight="bold" font-size="25">${label}</text>
 <text x="25" y="163" font-size="17" fill="#9eafc1">장착점 · X　 Y　 Z</text><text x="25" y="196" font-size="17">${coords.join('　')}</text>`);
 for(const [j,[name,view]] of Object.entries([['정면',views.FRONT],['측면',views.LEFT],['상면',views.TOP]])){
  const {image,width,height,project:pixel}=project(tris,view,420);
  const [x,y]=pixel(coords.map(Number));
  sheet.push(`<g transform="translate(${375+j*406} 0)"><path d="M0 14V280" stroke="#354965"/><text x="25" y="32" font-size="17" fill="#a0bbce">${name}</text><text x="374" y="32" text-anchor="end" font-size="16">${width.toFixed(1)} × ${height.toFixed(1)}</text>
  <image x="82" y="43" width="245" height="245" href="data:image/png;base64,${image}"/><circle cx="${82+x*245/420}" cy="${43+y*245/420}" r="5" fill="#66ffed" stroke="#042026" stroke-width="2"/></g>`);
 }
 sheet.push('</g>');
}
writeFileSync(new URL('02-blueprint/parts.svg',dir),sheet.join('\n')+'</svg>\n');

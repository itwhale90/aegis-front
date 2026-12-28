import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {drawing} from './mech-datum.mjs';
import {drafts,draftFolder,productionFolder} from './draft-paths.mjs';
import {parents,proportions,bodyDefaults} from '../../web/src/mechs/humanoid.mjs';
import {abilities,roster} from '../../core/battle/roster.mjs';

const root=new URL('../../',import.meta.url);
const json=o=>JSON.stringify(o,null,2)+'\n';
export function scaffold(id,name,type,base=drafts,frame='standard',weapon=type==='line'?'rifle':'none'){
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id)||!name?.trim()||!Object.values(abilities).includes(type))throw Error('mech:new -- NN-slug 이름 병종ID [light|standard|heavy] [rifle|none]');
 const template=new URL('production/parts/frames/',root);
 const profiles=JSON.parse(readFileSync(new URL('profiles.json',template)));
 if(!['light','standard','heavy'].includes(frame))throw Error('Expected frame light, standard or heavy');
 if(!['rifle','none'].includes(weapon))throw Error('Expected weapon rifle or none');
 const dir=new URL(id+'/',base);
 if(existsSync(new URL('mechs/'+id+'/',root))||existsSync(dir)||existsSync(draftFolder(id)))throw Error('Existing mech '+id);
 for(const part of ['01-reference','02-blueprint','03-illustration','04-model','05-motion','06-production'])mkdirSync(new URL(part+'/',dir),{recursive:true});
 const write=(path,data)=>writeFileSync(new URL(path,dir),data,{flag:'wx'});
 const {trait,effect,ability}=roster.find(m=>m.id===type);
 const melee=type==='scout'||type==='shield';
 const rifle=weapon==='rifle';
 const donor=new URL(rifle?'mechs/37-flint/':'mechs/05-regulus/',root);
 const rig=rifle?JSON.parse(readFileSync(new URL('mech.json',donor))).rig:
  {weapon:'weapon',hand:'gripL',tip:[0,0,1],length:40,exhaust:['nozzleL','nozzleR']};
 const mech={id,name,nameEn:id.slice(id.indexOf('-')+1).toUpperCase(),role:'미정',version:'DRAFT',model:'04-model/model.glb',viewer:'05-motion/view.mjs',
  battle:{type,ability,trait,effect,attack:rifle?'소총 5연사':melee?'근접 공격':'사격',strike:'attack'},rig,
  images:[['original','기존 원화','01-reference/original.png'],['main','메인','03-illustration/main.png'],['card','카드','03-illustration/card.png'],['face','얼굴','03-illustration/portrait.png'],['plan','중립 설계','02-blueprint/plan.svg'],['final','완성 도면','02-blueprint/final.svg']].map(([id,label,file])=>({id,label,file,frame:'full'})),
  frames:[{id:'full',label:'전신',yaw:35}]};
 write('mech.json',json(mech));
 // Keep the example disconnected from the catalog until a designer approves the rig.
 const example=JSON.parse(readFileSync(new URL('presentation.json',donor)));
 write('presentation.json.example',json({...example,enabled:false}));
 write('06-production/source.json',json({script:'build.py',weapon}));
 // Retain a local source so a promoted draft can be rebuilt in isolation.
 if(rifle)write('06-production/rifle.blend',readFileSync(new URL('flint.blend',productionFolder('37-flint'))));
 write('06-production/README.md',`# ${name} · 제작 원본

Blender 4.5.3과 Node 24에서 저장소 루트의 \`npm run mech:build -- ${id}\`로 초안을 만든다.
기본형은 ${profiles.version} ${frame}이다. 관절은 02-blueprint/body.json, 장갑은 06-production/armor.py, 무장 조형은 06-production/build.py, 무장 설정은 mech.json, 동작은 05-motion/motion.mjs에서 수정한다.
기본 비행 자세는 D다. ${rifle?'플린트의 원본을 복사한 06-production/rifle.blend에서 Rifle_ 부품만 가져온다. sampleRifle이 부유·이동 중 B 자세에서 사격 시 C 양손 파지로 전환하고 B로 복귀한다.':'sampleBody 다음에 applyFlightPose로 하체와 추진구를 맞추고 전용 무장 동작을 적용한다.'} 체형을 바꾸면 05-motion/motion.mjs의 체형도 함께 바꾼다.
정식 등록 이후에는 \`node scripts/verify/verify-production.mjs ${id}\`로 복사본의 \`02-blueprint/skeleton.json\`과 원본을 사용해 \`04-model/model.glb\`와 완성 도면을 재현한다.

## 연출 검수

- [ ] \`presentation.json.example\`의 ${rifle?'소총 5연사':'창'} 설정을 실제 무장 유형과 GLB 클립에 맞춘다. 초안의 공격 이름은 attack이다.
- [ ] 중립과 부유에서 좌우 손, 추진구 위치와 방향, 무기 길이, 발바닥을 확인한다.
- [ ] 부유할 때 두 발은 같은 높이에서 앞뒤로 살짝 엇갈리고, 가속과 제동 후 이 자세로 돌아오는지 확인한다.
- [ ] 공격 접촉과 복귀를 효과를 켜고 끈 상태로 8방향에서 비교한다.
- [ ] 검수한 설정만 \`presentation.json\`으로 옮겨 mech.json의 presentation에 파일명을 연결하고 enabled를 켠다.
`);
 write('06-production/detail.json',json({reference:'final',previous:null,parts:[],notes:{}}));
 write('06-production/부위별 검수.md',readFileSync(new URL('skillsets/aegis-mech-3d/references/inspection.md',root),'utf8'));
 write('02-blueprint/body.json',json({source:profiles.version+' '+frame,frame,ratios:bodyDefaults,anchors:profiles[frame]}));
 // A draft moves up one directory when promoted to mechs/. Keep its source portable.
 write('05-motion/shared.mjs',`const parent=new URL('../../',import.meta.url);
const root=new URL(parent.pathname.endsWith('/production/drafts/')?'../../':'../',parent);
export const shared=file=>import(new URL('web/src/mechs/'+file,root).href);
`);
 write('05-motion/motion.mjs',rifle?`import {shared} from './shared.mjs';
const {rifleClips:clips,sampleRifle}=await shared('sd-rifle.mjs');
export {clips};
export function sample(root,id,t){return sampleRifle(root,'${frame}',id,t)}
`:`import {shared} from './shared.mjs';
const [{clipSet},{sampleBody},{applyFlightPose}]=await Promise.all([
 shared('humanoid.mjs'),shared('standard-rig.mjs'),shared('sd-flight.mjs')
]);
export const clips=clipSet({attack:{label:'공격',duration:1.2,peak:.45}});
export function sample(root,id,t){
 const state=sampleBody(root,id,t,clips[id].peak);
 applyFlightPose(root,'${frame}',id,t);
 // Replace the weapon gesture here. Preserve the grip and use the same peak in battle.
 if(id==='attack')root.getObjectByName('shoulderL').rotation.x-=.28*state.aim;
 root.updateMatrixWorld(true);
 return state;
}
`);
 write('05-motion/view.mjs',`import {shared} from './shared.mjs';
import {clips,sample} from './motion.mjs';
const [{standardRig},{palette},{defaultLines}]=await Promise.all([
 shared('standard-rig.mjs'),shared('velka-palette.mjs'),shared('pixel-ink.mjs')
]);
export {clips,defaultLines};
export const {createView,createFieldRig}=standardRig(clips,sample,palette);
`);
 write('05-motion/field.mjs',"export {createFieldRig} from './view.mjs';\n");
 // Snapshot armor and pivots together to isolate later template revisions.
 write('06-production/armor.py',readFileSync(new URL('build.py',template)));
 write('06-production/build.py',readFileSync(new URL('draft.py',template)));
 write('README.md','# '+name+' · 제작 중\n\n[동일 배율 비교](http://127.0.0.1:4179/mech-lineup.html?draft='+id+') · [부위별 검수](http://127.0.0.1:4179/mech-detail.html?draft='+id+') · [관찰 기록](<06-production/부위별 검수.md>)\n\n체형은 02-blueprint/body.json, 무장·특성은 mech.json, 전용 자세는 05-motion/motion.mjs에서 수정한다. 기본 특성은 병종의 예시다. 확정 전에 전용 판정과 문구를 검수한다.\n');
 prepareBody(dir);
 return dir;
}
export function prepareBody(dir){
 const body=JSON.parse(readFileSync(new URL('02-blueprint/body.json',dir)));
 const joints=proportions(body.anchors,body.ratios);
 writeFileSync(new URL('02-blueprint/skeleton.json',dir),json({parents,joints}));
 const mech=JSON.parse(readFileSync(new URL('mech.json',dir)));
 if(mech.images.some(i=>i.file==='02-blueprint/plan.svg'))writeFileSync(new URL('02-blueprint/plan.svg',dir),drawing(mech,joints));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(scaffold(process.argv[2],process.argv[3],process.argv[4],undefined,process.argv[5],process.argv[6]).href);
}

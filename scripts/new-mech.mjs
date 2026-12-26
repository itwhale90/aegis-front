import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {parents,proportions,bodyDefaults} from '../src/mechs/humanoid.mjs';
import {abilities,roster} from '../src/battle/roster.mjs';

const root=new URL('../',import.meta.url);
const json=o=>JSON.stringify(o,null,2)+'\n';
export function scaffold(id,name,type,base=new URL('tmp/',root)){
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id)||!name?.trim()||!Object.values(abilities).includes(type))throw Error('mech:new -- NN-slug 이름 병종ID');
 const dir=new URL(id+'/',base);
 if(existsSync(new URL('mechs/'+id+'/',root))||existsSync(dir))throw Error('Existing mech '+id);
 for(const part of ['01-reference','02-blueprint','03-illustration','04-model','05-motion','06-production'])mkdirSync(new URL(part+'/',dir),{recursive:true});
 const write=(path,data)=>writeFileSync(new URL(path,dir),data,{flag:'wx'});
 const ref=JSON.parse(readFileSync(new URL('mechs/05-regulus/02-blueprint/final.json',root)));
 const {trait,effect,ability}=roster.find(m=>m.id===type);
 const melee=type==='scout'||type==='shield';
 const rig={weapon:'weapon',hand:'gripL',tip:[0,0,1],length:40,exhaust:['nozzleL','nozzleR']};
 const mech={id,name,nameEn:id.slice(id.indexOf('-')+1).toUpperCase(),role:'미정',version:'DRAFT',model:'04-model/model.glb',viewer:'05-motion/view.mjs',
  battle:{type,ability,trait,effect,attack:melee?'근접 공격':'사격',strike:'attack'},rig,
  images:[['original','기존 원화','01-reference/original.png'],['main','메인','03-illustration/main.png'],['card','카드','03-illustration/card.png'],['face','얼굴','03-illustration/portrait.png'],['final','완성 도면','02-blueprint/final.svg']].map(([id,label,file])=>({id,label,file,frame:'full'})),
  frames:[{id:'full',label:'전신',yaw:35}]};
 write('mech.json',json(mech));
 // Keep the example disconnected from the catalog until a designer approves the rig.
 const example=JSON.parse(readFileSync(new URL('mechs/05-regulus/presentation.json',root)));
 write('presentation.json.example',json({...example,enabled:false}));
 write('06-production/source.json',json({script:'build.py'}));
 write('06-production/README.md',`# ${name} · 제작 원본

Blender 4.5.3과 Node 24에서 저장소 루트의 \`npm run mech:build -- ${id}\`로 초안을 만든다.
입력은 \`02-blueprint/body.json\`, \`mech.json\`, \`06-production/build.py\`, \`05-motion/motion.mjs\`다.
정식 등록 이후에는 \`node scripts/verify-production.mjs ${id}\`로 복사본의 \`02-blueprint/skeleton.json\`과 원본을 사용해 \`04-model/model.glb\`와 완성 도면을 재현한다.

## 연출 검수

- [ ] \`presentation.json.example\`의 창 설정을 실제 무장 유형과 GLB 클립에 맞춘다. 초안의 공격 이름은 attack이다.
- [ ] 중립과 부유에서 좌우 손, 추진구 위치와 방향, 무기 길이, 발바닥을 확인한다.
- [ ] 공격 접촉과 복귀를 효과를 켜고 끈 상태로 8방향에서 비교한다.
- [ ] 검수한 설정만 \`presentation.json\`으로 옮겨 mech.json의 presentation에 파일명을 연결하고 enabled를 켠다.
`);
 write('06-production/detail.json',json({reference:'final',previous:null,parts:[],notes:{}}));
 write('06-production/부위별 검수.md',readFileSync(new URL('skillsets/aegis-mech-3d/references/inspection.md',root),'utf8'));
 write('02-blueprint/body.json',json({source:ref.id+' '+ref.version,ratios:bodyDefaults,anchors:ref.joints}));
 write('05-motion/motion.mjs',`import {clipSet} from '../../../src/mechs/humanoid.mjs';
import {sampleBody} from '../../../src/mechs/standard-rig.mjs';
export const clips=clipSet({attack:{label:'공격',duration:1.2,peak:.45}});
export function sample(root,id,t){
 const state=sampleBody(root,id,t,clips[id].peak);
 // Replace the weapon gesture here. Preserve the grip and use the same peak in battle.
 if(id==='attack')root.getObjectByName('shoulderL').rotation.x-=.28*state.aim;
 root.updateMatrixWorld(true);
 return state;
}
`);
 write('05-motion/view.mjs',`import {standardRig} from '../../../src/mechs/standard-rig.mjs';
import {clips,sample} from './motion.mjs';
export {clips};
export {defaultLines} from '../../../src/mechs/pixel-ink.mjs';
export const {createView,createFieldRig}=standardRig(clips,sample);
`);
 write('05-motion/field.mjs',"export {createFieldRig} from './view.mjs';\n");
 write('06-production/build.py',`from pathlib import Path
import runpy
base = Path(__file__).resolve().parents[1]
runpy.run_path(str(base.parents[1] / "scripts" / "humanoid-blockout.py"), init_globals={"base": base})
`);
 write('README.md','# '+name+' · 제작 중\n\n[부위별 검수](../../mech-detail.html?draft='+id+') · [관찰 기록](<06-production/부위별 검수.md>)\n\n체형은 02-blueprint/body.json, 무장·특성은 mech.json, 전용 자세는 05-motion/motion.mjs에서 수정한다. 기본 특성은 병종의 예시다. 확정 전에 전용 판정과 문구를 검수한다.\n');
 prepareBody(dir);
 return dir;
}
export function prepareBody(dir){
 const body=JSON.parse(readFileSync(new URL('02-blueprint/body.json',dir)));
 const joints=proportions(body.anchors,body.ratios);
 writeFileSync(new URL('02-blueprint/skeleton.json',dir),json({parents,joints}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(scaffold(process.argv[2],process.argv[3],process.argv[4]).href);
}

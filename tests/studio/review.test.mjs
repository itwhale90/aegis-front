import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {review,compareScript} from '../../studio/local/review.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>readFile(new URL('../../'+p,import.meta.url),'utf8');
const scene=(rows,id='06')=>rows.find(s=>s.id===id);
test('자료 대조 · 헤론 쌍날의 도감과 빌드 등록, 레오니스의 탑승 관계를 구분한다',async()=>{
 const data=await review(root);
 const hero=data.mechs.find(m=>m.key==='heronBlades');
 assert.equal(hero.version,'V002');
 assert.equal(hero.web,'roen-rd-02-blades');
 assert.equal(hero.viewer,false);
 assert.ok(hero.files.every(f=>f.found));
 assert.ok(hero.files.some(f=>f.path.endsWith('/rd-02-blades.glb')));
 assert.ok(hero.files.some(f=>f.path.endsWith('/beam-blades.mjs')));
 assert.ok(hero.evidence>0);
 assert.ok(hero.tool.includes('legs=roller2&weapon=blades'));
 const father=data.characters.find(c=>c.id==='CH-002');
 assert.deepEqual(father.rides.map(r=>r.stage),['ST-P01','ST-P02']);
 assert.ok(father.appears.includes('06'));
 assert.deepEqual(data.mechs.find(m=>m.key==='regulus-royal').stages,['ST-P01','ST-P02']);
 assert.deepEqual(data.scenes.map(s=>s.id),Array.from({length:11},(_,i)=>String(i+1).padStart(2,'0')));
 const promise=scene(data.scenes);
 assert.deepEqual(promise.rows.slice(0,7).map(r=>r.key),['06_ask','06_stay','06_teach','06_what','06_hand','06_promise','CG-05C']);
 const cut=promise.images.find(i=>i.key==='CG-05C');
 assert.ok(cut.planned&&cut.actual&&cut.found&&cut.build>0);
 assert.equal(promise.rows[6].seconds,2);
 assert.ok(promise.rows[6].group.includes('dialogue.gd'));
});
test('화자, 대사, 순서, 누락, 미연결과 코드 삽입 컷을 실제 파일에서 별개로 검출한다',async()=>{
 const dir='godot/alpha2/game/story/';
 const script=await read('story/drafts/프롤로그_공국의마지막날_통합대본.md');
 const dialogue=JSON.parse(await read(dir+'dialogue.ko.json'));
 const seq=JSON.parse(await read(dir+'sequence.json'));
 const code=await read(dir+'dialogue.gd');
 const check=(draft=script,gd=code,hosted=false)=>scene(compareScript(draft,dialogue,seq,gd,hosted));
 const ask=check().rows.find(r=>r.key==='06_ask');
 assert.ok(ask.source&&ask.source.line>0);
 const changed=script.replace(ask.source.text,'테스트 원고');
 assert.ok(check(changed).rows[0].changes.includes('본문'));
 assert.equal(check(changed).rows[0].source.text,'테스트 원고');
 const inserted=script.replace('## 07','> 리베르　“추가 원고”\n## 07');
 assert.equal(check(inserted).mapped,false);
 assert.ok(check(inserted).rows[0].changes.includes('연결 필요'));
 assert.ok(!check(script,code.replaceAll('CG-05C','CG-XX')).images.find(i=>i.key==='CG-05C').actual);
 const shots=seq.scenes.after[3];
 shots.lines=['06_stay','06_ask'];shots.image='CG-02';
 dialogue.lines['06_ask']={speaker:'father',text:'미공개 대사'};
 const rows=check().rows;
 const line=rows.find(r=>r.key==='06_ask');
 assert.deepEqual(line.changes,['화자','본문','CG','순서']);
 assert.equal(line.picture,'CG-02');
 assert.ok(rows.find(r=>r.key==='06_teach').changes.includes('순서표 누락'));
 assert.ok(!JSON.stringify(check(script,code,true)).includes('미공개 대사'));
});
test('공개 대조본은 1부 실제 대사와 조건부 미공개 문구, 로컬 산출물 상태를 내보내지 않는다',async()=>{
 const data=await review(root,{hosted:true});
 const json=JSON.stringify(data);
 assert.ok(data.mechs.every(m=>m.built===null));
 assert.ok(!json.includes(root)&&!json.includes('12_crash'));
 assert.ok(!json.includes('손상 차량, 안쪽으로 받았습니다.'));
 for(const s of data.scenes)for(const row of s.rows){
  if(row.text&&row.mode!=='code')assert.equal(row.text,row.source?.text,row.key);
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copyFile,mkdir,mkdtemp,readFile,rm,writeFile,symlink} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createEditor} from '../../studio/local/editor.mjs';

async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'studio-v3-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const editor=createEditor(dir);
 const targets=await editor.list();
 assert.deepEqual(targets.map(t=>t.id),['dialogue','images','stats','stage']);
 for(const file of new Set(targets.map(t=>t.file))){
  const target=join(dir,file);
  await mkdir(dirname(target),{recursive:true});
  await copyFile(new URL('../../'+file,import.meta.url),target);
 }
 const art=join(dir,'art/events/prologue/v02');
 await mkdir(art,{recursive:true});
 for(const name of ['CG-05','CG-05A'])await writeFile(join(art,name+'.png'),'fixture');
 return {dir,editor};
}

test('대본 연구실 · 선택 범위와 임시본 및 게임의 동시 변경을 검사한다',async t=>{
 const {dir,editor}=await fixture(t);
 for(const {file} of editor.writing()){
  await mkdir(dirname(join(dir,file)),{recursive:true});
  await copyFile(new URL('../../'+file,import.meta.url),join(dir,file));
 }
 const initial=await editor.read('revision');
 const data={revision:initial.revision,gameRevision:initial.game.revision,scope:'selected',keys:['06_ask']};
 for(const keys of [[],['08_walk'],['unknown']])await assert.rejects(editor.publish({...data,keys}),/적용할/);
 await assert.rejects(editor.publish({...data,scope:'scene',group:'프롤로그 09'}),/적용할/);
 const draft=await editor.save('revision',initial.revision,{'01_instinct':'첫 출격 테스트','06_ask':'피난차 테스트'});
 await assert.rejects(editor.publish(data),e=>e.status===409);
 data.revision=draft.revision;
 const first=await editor.previewPublish({...data,scope:'scene',group:'프롤로그 01'});
 assert.ok(!first.changes.some(c=>c.key==='01_instinct'));
 const sortie=await editor.previewPublish({...data,scope:'scene',group:'첫 출격 12'});
 assert.ok(sortie.changes.some(c=>c.key==='01_instinct'));
 const applied=await editor.publish(data);
 assert.equal(applied.values['06_ask'],'피난차 테스트');
 await assert.rejects(editor.publish(data),e=>e.status===409);
 assert.equal((await editor.read('revision')).revision,draft.revision);
});

test('Alpha 2 대사 · 원본의 줄바꿈과 서식 유지, 백업 비교와 복구',async t=>{
 const {dir,editor}=await fixture(t);
 const source=await editor.read('dialogue');
 const path=join(dir,source.file),text=await readFile(path,'utf8');
 const key='06_ask',before=source.values[key],after='바깥은 "조용해".\n먼저 가세요.';
 const {changes}=await editor.validate('dialogue',source.revision,{[key]:after});
 assert.equal(changes.length,1);
 assert.equal(changes[0].before,before);
 assert.equal(changes[0].after,after);
 assert.equal(await readFile(path,'utf8'),text);
 const saved=await editor.save('dialogue',source.revision,{[key]:after});
 assert.equal(saved.values[key],after);
 assert.equal(await readFile(path,'utf8'),text.replace(JSON.stringify(before),JSON.stringify(after)));
 const backup=saved.backups[0].id;
 const preview=await editor.previewRestore('dialogue',saved.revision,backup);
 assert.equal(preview.changes[0].after,before);
 assert.equal((await editor.read('dialogue')).values[key],after);
 const restored=await editor.restore('dialogue',saved.revision,backup);
 assert.equal(restored.backups.length,1);
 assert.equal(await readFile(path,'utf8'),text);
 assert.equal(restored.revision,source.revision);
});

test('Alpha 2 이미지 · 승인된 CG만 선택하고 코드 고정 컷은 보존',async t=>{
 const {editor,dir}=await fixture(t);
 const {revision,file,fields,values}=await editor.read('images');
 const field=fields.find(f=>f.key==='after.3');
 assert.ok(field.options.some(o=>o.value==='CG-05'&&o.image==='/art/events/prologue/v02/CG-05.png'));
 assert.ok(!fields.some(f=>f.key==='intro.5'));
 await assert.rejects(editor.save('images',revision,{'after.3':'../../other.png'}),{status:400,key:'after.3'});
 await assert.rejects(editor.save('images',revision,{'after.3':'CG-01'}),{status:400,key:'after.3'});
 const saved=await editor.save('images',revision,{'after.3':'CG-05'});
 assert.equal(JSON.parse(await readFile(join(dir,file),'utf8')).scenes.after[3].image,'CG-05');
 const recovered=await editor.restore('images',saved.revision,saved.backups[0].id);
 assert.deepEqual(recovered.values,values);
});

test('격리된 첫 출격 규칙이 새 원본을 읽어 구조와 전투 기록 복원을 수행',async t=>{
 const {editor,dir}=await fixture(t);
 const initial=await editor.read('stage');
 const stage=await editor.save('stage',initial.revision,{turnLimit:8,'L.x':7});
 await editor.save('stats',stage.revision,{'S.max':6,'K.mobility':4});
 const game='godot/alpha2/campaign/first-sortie.mjs';
 await copyFile(new URL('../../'+game,import.meta.url),join(dir,game));
 const {resolveSortie}=await import(pathToFileURL(join(dir,game)).href);
 let turn=resolveSortie(null,{op:'deploy'});
 assert.equal(turn.state.turnLimit,8);
 assert.equal(turn.state.units.S.hp,6);
 assert.equal(turn.state.units.K.mobility,4);
 assert.equal(turn.state.units.L.x,7);
 for(const phase of ['clear','intercept']){
  assert.equal(turn.state.phase,phase);
  turn=resolveSortie(turn.raw,{op:'move',steps:turn.menu.moves[0].steps});
  assert.deepEqual(resolveSortie(turn.raw,{op:'restore'}).state,turn.state);
 }
 assert.equal(turn.state.phase,'escape');
 assert.equal(turn.state.stats.rescued,true);
});

test('첫 출격 · 능력치와 스테이지의 버전 충돌을 감지하고 대상 필드만 복원',async t=>{
 const {editor,dir}=await fixture(t);
 const original=await editor.read('stats');
 const stats=await editor.save('stats',original.revision,{'S.max':original.values['S.max']+1});
 await assert.rejects(editor.save('stage',original.revision,{turnLimit:7}),
  e=>e.status===409&&e.current.revision===stats.revision);
 const stage=await editor.save('stage',stats.revision,{turnLimit:7,'L.x':7,'e3.facing':'N'});
 assert.equal(stage.mapPreview.allies.find(u=>u.id==='L').x,7);
 assert.equal(stage.mapPreview.enemies.find(u=>u.id==='e3').facing,'N');
 assert.equal(stage.mapPreview.map[0].length,11);
 assert.deepEqual(stage.mapPreview.intercept,{x:6,y:3});
 await assert.rejects(editor.restore('stats',stats.revision,stats.backups[0].id),{status:409});
 const recovered=await editor.restore('stats',stage.revision,stats.backups[0].id);
 assert.deepEqual(recovered.values,original.values);
 const stage2=await editor.read('stage');
 assert.equal(stage2.values.turnLimit,7);
 assert.equal(stage2.values['L.x'],7);
 assert.equal(stage2.values['e3.facing'],'N');
 assert.equal(stage2.backups.length,1);
 const path=join(dir,original.file);
 const external=(await readFile(path,'utf8'))+'\n';
 await writeFile(path,external);
 await assert.rejects(editor.save('stage',stage2.revision,{turnLimit:8}),{status:409});
 assert.equal(await readFile(path,'utf8'),external);
});

test('등록되지 않은 대상과 잘못된 대사, 배치, 능력치 거절',async t=>{
 const {editor}=await fixture(t);
 await assert.rejects(editor.read('../dialogue'),{status:404});
 for(const id of ['stats','stage','dialogue','images']){
  const {revision,values}=await editor.read(id);
  assert.deepEqual((await editor.validate(id,revision,values)).changes,[]);
  await assert.rejects(editor.save(id,undefined,{}),{status:409});
  await assert.rejects(editor.save(id,revision,JSON.parse('{"__proto__":1}')),{status:400});
  await assert.rejects(editor.restore(id,revision,'../backup'),{status:404});
 }
 for(const [id,patch] of [
  ['dialogue',{'06_ask':' '}],['dialogue',{'03_week':'단 한 줄'}],['dialogue',{'07_lock':'1\n2\n3'}],
  ['dialogue',{'06_ask':'긴'.repeat(81)}],['dialogue',{'09_duel':'연출 변경'}],
  ['stats',{'S.max':0}],['stats',{'S.mobility':1}],['stats',{'K.shieldHp':3}],['stats',{'K.max':1.5}],
  ['stage',{turnLimit:'9'}],['stage',{'L.x':6}],['stage',{'L.y':6}],['stage',{'L.x':0}],
  ['stage',{'e2.x':4}],['stage',{'e3.facing':'SW'}],['stage',{'S.x':3}],['stage',{'power':1}]
 ]){
  const {revision}=await editor.read(id);
  await assert.rejects(editor.save(id,revision,patch),{status:400},JSON.stringify(patch));
 }
});

test('중복 저장과 저장소 밖으로 연결된 백업 폴더 거부',async t=>{
 const {dir,editor}=await fixture(t);
 const stage=await editor.read('stage');
 const writes=await Promise.allSettled([7,8].map(turnLimit=>editor.save('stage',stage.revision,{turnLimit})));
 assert.equal(writes.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(writes.find(x=>x.status==='rejected').reason.status,409);
 assert.equal((await editor.read('stage')).backups.length,1);
 await symlink(dirname(dir),join(dir,'test-output/studio-v4/editor/images'),'junction');
 await assert.rejects(editor.read('images'),{status:403});
});

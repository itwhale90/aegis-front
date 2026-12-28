import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,writeFile,readFile,symlink} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createAutomation} from '../../studio/local/automation.mjs';

async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'aegis studio v4 '));
 t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3}));
 execFileSync('git',['init','--quiet'],{cwd:dir,windowsHide:true});
 await writeFile(join(dir,'.gitignore'),'test-output/\n');
 return dir;
}

test('Git 작업 분류, 동적 CG와 정적 참조, 미참조 후보는 원본을 훼손하지 않는다',async t=>{
 const root=await fixture(t),ops=createAutomation(root);
 await mkdir(join(root,'story','atlas'),{recursive:true});
 for(const file of ['사용.png','CG-03B.png','CG-05C.png','후보.glb'])await writeFile(join(root,'story',file),'untouched');
 await writeFile(join(root,'story/atlas/dossier.js'),"const story={image:'03B',other:'CG-05C',file:'../사용.png'};");
 const {git,tasks}=await ops.overview();
 assert.equal(git.error,undefined);
 assert.deepEqual(git.areas.find(row=>row.area==='스토리·아트'),{area:'스토리·아트',count:5});
 assert.ok(tasks.some(task=>task.id==='test:hosted'));
 assert.equal(tasks.find(task=>task.id==='build:alpha2').command,'node godot/alpha2/build-rules.mjs');
 assert.equal(git.changes.find(row=>row.path==='story/사용.png').status,'??');
 const audit=await ops.audit();
 assert.equal(audit.checked,4);
 assert.deepEqual(audit.candidates.map(c=>c.path),['story/후보.glb']);
 assert.equal(await readFile(join(root,'story/후보.glb'),'utf8'),'untouched');
 const handoff=await ops.handoff();
 assert.match(handoff.text,/후보.glb/);
 assert.equal(await readFile(join(root,handoff.path),'utf8'),handoff.text);
});

async function waitForJob(ops,id){
 for(let i=0;i<200;i++){
  const job=await ops.job(id);
  if(job.status!=='running'&&!(await ops.overview()).active)return job;
  await sleep(30);
 }
 assert.fail('작업 종료 대기 시간 초과');
}
test('고정 명령 뒤에 입력을 붙일 수 없고, 실패한 검사 기록과 마지막 로그가 보존된다',async t=>{
 const root=await fixture(t),ops=createAutomation(root);
 for(const id of ['test;exit','test:all','__proto__','../../other','toString',{},null]){
  await assert.rejects(ops.run(id),{status:400});
  await assert.rejects(ops.job(id),{status:400});
 }
 // The fixed build path in this empty fixture holds a stub. No project build runs.
 await mkdir(join(root,'scripts/build'),{recursive:true});
 await writeFile(join(root,'scripts/build/build-vercel.mjs'),
  "console.log('x'.repeat(180000)); console.log(process.argv.slice(2).join(',')); if(!process.argv.includes('--studio'))throw Error('모의 빌드 실패');");
 const first=ops.run('build:web');
 await assert.rejects(ops.run('build:studio'),{status:409});
 const failed=await waitForJob(ops,(await first).id);
 assert.equal(failed.status,'failed');
 assert.match(failed.reason,/모의 빌드 실패/);
 assert.ok(failed.log.length<140000);
 assert.ok(failed.head);
 const success=await waitForJob(ops,(await ops.run('build:studio')).id);
 assert.equal(success.exitCode,0);
 assert.equal(success.status,'success');
 assert.match(success.log,/--studio/);
 const reopened=createAutomation(root);
 const {jobs}=await reopened.overview();
 assert.deepEqual(jobs.map(j=>j.status),['success','failed']);
 assert.ok(!('log' in jobs[0]));
 assert.deepEqual(await reopened.job(failed.id),failed);
 assert.ok((await reopened.handoff()).text.includes(failed.path));
 await writeFile(join(root,success.path),JSON.stringify({...success,status:'running'}));
 assert.equal((await reopened.job(success.id)).status,'interrupted');
});

test('로그 경로의 디렉터리 링크로 다른 디렉터리에 기록하지 않는다',async t=>{
 const root=await fixture(t),ops=createAutomation(root);
 await mkdir(join(root,'other'));
 await symlink(join(root,'other'),join(root,'test-output'),process.platform==='win32'?'junction':'dir');
 await assert.rejects(ops.overview(),{status:409});
 await assert.rejects(ops.run('build:web'),{status:409});
});

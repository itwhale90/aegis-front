// Local-only Studio jobs. HTTP callers select a task, never a program, path or argument.
import {execFile,spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {promisify} from 'node:util';
import {homedir} from 'node:os';
import {lstat,mkdir,readFile,readdir,realpath,rename,writeFile} from 'node:fs/promises';
import {basename,join,resolve} from 'node:path';

const execute=promisify(execFile);
const folder='test-output/studio-v4/jobs';
const logLimit=128*1024;
const newId=()=>Date.now()+'-'+randomUUID();
const jobId=/^\d{13}-[a-f0-9-]{36}$/;
const now=()=>new Date().toISOString();
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const tasks=[
 ['test','전체 단위 검사',['--test','tests/*/*.test.mjs']],
 ['build:alpha2','Godot Alpha 2 규칙 빌드',['godot/alpha2/build-rules.mjs']],
 ['build:web','공개 사이트 빌드',['scripts/build/build-vercel.mjs']],
 ['test:public','공개 사이트 검사',['tests/browser/browser-public.mjs']],
 ['build:studio','공개 사이트와 Studio 통합 빌드',['scripts/build/build-vercel.mjs','--studio']],
 ['test:hosted','통합 빌드 검사',['tests/browser/browser-public.mjs','--studio']],
 ['test:studio','로컬 Studio 화면 검사',['tests/browser/studio-hub.mjs']],
 ['test:studio:v4','자료 대조와 원본 편집 화면 검사',['tests/browser/studio-v4.mjs']],
 ['test:browser','웹 도구와 제작실 검사',['tests/browser/browser-check.mjs']]
].map(([id,label,args])=>({id,label,args,command:'node '+args.join(' ')}));

function git(root,...args){
 return execute('git',['--no-optional-locks','-c','core.quotepath=false',...args],{
  cwd:root,windowsHide:true,encoding:'utf8',timeout:12000,maxBuffer:4*1024*1024
 }).then(r=>r.stdout);
}
function area(path){
 if(/^(mechs|production|tmp|tools\/foundry)\//.test(path))return '메카';
 if(/^(story|art)\//.test(path))return '스토리·아트';
 if(path.startsWith('godot/'))return 'Godot';
 if(/^(web|core|assets)\//.test(path))return '웹 도구·공용 자료';
 if(path.startsWith('studio/'))return 'Studio';
 if(path.startsWith('tests/'))return '검증';
 if(path.endsWith('.md'))return '문서';
 return '도구·기타';
}
function changes(status,stats){
 const counts=new Map();
 for(const row of stats.split('\0').filter(Boolean)){
  const [add,del,...parts]=row.split('\t');
  counts.set(parts.join('\t'),{added:add==='-'?null:Number(add),removed:del==='-'?null:Number(del)});
 }
 return status.split('\0').filter(Boolean).map(line=>{
  const path=line.slice(3);
  return {path,status:line.slice(0,2).trim(),area:area(path),added:null,removed:null,...counts.get(path)};
 });
}
async function gitInfo(root){
 const summary={branch:'',head:'',commits:[],changes:[],latest:[],areas:[],total:0};
 try{
  const [branch,status]=await Promise.all([
   git(root,'branch','--show-current'),
   git(root,'status','--porcelain=v1','--no-renames','--untracked-files=all','-z')
  ]);
  summary.branch=branch.trim()||'분리된 HEAD';
  const head=(await git(root,'rev-parse','--verify','HEAD').catch(()=>'')).trim();
  const diff=['--no-renames','--no-ext-diff','--no-textconv','--numstat','-z'];
  const stats=await git(root,'diff',...diff,...(head?[head]:[]));
  const files=changes(status,stats),counts=new Map();
  for(const file of files)counts.set(file.area,(counts.get(file.area)||0)+1);
  summary.total=files.length;
  summary.changes=files.slice(0,300);
  summary.areas=[...counts].map(([area,count])=>({area,count}));
  if(head){
   const [log,latest,names]=await Promise.all([
    git(root,'log','-6','--format=%h%x00%cI%x00%s',head),
    git(root,'show','--first-parent','--format=',...diff,head),
    git(root,'show','--first-parent','--format=','--no-renames','--name-status','-z',head)
   ]);
   summary.head=head;
   summary.commits=log.trim().split('\n').map(line=>{
    const [hash,date,title]=line.split('\0');
    return {hash,date,title:title.slice(0,200)};
   });
   const rows=[],pairs=names.split('\0');
   for(let i=0;i+1<pairs.length;i+=2)rows.push(pairs[i]+'  '+pairs[i+1]);
   summary.latest=changes(rows.join('\0'),latest).slice(0,300);
  }
 }catch(error){summary.error='Git 조회 실패 · '+error.message.slice(0,300)}
 return summary;
}

// An absent literal is only a review hint. Runtime loaders also compose asset names.
async function auditAssets(root){
 const paths=(await git(root,'ls-files','-z','--cached','--others','--exclude-standard')).split('\0')
  .filter(p=>p&&!/(^|\/)(\.|node_modules\/|dist\/|test-output\/|runtime\/)/.test(p));
 const normalize=s=>s.normalize().toLowerCase();
 const candidates=[],seen=new Set();
 let scanned=0,skipped=0;
 // Limit concurrent reads even when the repository contains thousands of source files.
 for(let i=0;i<paths.length;i+=12){
  await Promise.all(paths.slice(i,i+12).map(async path=>{
   const asset=/\.(png|jpe?g|webp|glb|wav|ogg|svg)$/i.test(path);
   if(!asset&&!/\.(?:m?js|css|html|json|gd|tscn|godot|md|py|ps1|cmd|svg|cfg)$/i.test(path))return;
   const file=join(root,path);
   try{
    const stat=await lstat(file);
    if(!stat.isFile()||await realpath(file)!==file){skipped++;return}
    if(asset)candidates.push({path,bytes:stat.size});
    if(asset&&!path.endsWith('.svg'))return;
    if(stat.size>2*1024*1024){skipped++;return}
    const text=normalize(await readFile(file,'utf8'));
    // Tokenize once to avoid quadratic backtracking on minified modules.
    for(const [ref] of text.matchAll(/[\p{L}\p{N}_.+-]+/gu)){
     if(/\.(png|jpe?g|webp|glb|wav|ogg|svg)$/.test(ref))seen.add(ref);
     if(/^cg-\d{2}[a-z]?$/.test(ref))seen.add(ref+'.png');
    }
    if(path==='story/atlas/dossier.js'){
     for(const [,n] of text.matchAll(/\bimage:\s*['"](\d{2}[a-z]?)['"]/g))seen.add('cg-'+n+'.png');
    }
    scanned++;
   }catch{skipped++}
  }));
 }
 const unused=candidates.filter(({path})=>{
  const name=normalize(basename(path));
  return /^[\p{L}\p{N}_.+-]+$/u.test(name)&&!seen.has(name);
 }).sort((a,b)=>b.bytes-a.bytes||a.path.localeCompare(b.path));
 return {scanned,checked:candidates.length,total:unused.length,
  candidates:unused.slice(0,200).map(item=>({...item,reason:'파일명으로 직접 참조한 코드·문서 없음'})),
  note:'Git 추적 파일과 신규 파일의 파일명을 비교합니다. 동적 경로와 같은 이름의 파일은 수동 확인이 필요합니다. 검사 제외 '+skipped+'건, 용량순 최대 200건 표시. 자동 삭제하지 않습니다.'};
}
async function directory(root){
 let path=root;
 for(const part of folder.split('/')){
  path=join(path,part);
  await mkdir(path).catch(e=>{if(e.code!=='EEXIST')throw e});
  if(!(await lstat(path)).isDirectory()||await realpath(path)!==path)throw fail('검증 경로를 확인하세요.',409);
 }
 return path;
}
function summary({log,...record}){return record}
function handoffText(git,jobs,audit){
 const lines=['# Studio 인계 기록 · '+now(),'','## 기준 버전',git.branch+' · '+(git.head||'커밋 없음'),git.error||'',
  ...git.commits.map(c=>'- '+c.hash+' '+c.date+' '+c.title),'','## 작업 트리 · '+git.total+'건',
  ...git.changes.map(c=>'- ['+c.status+'] '+c.path+' ('+c.area+')')];
 if(git.total>git.changes.length)lines.push('처음 '+git.changes.length+'건만 표시합니다.');
 lines.push('','## 최근 빌드와 검증');
 for(const job of jobs){
  lines.push('- '+job.started+' · '+job.label+' · '+job.status+' · '+job.head+' · 변경 '+job.dirty+'건',
   '  - '+job.command,'  - '+job.path);
  if(job.reason)lines.push('  - '+job.reason);
 }
 if(!jobs.length)lines.push('아직 실행 기록이 없습니다.');
 lines.push('','## 미참조 검토',audit.error||audit.note);
 if(!audit.error)lines.push('후보 '+audit.total+'건',...audit.candidates.map(f=>'- '+f.path+' · '+f.bytes+' B'));
 return lines.join('\n')+'\n';
}
function failure(log,exitCode,signal){
 const lines=log.split('\n');
 const cause=lines.find(l=>/Error:|^not ok |^✖ |^FAIL |^Error \[/.test(l))||lines.filter(l=>l.trim()).at(-1);
 return ('종료 '+(signal||exitCode)+(cause?' · '+cause:'')).slice(0,450);
}

export function createAutomation(root){
 let active=null,pendingAudit;
 const project=realpath(resolve(root));
 async function readJob(id){
  if(typeof id!=='string'||!jobId.test(id))throw fail('올바르지 않은 실행 번호입니다.');
  if(active?.id===id)return {...active};
  const path=join(await directory(await project),id+'.json');
  const stat=await lstat(path).catch(()=>null);
  if(!stat?.isFile()||stat.size>1024*1024)throw fail('실행 기록이 없습니다.',404);
  const job=JSON.parse(await readFile(path,'utf8'));
  if(job.id!==id||!tasks.some(t=>t.id===job.task))throw fail('실행 기록이 손상되었습니다.',409);
  if(job.status==='running')return {...job,status:'interrupted',reason:'이전 서버에서 종료 결과를 남기지 못했습니다.'};
  return job;
 }
 async function overview(){
  const root=await project;
  const dir=await directory(root),state=await gitInfo(root);
  const ids=(await readdir(dir)).filter(p=>p.endsWith('.json')&&jobId.test(p.slice(0,-5)))
   .map(p=>p.slice(0,-5)).sort().reverse().slice(0,16);
  const history=await Promise.all(ids.map(id=>readJob(id).then(summary).catch(()=>null)));
  return {git:state,tasks:tasks.map(({id,label,command})=>({id,label,command})),jobs:history.filter(Boolean),active:active?.id??null};
 }
 async function audit(){
  if(!pendingAudit)pendingAudit=project.then(auditAssets).finally(()=>{pendingAudit=null});
  return pendingAudit;
 }
 async function run(id){
  const task=tasks.find(t=>t.id===id);
  if(!task)throw fail('허용된 작업을 선택하세요.');
  if(active)throw fail('다른 작업이 실행 중입니다.',409);
  const record={id:newId(),task:id,label:task.label,command:task.command,started:now(),ended:null,
   status:'running',exitCode:null,head:'',reason:'',log:''};
  record.path=folder+'/'+record.id+'.json';
  active=record;
  try{
   const root=await project,dir=await directory(root);
   const entry=join(root,id==='test'?'tests':task.args[0]);
   if(await realpath(entry)!==entry)throw fail('작업 경로에 링크를 사용할 수 없습니다.',409);
   const state=await gitInfo(root);
   record.head=state.head||'커밋 없음';
   record.branch=state.branch;
   record.dirty=state.total;
   record.log=record.command+'\n'+record.branch+' · '+record.head+' · 변경 '+state.total+'건\n';
   if(state.error)record.log+=state.error+'\n';
   for(const change of state.changes.slice(0,50))record.log+=change.status+' '+change.path+'\n';
   record.log+='\n';
   const file=join(dir,record.id+'.json');
   await writeFile(file,JSON.stringify(record),{flag:'wx'});
   const env={...process.env};
   if(task.args[0].startsWith('tests/browser/')&&!env.PLAYWRIGHT_PATH){
    const pw=join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
    if((await lstat(pw).catch(()=>null))?.isFile())env.PLAYWRIGHT_PATH=pw;
   }
   const child=spawn(process.execPath,task.args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe']});
   const append=chunk=>{
    record.log+=chunk;
    if(record.log.length>logLimit)record.log=record.log.slice(0,2048)+'\n… 중간 출력 생략 …\n'+record.log.slice(2200-logLimit);
   };
   for(const pipe of [child.stdout,child.stderr])pipe.setEncoding('utf8').on('data',append);
   const timeout=setTimeout(()=>{record.reason='15분 실행 제한 초과';child.kill()},900000);
   child.once('error',e=>{record.reason=e.message.slice(0,450)});
   child.once('close',async(code,signal)=>{
    clearTimeout(timeout);
    const result={...record,ended:now(),exitCode:code,status:code===0&&!record.reason?'success':'failed'};
    if(result.status==='failed'&&!result.reason)result.reason=failure(result.log,code,signal);
    try{
     const temp=file+'.tmp';
     await writeFile(temp,JSON.stringify(result,null,2),{flag:'wx'});
     await rename(temp,file);
    }catch(error){console.error('Studio 작업 기록 저장 실패',error.message)}
    finally{active=null}
   });
   return {...record};
  }catch(error){active=null;throw error}
 }
 async function handoff(){
  const [{git,jobs},report]=await Promise.all([overview(),audit().catch(e=>({error:e.message}))]);
  const text=handoffText(git,jobs,report);
  const path=folder+'/handoff-'+newId()+'.md';
  await writeFile(join(await project,path),text,{flag:'wx'});
  return {path,text};
 }
 return {overview,audit,run,job:readJob,handoff};
}

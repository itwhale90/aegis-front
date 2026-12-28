const status={running:'실행 중',failed:'실패',success:'성공',interrupted:'중단'};
const when=time=>new Date(time).toLocaleString('ko-KR',{hour12:false});
const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
function el(name,value,cls){
 const n=document.createElement(name);n.textContent=value??'';if(cls)n.className=cls;return n;
}
function line(...nodes){const row=el('div','','wb-line');row.append(...nodes);return row}
function button(text,fn){const b=el('button',text);b.onclick=fn;return b}
function list(items,empty){
 const host=el('div','','ops-list');
 if(!items.length)host.append(el('p',empty));
 for(const nodes of items)host.append(line(...nodes));
 return host;
}
function saveFile(name,text){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
export async function mount(main,{api,host,notify}){
 main.innerHTML='<div class="wb-title"><div><small>LOCAL　 /　 OPERATIONS</small><h1>빌드 · 검증</h1></div><button data-refresh>새로고침</button></div>'+
 '<div class="wb-line wb-switch"></div><p class="ops-msg warn" role="status"></p><section class="ops-view"></section>';
 const $=s=>main.querySelector(s),nav=$('.wb-switch'),view=$('.ops-view'),msg=$('.ops-msg');
 const modes={jobs:'작업 실행',git:'Git 변경',audit:'미참조 후보',handoff:'인계 자료'};
 let mode='jobs',info,selected,report,note,timer,gen=0,busy=false,source='changes';
 function cancel(){clearTimeout(timer);gen++}
 host.dispose=host.onLeave=cancel;
 host.onReturn=()=>refresh();
 function fail(e){msg.textContent=e.message}
 async function refresh(){
  if(busy)return;
  cancel();const n=gen;msg.textContent='';
  try{
   const next=await api('overview');if(n!==gen)return;
   info=next;
   if(!selected||!info.jobs.some(j=>j.id===selected))selected=info.active||info.jobs[0]?.id;
   draw();
  }catch(e){fail(e)}
 }
 for(const [key,label] of Object.entries(modes)){
  const b=button(label,()=>{if(busy)return;mode=key;refresh()});
  b.dataset.mode=key;nav.append(b);
 }
 $('[data-refresh]').onclick=()=>{report=null;refresh()};
 function draw(){
  for(const b of nav.children)b.setAttribute('aria-pressed',b.dataset.mode===mode);
  view.replaceChildren();const {git}=info;
  view.append(line(el('strong',git.branch||'프로젝트'),el('code',git.head.slice(0,10)),el('small','작업 폴더 변경 '+git.total+'건')));
  if(git.error)view.append(el('p',git.error,'warn'));
  if(mode==='git'){
   const diff=el('div','','wb-card');
   const tabs=line(...[['changes','작업 폴더'],['latest','최근 커밋']].map(([id,label])=>{
    const b=button(label,()=>{source=id;draw()});b.setAttribute('aria-pressed',source===id);return b;
   }));
   diff.append(tabs);
   if(source==='changes')diff.append(el('p',git.areas.map(a=>a.area+' '+a.count).join('　·　')));
   diff.append(list(git[source].map(f=>[el('code',f.status),el('strong',f.path),el('small',f.area),
    el('code',f.added===null?'—':'+'+f.added+'  −'+f.removed)]),'파일 변경 없음'));
   if(git[source].length>=300)diff.append(el('small','최대 300건을 표시합니다.'));
   view.append(diff,el('h2','최근 커밋'),list(git.commits.map(c=>[el('code',c.hash),el('strong',c.title),el('small',when(c.date))]),'커밋 없음'));
  }else if(mode==='audit'){
   view.append(line(button('참조 검사',()=>perform('audit')),el('small','검토용 후보만 표시합니다. 파일은 삭제하지 않습니다.')));
   if(!report)return;
   view.append(el('h2','미참조 후보 '+report.total+'개'),el('p','자료 '+report.checked+'개 · 참조 파일 '+report.scanned+'개 검사. '+report.note),
    list(report.candidates.map(f=>[el('strong',f.path),el('small',f.reason),el('code',size(f.bytes))]),'후보가 없습니다.'));
  }else if(mode==='handoff'){
   view.append(line(button('인계 자료 만들기',()=>perform('handoff')),el('small','실행 기록과 변경 사항을 Markdown으로 로컬에 저장합니다.')));
   if(!note)return;
   view.append(line(el('code',note.path),button('다운로드',()=>saveFile(note.path.split('/').pop(),note.text))),el('pre',note.text));
  }else jobs();
 }
 async function perform(action,id){
  if(busy)return;
  busy=true;main.inert=true;msg.textContent='';
  try{
   const value=await api(action,{id});
   if(action==='run'){selected=value.id;notify('로컬 작업을 시작했습니다.')}
   else if(action==='audit')report=value;
   else note=value;
  }catch(e){fail(e);return}
  finally{main.inert=false;busy=false}
  if(host.isConnected&&!host.hidden)await refresh();
 }
 function jobs(){
  const select=el('select');select.setAttribute('aria-label','실행할 작업');
  for(const t of info.tasks)select.add(new Option(t.label,t.id));
  select.value=host.dataset.task||info.tasks[0].id;
  const command=el('code'),hint=el('p'),run=button(info.active?'작업 진행 중':'작업 실행',()=>{
   const text=hint.textContent;
   if(confirm(select.selectedOptions[0].textContent+' 작업을 실행할까요?\n\n'+text+'\n'+command.textContent))perform('run',select.value);
  });
  run.disabled=!!info.active;run.className='primary';run.dataset.run='';
  select.onchange=()=>{
   const id=select.value;host.dataset.task=id;
   command.textContent=info.tasks.find(t=>t.id===id).command;
   hint.textContent=id==='build:alpha2'?'Alpha 2의 roster.mjs와 로컬 전투 규칙을 갱신합니다. 필요한 도구를 내려받을 수 있습니다.':
    id.startsWith('build:')?'dist 폴더를 다시 만들고 기체 색인과 생성 데이터를 갱신합니다. 원격 배포는 실행하지 않습니다.':
    id==='test:public'?'먼저 공개 사이트 빌드를 실행하세요. 현재 dist를 검사합니다.':
    id==='test:hosted'?'먼저 공개 사이트와 Studio 통합 빌드를 실행하세요. 현재 dist를 검사합니다.':
    id==='test'?'현재 작업 폴더에서 단위 검사를 실행합니다.':'Playwright 전용 Chromium을 사용합니다. 로컬 서버가 필요합니다.';
  };
  select.onchange();
  const head=el('div','','wb-card');head.append(line(select,run),hint,command);view.append(head);
  const columns=el('div','','ops-columns'),history=el('div','','ops-history'),log=el('section','','wb-card ops-log');
  history.append(el('h2','실행 기록'));
  columns.append(history,log);view.append(columns);
  if(!info.jobs.length){log.textContent='첫 작업을 실행하면 이곳에 결과와 로그가 표시됩니다.';return}
  for(const j of info.jobs){
   const b=button('',()=>{selected=j.id;cancel();draw()});
   b.append(el('strong',j.label),el('small',status[j.status]+' · '+when(j.started),j.status));
   b.setAttribute('aria-pressed',j.id===selected);history.append(b);
  }
  const n=gen;
  async function poll(){
   try{
    const job=await api('job',{id:selected});
    if(n!==gen||!host.isConnected||host.hidden)return;
    if(info.active&&job.id===info.active&&job.status!=='running')return refresh();
    const pre=log.querySelector('pre')||el('pre');
    const bottom=pre.scrollHeight-pre.scrollTop-pre.clientHeight<32,top=pre.scrollTop;
    const title=line(el('h2',job.label),el('strong',status[job.status],job.status),
     button('로그 저장',()=>saveFile(job.id+'.txt',job.log)));
    log.replaceChildren(title,el('p',(job.branch||'')+' · '+job.head.slice(0,10)+' · '+when(job.started)+(job.ended?' → '+when(job.ended)+' · 종료 코드 '+(job.exitCode??'—'):'')),
     el('code',job.command),el('small',job.path));
    if(job.reason)log.append(el('p',job.reason,'warn'));
    pre.textContent=job.log;log.append(pre);pre.scrollTop=bottom?pre.scrollHeight:top;
    if(info.active){
     timer=setTimeout(job.id===info.active?poll:refresh,job.id===info.active?1200:4000);
    }
   }catch(e){if(n===gen)fail(e)}
  }
  poll();
 }
 await refresh();
}

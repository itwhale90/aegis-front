import {icon} from './icons.mjs';
import {createLibrary} from './library.mjs';
import {targetsFor} from './targets.mjs';
import {workspaces,mountWorkspace,projectSummary} from './workbench.mjs';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const groups={
 home:['대시보드','home'],favorites:['즐겨찾기','star'],recent:['최근 작업','history'],
 games:['게임 실행','play'],mecha:['메카','cube'],characters:['캐릭터','person'],world:['세계관','world'],
 story:['시나리오','story'],combat:['전투 시스템','hit'],maps:['전장 · 맵','grid'],
 tools:['제작 도구','units'],docs:['기획문서','doc'],library:['전체 자료','folder']
};
for(const tool of workspaces)groups[tool.category]=[tool.name,tool.icon];
const storage='aegis-studio:v1';
let state={};
try{state=JSON.parse(localStorage.getItem(storage))||{}}catch{}
for(const k of ['tabs','recent','stars'])state[k]=Array.isArray(state[k])?[...new Set(state[k].filter(x=>typeof x==='string'))]:[];
const save=()=>{try{localStorage.setItem(storage,JSON.stringify(state))}catch{notify('저장 공간을 확인하세요.')}};
let timer;
function notify(text){
 clearTimeout(timer);$('#notice').textContent=text;$('#notice').hidden=false;
 timer=setTimeout(()=>$('#notice').hidden=true,2800);
}
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
$('nav').innerHTML=Object.entries(groups).map(([id,[name,key]])=>
 ({games:'<small>작업 영역</small>',tools:'<small>자료 관리</small>',review:'<small>제작 관리</small>'}[id]||'')+'<a href="#'+id+'">'+icon(key)+name+'</a>').join('');
const body=document.body;
const narrow=matchMedia('(max-width:820px), (max-height:500px) and (max-width:1100px)');
$('#menu').onclick=()=>body.classList.toggle(narrow.matches?'drawer':'compact');
narrow.onchange=()=>body.classList.remove('drawer','compact');
$('#shade').onclick=()=>body.classList.remove('drawer');
$('#help').onclick=()=>$('#guide').showModal();
$('#guide button').onclick=()=>$('#guide').close();
const scenes=[['04','두 기사의 작별'],['01','격납고의 부자'],['02','레오니스 조종석'],['08','불타는 하일렌']];
let slide=0;
function step(by){
 slide=(slide+by+scenes.length)%scenes.length;
 $('#scene').src='/art/events/prologue/CG-'+scenes[slide][0]+'.png';
 $('#scene').alt=scenes[slide][1];$('#slide').textContent='0'+(slide+1);
}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
let pages=[],docs=[],issues=[],library,hosted,entries=new Map(),current='',section='home',filter='all',query='';
const panes=new Map();
const page=id=>pages.find(p=>p.id===id);
const toKey=p=>p.type==='doc'?'/'+p.source:p.url||'file:'+p.source;
const filename=path=>{
 const parts=path.split('/');
 if(parts.at(-1)==='README.md')return (parts.at(-2)||'프로젝트').replaceAll('_',' ')+' 목차';
 return parts.at(-1).replace(/\.md$/,'').replaceAll('_',' ');
};
let targets=targetsFor([],[]);
const info=k=>entries.get(k)||targets.match(k)||{name:filename(k),source:k,health:'missing'};
const bad=p=>['missing','conflict','invalid'].includes(p.health);
const archived=p=>p.kind==='page'&&['legacy','archived'].includes(p.status);
const unlisted=p=>p.kind==='page'&&!p.registered&&!archived(p);
const label=p=>bad(p)?'연결 확인 필요':p.kind==='workspace'?'제작 관리':p.kind==='studio'?'현재 화면':p.kind==='template'?'빌드 템플릿':p.type==='doc'?'문서':
 p.registered?({draft:'제작 중',review:'검토',legacy:'이전',archived:'보관'}[p.status]||groups[p.category]?.[0]||'도구'):
 ['archived','legacy'].includes(p.status)?'보관 · 미등록':'미등록';
const star=k=>'<button class="star" data-star="'+esc(k)+'" aria-label="즐겨찾기 전환" aria-pressed="'+state.stars.includes(k)+'">'+icon('star')+'</button>';
const dest=k=>'#open/'+encodeURIComponent(k);
function entry(k){
 const p=info(k),disabled=p.kind==='template'||p.kind==='studio';
 const external=p.display==='external'&&!bad(p);
 const tag=disabled?'div':'a';
 const href=disabled?'':external?' href="'+esc(p.url)+'" target="_blank" rel="noopener" data-visit="'+esc(k)+'"':' href="'+dest(k)+'"';
 return '<div class="item"><'+tag+href+'>'+icon(groups[p.category]?.[1]||'doc')+'<span><strong>'+esc(p.name)+'</strong><small>'+esc(p.source||p.url)+'</small></span><em class="'+(bad(p)?'warn':'')+'">'+esc(label(p))+'</em>'+(external?icon('out'):'')+'</'+tag+'>'+(disabled?'':star(k))+'</div>';
}
const rows=(keys,empty='조건에 맞는 자료가 없습니다.')=>keys.length?keys.map(entry).join(''):'<p class="empty">'+empty+'</p>';
function visit(k){state.recent=[k,...state.recent.filter(x=>x!==k)].slice(0,30);save()}
function home(){
 projectSummary($('#production'),hosted);
 const links=[['foundry','/mechs/05-regulus/03-illustration/main.png'],['gallery','/mechs/09-fenrir/03-illustration/main.png'],['map-editor','/studio/terrain.svg'],['atlas','/art/characters/portraits/01-hero.png']];
 $('#quick').innerHTML=links.map(([id,img])=>{
  const p=page(id);return p?'<a href="'+dest(p.url)+'"><img alt="" src="'+img+'"><b>'+esc(p.name)+'</b>'+icon('next')+'</a>':'';
 }).join('');
 $('#sceneLinks').innerHTML='<a href="'+dest(page('prologue')?.url)+'">'+icon('book')+' 프롤로그 열기</a><a href="#games">Alpha 2 '+icon('next')+'</a>';
 $('#recentList').innerHTML=rows(state.recent.slice(0,4),'열어 본 도구와 문서가 여기에 표시됩니다.');
 $('#saved').innerHTML=state.stars.length?'<h2>즐겨찾기</h2>'+rows(state.stars.slice(0,5)):'';
 const registered=pages.filter(p=>p.registered);
 $('#stats').innerHTML=[['등록 화면',registered.length,'registered'],['문서',docs.length,'docs'],['미등록',pages.filter(unlisted).length,'new'],['확인 필요',issues.length||pages.filter(bad).length,'issues']].map(([n,v,f])=>'<a href="#library/'+f+'">'+n+'<b>'+v+'</b></a>').join('');
 $('#inventory').textContent='HTML 파일 '+new Set(pages.filter(p=>p.health!=='missing').map(p=>p.source)).size+'개 · 내장 화면 '+registered.filter(p=>p.display==='embedded').length+'개 · 보관 '+pages.filter(archived).length+'개';
 connect();
}
const modes={all:'전체',registered:'등록 화면',pages:'웹페이지',docs:'문서',new:'미등록',archive:'보관',template:'템플릿',issues:'확인 필요'};
function results(){
 const match={
  registered:p=>p.registered,pages:p=>p.kind==='page',docs:p=>p.type==='doc',new:unlisted,
  archive:archived,template:p=>p.kind==='template',issues:bad,all:()=>true
 };
 let keys;
 if(section==='favorites')keys=state.stars;
 else if(section==='recent')keys=state.recent;
 else if(section==='docs')keys=docs.map(d=>'/'+d).sort((a,b)=>Number(b.startsWith('/기획문서/'))-Number(a.startsWith('/기획문서/'))||a.localeCompare(b,'ko'));
 else if(section==='library')keys=[...entries.keys()].filter(k=>match[filter](info(k)));
 else keys=pages.filter(p=>p.registered&&!archived(p)&&(section==='tools'||p.category===section)).map(toKey);
 if(section==='tools')keys.unshift(...workspaces.map(toKey));
 if(section==='story')keys.push(...docs.filter(p=>p.includes('통합대본')).map(p=>'/'+p));
 if(section==='world')keys.push(...pages.filter(p=>['cast','prologue','portraits'].includes(p.id)).map(toKey));
 keys=[...new Set(keys)].filter(k=>[info(k).name,k,info(k).source,...info(k).tags||[]].join(' ').toLowerCase().includes(query.toLowerCase()));
 const warnings=section==='library'&&filter==='issues'?issues.filter(i=>i.toLowerCase().includes(query.toLowerCase())):[];
 $('#count').textContent=section==='games'?'':(warnings.length||keys.length)+'개';
 $('#results').innerHTML=warnings.map(i=>'<p class="warn">'+esc(i)+'</p>').join('')+(warnings.length&&!keys.length?'':rows(keys,section==='favorites'?'목록의 별을 눌러 자주 쓰는 자료를 고정하세요.':undefined));
}
const alphaWeb='https://aegis-front-alpha.vercel.app/';
async function connect(){
 if(hosted===undefined)return;
 const host=$('#versions');
 if(hosted){
  $('#connections').textContent='웹 전장 · Godot Alpha 2 · Alpha ›';
  if(host)host.innerHTML='<div><b>Godot Alpha 2</b><p>웹 테스트 버전</p><a id="alpha2" class="gold" target="_blank" rel="noopener" href="https://aegis-front-alpha2.vercel.app/">웹 실행 ↗</a></div>'+
   '<div><b>Godot Alpha</b><p>이전 버전</p><a id="alpha" target="_blank" rel="noopener" href="'+alphaWeb+'">웹 실행 ↗</a></div>';
  return;
 }
 const ready=async name=>fetch('/studio/'+name+'.json',{cache:'no-store'}).then(r=>r.json()).then(x=>x.ready).catch(()=>false);
 const [second,first]=await Promise.all([ready('alpha2'),ready('alpha')]);
 $('#connections').innerHTML=[['Alpha 2',second],['Alpha',first]].map(([name,on])=>'<span class="'+(on?'ready':'offline')+'">'+name+' '+(on?'연결됨':'오프라인')+'</span>').join('');
 if(!host?.isConnected)return;
 host.innerHTML='<div><b>Godot Alpha 2</b><p>PC · Run-Alpha2.cmd</p>'+(second?'<a class="gold" target="_blank" rel="noopener" href="http://127.0.0.1:4392/">웹 실행 ↗</a>':'<span>웹 연결 안 됨 · 4392</span> <button id="how">실행 안내</button>')+'</div>'+
 '<div><b>Godot Alpha</b><p>PC · Run-Game.cmd</p><a id="alpha" target="_blank" rel="noopener" href="'+(first?'http://127.0.0.1:4390/':alphaWeb)+'">'+(first?'로컬 웹':'알파 플레이 · 배포본')+' ↗</a></div>';
 host.querySelector('#how')?.addEventListener('click',()=>$('#guide').showModal());
}
window.addEventListener('focus',()=>{if(!hosted&&(section==='games'||section==='home'))connect()});
function listing(){
 const all=section==='library';
 $('#listing').innerHTML='<div class="heading"><h1>'+groups[section][0]+' <small id="count"></small></h1><button class="reload">'+icon('refresh')+'다시 확인</button></div>'+
 (section==='games'?'<section id="versions">연결 확인 중…</section>':'')+
 (all?'<div id="modes">'+Object.entries(modes).map(([k,v])=>'<a href="#library/'+k+'" aria-current="'+(filter===k)+'">'+v+'</a>').join('')+'</div>':'')+
 '<input type="search" id="search" placeholder="이 목록에서 제목, 경로, 태그 검색" aria-label="목록 검색">'+
 (all?'<p class="hint">↗ 화면은 독립 실행합니다. HTML 파일 하나에 여러 진입점이 있을 수 있습니다. 미등록에서 보관본과 빌드 템플릿은 제외합니다.</p>':'')+
 (section==='games'?'<p class="hint">웹 전장은 전투 입력과 저장을 분리하기 위해 새 창에서 실행합니다.</p>':'')+
 (section==='tools'||section==='mecha'||section==='maps'?'<p class="hint">↗ 표시는 자체 렌더링이나 전투 입력을 사용하는 화면으로 새 창에서 실행합니다.</p>':'')+'<div id="results"></div>';
 $('#search').hidden=section==='games';
 $('#search').value=query;$('#search').oninput=e=>{query=e.target.value;results()};
 results();if(section==='games')connect();
}

$('#tabs').addEventListener('wheel',e=>{
 const bar=e.currentTarget;
 if(!e.ctrlKey&&!e.deltaX&&bar.scrollWidth>bar.clientWidth){
  e.preventDefault();
  bar.scrollLeft+=e.deltaY*(e.deltaMode===1?20:1);
 }
},{passive:false});
function tabs(){
 $('#tabs').innerHTML='<a href="#home" class="'+(!current?'selected':'')+'">'+icon('home')+'홈</a>'+state.tabs.map(k=>
 '<div class="'+(current===k?'selected':'')+'"><a href="'+dest(k)+'" title="'+esc(info(k).name)+'"><span>'+esc(info(k).name)+'</span><small></small></a><button data-close="'+esc(k)+'" aria-label="탭 닫기" title="'+esc(info(k).name)+' 닫기">'+icon('close')+'</button></div>').join('');
 state.tabs.forEach(indicate);
 if(!current)$('#tabs').scrollLeft=0;
 else $('#tabs .selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function indicate(k,index=state.tabs.indexOf(k)){
 const tab=$('#tabs').children[index+1]?.querySelector('small');
 if(!tab)return;
 const frame=panes.get(k)?.querySelector('iframe');
 const paused=frame?.dataset.paused==='true';
 tab.textContent=paused?'Ⅱ':'';
 tab.title=paused?'미리보기 일시 정지':'';
 if(k===current&&$('#activity')){
  $('#activity').textContent=!frame?'':paused?'일시 정지':frame.dataset.paused==='false'?'자동 정지 지원':'';
 }
}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.data?.type!=='studio:visibility-ack'||typeof e.data.active!=='boolean')return;
 for(const [k,panel] of panes){
  const frame=panel.querySelector('iframe');
  if(!frame||frame.contentWindow!==e.source)continue;
  if(e.data.active!==(!document.hidden&&!panel.hidden))return;
  frame.dataset.paused=String(!e.data.active);
  indicate(k);return;
 }
});
function actions(){
 const p=info(current);
 $('#actions').innerHTML='<strong>'+esc(p.name)+'</strong>'+star(current)+'<small id="activity"></small>'+
 '<button id="copy" title="Studio 주소 복사">'+icon('copy')+'<span>주소 복사</span></button>'+
 '<button id="wide" title="넓게 보기 전환">'+icon('wide')+'<span>'+(body.classList.contains('wide')?'원래 크기':'넓게 보기')+'</span></button>'+
 (bad(p)||['template','studio'].includes(p.kind)?'':'<a target="_blank" rel="noopener" title="새 창" href="'+esc(p.kind==='workspace'?dest(current):current)+'">'+icon('out')+'<span>새 창</span></a>');
 indicate(current);
 $('#wide').onclick=()=>{body.classList.toggle('wide');actions()};
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);notify('작업 주소를 복사했습니다.')}catch{notify('브라우저 주소창에서 복사하세요.')}};
}
function visible(frame){
 const active=!document.hidden&&!frame.parentElement.hidden;
 if(active&&frame.dataset.paused==='true')delete frame.dataset.paused;
 frame.contentWindow?.postMessage({type:'studio:visibility',active},location.origin);
}
// Preserve the originating tool and its unsaved state when following another
// tool, a gallery detail, or a prologue shot. Keep ordinary in-page controls.
function follow(event){
 if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
 const a=event.target.closest('a[href]');
 if(!a||a.hasAttribute('download')||a.origin!==location.origin)return;
 const win=a.ownerDocument.defaultView;
 const k=a.pathname+a.search+a.hash;
 if(a.pathname===win.location.pathname&&a.search===win.location.search&&!/^#prologue\/\d+$/.test(a.hash)&&!entries.has(k))return;
 const p=info(k);
 if(p.kind==='studio'){event.preventDefault();navigate('#home');return}
 if(!p.registered&&p.type!=='doc')return;
 event.preventDefault();
 openPage(p);
}
function shortcut(e){
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
  e.preventDefault();e.stopPropagation();library?.search();
 }else if(e.key==='Escape'){body.classList.remove('drawer','wide');if(current)actions()}
}
window.addEventListener('keydown',shortcut,true);
$('#finder').onclick=()=>library?.search();
document.addEventListener('visibilitychange',()=>document.querySelectorAll('#panes iframe').forEach(visible));
function mount(k,hash){
 const p=info(k),panel=document.createElement('div');
 panel.className='pane';$('#panes').append(panel);panes.set(k,panel);
 if(bad(p)||['studio','template'].includes(p.kind)||p.display==='external'){
  const reason=p.health==='conflict'?'주소가 중복되었습니다':bad(p)?'화면을 찾지 못했습니다':p.display==='external'&&p.kind==='page'?'새 창에서 여는 화면입니다':'Studio 안에서 실행할 수 없는 자료입니다';
  panel.innerHTML='<div class="failure"><h2>'+reason+'</h2><p>'+esc(k)+'</p><button class="reload">목록 갱신 후 재시도</button></div>';
 }else if(p.kind==='workspace')mountWorkspace(panel,p.category,{hosted,open:key=>navigate(dest(key)),notify});
 else if(p.type==='doc')library.mount(panel,p.source,hash);
 else{
  const frame=document.createElement('iframe');
  frame.title=p.name;frame.src=p.url;frame.allow='fullscreen';
  // Artwork can finish loading seconds after the first clickable links.
  // Bind as soon as the same-origin document replaces the initial blank one.
  function bind(){
   if(!frame.isConnected)return;
   try{
    const doc=frame.contentDocument;
    if(!doc)return;
    if(doc.URL==='about:blank'){requestAnimationFrame(bind);return}
    doc.defaultView.addEventListener('keydown',shortcut,true);
    doc.addEventListener('click',follow);
   }catch{/* Foreign documents remain isolated. */}
  }
  frame.onload=()=>{
   if(frame.contentDocument&&frame.contentDocument.contentType!=='text/html'){
    panel.innerHTML='<div class="failure"><h2>화면을 불러오지 못했습니다</h2><p>'+esc(k)+'</p><button class="reload">목록 갱신 후 재시도</button></div>';
    return;
   }
   bind();delete frame.dataset.paused;visible(frame);
  };
  panel.append(frame);bind();
 }
}
function route(){
 $('#notice').hidden=true;
 const raw=location.hash.slice(1);
 let hash='';
 current='';query='';body.classList.remove('drawer','wide');
 if(raw.startsWith('open/')){
  try{[current,hash='']=raw.slice(5).split('#').map(decodeURIComponent)}catch{current=''}
 }
 if(workspaces.some(p=>p.category===raw))current='@'+raw;
 if(current){
  section=info(current).category||'library';
  if(!state.tabs.includes(current))state.tabs.push(current);
  const previous=panes.get(current);
  if(previous?.querySelector('.failure')&&!bad(info(current))){
   previous.remove();panes.delete(current);
  }
  if(!panes.has(current))mount(current,hash);
  else if(info(current).kind==='workspace')panes.get(current).onReturn?.();
  else if(hash)library.jump(panes.get(current),hash);
  visit(current);actions();
 }else{
  const [name,mode]=raw.split('/');
  section=Object.hasOwn(groups,name)?name:'home';
  filter=Object.hasOwn(modes,mode)?mode:'all';
  $('#home').hidden=section!=='home';$('#listing').hidden=section==='home';
  if(section==='home')home();else listing();
  $('#browse').scrollTop=0;
 }
 for(const [k,panel] of panes){
  if(!panel.hidden&&k!==current)panel.onLeave?.();
  panel.hidden=k!==current;
  const frame=panel.querySelector('iframe');if(frame)visible(frame);
 }
 $('#browse').hidden=!!current;$('#work').hidden=!current;
 for(const a of document.querySelectorAll('#rail nav a'))a.setAttribute('aria-current',a.hash==='#'+section?'page':'false');
 document.title=(current?info(current).name:groups[section][0])+' · AEGIS FRONT STUDIO';
 state.active=location.hash||'#home';save();tabs();
}
function navigate(hash){if(location.hash===hash)route();else location.hash=hash}
function openPage(p){
 if(p.kind==='studio'){navigate('#home');return}
 if(p.kind==='template'){notify('목록에서만 확인할 수 있습니다.');return}
 if(p.display==='external'&&!bad(p)){visit(p.url);window.open(p.url,'_blank','noopener');return}
 navigate(dest(toKey(p)));
}
function close(k){
 const panel=panes.get(k);
 if(panel?.dataset.dirty&&!confirm('저장하지 않은 변경을 버리고 편집 탭을 닫을까요?'))return;
 panel?.dispose?.();
 const idx=state.tabs.indexOf(k);
 state.tabs.splice(idx,1);panes.get(k)?.remove();panes.delete(k);save();
 if(current===k)navigate(state.tabs.length?dest(state.tabs[Math.max(0,idx-1)]):'#home');
 else tabs();
}
window.addEventListener('beforeunload',event=>{
 if([...panes.values()].some(p=>p.dataset.dirty)){
  event.preventDefault();event.returnValue=true;
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a');if(!b)return;
 if(b.closest('nav')||b.matches('.brand'))body.classList.remove('drawer');
 const {star:key,close:k,visit:v}=b.dataset;
 if(key){
  state.stars=state.stars.includes(key)?state.stars.filter(s=>s!==key):[key,...state.stars];save();
  if(current)actions();else if(section==='home')home();else results();
 }else if(k)close(k);
 else if(v)visit(v);
 else if(b.matches('.reload'))refresh();
});
async function refresh(first=false){
 try{
  const r=await fetch('/studio/pages.json',{cache:'no-store'});
  if(!r.ok)throw Error();
  const data=await r.json();
  if(!Array.isArray(data.pages))throw Error('구형 Studio 서버입니다. 기존 서버를 종료하고 Run-Studio.cmd를 다시 실행하세요.');
  const gallery=await fetch('/assets/special-mechs/gallery.json').then(r=>r.json()).catch(()=>({}));
  ({pages,docs,issues}=data);
  hosted=data.hosted===true;
  body.classList.toggle('hosted',hosted);
  $('.local').textContent=hosted?'공개 테스트':'LOCAL';
  $('#localGuide').hidden=hosted;
  $('#webGuide').hidden=!hosted;
  targets=targetsFor(pages,gallery.entries||[]);
  entries=new Map(pages.map(p=>[toKey(p),p]));
  for(const p of workspaces)entries.set(p.url,p);
  for(const path of docs)entries.set('/'+path,{name:filename(path),source:path,category:'docs',type:'doc'});
  library?.destroy();
  const searchable=new Map(pages.map(p=>[p.url,p]));
  for(const p of workspaces)searchable.set(p.url,p);
  for(const [key,p] of targets.targets)searchable.set(key,p);
  for(const [key,p] of targets.targets)if(entries.has(key))entries.set(key,p);
  library=createLibrary({hosted,docs,pages:[...searchable.values()],resolve:targets.match,openPage,openDoc:(path,h)=>navigate(dest('/'+path)+(h||'')),openAsset:url=>window.open(url,'_blank','noopener')});
  for(const [k,panel] of panes)if(panel.querySelector('.failure,.lib-retry')){
   panel.remove();panes.delete(k);
  }
  if(first&&!location.hash&&state.active?.startsWith('#'))history.replaceState(null,'',state.active);
  route();
  if(!first&&current&&$('.pane:not([hidden]) .failure'))notify('아직 연결할 수 없습니다. 원본 경로를 확인하세요.');
  else if(!first)notify('목록을 갱신했습니다.');
 }catch(error){
  console.error(error);
  if(!library)$('#browse').innerHTML='<div class="failure">목록을 읽지 못했습니다. '+esc(error.message||'잠시 후 다시 시도하세요.')+' <button onclick="location.reload()">다시 시도</button></div>';
  else notify('목록 갱신 실패 · 기존 목록을 유지합니다.');
 }
}
window.addEventListener('hashchange',()=>{if(library)route()});
refresh(true);

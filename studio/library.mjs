import {readGuide} from './reader.mjs';

function el(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text)n.textContent=text;
 return n;
}
const titleOf=path=>path.split('/').pop().replace(/\.md$/i,'').replaceAll('_',' ');
const fold=s=>s.normalize().toLowerCase();
const archive=path=>/(^|\/)(?:archive|tmp|legacy|(?:99_)?과거기획)(\/|$)/i.test(path);
const urlOf=path=>'/'+path.split('/').map(encodeURIComponent).join('/');

function treeFor(paths,active,open){
 const tree=new Map();
 for(const path of paths){
  let branch=tree;
  for(const name of path.split('/').slice(0,-1)){
   if(!branch.has(name))branch.set(name,new Map());
   branch=branch.get(name);
  }
  branch.set(path,null);
 }
 function draw(branch,parent,folder){
  const rows=[...branch].sort(([a],[b])=>a.localeCompare(b,'ko'));
  for(const [key,node] of rows){
   if(node){
    const details=el('details'),name=folder+key+'/';
    details.open=active.startsWith(name);
    details.append(el('summary','',key.replaceAll('_',' ')));
    draw(node,details,name);
    parent.append(details);
   }else{
    const link=el('button','',titleOf(key));
    link.title=key;
    if(key===active)link.setAttribute('aria-current','page');
    link.onclick=()=>open(key);
    parent.append(link);
   }
  }
 }
 const treeBox=el('div','lib-tree');
 draw(tree,treeBox,'');
 return treeBox;
}

// Keep navigation inside the reader. Duplicate document headings in other tabs must not be targeted.
function jump(container,hash){
 const body=container.querySelector('.lib-body');
 if(!body||!hash)return;
 if(!body.clientHeight){
  requestAnimationFrame(()=>{if(body.clientHeight)jump(container,hash)});
  return;
 }
 let name;
 try{name=decodeURIComponent(hash.replace(/^#/,''))}catch{return}
 const line=name.match(/^L(\d+)$/);
 const target=line?[...body.querySelectorAll('[data-line]')].findLast(n=>Number(n.dataset.line)<=Number(line[1]))
  :[...body.querySelectorAll('[data-anchor]')].find(n=>n.dataset.anchor===name);
 if(!target)return;
 body.scrollTop+=target.getBoundingClientRect().top-body.getBoundingClientRect().top-
  (parseFloat(getComputedStyle(body).scrollPaddingTop)||0)-22;
 target.animate([{background:'#415580'},{background:'transparent'}],{duration:1200});
}

export function createLibrary({docs,pages,resolve,openPage,openDoc,openAsset,hosted=false}){
 const paths=new Set(docs);
 function markLocalLinks(body){
  for(const a of body.querySelectorAll('a')){
   let path;
   try{path=a.hasAttribute('href')?decodeURIComponent(a.pathname.slice(1)):a.title}catch{continue}
   if(a.hasAttribute('href')&&a.origin!==location.origin){
    if(!['localhost','127.0.0.1','[::1]'].includes(a.hostname))continue;
   }else if(!/\.(?:md|cmd|bat|ps1|py|blend|gd|tscn|sh)$/i.test(path)||paths.has(path))continue;
   a.removeAttribute('href');
   a.setAttribute('aria-disabled','true');
   a.append(el('small','',' (로컬 전용)'));
  }
 }
 const cache=new Map(),abort=new AbortController();
 function read(path){
  if(!paths.has(path))return Promise.reject(new Error('Unknown path'));
  if(!cache.has(path)){
   cache.set(path,fetch(urlOf(path),{signal:abort.signal}).then(async r=>{
    if(!r.ok)throw Error(r.status);
    const text=await r.text();
    return {text,url:r.url};
   }).catch(err=>{cache.delete(path);throw err}));
  }
  return cache.get(path);
 }
 function navigate(event,path,container){
  if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  const a=event.target.closest('a[href]');
  if(!a||a.origin!==location.origin)return;
  let next;
  try{next=decodeURIComponent(a.pathname.slice(1))}catch{return}
  if(next.endsWith('/')&&paths.has(next+'README.md')&&!pages.some(p=>p.url===a.pathname))next+='README.md';
  if(paths.has(next)){
   event.preventDefault();
   if(path===next&&a.hash)jump(container,a.hash);
   else openDoc(next,a.hash);
   return;
  }
  if(/\.(png|jpg|jpeg|webp|svg|gif)$/i.test(next)){
   event.preventDefault();openAsset(a.pathname);return;
  }
  const page=pages.find(p=>p.url===a.pathname+a.search+a.hash)||resolve(a.pathname+a.search+a.hash)
   ||pages.find(p=>p.source===next&&p.url&&!a.search&&!a.hash&&!/[?#]/.test(p.url));
  if(page){event.preventDefault();openPage(page)}
 }
 async function mount(container,path,hash=''){
  const root=el('div','lib-reader');
  const body=el('article','lib-body','문서 여는 중…');
  body.tabIndex=0;
  const tree=treeFor(docs,path,openDoc);
  const toc=el('div','lib-toc');
  const side=el('div','lib-side');
  side.append(el('strong','','문서 목록'),tree);
  toc.append(el('strong','','이 문서의 목차'));
  const tools=el('div','lib-controls');
  for(const [key,label] of [['tree','문서 목록'],['toc','이 문서의 목차']]){
   const b=el('button','',label);
   b.onclick=()=>{root.dataset.panel=root.dataset.panel===key?'':key};
   tools.append(b);
  }
  root.append(tools,side,body,toc);
  container.replaceChildren(root);
  root.onclick=e=>{if(!tools.contains(e.target)&&!e.target.closest('summary'))root.dataset.panel=''};
  const saveKey='aegis-studio:v1:reader:'+path;
  try{
   const doc=await read(path);
   if(root.parentNode!==container)return;
   readGuide(body,doc.text,doc.url);
   if(hosted)markLocalLinks(body);
   body.onclick=e=>navigate(e,path,container);
   for(const heading of body.querySelectorAll('[data-anchor]')){
    const link=el('button','',heading.textContent);
    link.title=link.textContent;
    link.style.paddingLeft=(Math.min(3,Number(heading.tagName[1])-1)*10+8)+'px';
    link.onclick=()=>jump(container,'#'+heading.dataset.anchor);
    toc.append(link);
   }
   if(toc.childElementCount===1)toc.append(el('p','','제목이 없습니다.'));
   const selected=tree.querySelector('[aria-current]');
   // Restoring hidden tabs requires waiting for a nonzero layout.
   const observer=new ResizeObserver(()=>{
    if(!body.clientHeight)return;
    observer.disconnect();
    if(selected)tree.scrollTop+=selected.getBoundingClientRect().top-tree.getBoundingClientRect().top-80;
    if(hash)jump(container,hash);
    else try{body.scrollTop=Number(sessionStorage.getItem(saveKey))||0}catch{}
    body.onscroll=()=>{if(body.clientHeight)try{sessionStorage.setItem(saveKey,String(body.scrollTop))}catch{}};
   });
   observer.observe(body);
  }catch{
   const retry=el('button','lib-retry','다시 시도');
   retry.onclick=()=>mount(container,path,hash);
   body.replaceChildren('문서를 열 수 없습니다. 목록을 갱신하거나 경로를 확인하세요.',el('pre','',path),retry);
  }
 }

 const dialog=el('dialog','lib-search');
 dialog.setAttribute('aria-label','전체 검색');
 dialog.innerHTML='<section><div class="lib-input"><input type="search" id="lib-query" aria-label="전체 검색" placeholder="도구, 문서 제목 또는 본문 검색" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="lib-options"><button aria-label="검색 닫기">Esc</button></div><div class="lib-filters"><span aria-live="polite"></span><label><input type="checkbox"> 보관본 포함</label></div><div role="listbox" id="lib-options" aria-label="검색 결과"></div><small>↑ ↓ 이동　　 Enter 열기　　 Esc 닫기</small></section>';
 document.body.append(dialog);
 const input=dialog.querySelector('#lib-query'),list=dialog.querySelector('#lib-options');
 const include=dialog.querySelector('input[type=checkbox]'),status=dialog.querySelector('span');
 const entries=[];
 const categories={games:'게임',mecha:'메카',characters:'인물',world:'세계관',story:'시나리오',combat:'전투',maps:'전장',library:'자료'};
 for(const page of pages){
  if(['template','studio'].includes(page.kind)||!page.url)continue;
  const label=categories[page.category]||'웹';
  entries.push({title:page.name,path:page.source||page.url,label,tags:[label,page.category,...(page.tags||[]),page.url].join(' '),archived:['legacy','archived'].includes(page.status)||archive(page.source),open:()=>openPage(page)});
 }
 const files=docs.map(path=>({title:titleOf(path),path,label:'문서',tags:'',archived:archive(path),open:hash=>openDoc(path,hash)}));
 entries.push(...files);
 let selected=0,busy=false,queue=[],renderFrame=0;
 function schedule(){
  if(!dialog.open||renderFrame)return;
  renderFrame=requestAnimationFrame(()=>{renderFrame=0;render()});
 }
 async function index(){
  if(busy||!input.value.trim())return;
  busy=true;
  queue=files.filter(e=>e.body===undefined&&!e.failed&&(!e.archived||include.checked));
  if(!queue.length){busy=false;return}
  async function worker(){
   while(dialog.open&&queue.length&&!abort.signal.aborted){
    const f=queue.shift();
    try{
     const {text}=await read(f.path);
     f.body=text.normalize();
     f.lower=fold(f.body);
     f.heading=text.match(/^#\s+(.+)$/m)?.[1];
    }catch{f.failed=true}
    if(queue.length%40===0)schedule();
   }
  }
  await Promise.all(Array.from({length:4},worker));
  busy=false;schedule();
  if(dialog.open&&files.some(f=>f.body===undefined&&!f.failed&&(!f.archived||include.checked)))index();
 }
 function choose(i){
  const rows=list.children;
  if(!rows.length)return;
  rows[selected]?.setAttribute('aria-selected','false');
  selected=(i+rows.length)%rows.length;
  const row=rows[selected];
  row.setAttribute('aria-selected','true');
  input.setAttribute('aria-activedescendant',row.id);
  row.scrollIntoView({block:'nearest'});
 }
 function render(){
  const query=fold(input.value.trim()),matches=[];
  for(const entry of entries){
   if(entry.archived&&!include.checked)continue;
   const {title,path,tags,heading,lower}=entry;
   const score=fold(title).includes(query)||heading&&fold(heading).includes(query)?0:
    fold(tags+' '+path).includes(query)?1:lower?.includes(query)?2:-1;
   if(score>=0)matches.push({entry,score});
  }
  matches.sort((a,b)=>a.score-b.score);
  status.textContent=(matches.length?matches.length+'개 결과':busy?'검색 중':'검색 결과가 없습니다')+(busy?' · 본문 색인 중':files.some(f=>f.failed)?' · 일부 문서 누락':'');
  const nodes=document.createDocumentFragment();
  for(const {entry,score} of matches){
   const b=el('button','lib-result');
   b.id='lib-option-'+nodes.childElementCount;
   b.tabIndex=-1;
   b.setAttribute('role','option');
   b.setAttribute('aria-selected','false');
   const text=el('span');
   text.append(el('strong','',entry.heading||entry.title),el('small','',entry.path));
   let hash='';
   if(score===2){
    const at=entry.lower.indexOf(query);
    hash='#L'+entry.lower.slice(0,at).split('\n').length;
    const fragment=el('span','lib-fragment');
    fragment.append((at>30?'…':'')+entry.body.slice(Math.max(0,at-30),at),el('mark','',entry.body.slice(at,at+query.length)),entry.body.slice(at+query.length,at+query.length+55));
    text.append(fragment);
   }
   b.append(el('span','lib-badge',entry.archived?'보관':entry.label),text);
   b.onclick=()=>{dialog.close();entry.open(hash)};
   nodes.append(b);
  }
  list.replaceChildren(nodes);
  input.removeAttribute('aria-activedescendant');
  if(matches.length)choose(Math.min(selected,matches.length-1));
 }
 function search(){
  if(!dialog.open){
   input.value='';selected=0;
   dialog.showModal();render();
  }
  input.focus();input.select();
 }
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 input.oninput=()=>{selected=0;index();render()};
 include.onchange=()=>{selected=0;index();render();input.focus()};
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();list.children[selected]?.click()}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();choose(selected+(e.key==='ArrowDown'?1:-1))}
  else if(e.key==='Escape'){e.preventDefault();dialog.close()}
 };
 return {mount,jump,search,destroy(){abort.abort();cancelAnimationFrame(renderFrame);dialog.remove()}};
}

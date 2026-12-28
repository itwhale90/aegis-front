function tag(name,text,cls){
 const el=document.createElement(name);if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
function addOption(select,value,label){select.add(new Option(label,value))}
function fieldInput(field,value){
 const input=tag(field.type==='text'?'textarea':field.type==='select'?'select':'input');
 input.dataset.key=field.key;input.setAttribute('aria-label',field.group+' '+field.label);
 if(field.type==='number'){
  input.type='number';input.min=field.min;input.max=field.max;input.step=1;
 }else if(field.type==='select'){
  for(const o of field.options)addOption(input,o.value,o.label);
 }else{input.rows=2;input.maxLength=field.max}
 input.value=value;
 return input;
}
function mapFor(panel,{map,allies,enemies,stretcher,exits},values){
 const board=tag('div',null,'wb-map');
 board.style.setProperty('--cols',map[0].length);
 const units=[...allies,...enemies].map(u=>({...u,x:values[u.id+'.x']??u.x,y:values[u.id+'.y']??u.y}));
 for(const [y,row] of map.entries())for(const [x,tile] of [...row].entries()){
  const at=p=>p.x===x&&p.y===y,here=units.filter(at);
  const cell=tag('span',here.map(u=>u.id).join('·')||(at(stretcher)?'✚':exits.some(at)?'◇':''));
  cell.title=x+', '+y;
  cell.dataset.tile=tile;
  if(here.length)cell.className=here.length>1?'clash':here[0].id.startsWith('e')?'enemy':'ally';
  board.append(cell);
 }
 panel.replaceChildren(tag('strong','첫 출격 · 배치 미리보기'),board,tag('small','파랑 아군　빨강 적군　◇ 집결선　✚ 들것'));
}

export async function mount(main,{api,host,saved,notify}){
 const writing=host.dataset.mode==='script';
 const catalog=await api(writing?'writing':'list');
 const writer=writing?await import('./writing.mjs'):null;
 main.innerHTML='<div class="wb-title"><div><small>ALPHA 2　 /　 CONTENT</small><h1>원본 편집</h1></div><a href="#review">자료 대조 열기 ›</a></div>'+
 '<div class="wb-line wb-switch"></div><section class="wb-card"><div class="wb-line"><strong class="ed-name"></strong><code></code></div><p class="ed-hint"></p>'+
 '<div class="wb-line"><select aria-label="백업 목록"></select><button data-restore>복원 검토</button></div></section>'+
 '<div class="wb-line ed-actions"><select aria-label="항목 분류"></select><input type="search" placeholder="ID, 화자, 내용 찾기" aria-label="편집 항목 검색"><small></small><button data-reset>되돌리기</button><button data-check class="primary">변경 검토</button></div>'+
 '<div class="ed-msg" role="status"></div><div class="ed-body"><div class="ed-fields"></div><div class="ed-preview wb-card" hidden></div></div>';
 const $=s=>main.querySelector(s),switcher=$('.wb-switch'),search=$('[type=search]'),group=$('.ed-actions select'),
  reset=$('[data-reset]'),check=$('[data-check]'),restore=$('[data-restore]'),backup=$('.wb-card select'),
  message=$('.ed-msg'),panel=$('.ed-fields'),preview=$('.ed-preview');
 if(writing){
  $('.wb-title small').textContent='STORY　 /　 비교와 편집';
  $('h1').textContent='대본 연구실';
  check.textContent='저장 전 검토';
 }
 let doc,rows,patch={},busy=false,tools;
 function sync(){
  const count=Object.keys(patch).length;
  if(count)host.dataset.dirty='true';else delete host.dataset.dirty;
  $('.ed-actions small').textContent=count?'변경 '+count+'개':'변경 없음';
  reset.disabled=check.disabled=!count||busy;
  restore.disabled=backup.disabled=!!count||!backup.value||busy;
  for(const b of switcher.children){b.disabled=busy;b.setAttribute('aria-pressed',b.dataset.id===doc?.id)}
  panel.inert=busy;
  tools?.sync?.(busy,!!count);
 }
 function diff(list){
  const div=tag('div',null,'wb-diff');
  for(const c of list){
   const row=tag('section');
   row.append(tag('strong',c.group+'  ·  '+c.label),tag('del',String(c.before)||'대사 없음'),tag('ins',String(c.after)||'추가 대사 비활성화'));
   div.append(row);
  }
  return div;
 }
 function error(e){
  message.replaceChildren(tag('p',e.message,'warn'));
  if(e.current){
   const previous=f=>doc.game&&e.current.id==='dialogue'?doc.original[f.key]?.text:doc.values[f.key];
   const others=doc.fields.filter(f=>previous(f)!==e.current.values[f.key])
    .map(f=>({...f,before:previous(f),after:e.current.values[f.key]}));
   const reload=tag('button','편집 취소 후 최신 원본 불러오기');
   reload.onclick=()=>load(doc.id);
   message.append(tag('strong','디스크에서 바뀐 항목'),diff(others),reload);
  }
  if(e.key&&rows.has(e.key)){
   group.value='';search.value='';filter();rows.get(e.key).input.focus();
  }
  message.scrollIntoView({block:'center'});
 }
 function filter(){
  const q=search.value.trim().toLowerCase();let count=0;
  for(const {field:f,row,input} of rows.values()){
   row.hidden=!!((group.value&&f.group!==group.value)||tools?.exclude(f.key)||![f.key,f.label,f.group,input.value,row.textContent].join(' ').toLowerCase().includes(q));
   if(!row.hidden)count++;
  }
  for(const list of panel.children)list.hidden=![...list.querySelectorAll('.ed-row')].some(r=>!r.hidden);
  panel.classList.toggle('is-empty',!count);
  tools?.sync?.();
 }
 function draw(next){
  doc=next;patch={};rows=new Map();panel.replaceChildren();message.replaceChildren();
  if(writing){
   check.textContent=doc.game?'임시 저장':'저장 전 검토';
   restore.textContent=doc.game?'임시본 복원 검토':'복원 검토';
   backup.setAttribute('aria-label',doc.game?'임시본 백업':'백업 목록');
  }
  $('.ed-name').textContent=doc.name+' · '+doc.fields.length+'개';
  $('code').textContent=doc.file;$('.ed-hint').textContent=doc.hint;
  backup.replaceChildren();
  if(!doc.backups.length)addOption(backup,'','저장한 백업 없음');
  for(const b of doc.backups)addOption(backup,b.id,'저장 전 · '+new Date(b.at).toLocaleString('ko-KR'));
  search.value='';group.replaceChildren();addOption(group,'','전체 항목');
  const groups=new Map();
  const renderMap=()=>{if(doc.mapPreview)mapFor(preview,doc.mapPreview,{...doc.values,...patch})};
  preview.hidden=!doc.mapPreview;renderMap();
  const fields=doc.id==='revision'?writer.withSilentCuts(doc):doc.fields;
  for(const field of fields){
   const {key,label,type}=field;
   if(!groups.has(field.group)){
    const block=tag('section',null,'wb-card');block.append(tag('h2',field.group));
    panel.append(block);groups.set(field.group,block);addOption(group,field.group,field.group);
   }
   const row=tag(doc.game?'div':'label',null,'ed-row'),title=tag('span',label),input=fieldInput(field,doc.values[key]);
   if(type==='silent'){input.value='';input.disabled=true}
   if(type==='number')title.append(tag('small',field.min+' – '+field.max));
   row.append(title,input);
   const img=doc.id==='images'?tag('img'):null;
   if(img){img.loading='lazy';img.alt=label;row.append(img)}
   const showImage=()=>{if(img)img.src=field.options.find(o=>o.value===input.value).image};
   showImage();
   input.oninput=()=>{
    const value=type==='number'?(input.value===''?null:input.valueAsNumber):input.value;
    if(value===doc.values[key])delete patch[key];else patch[key]=value;
    row.classList.toggle('changed',Object.hasOwn(patch,key));
    message.replaceChildren();showImage();renderMap();sync();
   };
   groups.get(field.group).append(row);rows.set(key,{field,row,input});
  }
  tools?.remove();
  tools=writer?.decorate(main,doc,rows,filter,{apply:(target,title)=>compare(!!target.backup,target,title),play});
  sync();filter();
 }
 async function load(id){
  if(busy||host.dataset.dirty&&!confirm('저장하지 않은 변경을 버리고 원본을 불러올까요?'))return;
  busy=true;sync();
  try{
   const next=await api('read',{id});
   if(id==='revision')next.scenes=(await api('review')).scenes;
   draw(next);host.scrollTop=0;
  }
  catch(e){error(e)}
  finally{busy=false;sync()}
 }
 async function play(scene){
  if(busy)return;
  busy=true;sync();
  message.textContent='Alpha 2 테스트를 준비하고 있습니다…';
  try{
   const result=await api('playScene',{scene});
   message.textContent=result.message;notify(result.message);
  }catch(e){error(e)}
  finally{busy=false;sync()}
 }
 async function compare(undo,target,title){
  if(busy)return;
  if(target&&host.dataset.dirty)return;
  busy=true;sync();message.replaceChildren();
  const data=target?(undo?{id:'dialogue',revision:doc.game.revision,backup:target.backup}:
    {...target,revision:doc.revision,gameRevision:doc.game.revision}):
    {id:doc.id,revision:doc.revision,...(undo?{backup:backup.value}:{values:patch})};
  try{
   const {changes}=await api(undo?'previewRestore':target?'previewPublish':'validate',data);
   if(!changes.length){notify('현재 원본과 같습니다.');return}
   if(!host.isConnected||host.hidden)return;
   const dialog=tag('dialog',null,'wb-dialog');
   const action=target?(undo?'게임 복원':'게임 적용'):undo?'백업 복원':doc.game?'임시 저장':writing?'작업본 저장':'원본 저장';
   const cancel=tag('button','취소'),apply=tag('button',action,'primary');
   const controls=tag('div',null,'wb-line');controls.append(cancel,apply);
   dialog.append(tag('h2',(title||doc.name)+' · '+changes.length+'개 '+action),
    tag('p',target?'게임 대사 직전 상태 1개만 보관합니다. Alpha 2를 다시 실행하면 반영됩니다.'+
      (changes.some(c=>c.key==='01_realm')?' 로엔 병합 거부 자막 활성화 시 멸망 자막은 대피소 장면 뒤에 나옵니다.':''):
      doc.game?'개선안만 저장하며 현재 게임 대사는 유지됩니다.':'검증을 통과했습니다. 현재 원본은 자동으로 백업됩니다.'),
    tag('code',target?doc.game.file:doc.file),diff(changes),controls);
   main.append(dialog);
   const confirmed=await new Promise(resolve=>{
    cancel.onclick=()=>dialog.close();apply.onclick=()=>dialog.close('apply');
    dialog.onclose=()=>resolve(dialog.returnValue==='apply');
    host.onLeave=()=>dialog.close();dialog.showModal();
   });
   dialog.remove();host.onLeave=null;
   if(!confirmed)return;
   const section=group.value,q=search.value;
   const filters=Array.from(main.querySelectorAll('.writer-bar select'),s=>s.value);
   const result=await api(undo?'restore':target?'publish':'save',data);
   const next=target?await api('read',{id:'revision'}):result;
   next.scenes=doc.scenes;
   draw(next);
   if(writing){
    group.value=section;search.value=q;
    main.querySelectorAll('.writer-bar select').forEach((s,i)=>s.value=filters[i]);
    const basis=$('.writer-bar select');
    if(basis)basis.dispatchEvent(new Event('change'));else filter();
   }
   saved();host.scrollTop=0;
   notify(action+' 완료 · '+changes.length+'개 변경 · 이전 버전 자동 백업');
  }catch(e){error(e)}
  finally{busy=false;sync()}
 }
 for(const spec of catalog){
  const b=tag('button',spec.name);b.dataset.id=spec.id;b.onclick=()=>load(spec.id);switcher.append(b);
 }
 search.oninput=group.onchange=filter;
 reset.onclick=()=>load(doc.id);
 check.onclick=()=>compare(false);restore.onclick=()=>compare(true);
 await load(catalog[0].id);
}

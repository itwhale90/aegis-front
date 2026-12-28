function el(tag,text,cls){
 const node=document.createElement(tag);
 node.textContent=text??'';
 if(cls)node.className=cls;
 return node;
}
function select(label,options){
 const box=el('select');
 box.setAttribute('aria-label',label);
 for(const [value,name] of options)box.add(new Option(name,value));
 return box;
}
function issues(text,prev){
 const flags=[];
 if(text.split('\n').some(line=>[...line].length>32))flags.push('긴 줄');
 if(/에 있어서|에 대하여|을 통하여|되어진|것이 틀림없|하는 바이다/.test(text))flags.push('번역투 후보');
 if(prev&&text===prev)flags.push('연속 반복');
 if(/([!?])\1{2,}/.test(text))flags.push('강조 부호');
 return flags;
}
export function withSilentCuts(doc){
 const fields=new Map(doc.fields.map(f=>[f.key,f]));
 const list=[];
 for(const key of Object.keys(doc.original)){
  if(fields.has(key)){list.push(fields.get(key));fields.delete(key)}
  else if(doc.notes[key]&&['08_walk','09_duel','11_shoes','13_record'].includes(key)){
   const n=key.slice(0,2);
   list.push({key,label:key,group:(Number(n)>11?'첫 출격 ':'프롤로그 ')+n,type:'silent'});
  }
 }
 const loss=list.findIndex(f=>f.key==='11_loss');
 if(doc.before&&loss>=0&&list.some(f=>f.key==='11_shoes')){
  const [title]=list.splice(loss,1);
  list.splice(list.findIndex(f=>f.key==='11_shoes')+1,0,title);
 }
 return [...list,...fields.values()];
}
export function decorate(main,doc,rows,filter,actions){
 const bar=el('div','','wb-line writer-bar');
 main.querySelector('.ed-actions').before(bar);
 const group=main.querySelector('.ed-actions select');
 if(doc.id==='voices'){
  group.setAttribute('aria-label','인물 선택');
  group.options[0].textContent='전체 인물';
  bar.append(el('strong',group.options.length-1+'개 언어 설계서'),el('small','집필용 제안 · 캐릭터 설정 원문은 유지됩니다.'));
  for(const {input} of rows.values())input.rows=3;
  return {exclude:()=>false,remove:()=>bar.remove()};
 }
 group.setAttribute('aria-label','장면 선택');
 const source=new Map(doc.scenes.flatMap(s=>s.rows.filter(r=>r.source).map(r=>[r.key,r.source])));
 const base=el('strong','수정 전　→　수정 후');
 const cast=select('화자',[['','전체 화자'],...Object.entries(doc.voices).map(([id,v])=>[id,v.name]),['off','자막']]);
 const mode=select('검토 필터',[['all','전체 대사'],['changed','수정된 대사'],['flag','검토 후보'],['note','연출 메모']]);
 const count=el('small');
 const download=el('button','대본 내려받기 ↓');
 bar.append(base,cast,mode,count,download);
 download.onclick=()=>{
  const md=['# 로엔 공국의 마지막 날 · 수정 후','전투 중 무전은 조건별 대사입니다. 모든 대사가 연속으로 재생되지는 않습니다.'];
  let last;
  for(const {field,input} of rows.values()){
   if(last!==field.group){last=field.group;md.push('## '+last)}
   const name=doc.voices[doc.original[field.key]?.speaker]?.name||'자막';
   if(field.type!=='silent')md.push('**'+name+'**　'+input.value.replaceAll('\n','  \n'));
   if(doc.notes[field.key])md.push('> '+doc.notes[field.key]);
  }
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([md.join('\n\n')],{type:'text/markdown;charset=utf-8'}));
  a.download='프롤로그_개선대본.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
 };
 const gamePanel=el('section','','writer-game');
 bar.after(gamePanel);
 const actionsRow=el('div','','wb-line'),status=el('small'),toggle=el('button','표시된 대사 선택');
 const selected=el('button','선택 적용'),scene=el('button','장면 적용'),all=el('button','전체 적용');
 const play=el('button','▶ 게임 테스트'),restore=el('button','게임 복원 검토');
 const backups=select('게임 백업',doc.game.backups.map(b=>[b.id,new Date(b.at).toLocaleString('ko-KR')+' · '+b.id.slice(10,13)]));
 if(!backups.length)backups.add(new Option('게임 백업 없음',''));
 const history=el('div','','wb-line'),original=el('button','게임을 수정 전으로');
 history.append(el('small','직전 상태 1개'),backups,restore,original);
 const scope=el('strong','Alpha 2');
 actionsRow.append(scope,toggle,selected,scene,all,play);
 gamePanel.append(actionsRow,status,history);
 const cards=[];
 function checked(){return cards.filter(c=>c.pick.checked).map(c=>c.key)}
 function visible(){return cards.filter(c=>!c.row.hidden&&!c.pick.disabled)}
 function sceneId(){return group.value.match(/(\d\d)$/)?.[1]}
 let locked=false,dirty=false;
 function sync(isBusy=locked,hasChanges=dirty){
  locked=isBusy;dirty=hasChanges;
  const keys=checked(),show=visible(),n=cards.filter(c=>c.game?.text!==c.input.value).length;
  const size=cards.filter(c=>c.field.group===group.value&&c.game?.text!==c.input.value).length;
  toggle.disabled=locked||!show.length;
  toggle.textContent=show.length&&show.every(c=>c.pick.checked)?'표시 선택 해제':'표시된 대사 선택';
  selected.textContent='선택 적용 ('+keys.length+')';
  selected.disabled=locked||dirty||!keys.length;
  scene.disabled=locked||dirty||!size;
  scene.textContent=group.value?group.value+' 적용 ('+size+')':'장면 적용';
  all.textContent='전체 적용 ('+n+')';
  all.disabled=locked||dirty||!n;
  play.disabled=locked||!sceneId()&&!!group.value;
  play.textContent='▶ '+(sceneId()||'01')+' 게임 테스트';
  restore.disabled=backups.disabled=locked||dirty||!backups.value;
  original.disabled=locked||dirty||!doc.before||cards.every(c=>c.game?.text===(doc.before[c.key]??''));
  status.textContent=dirty?'먼저 임시 저장하세요. 테스트는 현재 게임 대사로 실행됩니다.':
   '게임과 다른 대사 '+n+'개 · '+(group.value?'장면 적용은 해당 장면의 모든 화자를 포함합니다.':'아래에서 장면을 고르면 해당 장면부터 테스트할 수 있습니다.')+
   (keys.length?' 선택한 '+keys.length+'개 중 숨겨진 대사 '+cards.filter(c=>c.pick.checked&&c.row.hidden).length+'개.':'');
 }
 toggle.onclick=()=>{
  const list=visible(),on=!list.every(c=>c.pick.checked);
  for(const c of list)c.pick.checked=on;
  sync();
 };
 selected.onclick=()=>actions.apply({scope:'selected',keys:checked()},'선택 대사');
 scene.onclick=()=>actions.apply({scope:'scene',group:group.value},group.value+' 전체 화자');
 all.onclick=()=>actions.apply({scope:'all'},'프롤로그 · 첫 출격 · 요약 전체');
 restore.onclick=()=>actions.apply({backup:backups.value},'게임 대사 전체 백업');
 original.onclick=()=>actions.apply({scope:'before'},'수정 전 원본 전체로 되돌리기');
 play.onclick=()=>actions.play(sceneId()||'01');
 for(const [key,{row,input,field}] of rows){
  const game=doc.original[key],voice=doc.voices[game?.speaker],src=source.get(key);
  if(field.type==='silent'){
   row.replaceChildren(el('strong','무음 연출 · '+key),el('div',doc.notes[key],'writer-note'));
   continue;
  }
  const name=voice?.name||doc.speakers[game?.speaker]?.name||'자막';
  field.label=name+' · '+key;
  input.setAttribute('aria-label',field.label+' 개선안');
  const title=el('strong',field.label),left=el('div'),right=el('div');
  const label=el('small'),before=el('div','','writer-before'),audit=el('small');
  left.append(label,before);
  right.append(el('small','수정 후'),input);
  row.classList.add('writer-pair');
  const pick=el('input');
  pick.type='checkbox';pick.value=key;pick.setAttribute('aria-label',key+' 게임 적용 선택');
  pick.onchange=()=>sync();
  title.prepend(pick);
  row.replaceChildren(title,left,right,audit);
  if(doc.notes[key])row.append(el('div','연출　'+doc.notes[key],'writer-note'));
  if(voice){
   const guide=el('details');
   guide.append(el('summary',name+' 화법 보기'));
   for(const [k,l] of Object.entries({tone:'말투',address:'호칭',emotion:'감정',avoid:'주의',example:'예시'}))
    guide.append(el('p',l+'　'+voice[k]));
   row.append(guide);
  }
  cards.push({key,row,input,game,src,label,before,audit,pick,field});
 }
 function refresh(){
  let previous,changed=0,flags=0;
  for(const c of cards){
   const {key,game,src,row,input}=c;
   const old=doc.before[key];
   c.label.textContent=old==null?'수정 전 · 없음':key==='11_loss'?'수정 전 · 대피소 도착 이전':'수정 전';
   c.before.textContent=old??'—';
   const notes=issues(input.value,previous);
   previous=input.value;
   if(!game)notes.push('ID 확인');
   if(src&&game&&src.who!==doc.speakers[game.speaker]?.name)notes.push('원고와 화자 표기 차이');
   row.dataset.diff=String(old!==input.value);
   row.dataset.flag=String(!!notes.length);
   changed+=Number(old!==input.value);flags+=Number(!!notes.length);
   c.pick.disabled=!game||game.text===input.value;
   if(c.pick.disabled)c.pick.checked=false;
   c.audit.textContent=[c.pick.disabled?'게임과 동일':'게임 미반영',old!==input.value?'수정':'유지',input.value.length+'자',...notes].join(' · ');
  }
  count.textContent='전체 '+cards.length+' · 수정 '+changed+' · 검토 '+flags;
 }
 cast.onchange=mode.onchange=filter;
 for(const {input} of cards)input.addEventListener('input',refresh);
 refresh();
 return {sync,remove:()=>{bar.remove();gamePanel.remove()},exclude(key){
  const row=rows.get(key).row;
  return cast.value&&doc.original[key]?.speaker!==cast.value||
   mode.value==='changed'&&row.dataset.diff!=='true'||mode.value==='flag'&&row.dataset.flag!=='true'||mode.value==='note'&&!doc.notes[key];
 }};
}

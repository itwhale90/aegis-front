const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const chip=(label,ok=true)=>'<span class="v2-chip'+(ok?'':' warn')+'">'+esc(label)+'</span>';
const link=(path,label)=>'<button data-open="'+esc(path)+'">'+esc(label)+' ›</button>';
const picture=(path,alt)=>path?'<a class="v2-art" target="_blank" rel="noopener" href="/'+esc(path)+'"><img src="/'+esc(path)+'" alt="'+esc(alt)+'"></a>':'';
const fact=(title,value)=>'<div class="v2-fact"><dt>'+esc(title)+'</dt><dd>'+esc(value)+'</dd></div>';
const jump=(tab,id,label)=>'<button data-go="'+tab+'" data-id="'+esc(id)+'">'+esc(label)+' ›</button>';
const tabs={mech:'기체',pilot:'인물',scene:'프롤로그'};
const sceneTitle=s=>s.id+' · '+s.title;
const modes={cg:'이벤트 CG',link:'신경 접속',portrait:'초상화',rail:'철도 신호실',live:'실시간 연출',title:'자막',lock:'잠금',black:'흑기사',window:'차창',shoes:'신발 끈',hailen:'하일렌',radio:'전투 무전',cutin:'전투 컷인'};
function machine(m,people){
 const pilots=people.filter(c=>c.rides.some(r=>r.model===m.key));
 const art=m.files.find(f=>f.path===m.art)?.found;
 return '<div class="v2-grid"><div class="v2-cover">'+(art?picture(m.art,m.name):chip('원화 없음',false))+
  '<div class="v2-links">'+(m.tool?link(m.tool,m.trial?'제작실에서 조립 보기':'3D 모델 열기'):'')+
  (m.web?link('/mech-gallery.html?q='+encodeURIComponent(m.web),'도감 열기'):'')+'</div></div><div class="v2-info">'+
  '<div class="v2-kicker">'+esc(m.id)+'　/　'+esc(m.version)+'</div><h2>'+esc(m.name)+'</h2>'+
  '<p>'+esc([m.role,m.weapon,m.trait].filter(Boolean).join('　·　'))+'</p>'+
  (m.description?'<p class="v2-soft">'+esc(m.description)+'</p>':'')+
  '<dl>'+fact('웹 도감',m.viewer?'원화와 3D 등록':m.web?'원화 등록 · 전용 3D 뷰어 없음':'미등록')+
  fact('Alpha 2',m.evidence?'준비 스크립트 참조 · prepare.mjs '+m.evidence+'행':'빌드 연결 확인 필요')+
  fact('모델 출력',m.built===null?'웹에서 PC 산출물 확인 불가':m.built?'로컬 GLB 있음 · 최신성 미확인':'로컬 산출물 없음')+
  fact('출격 편성',m.stages.join(' · ')||'캠페인 미편성')+fact('플레이 검증','자동 판정 안 함')+
  fact(m.trial?'동작 클립':'공격 동작',m.motion.join(' · '))+'</dl>'+
  '<h3>연결 근거</h3><div class="v2-files"><code>godot/alpha2/'+(m.trial?'trials.mjs':'roster.mjs')+' · '+esc(m.key)+'</code>'+
  (m.generated?'<code>부유형 모델은 제작실 조합으로 빌드할 때 생성</code>':'')+
  m.files.map(f=>'<div>'+chip(f.found?'있음':'누락',f.found)+'<code>'+esc(f.path)+'</code></div>').join('')+'</div>'+
  '<div class="v2-links">'+pilots.map(p=>jump('pilot',p.id,p.name)).join('')+'</div></div></div>';
}
function pilot(c,units,scenes){
 const assigned=c.appears.map(id=>scenes.find(s=>s.id===id));
 return '<div class="v2-grid"><div class="v2-cover">'+(picture(c.face,c.name)||chip('초상화 없음',false))+
  '<div class="v2-links">'+link('/'+c.path,'인물 원문')+link('/story/atlas/index.html#cast/'+encodeURIComponent(c.name),'관계도')+'</div></div>'+
  '<div class="v2-info"><div class="v2-kicker">'+esc(c.id)+'</div><h2>'+esc(c.name)+'</h2>'+
  '<p>'+esc(c.trait?'조종 특성 · '+c.trait:'Alpha 2 조종 특성 미등록')+'</p><h3>캠페인 탑승 기체</h3>'+
  (c.rides.length?c.rides.map(r=>{
   const unit=units.find(m=>m.key===r.model);
   return '<div class="v2-ride">'+chip(r.stage)+'<b>'+esc(r.mech)+'</b> '+esc(r.role)+' · '+esc(r.model)+(unit?jump('mech',unit.id,'상세'):'')+'</div>';
  }).join(''):'<p class="v2-soft">현재 캠페인에 편성된 좌석이 없습니다.</p>')+
  '<h3>프롤로그 발화 장면</h3><div class="v2-shots">'+
  (assigned.map(s=>{
   const cut=s.images.find(i=>i.found&&i.actual);
   return '<button data-go="scene" data-id="'+s.id+'">'+(cut?'<img alt="" src="/'+esc(cut.path)+'">':'')+esc(sceneTitle(s))+'</button>';
  }).join('')||'<span class="v2-soft">연결된 대사 없음</span>')+'</div>'+
  '<div class="v2-files"><code>godot/alpha2/game/story/campaign.json · crew</code><code>'+esc(c.path)+'</code></div></div></div>';
}
function lineTable(s){
 const render=(row,i)=>{
  const {source,key,changes}=row;
  const code=row.mode==='code';
  const status=!changes.length?chip('일치'):changes.map(c=>chip(c,c==='연출')).join(' ');
  return '<tr data-row="'+i+'"><td>'+(i<s.reel?'<button data-frame="'+i+'">'+esc(key)+'</button>':esc(key))+
   '<small>'+esc(row.group)+'</small></td><td>'+(source?'<b>'+esc(source.who)+'</b> '+source.line+'행 '+esc(source.image)+'<br>'+esc(source.text):
   code?'코드 삽입 컷':'—')+'</td><td><b>'+esc(row.who)+'</b> '+esc(row.picture)+'<br>'+
   esc(row.redacted?'원문은 로컬에서 확인':row.text||modes[row.mode]||'—')+'</td><td>'+status+'</td></tr>';
 };
 return '<table><thead><tr><th>대사 ID</th><th>기획 원문</th><th>Alpha 2</th><th>대조</th></tr></thead><tbody>'+
  s.rows.map((r,i)=>(i===s.reel?'<tr><th colspan="4">조건부 무전 · 미연결 항목　/　고정 재생 순서에서 제외</th></tr>':'')+render(r,i)).join('')+'</tbody></table>';
}
function scene(s,data){
 const changes=s.rows.filter(r=>r.changes.some(c=>c!=='연출')).length;
 return '<div class="v2-scene"><div class="v2-screen"></div><div class="v2-info">'+
  '<div class="v2-kicker">SCENE '+s.id+'</div><h2>'+esc(s.title)+'</h2>'+
  '<div class="v2-links">'+link('/story/atlas/index.html#prologue/'+s.id,'기록실')+link('/'+data.scriptPath,'통합 대본')+'</div>'+
  '<h3>이벤트 CG</h3>'+
  (s.images.map(i=>'<div class="v2-ride">'+(i.found?'<a target="_blank" rel="noopener" href="/'+esc(i.path)+'">'+i.key+' ↗</a>':'<b>'+i.key+'</b>')+
   chip(i.planned?'대본 언급':'원고 표기 없음',i.planned)+chip(i.found?'파일 있음':'파일 없음',i.found)+
   chip(i.actual?'장면 참조':'미연결',i.actual)+(i.build?'<small>prepare.mjs '+i.build+'행</small>':'')+'</div>').join('')||'<p>실시간 연출 · 별도 CG 없음</p>')+
  '<p class="v2-soft">대사 ID를 누르면 해당 컷을 미리 봅니다. 전투나 게임 음향은 재생하지 않습니다.</p></div></div>'+
  '<div class="v2-heading"><h3>대사와 장면 순서</h3>'+chip('확인 필요 '+changes+'건',!changes)+'</div>'+
  '<p class="v2-soft">통합 대본 인용 순번 ↔ dialogue.ko.json의 ID · sequence.json 순서'+(data.hosted?' · 공개본은 일치한 본문만 표시':'')+
  (s.mapped?'':' · 인용 수 변경으로 대응표 점검 필요')+'</p>'+lineTable(s);
}
export function mountReview(host,{data,open}){
 const options={mech:data.mechs,pilot:data.characters,scene:data.scenes};
 const chosen=host.reviewChoice??={mech:data.mechs[0]?.id,pilot:data.characters[0]?.id,scene:'06'};
 for(const [type,items] of Object.entries(options))if(!items.some(item=>item.id===chosen[type]))chosen[type]=items[0]?.id;
 let tab=host.reviewTab??'mech',timer,playing=false,index=0;
 host.classList.add('v2-review');
 const $=s=>host.querySelector(s);
 const current=()=>options[tab].find(item=>item.id===chosen[tab]);
 function stop(){
  clearTimeout(timer);playing=false;
  if($('.v2-play'))$('.v2-play').textContent='재생';
 }
 function step(){
  clearTimeout(timer);
  const s=current(),r=s.rows[index];
  if(!r)return;
  const image=s.images.find(i=>i.key===r.picture&&i.found);
  $('.v2-screen').innerHTML='<div class="v2-stage">'+
   (image?'<img src="/'+esc(image.path)+'" alt="'+esc(r.picture)+'">':'<span>'+esc(modes[r.mode]||r.mode)+'</span>')+
   '<div><b>'+esc(r.who||r.key)+'</b>　'+esc(r.redacted?'원문은 로컬에서 확인':r.text||'대사 없는 장면')+'</div></div>'+
   '<div class="v2-transport"><button data-dir="-1" aria-label="이전 대사">‹</button><button class="v2-play">'+(playing?'일시 정지':'재생')+'</button>'+
   '<button data-dir="1" aria-label="다음 대사">›</button><span>'+(index+1)+' / '+s.reel+'　'+esc(r.key)+'</span></div>';
  for(const el of host.querySelectorAll('tr[data-row]'))el.classList.toggle('v2-now',Number(el.dataset.row)===index);
  if(playing)timer=setTimeout(()=>{
   if(!host.isConnected||host.closest('[hidden]')||index+1>=s.reel){stop();return}
   index++;step();
  },1000*(r.seconds||Math.max(2,Math.min(5,(r.text?.length||0)/8))));
 }
 function draw(){
  stop();host.reviewTab=tab;index=0;
  host.innerHTML='<div class="v2-controls">'+Object.entries(tabs).map(([key,title])=>
    '<button class="v2-tab" data-tab="'+key+'" aria-pressed="'+(key===tab)+'">'+title+'</button>').join('')+
    '<select class="v2-select" aria-label="'+tabs[tab]+' 선택">'+options[tab].map(item=>
     '<option value="'+esc(item.id)+'"'+(item.id===chosen[tab]?' selected':'')+'>'+esc(tab==='scene'?sceneTitle(item):item.name)+'</option>').join('')+
    '</select></div><div class="v2-content"></div>';
  const item=current();
  if(!item){$('.v2-content').textContent='연결할 원본이 없습니다.';return}
  $('.v2-content').innerHTML=tab==='mech'?machine(item,data.characters):tab==='pilot'?pilot(item,data.mechs,data.scenes):scene(item,data);
  if(tab==='scene')step();
 }
 host.onchange=e=>{if(e.target.matches('.v2-select')){chosen[tab]=e.target.value;draw();$('.v2-select').focus({preventScroll:true})}};
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const action=b.dataset;
  if(action.open){stop();open(action.open);return}
  if(action.tab||action.go){
   tab=action.tab||action.go;
   if(action.id)chosen[tab]=action.id;
   draw();
  }else if(tab==='scene'){
   const count=current().reel;
   if(!count)return;
   if(b.classList.contains('v2-play')){
    if(playing){stop();return}
    if(index===count-1)index=0;
    playing=true;
   }else{
    stop();
    index=action.frame!=null?Number(action.frame):(index+Number(action.dir)+count)%count;
   }
   step();
   if(action.frame!=null)$('.v2-screen').scrollIntoView({block:'nearest'});
  }
 };
 const observer=new MutationObserver(()=>{if(host.closest('[hidden]'))stop()});
 const pane=host.closest('.pane');
 if(pane)observer.observe(pane,{attributes:true,attributeFilter:['hidden']});
 const pause=()=>{if(document.hidden)stop()};
 document.addEventListener('visibilitychange',pause);
 draw();
 return ()=>{stop();observer.disconnect();document.removeEventListener('visibilitychange',pause);host.onclick=host.onchange=null};
}

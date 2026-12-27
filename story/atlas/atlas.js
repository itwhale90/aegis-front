'use strict';
const $ = selector => document.querySelector(selector);
const events = window.HISTORY_ENTRIES;
const people = window.CAST;
const person = name => people.find(p => p.name === name);
const eras = [...new Set(events.map(e => e.era))];
const portraits = ['01-hero','02-father','03-mentor','04-pilot','05-guardian','06-leader','07-governor','08-black-knight'];
const nations = {
  roen: {
    name:'로엔 공국', seal:'duchy', capital:'하일렌', status:'점령지', color:'#95c4fc',
    question:'로엔은 왜 길을 열지 않았나?',
    text:'아벤 터널은 제국의 중장갑 열차가 칼렌 산맥을 넘을 수 있는 유일한 길이었다. 통과를 허락하면 로엔이 지켜 온 철도로 이웃 세르카를 공격하게 된다.',
    now:'기사에게는 주민을 지키기 위해 명령을 거부할 권리와 책임이 있었다. 공국이 무너진 뒤, 피난민의 가족을 찾던 연락망에서 독립군이 태어난다.',
    event:'로엔의 통과 거부', source:'drafts/로엔공국과기사단의마지막날.md'
  },
  empire: {
    name:'발테르 제국', seal:'empire', capital:'크란츠', status:'점령국', color:'#ff9082',
    question:'왜 대륙의 끝까지 정복하려 하나?',
    text:'공동 방위군이 열차의 우선순위를 두고 갈린 밤, 한 도시가 함락됐다. 제국은 전쟁을 끝내려면 모든 철도와 군대를 한 지휘부가 통제해야 한다고 믿는다.',
    now:'점령지에서 기체와의 동기화에 재능을 보인 사람들을 강제로 동원한다. 황실이 통일 이후를 고민하는 사이, 군부와 군수업계는 동원령 연장을 요구한다.',
    event:'동부 특별동원령', source:'drafts/제국군강경파와군수산업.md'
  },
  serka: {
    name:'세르카 공화국', seal:'republic', capital:'벨포트', status:'동부 우방 후보', color:'#92e0cc',
    question:'구원군은 왜 수도에 닿지 못했나?',
    text:'선발대가 국경을 넘었을 때 하일렌은 이미 기습을 눈앞에 두고 있었다. 제국이 터널 서쪽을 장악하자 세르카는 마지막 예비여단을 보낼 기회를 포기했다.',
    now:'선발대는 피난 열차를 구하고 철수했다. 세르카는 제국의 동진을 막아 줄 독립 로엔과 국경을 함께 지키길 원한다.',
    event:'세르카 예비여단 잔류', source:'drafts/대륙지리와세르카구원군.md'
  },
  lumer: {
    name:'루메르 연방', seal:'federation', capital:'사하르', status:'중립국 후보', color:'#f3c471',
    question:'중립국이 로엔의 독립을 돕는 이유는?',
    text:'연료 수송선 한 척이 늦자 하류 두 도시가 양수기를 번갈아 돌려야 했다. 루메르는 제국의 기술자와 부품이 끊겨도 주민에게 물을 공급할 방법이 필요하다.',
    now:'일부 수송대는 로엔 출신 기술자를 태운다. 연방은 독립 이후 로엔의 소형 구동계를 들여오고, 현지에서도 직접 수리할 기술을 얻으려 한다.',
    event:'제국의 북부와 남부 병합', source:'drafts/세르카와루메르의사람들.md'
  }
};
const countries = Object.keys(nations);
const crest = key => `<img class="seal" src="../../art/factions/${nations[key].seal}.svg" alt="">`;
const documentButton = (source,label='원문 읽기') =>
  document.documentElement.hasAttribute('data-hosted') && source.startsWith('secrets/')
    ? '' : `<button class="read" data-doc="${source}">${label} ↗</button>`;
const castHref = p => '#cast/'+encodeURIComponent(p.name);
const eventHref = title => '#time/'+encodeURIComponent(title);
const portrait = p => {
  const image = portraits[Number(p.id?.slice(3))-1];
  return image ? `<img class="face" src="../../art/characters/portraits/${image}.png" alt="">` : crest(p.nation);
};
const chip = (name,sub='',suffix='') => {
  const p=person(name);
  if(!p) return name;
  return `<a class="chip" href="${castHref(p)}${suffix}"><i>${portrait(p)}</i><span>${name}${sub?`<small>${sub}</small>`:''}</span></a>`;
};
const milestones = [
  ['함락 34년 전','마지막 열차 사건','마지막 열차 사건'],
  ['침공 직전','군용 열차 통과 거부','로엔의 통과 거부'],
  ['함락 당일','수도 하일렌 함락','수도 하일렌 기습'],
  ['함락 5년 뒤','독립군 결성','로엔 독립군 결성'],
  ['함락 10년 뒤','리베르의 첫 출격','오늘 저녁은 내가 함'],
  ['최종부','수도 탈환과 독립','하일렌 탈환과 로엔의 독립']
];
const chapters = [
  ['프롤로그','아버지의 최후','마지막 수송차가 떠날 때까지'],
  ['1부 · 생존','독립군 합류','리베르의 입대일'],
  ['2부 · 합류','흩어진 기사들','서부 교량에서 만난 기사'],
  ['3부 · 반격','전용기 계승','전용기 계승과 첫 도시 해방'],
  ['4부 · 추격','흑기사와의 조우','흑기사의 추격'],
  ['5부 · 복수','복수와 구출','추격과 징집 열차'],
  ['6부 · 해방전','세 전선 돌파','세 전선의 지휘관들'],
  milestones.at(-1)
];
function steps(items){
  return items.map(([when,label,title])=>`<a href="${eventHref(title)}"><small>${when}</small><i></i>${label}</a>`).join('');
}
function overview(){
  return `<section class="hero">
    <div class="montage" aria-hidden="true">${[people[1],people[7],people[0]].map(portrait).join('')}</div>
    <div class="intro">
      <div class="kicker">STORY ATLAS <em>제작진용 · 후반 전개 포함</em></div>
      <h1>로엔의 함락, <span>그 후 10년</span></h1>
      <p>대륙을 하나로 만들어 전쟁을 끝내려는 제국. <br>이웃을 침공할 길을 내주지 않은 로엔 공국은 무너졌다.</p>
      <p>점령지 정비소에서 자란 기사단장의 아들 리베르. <br>아버지의 복수를 꿈꾸던 소년이 독립군과 함께 조국을 되찾으려 한다.</p>
      <a class="gold" href="#cast">리베르의 인물 관계 <b>→</b></a>
    </div>
  </section>
  ${dossier.highlights()}
  <section class="quick">
    <div class="row"><h2>역사의 전환점</h2><small>시기·장 구성 잠정</small><button id="switch" aria-pressed="false">본편 순서로 보기</button><a href="#time">전체 연표 ↗</a></div>
    <div class="steps">${steps(milestones)}</div>
  </section>
  <section id="world">
    <div class="row"><h2>대륙과 네 나라</h2><small>점령기 · 지리 검토안</small><a href="../drafts/베리안대륙.svg" target="_blank" rel="noopener">회랑 상세 지도 ↗</a></div>
    <div class="worldbox panel"><div class="map">${$('#geography').innerHTML}
      <div class="legend"><span>제국 지배권 <b>약 90%</b> · 로엔 포함</span><span><b>╱</b> 점령지　 <strong>×</strong> 끊긴 철교</span></div>
    </div><div class="nation">
      <div class="flags">${countries.map(k=>`<a href="#world/${k}" data-flag="${k}" style="--tone:${nations[k].color}">${crest(k)}${nations[k].name.split(' ')[0]}</a>`).join('')}</div>
      <div id="profile" aria-live="polite"></div>
    </div></div>
  </section>
  <section><div class="row"><h2>주요 인물</h2><small>한글 이름 확정</small><a href="#cast/network">전체 ${people.length}명 ↗</a></div>
    <div class="portraits">${people.filter(p=>p.id).map(p=>`<div class="panel"><a href="${castHref(p)}"><i>${portrait(p)}</i>${p.name.split(' ')[0]}<small>${p.group}</small></a>${dossier.assignment(p)}</div>`).join('')}</div>
  </section>`;
}
function selectNation(key){
  const n=nations[key];
  for(const el of document.querySelectorAll('[data-land],[data-flag]')){
    el.classList.toggle('active',(el.dataset.land||el.dataset.flag)===key);
  }
  $('#profile').innerHTML=`<div class="meta" style="color:${n.color}">${n.name} · ${n.capital} · ${n.status}</div>
    <h3>${n.question}</h3><p>${n.text}</p><p>${n.now}</p>
    <div class="links"><a href="#nation/${key}">국가 설정·기체 →</a><a href="#cast/${key}">소속 인물 ${people.filter(p=>p.nation===key).length}명 →</a>
    <a href="${eventHref(n.event)}">관련 사건 →</a>${documentButton(n.source)}</div>`;
}
function heading(title,sub){
  return `<div class="heading"><h1>${title}</h1><p>${sub}</p></div>`;
}
function castDetails(p,scope){
  const subset=scope==='core'?people.filter(x=>x.id):scope==='network'?people:people.filter(x=>x.nation===scope||x===p);
  const personal=events.filter(e=>e.people.includes(p.name));
  return `<div class="cast-grid" id="person-detail">
      <aside class="panel">
        <div class="roster">${[...new Set(subset.map(x=>x.group))].map(group=>`<div class="group">${group}</div>`+subset.filter(x=>x.group===group).map(x=>`<a href="${castHref(x)}/${scope}" class="${x===p?'active':''}">${x.name} <small>${x.id?'':'후보'}</small></a>`).join('')).join('')}</div>
      </aside>
      <article>
        <div class="bio panel" style="--tone:${nations[p.nation].color}">
          <div class="portrait">${portrait(p)}</div>
          <div><a class="meta" href="#nation/${p.nation}">${nations[p.nation].name} ↗</a>　<small>${p.id?'이름 확정':'인물 후보'}</small>
          <h2>${p.name}</h2><b>${[p.role,p.age].filter(Boolean).join(' · ')}</b>
          <p>${p.bio}</p>${documentButton(p.source,'인물 원문')}</div>
        </div>
        ${dossier.pilots(p)}
        <div class="row"><h2>주요 관계</h2><small>${p.name} 기준</small></div>
        <div class="relations">${network.relations(p).map(([name,label])=>chip(name,label)).join('')}</div>
        ${personal.length?`<div class="row"><h2>관련 사건</h2><small>${personal.length}건</small></div>
        <div class="personal">${personal.map(e=>`<a href="${eventHref(e.title)}"><small>${e.era} · ${e.when}</small>${e.title}<b>↗</b></a>`).join('')}</div>`:''}
      </article>
    </div>`;
}
function historyPage(value){
  if(value==='마지막 열차가 떠날 때까지')value='마지막 수송차가 떠날 때까지';
  const target=events.find(e=>e.title===value);
  const active=target?.era|| (eras.includes(value)?value:eras[0]);
  const i=eras.indexOf(active);
  const topics=['공동 방위에서 통일 전쟁으로','하일렌을 구할 마지막 기회','피난민 연락망에서 독립군으로','프롤로그부터 독립까지'];
  return heading('역사 연표','세부 연대와 사건은 검토안입니다. 본편은 과거 장면까지 포함해 플레이 순서로 정리했습니다.')+`
    <div class="periods">${eras.map((era,j)=>`<a class="${active===era?'active':''}" href="#time/${era}"><span>0${j+1}</span> ${era}</a>`).join('')}</div>
    <section class="timeline"><div class="row"><h2>${topics[i]}</h2><small>${events.filter(e=>e.era===active).length}건</small></div>
    ${events.filter(e=>e.era===active).map(e=>`<article class="entry ${target===e?'selected':''}"><div class="date">${e.when}</div>
      <div class="panel"><h3><a href="${eventHref(e.title)}">${e.title}</a></h3><p>${e.text}</p>
      <div class="result">${e.result}</div>
      ${e.backstage?`<p><strong>제작진 메모</strong>　${e.backstage}</p>`:''}
      <div class="links">${e.scene?`<a href="#prologue/${e.scene}">프롤로그 ${e.scene} 연출 →</a>`:''}
      ${e.title==='전용기 계승과 첫 도시 해방'?'<a href="#nation/roen/nova">레오니스 노바 →</a>':''}
      ${e.people.map(name=>chip(name)).join('')}${documentButton(e.source)}</div></div></article>`).join('')}
    <div class="row"><a href="#time/${eras[i-1]||eras[0]}">← ${eras[i-1]||'처음으로'}</a><a href="${eras[i+1]?'#time/'+eras[i+1]:'#home'}">${eras[i+1]||'한눈에 보기'} →</a></div></section>`;
}
const library = [
  ['세계관과 기술',[
    ['핵심 설정','00_핵심설정.md'],['세계관','world/01_세계관.md'],['역사와 연표','world/02_역사와연표.md'],
    ['국가와 세력','world/03_국가와세력.md'],['메카와 기술','world/04_메카와기술.md'],['동기화율','world/05_동기화율.md'],['용어 사전','world/06_용어사전.md']
  ]],
  ['인물과 줄거리',[
    ['프롤로그 · 공국의 마지막 날',dossier.script],['캐릭터 아트 가이드','guidelines/캐릭터아트가이드.md'],
    ['인물 색인','characters/README.md'],['인물 관계도','characters/인물관계도.md'],['전체 줄거리','scenario/전체줄거리.md'],
    ['스토리 진행표','scenario/스토리진행표.md'],['첫 출격과 계승','scenario/첫출격과계승.md'],['정보 공개 시점','secrets/정보공개시점.md'],['복선과 회수','secrets/복선과회수.md']
  ]],
  ['검토안 · 국가와 전쟁',[
    ['통일 전쟁과 로엔의 거부','drafts/통일전쟁과로엔의거부.md'],['대륙 지리와 세르카 구원군','drafts/대륙지리와세르카구원군.md'],
    ['로엔 공국과 기사단의 마지막 날','drafts/로엔공국과기사단의마지막날.md'],['백익기사단의 사람들','drafts/백익기사단의사람들.md'],
    ['발테르 황실과 흑기사단','drafts/발테르황실과흑기사단.md'],['제국군 강경파와 군수산업','drafts/제국군강경파와군수산업.md'],
    ['세르카와 루메르의 사람들','drafts/세르카와루메르의사람들.md']
  ]],
  ['검토안 · 리베르와 독립군',[
    ['리베르와 독립군의 첫 동료들','drafts/리베르와독립군의첫동료들.md'],['리베르와 헤르만의 10년','drafts/리베르와헤르만의10년.md'],
    ['로엔 독립군의 결성과 보급','drafts/로엔독립군의결성과보급.md'],['프롤로그와 1부 · 돌아올 자리','drafts/프롤로그와1부_돌아올자리.md']
  ]]
];
function libraryPage(){
  return heading('설정 자료실','기획 단계와 플레이어에게 공개하는 시점은 별개입니다. 세부 판단은 각 원문을 따릅니다.')+`
    <div class="status">
      <section class="panel"><h3>확정</h3><p>로엔 공국의 국명과 체제, 네 나라의 문양과 배색, 핵심 9명의 한글 이름. 레온하르트의 전용기는 레오니스, 리베르가 계승할 개조기는 레오니스 노바다.</p></section>
      <section class="panel"><h3>방향 확정</h3><p>제국의 통일 전쟁과 로엔의 통과 거부, 내부 배신과 기사단장의 패배. 양산기로 출발한 리베르는 아버지의 기체를 계승하고 동료들과 수도 탈환을 목표로 싸운다.</p></section>
      <section class="panel"><h3>잠정 · 검토 중</h3><p>점령 기간과 인물 나이, 지명과 영토 비율, 동기화 수치. 로엔 외 국명, 기사단 이름, 노바의 사양과 도색, 배신자 공개 시점과 최종 장 수는 미정이다.</p></section>
    </div>
    <div class="pilot panel"><h3>프롤로그 공개 기준</h3><p>수도 방어전과 마지막 방어선을 차례로 플레이한다. 민간인 대피는 성공으로 남는다. 플레이어는 외부 간섭과 기체 잠금을 보고 흑기사 발터 크로이츠의 얼굴과 이름을 확인한다. 내부 협력자의 정체는 숨긴다. 피난 중인 리베르는 폭발만 목격한다.</p>
    <div class="links"><a href="#prologue/07">07 내부의 배신 →</a><a href="#prologue/08">08 검은 기사 →</a>${documentButton('secrets/정보공개시점.md')}</div></div>
    <div class="sync panel"><div><h2>메카와 신경 동기화</h2><p>동기화율은 조종사와 기체가 신경 신호를 주고받는 정밀도다. 리베르는 동료를 구하는 순간에만 높은 수치를 보인다. 기체의 내구성과 조종사의 숙련도도 전투를 좌우한다.</p></div>
    <div><small>첫 출격 · 잠정 수치</small><div class="values">34% <span>→</span> 78% <span>→</span> 36%</div>${documentButton('world/05_동기화율.md','동기화 설정')}</div></div>
    <div class="shelves">${library.map(([category,items])=>`<section><div class="row"><h2>${category}</h2></div>${items.map(([label,path])=>documentButton(path,label)).join('')}</section>`).join('')}</div>`;
}

const finder=$('#finder'), input=$('#finder input'), reader=$('#reader');
const records=[
  ...dossier.records(),
  ...countries.map(k=>[nations[k].name, '국가 · '+nations[k].capital, nations[k].text+nations[k].now, '#world/'+k]),
  ...people.map(p=>[p.name, p.group+' · '+p.role, p.bio, castHref(p)]),
  ...events.map(e=>[e.title,e.era+' · '+e.when,e.text+e.result+(e.backstage||'')+e.people.join(' '),eventHref(e.title)]),
  ...library.flatMap(([group,list])=>list.map(([title,path])=>[title,group,'',null,path]))
];
function search(){
  const clean=s=>s.replace(/\s/g,'').toLowerCase();
  const q=clean(input.value);
  const ranked=records.map(([title,group,text,href,doc])=>({
    title,group,href,doc,rank:[title,group,text].findIndex(s=>clean(s).includes(q))
  })).filter(x=>x.rank>=0).sort((a,b)=>a.rank-b.rank);
  $('#hits').innerHTML=ranked.map(({title,group,href,doc})=>{
    const label=`<b>${title}</b><small>${group}</small>`;
    return href?`<a href="${href}">${label}</a>`:`<button data-doc="${doc}">${label}</button>`;
  }).join('')||'<p>일치하는 항목이 없습니다.</p>';
  $('#hits').scrollTop=0;
}
$('#search').onclick=()=>{ input.value=''; search(); finder.showModal(); input.focus(); };
input.oninput=search;
input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){
    e.preventDefault();
    $('#hits :is(a,button)')?.click();
  }
};
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]')){
    e.preventDefault(); $('#search').click();
  }
});

// 원문 안의 HTML은 실행하지 않는다. 자주 쓰는 제목, 문단과 표만 읽기용으로 조판한다.
function formatDoc(raw){
  const html=[];
  let inTable=false;
  for(const line of raw.split(/\r?\n/)){
    const s=line.trim().replace(/^> /,'').replace(/<br>$/,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
      .replace(/!?\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
    if(s.startsWith('|')){
      if(/^\|[\s:|-]+$/.test(s)) continue;
      if(!inTable) html.push('<div class="table"><table>');
      inTable=true;
      html.push('<tr><td>'+s.slice(1).replace(/\|$/,'').split('|').join('</td><td>')+'</td></tr>');
      continue;
    }
    if(inTable) html.push('</table></div>');
    inTable=false;
    if(s) html.push(s.startsWith('#')?'<h3>'+s.replace(/^#+ /,'')+'</h3>':'<p>'+s.replace(/^- /,'• ')+'</p>');
  }
  if(inTable) html.push('</table></div>');
  return html.join('');
}
async function readDoc(path){
  const paper=$('.paper');
  $('#docTitle').textContent=path.split('/').pop().replace('.md','').replaceAll('_',' ');
  reader.showModal();
  paper.innerHTML='불러오는 중…';
  let content='';
  try{
    if(location.protocol==='file:') throw Error();
    const res=await fetch('../'+path);
    if(!res.ok) throw Error();
    content=formatDoc(await res.text());
  }catch{
    content='<p>원문 미리보기는 프로젝트의 로컬 서버에서 이용할 수 있습니다.</p>';
  }
  if(reader.open && reader.dataset.current===path){
    paper.innerHTML=`<a href="../${path}" download>마크다운 원본 ↓</a>`+content;
    paper.scrollTop=0;
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button,a');
  if(el?.id==='switch'){
    const story=$('.steps').classList.toggle('chapters');
    el.setAttribute('aria-pressed',String(story));
    el.textContent=story?'역사 순서로 보기':'본편 순서로 보기';
    $('.quick h2').textContent=story?'본편의 흐름':'역사의 전환점';
    $('.quick .row a').href=story?'#time/본편':'#time';
    $('.steps').innerHTML=steps(story?chapters:milestones);
  }
  if(el?.hasAttribute('data-close')||e.target.matches('dialog')) e.target.closest('dialog').close();
  if(finder.open&&el?.closest('#hits')) finder.close();
  if(el?.dataset.doc){
    reader.dataset.current=el.dataset.doc;
    readDoc(el.dataset.doc);
  }
  const href=el?.getAttribute('href');
  if(href?.startsWith('#')&&new URL(href,location.href).hash===location.hash){
    e.preventDefault();
    route();
  }
});
function route(){
  let section,value,filter;
  try{ [section,value,filter]=location.hash.slice(1).split('/').map(decodeURIComponent); }catch{}
  const page=['cast','time','library','nation','prologue'].includes(section)?section:'home';
  const main=$('main');
  const keepMap=section==='world'&&!!$('#world')&&!finder.open;
  if(!keepMap){
    if(page==='cast') network.show(value,filter);
    else main.innerHTML=({time:historyPage,library:libraryPage,home:overview,nation:dossier.nation,prologue:dossier.prologue})[page](value);
    if(!main.contains(document.activeElement)) main.focus({preventScroll:true});
    if(page!=='cast') window.scrollTo(0,0);
  }
  for(const a of document.querySelectorAll('nav a')){
    if(a.hash==='#'+page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  if(page==='home'){
    selectNation(countries.includes(value)?value:'roen');
    if(section==='world'){
      const box=$('#world').getBoundingClientRect();
      if(!keepMap||box.top>innerHeight*0.45||box.bottom<innerHeight*0.3) $('#world').scrollIntoView();
    }
  }
  if(page==='time') $('.entry.selected')?.scrollIntoView({block:'start'});
  if(page==='cast'&&filter==='bio') $('#person-detail .bio')?.scrollIntoView();
  dossier.focus(page,filter);
}
window.addEventListener('hashchange',route);
route();

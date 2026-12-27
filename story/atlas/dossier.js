'use strict';
// 문자열은 편집용 요약이다. 대사 전문과 공개 기준은 시나리오에서 읽는다.
const dossier=(()=>{
  const script='scenario/ACT_00_프롤로그/공국의마지막날.md';
  const supplies='drafts/로엔독립군의결성과보급.md';
  const art='../../art/', gallery='../../mech-viewer.html?id=41-regulus-royal#main';
  const royal='../../mechs/41-regulus-royal/', leonis=royal+'03-illustration/main.png';
  const ranks=art+'characters/drafts/duchy/ranks.png', child=art+'characters/drafts/01-hero/liber-E-age09-v01.png';
  const cg=id=>art+'events/prologue/'+(id.startsWith('05')?'v02/':'')+'CG-'+id+'.png';
  const byId=id=>people.find(p=>p.id==='CH-'+String(id).padStart(3,'0'));
  const out=(href,label)=>`<a href="${href}" target="_blank" rel="noopener">${label} ↗</a>`;
  const bio=id=>castHref(byId(id))+'/bio';
  const standards={
    roen:{mark:'F · 수호익',colors:['#3455B8','#E8BC60','#F2F0E9'],equipment:'백색의 기사형 장갑과 로열 블루 견갑. 공국 국장은 금색 수호익이며 백익기사단은 레귤루스의 깃털 문장을 쓴다.',uniform:'기사단은 백색과 로열 블루에 금장을 두른다. 독립군은 구형 군복과 야전 점퍼를 수선해 쓴다.'},
    empire:{mark:'D · 쌍두독수리',colors:['#1E2029','#FF5946','#A51F32'],equipment:'흑색과 적색의 중장갑 양산기와 무인기. 대량 생산한 표준 장비로 군단을 운용한다.',uniform:'제국군은 흑색·적색·은색의 각진 장비를 착용한다. 친위대는 검은 정복에 망토와 금속 장식을 더한다.'},
    serka:{mark:'D · 항로의 별',colors:['#06464D','#92F2D9','#CEDBE1'],equipment:'짙은 청록색과 은회색 장갑에 민트색 표식을 쓰는 현대식 군용 장비.',uniform:'계급별 제복과 전용기 배정은 미정이다.'},
    lumer:{mark:'E · 태양의 맹약',colors:['#432B21','#FFC558','#C99A60'],equipment:'사막색과 암갈색을 바탕으로 태양빛 금색을 쓰는 현장 개량 장비.',uniform:'계급별 제복과 전용기 배정은 미정이다.'}
  };
  const units=[
    {id:'leonis',pilot:2,label:'레오니스',en:'LEONIS',phase:'프롤로그',state:'전용기 확정',text:'중장갑 창술형. 장창을 앞세운 고속 관통 돌진으로 피난로를 연다. 레귤루스 기반의 기사단장 전용 사양이다.',source:script},
    {id:'nova',pilot:1,label:'레오니스 노바',en:'LEONIS NOVA',phase:'계승 이후',state:'이름 확정',text:'오스카 하이젠이 회수된 레오니스를 복원하고 제국 기술로 개량한다. 리베르는 연구소에서 아버지의 조종석을 알아본다. 외형·도색·제원은 미정이다.',source:'scenario/첫출격과계승.md'},
    {id:'line',pilot:1,label:'구형 전열 양산기',phase:'첫 출격',state:'보급안 · 관리 01',text:'철도 경비대가 넘긴 기체. 부상자를 끌어낸 뒤 리베르가 조종한다. 제동과 추진이 약하다.',source:supplies},
    {id:'patrol',pilot:4,label:'구식 순찰기',phase:'독립군',state:'보급안 · 관리 05',text:'경비병이 타고 이탈한 기체. 짧은 비행과 근접전에 강하지만 추적 뒤 추진기 점검이 필요하다.',source:supplies},
    {id:'rescue',pilot:5,label:'중량 구난기',phase:'독립군',state:'보급안 · 관리 03',text:'폐광 구난의 대가로 받은 기체. 낙석 방호판과 경비대 방패를 더해 전열을 지킨다.',source:supplies},
    {id:'black',pilot:8,label:'흑기사의 흑색 기체',phase:'프롤로그',state:'기체명 미정',text:'제국군이 사격을 멈추며 길을 내주면 모습을 드러낸다. 제한된 동력으로 버티는 레오니스와 마지막 교전을 벌인다.',source:script}
  ];
  const country=u=>byId(u.pilot).nation;
  const unitHref=u=>'#nation/'+country(u)+'/'+u.id;
  const stages={
    '03':{id:'ST-P00',name:'수도 수비대의 항전',force:'공국 병사 · 전열기 / 공국 기사 · 방패기',goal:'3턴 동안 남문을 지켜 첫 대피조 구출',loss:'민간인 피격 또는 수비대 기체 상실',note:'이동과 사격 → 방패 밀치기와 충돌 → 두 갈래 사선 차단. 조기 전멸 시 남은 대피를 자동 처리한다.'},
    '04':{id:'ST-P01',name:'수도 방어전',force:'레온하르트와 루카스',goal:'피난 차량 두 대 모두 안전선 도착',loss:'차량 또는 기사 기체 상실',note:'첫 직선에 적기 세 대를 배치한다. 관통 돌진 외의 방법으로 길을 열어도 승리한다.'},
    '06':{id:'ST-P02',name:'마지막 방어선',force:'레온하르트 단독',goal:'모든 수송차가 안전선 통과',loss:'수송차 손실',note:'마지막 차량이 통과하면 ‘임무 달성 · 민간인 대피 완료’를 띄운다. 이후의 결투와 전사, 컷신 건너뛰기는 대피 성공에 영향을 주지 않는다.'}
  };
  const scenes=[
    {id:'01',title:'격납고',image:'01',cast:[2,1],line:'리베르, 타보고 싶니?',who:'레온하르트',beat:'아버지의 손을 잡고 레오니스를 올려다보던 리베르가 아버지를 돌아본다. “정말요...? 저도 탈 수 있어요?” 레온하르트가 웃으며 고개를 끄덕인다.'},
    {id:'02',title:'조종석에서 한 약속',image:'02',cs:'01',cast:[1,2],line:'그래. 약속하마.',who:'레온하르트',beat:'조종 장치에 청록색 불이 켜진다. 숫자 없는 동기화 게이지가 서서히 차오르자 레온하르트의 눈이 미세하게 커진다. 접속을 끊은 아버지는 웃으며 “다음엔 조종하는 법을 가르쳐 주마.”라고 약속한 뒤 꺼진 계기판을 잠시 바라본다.'},
    {id:'03',title:'침공',ref:'flags',pending:'03',cast:[2],line:'수도 방어망은 어떻게 된 거야?!',who:'공국 기사',beat:'일주일 후, 로엔 공국 수도 하일렌. 제국군이 강하하고 본부와 연락이 끊긴다. 전열기와 방패기로 남문을 지키며 첫 대피조를 구한다. 열차를 세우려던 역무원의 경고가 철도 유선망을 따라 서부로 전해진다. 레온하르트는 마르타에게 지휘를 넘기고 루카스와 수도로 향한다.'},
    {id:'04',title:'기사단장 귀환',ref:'mech',cs:'02',cast:[2],line:'사람들부터 데려가게.',who:'레온하르트',beat:'방패 기사가 무너지는 보행교를 떠받친 순간 새 적기 세 대가 그를 겨눈다. 푸른 섬광이 첫 적기를 꿰뚫는다. 기사를 구한 뒤 레오니스의 등 뒤에서 전술 시점으로 올라간다.'},
    {id:'05',title:'친구에게 남긴 부탁',image:'04',cast:[2,3],line:'단장으로서가 아니라 친구로서 마지막 부탁이네.',who:'레온하르트',beat:'젖은 승강장. 친구의 어깨를 붙잡는 손과 수송차 엔진 소리만 남긴다. 헤르만은 다음 컷에서 아이의 손을 잡는 것으로 답한다.'},
    {id:'06',title:'마지막 약속',image:'05',cast:[1,2],line:'그래. 약속하마.',who:'레온하르트',beat:'“아직 할 일이 좀 남았구나.” 무릎을 꿇은 레온하르트와 리베르의 눈이 마주친다. “리베르. 레오니스 조종하는 법, 배워야지?” 약속을 되새긴 레온하르트가 아이의 머리에 손을 얹는다. 잠시 빗소리만 들린다.'},
    {id:'07',title:'내부의 배신',pending:'06',cs:'03',ref:'lock',cast:[2],line:'……외부 간섭? 기사단 내부에서……?',who:'레온하르트',beat:'대피 완료 직후 관리자 접속 경고가 뜬다. 잠금 순서는 보이되 배신자의 얼굴·음성·이름·계정·직책은 숨긴다. 피난 차량에 교신이 닿지 않는다.'},
    {id:'08',title:'검은 기사',pending:'07',cs:'04',ref:'walter',cast:[8,2],line:'레온하르트 발렌. 이런 상태로 만나게 될 줄은 몰랐군.',who:'발터 크로이츠',beat:'잔해를 밟는 구동음에서 견갑, 센서, 전신으로 올려다본다. 32세 발터의 얼굴과 이름을 플레이어에게 공개한다. 피난 중인 리베르는 그를 보지도, 교신을 듣지도 못한다.'},
    {id:'09',title:'최후',cs:'05·06',ref:'duel',cast:[2,8],beat:'남은 동력으로 창을 들어 첫 공격을 막는다. 발터의 일격이 흉부를 관통하고 센서가 꺼진다. 피난로 원경의 폭발로 마친다. 패배 화면이나 생존 암시는 없다.'},
    {id:'10',title:'아버지를 잃은 소년',image:'08',cast:[1,3],line:'아버지도…… 오시는 거죠?',who:'리베르',beat:'빗물 너머 불타는 수도. 헤르만의 손이 아이의 어깨에 닿는다. 승강장의 두 친구와 같은 구도. 대답 대신 유리창에 비친 얼굴을 남기고 암전한다.'},
    {id:'11',title:'10년 후',pending:'09·10',ref:'years',cast:[1,3],line:'……듣고 있어요.',who:'리베르',beat:'화염이 비친 눈이 감기고 공국 멸망과 기사단장 전사 자막이 뜬다. 렌치 소리 두 번. 같은 위치에서 19세 리베르가 눈을 뜬다. 정비소에서 타이틀로 전환한다.'}
  ];
  const shot=s=>'#prologue/'+s.id;
  function highlights(){
    return `<div class="featured">
      <a href="#prologue/01" class="panel"><img src="${cg('01')}" alt=""><span><small>프롤로그 · 11장면</small>공국의 마지막 날</span></a>
      <a href="#nation/roen/leonis" class="panel"><img src="${leonis}" alt=""><span><small>레온하르트와 리베르</small>레오니스 → 노바</span></a>
      <a href="#nation/roen" class="panel"><img src="${ranks}" alt=""><span><small>네 나라의 문양과 장비</small>국가별 설정</span></a>
    </div>`;
  }
  function assignment(p){
    const u=units.find(item=>byId(item.pilot)===p);
    if(u)return `<a class="assigned" href="${unitHref(u)}">${u.id==='black'?'흑색 기체':u.label} ↗</a>`;
    if(p===byId(9))return '<a class="assigned" href="#nation/roen/nova">노바 개조 ↗</a>';
    return '';
  }
  function pilots(p){
    if(p===byId(9))return '<div class="pilot panel"><h3>복원·개조 담당</h3><a href="#nation/roen/nova"><strong>레오니스 → 레오니스 노바 ↗</strong></a></div>';
    const list=units.filter(u=>byId(u.pilot)===p).sort((a,b)=>Number(a.id==='nova')-Number(b.id==='nova'));
    const shots=scenes.filter(s=>s.cast.some(id=>byId(id)===p));
    if(!list.length&&!shots.length)return '';
    return `<section class="pilot panel">${list.length?`<h3>탑승 기체</h3>${list.map(u=>`<a href="${unitHref(u)}">${u.id==='leonis'?`<img src="${leonis}" alt="">`:''}<span><small>${u.phase} · ${u.state}</small><strong>${u.label} ↗</strong>${u.text}</span></a>`).join('')}`:''}
      ${shots.length?`<div class="links"><small>프롤로그</small>${shots.map(s=>`<a href="${shot(s)}">${s.id} ${s.title}</a>`).join('')}</div>`:''}</section>`;
  }
  function machine(u){
    return `<article class="assignment panel" id="unit-${u.id}">${chip(byId(u.pilot).name,u.phase,'/bio')}
      <div><small>${u.state}</small><h3>${u.label}</h3><p>${u.text}</p></div>
      <div class="links">${u.id==='black'?'<a href="#prologue/08">흑기사 등장 →</a>':''}${documentButton(u.source)}</div></article>`;
  }
  function legacy(){
    return `<section class="legacy panel">
      <a class="machine-art" href="${gallery}" target="_blank" rel="noopener"><img src="${leonis}" alt="레오니스 전용기 도감 열기"><small>LEONIS　/　R15-R1　↗</small></a>
      <div>${units.filter(u=>u.en).map(u=>`<article id="unit-${u.id}">
        <a class="crew" href="${bio(u.pilot)}">${portrait(byId(u.pilot))}<span>${byId(u.pilot).name} ↗<small>${u.phase} · ${u.state}</small></span></a>
        <h3>${u.label} <small>${u.en}</small></h3><p>${u.text}</p>
        <div class="links">${u.id==='leonis'?out(gallery,'원화와 3D')+out(royal+'02-blueprint/final.svg','설계도')+'<a href="#prologue/04">수도 방어전 →</a>':`<a href="${eventHref('전용기 계승과 첫 도시 해방')}">계승 사건 →</a><a href="${bio(9)}">오스카 하이젠 ↗</a><small>노바 원화·모델 미제작</small>`}${documentButton(u.source)}</div>
      </article>`).join('')}</div>
    </section>`;
  }
  function nation(value){
    const key=countries.includes(value)?value:'roen',n=nations[key],f=standards[key];
    const roster=people.filter(p=>p.nation===key);
    const assignments=units.filter(u=>!u.en&&country(u)===key);
    return `<div class="national" style="--field:${f.colors[0]};--tone:${n.color}">
      <div class="banners">${countries.map(k=>`<a href="#nation/${k}" class="panel" style="--flag:${standards[k].colors[0]}" ${key===k?'aria-current="true"':''}>${crest(k)}<span>${nations[k].name}<small>${standards[k].mark}</small></span></a>`).join('')}</div>
      <section class="identity panel"><div class="standard"><a href="${art}factions/${n.seal}.svg" target="_blank" rel="noopener">${crest(key)}<b>${f.mark} ↗</b></a>
        <div class="swatches">${f.colors.map((color,i)=>`<div><i style="background:${color}"></i>${['바탕','문양','보조 장갑'][i]}<small>${color}</small></div>`).join('')}</div>
      </div><div class="policy">
        <div class="meta">${n.status} · ${n.capital} (지명안) · ${key==='roen'?'국명 확정':'국명 후보'}</div><h1>${n.name}</h1>
        <h3>${n.question}</h3><p>${n.text}</p><p>${n.now}</p>
        <div class="links"><a href="#world/${key}">대륙 지도 →</a><a href="${eventHref(n.event)}">관련 사건 →</a>${assignments.length?`<a href="#nation/${key}/${key==='roen'?'leonis':'black'}">탑승 기체 ↓</a>`:''}${documentButton(n.source,'역사 검토안')}</div>
      </div></section>
      <div class="row"><h2>문양과 장비</h2><small>문양·배색 확정</small>${documentButton('world/03_국가와세력.md','국가 설정')}</div>
      <div class="uniform panel"><div><p>${f.equipment}</p><p>${f.uniform}</p>
        <div class="links">${key==='roen'?out(art+'factions/white-wing.svg','백익기사단 · R 깃털')+out(art+'characters/drafts/duchy/uniforms.html','제복 시안'):''}${documentButton('guidelines/캐릭터아트가이드.md','복식 원문')}</div></div>
        ${key==='roen'?`<a href="${ranks}" target="_blank" rel="noopener"><img src="${ranks}" alt="로엔 기사단 계급별 제복 원화 확대"></a>`:''}
      </div>
      <div class="row"><h2>소속 인물</h2><small>${roster.length}명 · 후보 포함</small><a href="#cast/${key}">관계도 ↗</a></div>
      <div class="nation-crew">${roster.map(p=>`<a href="${castHref(p)}/bio">${p.id?portrait(p):''}<span>${p.name}<small>${p.role}${p.id?'':' · 후보'}</small></span></a>`).join('')}</div>
      ${key==='roen'?`<div class="row"><h2>기사단장 전용기의 계승</h2></div>${legacy()}`:''}
      ${assignments.length?`<div class="row"><h2>${key==='roen'?'독립군의 첫 기체들':'흑기사단'}</h2>${key==='roen'?'<small>관리 번호는 보급 검토안 기준</small>':''}</div><div class="assignments">${assignments.map(machine).join('')}</div>`:''}
      </div>`;
  }
  function frame(s,mini=false){
    if(s.image){
      const img=`<img src="${cg(s.image)}" alt="${mini?'':s.title+' 원화 확대'}">`;
      return mini?img:`<a href="${cg(s.image)}" target="_blank" rel="noopener">${img}<span>CG-${s.image}　원화 확대 ↗</span></a>`;
    }
    const young=`<img src="${child}" alt="">`;
    const refs={
      flags:crest('roen')+crest('empire'),
      mech:`<img src="${leonis}" alt="레오니스">`,
      promise:portrait(byId(2))+young,
      lock:`<img src="${leonis}" alt="">`+(mini?'':'<strong>추진 잠금　→　무장 잠금　→　신경 접속 제한</strong>'),
      walter:portrait(byId(8))+(mini?'':'<strong>흑기사<span>발터 크로이츠</span></strong>'),
      duel:portrait(byId(2))+portrait(byId(8)),
      years:young+portrait(byId(1))
    };
    return `<div class="still ${s.ref}">${refs[s.ref]}</div>`;
  }
  function goals(stage){
    return `<div class="goals panel"><div><small>${stage.id} · 직접 플레이 기획 ${stage.id==='ST-P00'?'2~3':'3~4'}분</small><h3>${stage.name}</h3><p>${stage.force}</p></div>
      <div><p><b>승리</b>${stage.goal}</p><p><b>재시도</b>${stage.loss}</p><small>${stage.note}</small></div></div>`;
  }
  function prologue(value){
    const s=scenes.find(v=>v.id===value)||scenes[0], i=scenes.indexOf(s);
    const prev=scenes[i-1],next=scenes[i+1],stage=stages[s.id];
    const note=s.image?'이벤트 원화 시안':s.ref==='walter'?'본편 초상 참고 · 32세 원화 미제작':s.ref==='flags'?'국가 문양 참고':['mech','lock'].includes(s.ref)?'기체 원화 참고':'인물 참고';
    const related=events.filter(e=>e.scene===s.id);
    return `<div class="scenario">
      <div class="scene-heading"><div><small>프롤로그　/　연출안 12~18분</small><h1>공국의 마지막 날</h1></div>
        <div class="pager"><a href="${prev?shot(prev):'#home'}" aria-label="${prev?'이전 장면':'처음 화면'}">←</a><b>${s.id} / 11</b><a href="${next?shot(next):eventHref('오늘 저녁은 내가 함')}" aria-label="${next?'다음 장면':'첫 출격 연표'}">→</a></div>
      </div>
      <div class="reel" aria-label="장면 선택">${scenes.map(v=>`<a href="${shot(v)}" aria-label="${v.id} ${v.title}" ${s===v?'aria-current="step"':''}><div>${frame(v,true)}<b>${v.id}</b></div><span>${stages[v.id]?.name||({'05':'친구의 부탁','10':'피난 차량'})[v.id]||v.title}</span></a>`).join('')}</div>
      <section class="screen panel">
        <div class="keyframe">${frame(s)}</div>
        <div class="direction">
          <div class="meta">${s.image?'CG-'+s.image:s.pending?'CG-'+s.pending+' 미제작':'실시간 연출안'}${s.cs?'　·　CS-'+s.cs+' 기획':''}</div>
          <h2>${s.title}</h2><small>${note}</small>
          ${s.line?`<blockquote>“${s.line}”<cite>${s.who}</cite></blockquote>`:''}
          <p>${s.beat}</p>
          ${s.id==="06"?`<div class="links"><a href="${cg("05A")}">승강장 ↗</a><a href="${cg("05")}">눈맞춤 ↗</a><a href="${cg("05C")}">작별 ↗</a></div>`:""}
          <div class="links">${s.cast.map(id=>`<a href="${bio(id)}">${byId(id).name} ↗</a>`).join('')}
          ${s.id==='03'?'<a href="#nation/empire">발테르 제국 ↗</a><a href="#nation/roen">로엔 공국 ↗</a>':''}
          </div>
        </div>
      </section>
      ${stage?goals(stage):''}
      <div class="links script-links">${related.map(e=>`<a href="${eventHref(e.title)}">연표 · ${e.title} ↗</a>`).join('')}
        ${s.cast.includes(2)?'<a href="#nation/roen/leonis">레오니스 ↗</a>':''}
        ${s.id==='11'?`<a href="${eventHref('오늘 저녁은 내가 함')}">1부 첫 출격 →</a>`:''}
        ${documentButton('drafts/프롤로그_공국의마지막날_통합대본.md','전체 대본') }
      </div>
      <div class="row"><h2>프롤로그 연출 순서</h2><small>원화 4장 · 전투 3회 · 실시간 연출 6개 기획</small></div>
      <div class="cue-list panel">${scenes.map(v=>`<a href="${shot(v)}" ${s===v?'aria-current="step"':''}>
        <b>${v.id}</b><span>${v.title}</span><small>${v.image?'CG-'+v.image+' 원화':v.pending?'CG-'+v.pending+' 미제작':''}${v.cs?'　CS-'+v.cs:''}</small>
        <p>${stages[v.id]?stages[v.id].id+' · '+stages[v.id].goal:v.line?'“'+v.line+'”':v.beat}</p></a>`).join('')}</div>
      <div class="links">${documentButton('secrets/정보공개시점.md','정보 공개 기준')}</div></div>`;
  }
  function focus(page,filter){
    if(page==='nation'){
      const u=units.find(u=>u.id===filter);
      if(u){
        const article=$('#unit-'+u.id);
        article?.classList.add('chosen');
        const pair=article?.closest('.legacy');
        if(pair&&u.id==='leonis')pair.scrollIntoView({block:'start'});
        else article?.scrollIntoView({block:'center'});
      }
    }
    if(page==='prologue'){
      const current=$('.reel [aria-current]');
      $('.reel').scrollLeft=current.offsetLeft+current.clientWidth/2-$('.reel').clientWidth/2;
    }
  }
  document.addEventListener('keydown',e=>{
    if(!document.querySelector('.scenario')||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const current=$('.reel [aria-current]');
    const link=e.key==='ArrowLeft'?current.previousElementSibling:e.key==='ArrowRight'?current.nextElementSibling:null;
    if(link){e.preventDefault();link.click();}
  });
  function records(){
    return [
      ...countries.map(k=>[nations[k].name,'국가·기체 · '+standards[k].mark,Object.values(standards[k]).join(' '),'#nation/'+k]),
      ...units.map(u=>[u.label,byId(u.pilot).name+' · '+u.phase,[u.en,u.state,u.text].join(' '),unitHref(u)]),
      ...scenes.map(s=>[s.title,'프롤로그 '+s.id+' · '+(stages[s.id]?.id||'공국의 마지막 날'),[s.line,s.beat,s.who,s.image?'CG-'+s.image:'',stages[s.id]?.name].join(' '),shot(s)])
    ];
  }
  return {script,highlights,pilots,assignment,nation,prologue,focus,records};
})();

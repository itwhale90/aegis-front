import {readGuide} from './reader.mjs';
const $=s=>document.querySelector(s);
const icons={
 play:'M6 4v16l14-8z',target:'M2 12h5m10 0h5M12 2v5m0 10v5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M11 12h2',
 next:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',out:'M6 18 18 6M6 6h12v12',close:'M5 5l14 14M5 19 19 5',
 info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v5m0-9v.5',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
 book:'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 grid:'M12 2 1 8l11 6 11-6zM2 12l10 6 10-6M2 16l10 6 10-6',
 flight:'m2 10 20-8-8 20-4-8zm8 4L22 2',
 check:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M7 12l3 3 7-7',
 units:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 hit:'m13 1-9 13h7l-1 9 10-14h-8z',person:'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 7 0 0 1 16 0'
};
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(id==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
const scenes=['01','02','04','08'];
const alts=['격납고의 레온하르트와 리베르','조종석의 부자','출격 전의 약속','불타는 공국'];
let index=0;
function step(by){
 index=(index+by+scenes.length)%scenes.length;
 $('#scene').src='/art/events/prologue/CG-'+scenes[index]+'.png';
 $('#scene').alt=alts[index];$('#slide').textContent=String(index+1).padStart(2,'0');
}
$('#next').onclick=()=>step(1);$('#prev').onclick=()=>step(-1);
async function connect(){
 const ready=await fetch('alpha.json').then(r=>r.json()).then(s=>s.ready).catch(()=>false);
 $('#alpha').href=ready?'http://127.0.0.1:4390/':'https://aegis-front-alpha.vercel.app/';
 $('#alpha span').textContent=ready?'알파 플레이':'알파 플레이 · 배포본';
}
connect();
window.addEventListener('focus',connect);
const foundry='/tools/foundry/',atlas='/story/atlas/index.html';
const tiles=[
 ['기체 제작실',foundry+'index.html','ASSEMBLY','/mechs/05-regulus/03-illustration/main.png','#6b3540','#ffac97'],
 ['기체 도감','/mech-gallery.html','MECH ARCHIVE','/mechs/09-fenrir/03-illustration/main.png','#444974','#bfc0ff'],
 ['맵 에디터','/map-editor.html','MAP EDITOR','terrain.svg','#206067','#74e6d7'],
 ['세계관 기록실',atlas,'WORLD ATLAS','/art/characters/portraits/01-hero.png','#665038','#ffce85']
];
const link=(href)=>'<a target="_blank" rel="noopener" href="'+href+'">';
$('#favorites').innerHTML=tiles.map(([label,url,tag,img,bg,accent])=>link(url).replace('<a ','<a class="tile" style="--tone:'+bg+';--accent:'+accent+'" ')+'<i>'+icon('out')+'</i><img src="'+img+'" alt=""><small>'+tag+'</small><strong>'+label+'</strong></a>').join('');
const review=[['8방향 검수','/mech-check.html?id=05-regulus','check'],['기체 편대 비교','/mech-lineup.html?unit=velka','units'],['비행 모션','/flight-lab.html','flight'],['타격 연출','/impact-lab.html','hit']];
const grid=rows=>rows.map(([label,url,key])=>link(url)+'<i>'+icon(key)+'</i>'+label+'<i>'+icon('out')+'</i></a>').join('');
$('#review').innerHTML=grid(review);
function group(id,label,entries){
 $(id).insertAdjacentHTML('beforeend','<div class="row"><h2>'+label+'</h2></div><div class="grid">'+grid(entries)+'</div>');
}
group('#tools','전장',[['웹 전장','/','target'],['맵 에디터','/map-editor.html','grid'],['전투 기체 도감','/mech-codex.html','book']]);
group('#tools','기체 제작',[['기체 제작실',foundry+'index.html','cube'],['체형과 외장',foundry+'frames/index.html','units'],['조립 예시',foundry+'examples/index.html','grid'],['도색 비교',foundry+'examples/patterns.html','units']]);
group('#tools','기체와 동작',[['전체 기체 도감','/mech-gallery.html','book'],['부위별 검수','/mech-detail.html?draft=18-rampart','check'],['부유 자세',foundry+'flight/index.html','flight'],['소총 파지',foundry+'rifle/index.html','target'],...review]);
group('#world','세계관 기록실',[['한눈에 보기',atlas,'book'],['인물 관계도',atlas+'#cast','person'],['국가와 기체',atlas+'#nation','cube'],['역사 연표',atlas+'#time','grid']]);
group('#world','스토리 제작',[['프롤로그',atlas+'#prologue','play'],['설정 자료실',atlas+'#library','book'],['인물 초상화','/art/characters/portraits/index.html','person']]);
const dialog=$('#reader');
function show(title,content){
 $('dialog strong').textContent=title;
 $('dialog article').textContent=content;
 dialog.showModal();dialog.scrollTop=0;
}
$('dialog button').onclick=()=>dialog.close();
$('#help').onclick=()=>show('실행 안내','Windows에서 게임을 시작하려면 프로젝트의 Run-Game.cmd를 실행하세요.\n\nRun-Studio.cmd는 이 화면을 열고 로컬 Alpha 웹 빌드가 있으면 함께 시작합니다. 알파 플레이에 ‘배포본’이 표시되면 온라인 버전이 열립니다. PC판과 웹 버전은 별도로 저장됩니다.\n\n세계관 기록실에는 미공개 설정과 스포일러가 포함되어 있습니다.');
let catalog,mode='docs';
function render(){
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 const items=catalog[mode].filter(path=>path.toLowerCase().includes($('#search').value.trim().toLowerCase()));
 const box=$('#results');box.replaceChildren();
 for(const path of items){
  const docs=mode==='docs';
  const entry=document.createElement(docs?'button':'a');
  entry.className='entry';
  const section=document.createElement('small');
  const parts=path.split('/'),name=parts.pop();
  section.textContent=parts.join(' / ')|| (docs?'프로젝트':'이전 시안');
  const arrow=document.createElement('i');arrow.innerHTML=icon(docs?'book':'out');
  entry.append(section,name.replace(/\.(md|html)$/,'').replaceAll('_',' '),arrow);
  if(docs)entry.onclick=async()=>{
   try{
    const r=await fetch('/'+path);
    if(!r.ok)throw Error();
    const text=await r.text();
    show(path,'');readGuide($('dialog article'),text,r.url);
   }catch{show(path,'문서를 열 수 없습니다. 파일 경로를 확인하세요.')}
  };
  else{entry.href='/'+path;entry.target='_blank';entry.rel='noopener'}
  box.append(entry);
 }
 if(!items.length)box.textContent='검색 결과가 없습니다.';
}
$('#search').oninput=()=>{if(catalog)render()};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;$('#search').value='';if(catalog)render()};
async function route(){
 const id=['tools','world','library'].includes(location.hash.slice(1))?location.hash.slice(1):'home';
 for(const el of document.querySelectorAll('main > [id]'))el.hidden=el.id!==id;
 for(const a of document.querySelectorAll('nav a'))if(a.hash==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 window.scrollTo(0,0);
 if(id!=='library')return;
 try{catalog??=await fetch('catalog.json').then(r=>r.json());render()}
 catch{$('#results').textContent='로컬 자료 목록을 읽지 못했습니다. Run-Studio.cmd를 다시 실행하세요.'}
}
window.addEventListener('hashchange',route);route();

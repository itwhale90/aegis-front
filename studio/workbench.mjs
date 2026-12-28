import {icon} from './icons.mjs';

export const workspaces=[
 ['review','자료 대조','check','원화 · 대사 · 적용 근거',['헤론','CG','프롤로그','기체','인물']],
 ['script','대본 연구실','story','신구 대본 · 인물별 말투',['언어 설계서','대사','감수','화법']],
 ['vfx','이펙트 연구실','target','헤론 · 발사와 차단 비교',['VFX','중포','실드','방패']],
 ['audio','사운드 연구실','audio','효과음 · 배경음악 비교',['소리','음량','BGM','SFX']],
 ['editor','원본 편집','doc','Alpha 2 · 변경 검토와 복원',['대사','이미지','능력치','배치','백업']],
 ['ops','빌드 · 검증','target','Git 변경 · 검사와 인계',['테스트','미참조','자동화','인계','로그']]
].map(([category,name,icon,source,tags])=>({kind:'workspace',url:'@'+category,category,name,icon,source,tags}));

let token;
async function request(action,data={},session='v4'){
 const res=await fetch('/studio/api/'+action,{method:'POST',redirect:'error',cache:'no-store',
  headers:{'Content-Type':'application/json','X-Studio':session},body:JSON.stringify(data)});
 if(res.status===403)token=null;
 if(!res.headers.get('content-type')?.startsWith('application/json'))throw Error('로컬 서버를 종료하고 Run-Studio.cmd로 다시 실행하세요.');
 const value=await res.json();
 if(!res.ok)throw Object.assign(Error(value.message||'요청을 처리하지 못했습니다.'),{status:res.status,current:value.current,key:value.key});
 return value;
}
async function api(action,data){
 if(!token)token=(await request('session')).session;
 return request(action,data,token);
}
export function projectSummary(host,hosted){
 host.innerHTML=workspaces.map(p=>'<a href="#'+p.category+'">'+icon(p.icon)+'<span><b>'+p.name+'</b><small>'+(hosted&&!['review','audio','vfx'].includes(p.category)?'로컬 PC 전용':p.source)+'</small></span>'+icon('next')+'</a>').join('');
 if(hosted)return;
 const line=document.createElement('a');
 line.href='#ops';line.className='production-line';
 line.textContent='작업 폴더 확인 중…';host.append(line);
 api('overview').then(({git,jobs})=>{
  const current=jobs[0],label={running:'진행 중',failed:'실패',success:'성공',interrupted:'중단'};
  line.textContent=git.error?'Git 기록 확인 필요':git.branch+' · '+git.head.slice(0,7)+'   /   변경 '+git.total+'건'+
   (git.areas.length?'   ·   '+git.areas.slice(0,3).map(a=>a.area+' '+a.count).join('   ·   '):'');
  if(current)line.textContent+='   /   최근 실행   '+current.label+' · '+label[current.status];
 }).catch(e=>line.textContent=e.message);
}
export async function mountWorkspace(host,mode,options){
 const {hosted,open,notify}=options;
 host.classList.add('wb');host.dataset.mode=mode;
 const main=document.createElement('div');
 main.className='wb-main';host.replaceChildren(main);
 if(hosted&&!['review','audio','vfx'].includes(mode)){
  main.innerHTML='<h1>'+workspaces.find(p=>p.category===mode).name+'</h1><div class="wb-card"><h2>로컬 PC에서 사용할 수 있습니다</h2><p>프로젝트 폴더의 Run-Studio.cmd를 실행하세요. 공개 테스트에서는 원본 저장과 작업 실행을 지원하지 않습니다.</p><a href="#review">자료 대조 열기 ›</a></div>';
  return;
 }
 main.textContent='자료를 불러오는 중…';
 try{
  if(mode==='vfx'){
   const {mountVfx}=await import('./vfx.mjs');
   if(host.isConnected)await mountVfx(main,{host,notify});
  }else if(mode==='audio'){
   const {mountAudio}=await import('./audio-ui.mjs');
   const data=hosted?await fetch('/art/audio/catalog.json').then(r=>r.json()):await api('audio');
   if(host.isConnected)mountAudio(main,{host,api,hosted,data,notify});
  }else if(mode==='review'){
   const {mountReview}=await import('./review.mjs');
   const fetchReview=()=>hosted?fetch('/studio/review.json').then(r=>r.json()):api('review');
   const bar=document.createElement('div');
   bar.className='wb-line wb-summary';
   const label=document.createElement('strong'),refresh=document.createElement('button');
   const area=document.createElement('div');
   label.textContent=hosted?'공개 테스트 · 배포 시점 기준':'Alpha 2 · 원본 기준';
   refresh.textContent='다시 대조';
   bar.append(label,refresh);main.replaceChildren(bar,area);
   let cleanup=null;
   host.dispose=()=>cleanup?.();
   async function load(){
    refresh.disabled=true;
    try{
     const data=await fetchReview();
     if(!host.isConnected)return;
     cleanup?.();area.replaceChildren();
     cleanup=mountReview(area,{data,open,notify,hosted});
     label.textContent=hosted?'공개 테스트 · 배포 시점 기준':'Alpha 2 · '+new Date().toLocaleTimeString('ko-KR')+' 대조';
    }catch(e){label.textContent=e.message}
    finally{refresh.disabled=false}
   }
   refresh.onclick=load;
   host.onReturn=()=>{if(host.dataset.stale){delete host.dataset.stale;load()}};
   await load();
  }else{
   const {mount}=mode==='ops'?await import('./ops-ui.mjs'):await import('./editor-ui.mjs');
   if(!host.isConnected)return;
   await mount(main,{host,api,notify,saved(){
    const review=document.querySelector('.wb[data-mode="review"]');
    if(review)review.dataset.stale='true';
   }});
  }
 }catch(e){
  main.textContent=e.message;
  const retry=document.createElement('button');retry.textContent='다시 시도';
  retry.onclick=()=>mountWorkspace(host,mode,options);main.append(retry);
 }
}

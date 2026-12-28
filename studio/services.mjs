// Only probe the known loopback services. Tests may select a different local
// Studio port without changing the game endpoint.
const port=process.env.AEGIS_STUDIO_PORT??'4179';
if(!/^[1-9]\d{0,4}$/.test(port)||Number(port)>65535||port==='4392')
 throw Error('AEGIS_STUDIO_PORT에는 게임 포트 4392를 제외한 1~65535 사이의 숫자를 입력하세요.');
export const studioPort=Number(port);
export const studioURL='http://127.0.0.1:'+port+'/studio/';
export const studioHealth={app:'aegis-front-studio',api:8};
export const alpha2URL='http://127.0.0.1:4392/';

// An older server may serve today's HTML from disk while still returning the
// raw registry array instead of the live catalog. Don't reuse it or kill it.
export async function studioStatus(){
 try{
  const res=await fetch(studioURL+'health.json',{redirect:'error',signal:AbortSignal.timeout(1200)});
  if(!res.ok)return 'occupied';
  const info=await res.json();
  if(info?.app!==studioHealth.app)return 'occupied';
  return info.api===studioHealth.api?'ready':'incompatible';
 }catch(error){
  return error.cause?.code==='ECONNREFUSED'?'offline':'occupied';
 }
}
export async function available(url){
 if(url===studioURL)return (await studioStatus())==='ready';
 if(url!==alpha2URL)return false;
 try{
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1200)});
  if(!res.ok)return false;
  return (await res.text()).includes('<title>AEGIS FRONT · ALPHA 2 ·');
 }catch{return false}
}

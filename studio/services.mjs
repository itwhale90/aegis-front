// Only probe the known loopback services. The browser cannot execute commands.
export const studioURL='http://127.0.0.1:4179/studio/';
export const alphaURL='http://127.0.0.1:4390/';
export const alpha2URL='http://127.0.0.1:4392/';
export async function available(url){
 if(![studioURL,alphaURL,alpha2URL].includes(url))return false;
 try{
  const res=await fetch(url===studioURL?url+'health.json':url,{redirect:'error',signal:AbortSignal.timeout(1200)});
  if(!res.ok)return false;
  if(url===studioURL)return (await res.json()).app==='aegis-front-studio';
  const title=url===alpha2URL?'ALPHA 2':'ALPHA';
  return (await res.text()).includes('<title>AEGIS FRONT · '+title+' ·');
 }catch{return false}
}

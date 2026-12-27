// Only probe the two loopback services. The browser cannot execute commands.
export const studioURL='http://127.0.0.1:4179/studio/';
export const alphaURL='http://127.0.0.1:4390/';
export async function available(url){
 try{
  const res=await fetch(url===studioURL?url+'health.json':url,{redirect:'error',signal:AbortSignal.timeout(1200)});
  return res.ok && (url===studioURL?(await res.json()).app==='aegis-front-studio':(await res.text()).includes('<title>AEGIS FRONT · ALPHA'));
 }catch{return false}
}

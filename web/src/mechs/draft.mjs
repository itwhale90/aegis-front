// Keep metadata, artwork and motion under the same root, including redirects
// from the local server to a pre-migration draft.
export async function readDraft(id){
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('잘못된 기체 번호');
 const root=new URL('../../../',import.meta.url);
 const file=stage=>new URL(stage+'/'+id+'/mech.json',root);
 const current=file('production/drafts'),previous=file('tmp');
 let response=await fetch(current);
 if(response.status===404)response=await fetch(previous);
 if(!response.ok)throw Error('기체 시안을 읽을 수 없습니다. '+id);
 const mech=await response.json();
 if(mech.id!==id)throw Error('시안의 기체 번호가 일치하지 않습니다.');
 const dir=new URL('.',response.url);
 const preview=response.url===previous.href?new URL('compare.html',dir):new URL('mech-check.html?draft='+id,root);
 return {mech,dir,preview};
}

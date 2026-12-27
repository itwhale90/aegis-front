// Keep tabs keyed by the full local URL. The page registry, never user input,
// decides which HTML documents are allowed in the workspace.
export function targetsFor(pages,mechs){
 const paths=new Map(),targets=new Map();
 for(const p of pages){
  if(!p.registered||p.display!=='embedded'||p.kind!=='page')continue;
  const path=p.url.split(/[?#]/)[0];
  if(!paths.has(path)||p.url===path)paths.set(path,p);
 }
 const names=new Map(mechs.filter(m=>m.detailPage).map(m=>[m.id,m.name]));
 const viewers=['mech-viewer','mech-check'];
 function match(key){
  if(!key.startsWith('/')||key.startsWith('//')||/[\\\x00-\x1f]/.test(key))return;
  const path=key.split(/[?#]/)[0],p=paths.get(path);
  if(!p)return;
  const url=new URL(key,'http://localhost');
  const id=url.searchParams.get('id');
  let name=p.name;
  if(viewers.includes(p.id)){
   if(!id||!/^[\da-z-]+$/.test(id)||names.size&&!names.has(id))return;
   name=(names.get(id)||id)+' · '+(p.id==='mech-viewer'?'3D':'8방향');
  }else if(p.id==='atlas'){
   const [section,scene]=url.hash.slice(1).split('/');
   const entry=pages.find(v=>v.url===path+'#'+section);
   if(entry){
    const suffix=section==='prologue'&&scene?' · '+scene:'';
    return {...entry,url:key,name:entry.name+suffix};
   }
  }else{
   const detail=['kit','example','weapon','pose','frame','q','draft'].map(k=>url.searchParams.get(k)).filter(Boolean);
   if(detail.length)name+=' · '+detail.join(' / ');
  }
  return {...p,url:key,name};
 }
 for(const [path,p] of paths){
  if(viewers.includes(p.id))for(const id of names.keys()){
   const url=path+'?id='+id;
   const item=match(url);
   if(item)targets.set(url,{...item,tags:[...item.tags,id,p.name]});
  }
 }
 return {match,targets};
}

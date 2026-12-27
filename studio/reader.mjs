// Only render the blocks needed by the project guides. Never insert markup from a file.
function inline(el,line,base){
 let pos=0;
 for(const match of line.matchAll(/\[([^\]]+)\]\((?:<([^>]+)>|([^)]+))\)|\x60([^\x60]+)\x60|\*\*([^*]+)\*\*/g)){
  el.append(line.slice(pos,match.index));
  const [,label,angle,path,code,bold]=match;
  const part=document.createElement(label?'a':code?'code':'strong');
  part.textContent=label||code||bold;
  if(label){
   try{
    const url=new URL(angle||path,base);
    if(url.origin===location.origin&&(/\.(?:cmd|ps1|bat)$/i.test(url.pathname)||url.pathname.endsWith('/')&&url.pathname!=='/'&&url.pathname!=='/studio/')){
     part.replaceChildren(document.createTextNode(label));part.title=decodeURI(url.pathname.slice(1));
    }else if(['http:','https:'].includes(url.protocol)){
     part.href=url.href;part.target='_blank';part.rel='noopener noreferrer';
    }
   }catch{}
  }
  el.append(part);pos=match.index+match[0].length;
 }
 el.append(line.slice(pos));
}
export function readGuide(article,text,url){
 const content=document.createDocumentFragment();
 let block,table;
 for(const raw of text.split(/\r?\n/)){
  if(raw.startsWith('\x60\x60\x60')){
   if(block)block=null;
   else{block=document.createElement('pre');content.append(block)}
   continue;
  }
  if(block){block.append(raw+'\n');continue}
  const line=raw.trim();
  if(line.startsWith('|')&&line.endsWith('|')){
   if(/^\|[\s|:-]+\|$/.test(line))continue;
   const header=!table;
   if(!table){
    const wrapper=document.createElement('div');
    table=document.createElement('table');wrapper.append(table);content.append(wrapper);
   }
   const row=table.insertRow();
   for(const value of line.slice(1,-1).split('|')){
    const cell=document.createElement(header?'th':'td');
    inline(cell,value.trim(),url);row.append(cell);
   }
   continue;
  }
  table=null;
  if(!line)continue;
  const title=line.match(/^(#{1,6})\s+(.+)/);
  const node=document.createElement(title?'h'+Math.min(4,title[1].length):'p');
  inline(node,title?title[2]:line.replace(/^- /,'• '),url);
  content.append(node);
 }
 article.replaceChildren(content);
}

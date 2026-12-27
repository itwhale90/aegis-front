// Only render the blocks needed by the project guides. Never insert markup from a file.
function inline(el,line,base){
 let pos=0;
 for(const match of line.matchAll(/(!?)\[([^\]]*)\]\((?:<([^>]+)>|([^)]+))\)|\x60([^\x60]+)\x60|\*\*([^*]+)\*\*/g)){
  el.append(line.slice(pos,match.index));
  const [,image,label,angle,path,code,bold]=match;
  const part=document.createElement(label!=null?'a':code?'code':'strong');
  part.textContent=label||code||bold||angle||path;
  if(label!=null){
   try{
    const url=new URL(angle||path,base);
    if(url.origin===location.origin&&/\.(?:cmd|ps1|bat)$/i.test(url.pathname)){
     part.title=decodeURI(url.pathname.slice(1));
    }else if(['http:','https:'].includes(url.protocol)){
     part.href=url.href;part.target='_blank';part.rel='noopener noreferrer';
     if(image&&url.origin===location.origin&&/\.(?:png|jpe?g|webp|svg|gif)$/i.test(url.pathname)){
      const img=document.createElement('img');
      img.loading='lazy';img.alt=label||'그림';img.src=url.href;
      part.replaceChildren(img);
     }
    }
   }catch{}
  }
  el.append(part);pos=match.index+match[0].length;
 }
 el.append(line.slice(pos));
}
export function readGuide(article,text,url){
 const content=document.createDocumentFragment();
 let block,table,lineNo=0;
 const slugs=new Set();
 for(const raw of text.split(/\r?\n/)){
  lineNo++;
  if(raw.startsWith('\x60\x60\x60')){
   table=null;
   if(block)block=null;
   else{block=document.createElement('pre');block.dataset.line=lineNo;content.append(block)}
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
   row.dataset.line=lineNo;
   for(const value of line.slice(1,-1).split('|')){
    const cell=document.createElement(header?'th':'td');
    inline(cell,value.trim(),url);row.append(cell);
   }
   continue;
  }
  table=null;
  if(!line)continue;
  const title=line.match(/^(#{1,6})\s+(.+)/);
  const node=document.createElement(title?'h'+title[1].length:line.startsWith('>')?'blockquote':line==='---'?'hr':'p');
  node.dataset.line=lineNo;
  if(line!=='---')inline(node,title?title[2]:line.replace(/^>\s?/,'').replace(/^- /,'• '),url);
  if(title){
   const slug=node.textContent.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s/g,'-');
   let name=slug,i=1;
   while(slugs.has(name))name=slug+'-'+i++;
   slugs.add(name);node.dataset.anchor=name;
  }
  content.append(node);
 }
 article.replaceChildren(content);
}

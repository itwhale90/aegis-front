export function pavement({x,y,kind},map){
 const {tiles}=map;
 const road=(x,y)=>tiles[y]?.[x]==='road';
 const c=document.createElement('canvas');c.width=c.height=48;
 const g=c.getContext('2d');
 let seed=(x+1)*2311+y*3137;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const rect=(color,...args)=>{g.fillStyle=color;g.fillRect(...args);};
 const asphalt=road(x,y);
 rect(asphalt?'#424e59':kind==='high'?'#85969a':'#838989',0,0,48,48);
 if(asphalt){
  for(let i=0;i<4;i++){
   const dx=[0,1,0,-1][i],dy=[-1,0,1,0][i];
   if(!road(x+dx,y+dy)&&tiles[y+dy]?.[x+dx]){
    rect('#303e46',0,0,48,3);rect('#afbab3',0,0,48,1);rect('#d6d2b2',0,5,48,1);
   }else{
    rect('#dbaa54',23,0,2,11);rect('#252d3450',11,0,3,22);rect('#252d343b',34,0,3,22);
   }
   g.translate(48,0);g.rotate(Math.PI/2);
  }
  if(road(x-1,y)&&road(x,y+1))for(let i=0;i<6;i++)rect('#d7d8caaa',5+i*7,36,4,6);
 }else{
  rect('#606d70',0,0,48,1);rect('#9ba59e',0,1,48,1);
  let joint=(y%2)*24;
  rect('#626d70',joint,0,1,48);rect('#9da6a1',joint+1,2,1,46);
  if((x+y*3)%7===0){
   rect('#b2bab1',4,6,17,10);rect('#45545a',4,5,17,10);
   for(let i=0;i<5;i++)rect('#202b32',6+3*i,7,2,6);
  }
  if((x*7+y)%3===0){
   let u=30;for(let i=0;i<20;i++){u+=Math.floor(rand()*3)-1;rect('#36404a88',u,i,1,1);}
  }
  if(kind==='high'&&map.heights[y+1]?.[x]<map.heights[y][x]&&tiles[y+1]?.[x]!=='stairs'){
   rect('#28343a',0,43,48,5);
   for(let i=0;i<48;i+=8)for(let n=0;n<4;n++)rect('#efb85d',i+n,43+n,4,1);
  }
  if(kind==='stairs')for(let i=0;i<6;i++){
   rect('#47585e',0,8*i,48,4);rect('#ced0b8',0,8*i+4,48,1);rect('#f4b652',3,8*i,2,8);
  }
  if(road(x,y-1)||road(x,y+1))rect('#dccba4',0,road(x,y-1)?3:44,48,1);
 }
 for(let i=0;i<240;i++)rect(rand()<.5?'#11142318':'#f6f6dd15',rand()*48|0,rand()*48|0,i%5?1:3,1);
 for(const b of map.buildings){
  const d=Math.abs(Math.floor(b.x)-x)+Math.abs(Math.floor(b.y)-y);
  if(d!==1)continue;
  for(let i=0;i<9;i++)rect('#10182619',Math.floor(b.x)>x?48-i:0,Math.floor(b.y)>y?48-i:0,Math.floor(b.x)===x?48:i,Math.floor(b.y)===y?48:i);
 }
 return c;
}

// Decorative industrial belt. The projection and origin match the tactical
// floor but scenery has no logical cells, hit areas or gameplay state.
const apron=1160;
let belt,canvas,last='',plumes=[];
function paintBelt(p,map){
 const W=map.width,H=map.height;
 const w=p.width+2*apron,h=p.height+2*apron;
 const scale=Math.min(.52,1960/Math.max(w,h));
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 const c=canvas.getContext('2d');
 c.scale(canvas.width/w,canvas.height/h);
 c.translate(apron,apron);
 const origin=p.ground(0,0),vx=p.vector(80,0),vy=p.vector(0,80);
 const point=(x,y,z=0)=>[origin.x+vx.x*x+vy.x*y,origin.y+vx.y*x+vy.y*y-z*p.verticalScale];
 const path=(points,color,stroke)=>{
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();c.fillStyle=color;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke()}
 };
 const line=(points,color,width)=>{
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
 };
 const slab=(x,y,dx,dy,z,color,edge)=>path([point(x,y,z),point(x+dx,y,z),point(x+dx,y+dy,z),point(x,y+dy,z)],color,edge);
 function box(x,y,dx,dy,z,height,roof='#54646a',dark='#243239',light='#35474f'){
  const corners=[[x,y],[x+dx,y],[x+dx,y+dy],[x,y+dy]];
  const base=corners.map(([a,b])=>point(a,b,z)),top=corners.map(([a,b])=>point(a,b,z+height));
  for(const [i,n] of [[0,[0,-1]],[1,[1,0]],[2,[0,1]],[3,[-1,0]]]){
   const face=p.vector(...n),j=(i+1)%4;
   if(face.y>0)path([base[i],base[j],top[j],top[i]],face.x>0?dark:light,'#13232d');
  }
  path(top,roof,'#182932');
  line([...top,top[0]],'#abc1bc59',1.7);
 }
 function pipe(x,y,z,x2,y2,z2,r=7){
  const a=point(x,y,z),b=point(x2,y2,z2);
  line([a,b],'#13232a',r+4);
  line([a,b],'#586971',r);
  line([[a[0],a[1]-r*.26],[b[0],b[1]-r*.26]],'#96a29e',1.6);
 }
 function beacon(x,y,z,r=7){
  const [a,b]=point(x,y,z),glow=c.createRadialGradient(a,b,1,a,b,22);
  glow.addColorStop(0,'#ffc169a0');glow.addColorStop(1,'#ff984100');
  c.fillStyle=glow;c.fillRect(a-22,b-22,44,44);
  c.fillStyle='#ffce78';c.fillRect(a-r/2,b-2,r,4);
 }
 const ellipse=(x,y,z,r,color)=>{
  const [a,b]=point(x,y,z);c.fillStyle=color;c.beginPath();
  c.ellipse(a,b,r,r*Math.hypot(p.vector(1,0).y,p.vector(0,1).y),0,0,Math.PI*2);c.fill();
 };
 const jobs=[];
 const add=(x,y,draw)=>jobs.push({depth:point(x,y)[1],draw});
 // Recessed service apron, paired rails and a continuation of the east-west road.
 const ground=-23;
 slab(-17,-17,W+34,H+34,ground,'#33444a');
 for(let i=-16;i<=W+16;i+=2)line([point(i,-16,ground),point(i,H+16,ground)],'#24343b',1.5);
 for(let j=-16;j<=H+16;j+=2)line([point(-16,j,ground),point(W+16,j,ground)],'#24343b',1.5);
 const road=map.tiles.findIndex(row=>row.every(t=>t==='road'));
 if(road>=0){
  slab(-18,road,W+36,1,ground,'#222f35');
  for(const dy of [.08,.92])slab(-18,road+dy,W+36,.025,ground,'#797456');
  for(let i=-18;i<W+18;i++)slab(i,road+.48,.49,.035,ground,'#baa36b');
 }
 for(const j of [-1.65,H+1.4]){
  slab(-18,j-.24,W+36,.65,ground,'#192930');
  for(let i=-14;i<W+14;i+=.24)slab(i,j-.2,.08,.54,ground,'#3f4949');
  for(const dy of [-.09,.22])slab(-18,j+dy,W+36,.045,ground,'#697876');
 }
 // A deterministic yard layout stays fixed in world space during camera rotation.
 let seed=718;
 const next=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let y=-13;y<H+12;y+=3.25)for(let x=-13;x<W+12;x+=3.25){
  if(x+2.7>-.7&&x<W+.7&&y+2.7>-.7&&y<H+.7)continue;
  if(road>=0&&y+2.7>road-.2&&y<road+1.2)continue;
  if(y<=H+1.8&&y+2.7>=H+1||y<=-1.2&&y+2.7>=-2)continue;
  const kind=next(),height=48+Math.floor(next()*55);
  const dx=2.1+next()*.6,dy=1.5+next()*.8;
  // Distant sheds fade into the fog. Skip roof fittings and extra draw calls there.
  const far=x+dx<-5||x>W+5||y+dy<-5||y>H+5;
  slab(x+.33,y+.18,dx+.45,dy+.26,ground,'#14232ba8');
  add(x+dx/2,y+dy/2,()=>{
   const z=height+ground;
   if(far){
    box(x,y,dx,dy,ground,kind<.27?23:height);
    return;
   }
   if(kind<.27){
    for(let a=0;a<3;a++)for(let b=0;b<2;b++){
     const X=x+a*.77,Y=y+b*1.2;
     box(X,Y,.69,1.1,ground,23,a===1?'#836849':'#455b66');
     for(let k=1;k<6;k++)slab(X+.05,Y+k*.17,.59,.04,0,'#20334470');
    }
    return;
   }
   box(x,y,dx,dy,ground,height,'#475860');
   box(x-.025,y-.025,dx+.05,dy+.05,z-10,9,'#5a696c','#614a32','#826741');
   slab(x+.09,y+.09,dx-.18,dy-.18,z,'#374951','#6a7a79');
   for(let a=.2;a<dx-.1;a+=.23)slab(x+a,y+.18,.046,dy-.36,z,'#52626a');
   for(const [ox,oy] of [[.21,.16],[.21,dy-.64]]){
    box(x+ox,y+oy,.58,.48,z,12,'#728585');
    ellipse(x+ox+.29,y+oy+.24,z+12,14,'#1c3036');
    ellipse(x+ox+.29,y+oy+.24,z+12,7,'#516463');
   }
   for(let i=.2;i<dx-.2;i+=.32){
    const Y=p.vector(0,1).y>0?y+dy:y;
    line([point(x+i,Y,z-21),point(x+i+.2,Y,z-21)],'#bc9254',4);
   }
   for(const off of [.12,.33])pipe(x+.86,y+off,z+8,x+dx-.1,y+off,z+8);
   if(kind>.62){
    const a=x+dx-.54,b=y+dy-.52;
    box(a-.32,b-.32,.64,.64,z,20);
    const chimney=z+88;
    pipe(a,b,z+20,a,b,chimney,29);
    for(const d of [12,36])line([point(a,b,chimney-d),point(a,b,chimney-d-10)],'#905847',29);
    ellipse(a,b,chimney,17,'#8b9086');ellipse(a,b,chimney,12,'#10222c');
    beacon(a,b,chimney-5);
    plumes.push(point(a,b,chimney));
   }else{
    box(x+1,y+.58,dx-1.2,.6,z,12,'#51646e');
    beacon(x+dx,y,z);
   }
  });
 }
 // Broken maintenance viaduct beside the rail line. Keep its silhouette off the floor.
 const gap=5;
 for(let i=-10;i<W+10;i++){
  const y=-3.06;
  if(i===gap||i===gap+1){
   for(let n=0;n<4;n++)box(i+n*.23,y+.22+(n%2)*.46,.2,.29,ground,7+n,'#615957');
   continue;
  }
  const end=i===gap-1||i===gap+2;
  add(i+.5,y+.54,()=>{
   if(i%3===1||end)box(i+.32,y+.12,.37,.82,ground,58,'#515c61');
   box(i,y,1,1.08,35,13,'#344149');
   slab(i+.12,y+.53,.54,.04,49,'#c4a879');
   for(const dy of [.04,1])box(i,y+dy,1,.05,48,9,'#788888');
   if(end){
    const edge=i===gap-1?i+1:i;
    for(let n=0;n<6;n++){
     const dy=y+.1+n*.15;
     line([point(edge,dy,42),point(edge+(i<gap?1:-1)*(.1+n%3*.08),dy,36-n*2)],'#112128',4);
     slab(i+.08+n*.14,y+.05,.065,.1,58,'#ffb64f');
    }
    beacon(edge,y+.09,60);
   }
  });
 }
 for(const x of [-.52,W+.52]){
  for(let y=-12;y<H+12;y+=2){
   if(y===road)continue;
   add(x,y+1,()=>{
    box(x-.15,y,.32,.19,ground,15);
    for(const a of [-.09,.09])pipe(x+a,y,-7,x+a,y+2,-7,9);
   });
  }
 }
 for(const y of [-.55,H+.45])for(let x=-12;x<W+12;x+=2){
  if(x===-2||x===W)continue;
  add(x+1,y,()=>{
   box(x,y,1.95,.25,ground,13,'#546269');
   if(x%4===0){box(x,y,.14,.22,-10,10);beacon(x+.07,y+.12,0)}
  });
 }
 jobs.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
 // Keep the outer terrain below the board in value, feather it into fog at distance.
 const haze=c.createRadialGradient(p.width/2,p.height/2,40,p.width/2,p.height/2,Math.max(p.width,p.height)*.5+apron);
 haze.addColorStop(0,'#12242c44');haze.addColorStop(.48,'#192f3c90');haze.addColorStop(.82,'#1a2830ee');haze.addColorStop(1,'#1a2830');
 c.fillStyle=haze;c.fillRect(-apron,-apron,w,h);
 if(!canvas.isConnected)belt.append(canvas);
 while(belt.childElementCount>plumes.length+1)belt.lastElementChild.remove();
 for(const [i,[x,y]] of plumes.entries()){
  const smoke=belt.children[i+1]??document.createElement('i');
  smoke.style.cssText='left:'+100*(x+apron)/w+'%;top:'+100*(y+apron)/h+'%;width:'+12800/w+'%;animation-delay:'+(-Math.abs(x)%7)+'s';
  if(!smoke.isConnected)belt.append(smoke);
 }
}
export function renderFringe(board,s,p,size,map){
 if(!p.iso||s.mapId!=='factory'){
  if(belt)belt.hidden=true;
  return;
 }
 if(!belt){
  belt=document.createElement('div');belt.id='industrial-belt';belt.setAttribute('aria-hidden','true');
  canvas=document.createElement('canvas');board.closest('#map-stage').prepend(belt);
 }
 belt.hidden=false;
 const key=[p.vector(1,0).x,p.vector(1,0).y,p.verticalScale].join('/');
 if(last!==key){plumes=[];paintBelt(p,map);last=key}
 belt.style.width=(p.width+2*apron)*size/80+'px';
 belt.style.height=(p.height+2*apron)*size/80+'px';
}

import {artPath} from '../../../core/battle/roster.mjs';
// World effects use SVG units. Labels and the impulse stay legible in overview.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
export const defaults={enhanced:true,cutin:true,zoom:100,wave:100,hold:100,recoil:100,size:100};
export function impactMetrics(scale,settings=defaults){
 const px=1/Math.max(.1,scale||1);
 return settings.enhanced?{
  size:clamp(px*.92,1,2.45)*settings.size/100,
  font:clamp(15*scale,14,19)*px,
  recoil:clamp(px*.83,1,2.2)*settings.recoil/100,
  hold:settings.hold/100
 }:{size:1,font:16,recoil:1,hold:1};
}
export function beamDelay(origin,cell){
 return Math.max(0,Math.abs(cell.x-origin.x)+Math.abs(cell.y-origin.y)-1)*24;
}
const ns='http://www.w3.org/2000/svg';
function shape(parent,tag,attrs){
 const node=document.createElementNS(ns,tag);
 for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
 parent.append(node);return node;
}

export function impactLayer(svg,worldRoot,settings,speed=1){
 const world=worldRoot?.closest('#board-wrap,.impact-stage'),stage=world?.parentElement;
 const metrics=impactMetrics(svg.getScreenCTM()?.a,settings);
 const effects=[],nodes=[];
 const track=(node,frames,duration,id)=>{
  effects.push(node.animate(frames,{duration:duration/speed,id,easing:'ease-out',fill:'forwards'}));
 };
 let kicked=false;
 function kick(point,angle,finish){
  if(!world||kicked||!settings.zoom)return;
  kicked=true;
  const p=new DOMPoint(point.x,point.y).matrixTransform(svg.getScreenCTM());
  const r=world.getBoundingClientRect(),rad=angle*Math.PI/180;
  const origin=(p.x-r.left)+'px '+(p.y-r.top)+'px';
  const power=settings.zoom/100*(finish?1.45:1);
  const keys=[[0,0,0],[.16,1,1],[.38,-.54,.8],[.62,.22,.42],[1,0,0]];
  track(world,keys.map(([offset,k,z])=>({offset,transformOrigin:origin,
   transform:'translate('+Math.cos(rad)*k*power*3+'px,'+Math.sin(rad)*k*power*3+'px) scale('+(1+power*z*.036)+')'})),215,'impact-camera');
  const shade=document.createElement('div');
  shade.className='impact-shade';
  shade.style.background='radial-gradient(circle at '+origin+',transparent 36px,rgba(6,8,19,.44) 260px)';
  world.append(shade);nodes.push(shade);
  track(shade,[{opacity:0},{opacity:1,offset:.16},{opacity:0}],215,'impact-vignette');
 }
 function burst(point,angle,color,{heavy=false,finish=false,beam=false}={}){
  if(!settings.enhanced)return;
  if((heavy||finish)&&!beam)kick(point,angle,finish);
  if(!settings.wave)return;
  const scale=metrics.size*(heavy||finish?1:.6)*settings.wave/100;
  const group=shape(svg,'g',{'data-impact-wave':finish?'finish':heavy?'heavy':'light',
   transform:'translate('+point.x+' '+point.y+') rotate('+angle+') scale('+scale+')'});
  nodes.push(group);
  const ring=shape(group,'ellipse',{rx:13,ry:18,stroke:color,'stroke-width':2.5,fill:'none'});
  track(ring,[{opacity:1,transform:'scale(.2)'},{opacity:0,transform:'scale(1.88)'}],220,'shockwave');
  const flash=shape(group,'path',{d:'M-28 0L-5 -3L-2 -14L2 -4L29 0L3 3L0 13L-3 3Z',fill:'#fffce8'});
  track(flash,[{opacity:1},{opacity:0}],98,'contact');
  for(let i=0;i<(finish?10:5);i++){
   const a=i*137-40;
   const shard=shape(group,'path',{d:'M0 0L6 -2H13L8 1Z',fill:i%2?color:'#fff9cd'});
   const fly=x=>'rotate('+a+'deg) translateX('+x+'px)';
   track(shard,[{transform:fly(3),opacity:1},{transform:fly(20+i%4*5),opacity:0}],155+i%3*35,'armor-spark');
  }
 }
 function claw(point,angle){
  if(!settings.enhanced)return;
  const g=shape(svg,'g',{'data-claw-trail':'',transform:'translate('+point.x+' '+point.y+') rotate('+angle+') scale('+Math.min(1.4,metrics.size)+')'});
  nodes.push(g);
  for(const offset of [-6,0,6]){
   const swipe=shape(g,'path',{d:'M-12 -23 Q16 -6 9 21',transform:'translate('+offset+' '+(-offset*.4)+')',
    fill:'none',stroke:offset?'#6adeff':'#edffff','stroke-width':offset?2:3,pathLength:1,'stroke-dasharray':1});
   track(swipe,[{strokeDashoffset:1,opacity:.8},{strokeDashoffset:0,opacity:1,offset:.43},{strokeDashoffset:-1,opacity:0}],225,'claw-sweep');
  }
 }
 function slash(from,to,color){
  if(!settings.enhanced)return;
  const streak=shape(svg,'path',{d:'M'+from.x+' '+from.y+'L'+to.x+' '+to.y,
   'data-lance-trail':'',stroke:color,'stroke-width':5*metrics.size,'stroke-linecap':'round',pathLength:1,'stroke-dasharray':1});
  track(streak,[{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:.95,offset:.46},{strokeDashoffset:-1,opacity:0}],180,'lance-trail');
 }
 function cutin(point,model){
  if(!settings.enhanced||!settings.cutin||!stage)return;
  const host=stage.closest('.battle-view')||stage;
  const ribbon=document.createElement('div');
  ribbon.className='lance-cutin';
  const p=new DOMPoint(point.x,point.y).matrixTransform(svg.getScreenCTM());
  const rect=(world.id==='board-wrap'?stage.parentElement:host).getBoundingClientRect();
  ribbon.dataset.side=p.x>rect.left+rect.width/2?'left':'right';
  ribbon.textContent=model?.nameEn??'REGULUS';
  if(model)ribbon.style.setProperty('--package-face','url("'+artPath(model,model.face)+'")');
  host.append(ribbon);nodes.push(ribbon);
  const off=ribbon.dataset.side==='left'?'-100%':'100%';
  track(ribbon,[{opacity:0,transform:'translateX('+off+')'},{opacity:1,transform:'none',offset:.24},
   {opacity:1,transform:'none',offset:.78},{opacity:0,transform:'translateX('+off+')'}],480,'rush-closeup');
 }
 // Use the existing attack clock. Never pan the real camera, or hold up
 // the next action waiting for a decorative lens or reticle animation.
 function technique(kind,point,angle=0){
  if(!settings.enhanced||!settings.cinematic||!point)return;
  const [color,ms]={
   lance:['#ffcb55',360],leap:['#ffec79',260],guard:['#89edff',310],
   bash:['#83ddff',270],charge:['#dda0ff',265],salvo:['#ff955c',650],
   suppress:['#ffd68c',165]
  }[kind];
  const g=shape(svg,'g',{'data-technique':kind,'pointer-events':'none',
   transform:'translate('+point.x+' '+point.y+') rotate('+angle+') scale('+Math.min(metrics.size,1.7)+')'});
  nodes.push(g);
  const line=(d,width=2,stroke=color)=>shape(g,'path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round'});
  if(kind==='salvo'||kind==='charge'){
   const lock=kind==='salvo';
   const ring=shape(g,'circle',{r:lock?22:14,fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':lock?'24 10.56':'5 6'});
   track(ring,[{transform:'scale(2.3) rotate(-65deg)',opacity:0},{opacity:.96,offset:.3},{transform:'scale(.7) rotate(62deg)',opacity:0}],ms,'target-lock');
   for(let i=0;i<(lock?4:8);i++){
    const a=i*(lock?90:45);
    const arm=line(lock?'M0 -31V-17':'M0 -18V-8',lock?2.5:1.6,i%2?color:'#fff6e6');
    const pose=d=>'rotate('+a+'deg) translateY('+d+'px)';
    track(arm,[{transform:pose(-20),opacity:0},{opacity:1,offset:.28},{transform:pose(lock?4:9),opacity:0}],ms,'converge');
   }
  }else if(kind==='guard'||kind==='bash'){
   for(const side of [-1,1]){
    const brace=line('M0 -28L17 -21V2L13 14L0 25',2.7);
    track(brace,[{transform:'scaleX('+side+') translateX(13px)',opacity:0},
     {transform:'scaleX('+side+')',opacity:1,offset:.38},{transform:'scaleX('+side+')',opacity:0}],ms,'shield-lock');
   }
  }else if(kind==='leap'){
   for(const i of [-1,1]){
    const arc=line('M-30 21Q-12 -6 30 -21',i===1?4:2,i===1?color:'#fff');
    arc.setAttribute('pathLength',1);arc.setAttribute('stroke-dasharray',1);
    arc.setAttribute('transform','scale(1 '+i+')');
    track(arc,[{strokeDashoffset:1},{strokeDashoffset:0,offset:.44,opacity:1},{strokeDashoffset:-1,opacity:0}],ms,'crosscut');
   }
  }else{
   for(let i=-2;i<=2;i++){
    const streak=line('M-37 0H-9',i===0?4:1.6,i===0?'#fff8db':color);
    const offset=i*(kind==='lance'?7:3);
    track(streak,[{transform:'translate(-38px,'+offset+'px)',opacity:0},
     {opacity:.92,offset:.3},{transform:'translate(32px,0)',opacity:0}],ms,'pierce');
   }
  }
  if(!world||!settings.zoom||['guard','suppress'].includes(kind))return;
  const r=world.getBoundingClientRect(),p=new DOMPoint(point.x,point.y).matrixTransform(svg.getScreenCTM());
  const origin=(p.x-r.left)+'px '+(p.y-r.top)+'px';
  const strength=(kind==='lance'?.095:.055)*settings.zoom/100;
  track(world,[0,1,0].map((k,i)=>({offset:[0,.44,1][i],transformOrigin:origin,scale:String(1+strength*k)})),ms,'skill-focus');
 }
 return {metrics,burst,slash,claw,cutin,technique,dispose(){effects.forEach(a=>a.cancel());nodes.forEach(n=>n.remove());}};
}

const key='aegis-front:impact:v1';
export function readImpact(){
 try{
  const saved=JSON.parse(localStorage.getItem(key)),options={...defaults};
  for(const [k,v] of Object.entries(options)){
   if(typeof v==='boolean'&&typeof saved?.[k]==='boolean')options[k]=saved[k];
   if(typeof v==='number'&&Number.isFinite(saved?.[k]))options[k]=clamp(saved[k],k==='size'?50:0,150);
  }
  return options;
 }catch{return {...defaults};}
}
export function saveImpact(settings){
 try{localStorage.setItem(key,JSON.stringify(settings));return true;}catch{return false;}
}

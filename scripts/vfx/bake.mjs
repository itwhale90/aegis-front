// Adapted from SunneV Eteru VFX, Apache-2.0. See art/vfx/{LICENSE,NOTICE}.
// Port the planar GLSL kernels to deterministic CPU samples. Changed palette,
// shield projection, timing, transparency, sparks and quantisation for Aegis.
import {deflateSync,crc32} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const {hypot,abs,exp,cos,sin,atan2,min,max,round,floor}=Math;
const clamp=x=>min(1,max(0,x)),gauss=x=>exp(-x*x);
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function hex(x,y){
 const h=Math.sqrt(3),u=x-floor(x)-.5,v=y-floor(y/h)*h-h/2;
 const a=x-round(x),b=y-round(y/h)*h;
 if(u*u+v*v<a*a+b*b){x=abs(u);y=abs(v)}else{x=abs(a);y=abs(b)}
 return .5-max(x,.5*x+.5*h*y);
}
function sample(id,x,y,t){
 const r=hypot(x,y),a=atan2(y,x);
 const fade=(1-smooth(.22,.98,t))*(1-smooth(.88,.99,r));
 if(id==='beam'){
  const pulse=gauss(r*5),ring=gauss((hypot(x*2.7,y)-.16-.82*t)*22);
  const flare=gauss(x*26)*gauss(y*2.6)+gauss(y*22)*gauss(x*2.1);
  const rays=gauss(sin(a*7+t*4)*9)*gauss((r-.25-t*.55)*6);
  return [pulse*2+flare+.55*ring,(pulse*2+flare+ring*.85+rays)*fade];
 }
 if(id==='shield'){
  const d=hex(x*4.6,y*4.6);
  const grid=1-smooth(.008,.056,d);
  const wave=gauss((r-.05-1.18*t)*7.5),hot=gauss(r*4.1)*exp(-5*t);
  const veil=1-smooth(.47,.94,r);
  return [hot*3+wave*.66+grid*.39,(hot*2+veil*(.14+.92*grid)+wave*(.57+.4*grid))*fade*smooth(-.14,.12,t-r*.4)];
 }
 const flash=id==='rifle',cut=id==='blades';
 if(cut){y*=2.5;x*=.82}
 const radius=hypot(x,y),pop=1-smooth(.18,.85,t);
 const cross=exp(-abs(x)*18-abs(y)*2.6)+exp(-abs(y)*18-abs(x)*2.6);
 const star=abs(cos(a*(flash?3:5)))**12*exp(-radius*3.8);
 const core=exp(-radius*radius*(flash?24:14));
 const ring=gauss((radius-(.25+.55*t))*(cut?28:16))*.7;
 const rays=(core*1.3+cross*.95+star*.9)*pop;
 return [core*1.6+star*.5+cross*.55+ring*.4,(rays+ring*(flash?.32:1))*fade];
}
function raster(id,mode){
 const pixels=Buffer.alloc(512*512*4),shield=id==='shield'||id==='beam';
 const mid=shield?[60,208,255]:id==='blades'?[35,250,217]:[255,151,44];
 const low=shield?[32,107,255]:id==='blades'?[12,105,255]:[252,55,11];
 for(let f=0;f<16;f++)for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const i=4*((floor(f/4)*128+y)*512+(f%4)*128+x);
  const t=(f+.7)/16,u=(x-63.5)/64,v=(y-63.5)/64;
  const q=z=>(floor(z/4)*4+2-64)/64;
  const [light,alpha]=sample(id,u,v,t);
  const [ink,coverage]=sample(id,q(x),q(y),t);
  const pixel=mode==='pixel',hybrid=mode==='hybrid';
  const c=clamp(pixel?round(ink*4)/4:hybrid?ink*.6+light*.4:light);
  const opacity=clamp(pixel?round(clamp(coverage)*5)/5:hybrid?coverage*.64+alpha*.36:alpha);
  if(opacity<.012||f===15||x<2||y<2||x>125||y>125)continue;
  for(let k=0;k<3;k++)pixels[i+k]=round(c<.45?low[k]+(mid[k]-low[k])*c/.45:mid[k]+(255-mid[k])*(c-.45)/.55);
  pixels[i+3]=round(255*opacity);
 }
 return pixels;
}
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
function chunk(tag,data){
 const body=Buffer.concat([Buffer.from(tag),data]);
 return Buffer.concat([u32(data.length),body,u32(crc32(body))]);
}
function png(pixels,step){
 const width=512/step,stride=width*4+1;
 const rows=Buffer.alloc(width*stride);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const at=Math.floor(y/step)*stride+1+Math.floor(x/step)*4;
  const rgba=pixels.readUInt32LE((y*512+x)*4);
  if(x%step===0&&y%step===0)rows.writeUInt32LE(rgba,at);
  else if(rows.readUInt32LE(at)!==rgba)throw Error('Lossy VFX reduction');
 }
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([u32(width),u32(width),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
for(const id of ['cannon','beam','shield','rifle','blades'])for(const mode of ['original','pixel','hybrid']){
 const name=id+'-'+mode+'.png';
 writeFileSync(new URL('../../art/vfx/'+name,import.meta.url),png(raster(id,mode),mode==='pixel'?4:1));
}
// Plus samples use local coordinates -1..1. +X points downrange.
// Geometry, shake and motion belong to the viewer. No runtime noise texture.
const small=new Set(['rifle','impact','dust','jet','smoke']);
const neutral=new Set(['beam','blades','jet','shield','dust','smoke']);
function plus(id,x,y,t){
 const r=hypot(x,y),a=atan2(y,x),out=1-smooth(.43,1,t);
 const ripple=sin(7*a+4*t)+.7*cos(11*a-8*t)+.35*sin(19*a+9*t);
 const [light,alpha]=sample(id,x,y,t);
 const front=.07+.84*(1-(1-t)**2);
 const arc=gauss((r-front)*27);
 const fragments=gauss(sin(a*9+.6*sin(5*a))*15)*gauss((r-front*(.76+.15*sin(8*a)))*11);
 if(id==='shield'){
  const band=gauss((r-.12-.77*t)*13);
  const grid=1-smooth(.012,.091,hex(x*4.6,y*4.6));
  return [light+band*.55,.73*alpha+out*(arc*.44+grid*band*.8)];
 }
 if(id==='beam')return [light+.38*arc,alpha+out*(.52*arc+.72*fragments)];
 if(id==='blades'){
  const line=gauss((y+.035*x*x)*42)*(1-smooth(.38,.97,abs(x)));
  const slice=gauss((y+.09*x*x-.1*t)*12)*gauss(x*1.9);
  const streak=gauss((y-.115*sin(3*x)*t)*41)*gauss((abs(x)-front*.8)*7);
  return [light+.8*line+.4*slice,.38*alpha+out*(1.5*line+slice+.88*streak+.73*fragments)];
 }
 if(id==='smoke'||id==='dust'){
  const dust=id==='dust';
  const u=x-.13*t*sin(t*5),v=dust?y*2.65:y+.32*t;
  const d=hypot(u,v)-.046*ripple;
  const thickness=dust?gauss((d-front*.77)*5):1-smooth(.03,.28+.50*t,d);
  const shade=sin(u*9+sin(v*11)+2*t)*.13-v*.5;
  return [.50+shade,thickness*(.65+shade)*out];
 }
 if(id==='jet'){
  const length=.86+.07*cos(t*18);
  const plume=gauss(y*(5+7*x))*smooth(-.15,.1,x)*(1-smooth(.14,length,x));
  const core=gauss(y*14)*gauss((x-.16)*3.6);
  return [core+.55*plume,(core+plume+.44*gauss((x-.26-.1*sin(t*11))*9)*gauss(y*11))*out];
 }
 if(id==='blast'){
  // Staggered pockets of burning fuel travel with the expanding shell.
  let heat=gauss(r*3.6)*(1-t),cloud=0;
  for(let i=0;i<9;i++){
   const k=t-.049*(i%4),b=i*2.4;
   if(k<0)continue;
   const offset=(.16+.53*k)*(.77+.23*sin(b*4));
   const d=hypot(x-offset*cos(b),y-offset*sin(b)+.16*k*k)-ripple*.027;
   const scale=(.21+.19*k)*(.96+.18*cos(7*b));
   heat=max(heat,1-smooth(.01,scale,d+.21*k*k));
   cloud=max(cloud,1-smooth(scale*.67,scale+.06,d));
  }
  return [heat*1.55+cloud*.12+.82*fragments+.5*arc+light*exp(-6*t),
    out*(cloud+1.2*fragments+.7*arc)+.7*alpha*exp(-4*t)];
 }
 if(id==='missile'){
  const d=r-.042*ripple;
  const hot=1-smooth(.03,.31+.44*front,d+.58*t*t);
  const fire=1-smooth(.09+.14*t,.23+.45*front,d);
  const shell=gauss((d-.07-front*.54)*12);
  return [hot*1.3+.35*fire+fragments+.35*arc+.35*light,
    out*(fire+.63*shell+1.4*fragments+.59*arc)+.62*alpha];
 }
 if(id==='impact'){
  const sparks=gauss(sin(a*6+.42*cos(7*a))*6)*gauss((r-front*(.79+.15*sin(a*9)))*7);
  return [light+.9*sparks,.63*alpha+out*(sparks*1.5+.3*arc)];
 }
 const precision=id==='sniper';
 const flame=gauss((x-.24)*2.55)*gauss(y*(precision?16:7));
 const needle=gauss(y*(precision?33:15))*smooth(-.1,.2,x)*(1-smooth(.43,.98,x));
 const cone=gauss((abs(y)-x*.41)*19)*gauss((x-.32)*5);
 const shock=gauss((hypot((x-.52*t)*2.9,y)-front*.68)*19);
 const flash=1-smooth(.05,.81,t);
 if(id==='cannon')return [light+.53*arc,alpha+out*(.85*arc+fragments)];
 return [light+flame+needle+.54*shock,
   .55*alpha+flash*(flame+needle+(precision?0:cone))+out*(precision?.92:.52)*shock];
}
function bakePlus(id,compact=false){
 const step=compact||small.has(id)?4:2,n=128/step,pixels=Buffer.alloc(512*512*4);
 const low=id==='sniper'?[33,98,206]:[224,40,11];
 const mid=id==='sniper'?[82,213,255]:[255,151,30];
 for(let f=0;f<15;f++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
  const u=(x+.5)*2/n-1,v=(y+.5)*2/n-1;
  const [energy,coverage]=plus(id,u,v,(f+.5)/16);
  const c=round(clamp(energy)*6)/6;
  const alpha=round(clamp(coverage*(1-smooth(.83,.98,hypot(u,v))))*8)/8;
  if(!alpha)continue;
  const rgba=[0,1,2].map(k=>round(neutral.has(id)?146+c*109:
    c<.5?low[k]+(mid[k]-low[k])*c*2:mid[k]+(255-mid[k])*(c-.5)*2));
  rgba.push(round(255*alpha));
  const px=f%4*128+x*step,py=floor(f/4)*128+y*step;
  for(let j=0;j<step;j++)for(let i=0;i<step;i++)pixels.set(rgba,((py+j)*512+px+i)*4);
 }
 return png(pixels,step);
}
for(const key of ['rifle','cannon','shield','blades','beam','sniper','missile','impact','smoke','blast','dust','jet']){
 writeFileSync(new URL('../../art/vfx/'+key+'-plus.png',import.meta.url),bakePlus(key));
 if(!small.has(key))writeFileSync(new URL('../../art/vfx/'+key+'-compact.png',import.meta.url),bakePlus(key,true));
}

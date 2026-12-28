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

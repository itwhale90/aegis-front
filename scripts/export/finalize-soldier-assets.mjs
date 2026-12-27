import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const base=path.join(root,'assets/special-mechs/game-ready');
const manifest=JSON.parse(fs.readFileSync(path.join(base,'soldier-sets.json'),'utf8').replace(/^\uFEFF/,''));
function inspect(file){
 const png=fs.readFileSync(file),w=png.readUInt32BE(16),h=png.readUInt32BE(20);
 if(png[24]!==8||png[25]!==6||png[28]!==0)throw Error('Expected 8-bit noninterlaced RGBA: '+file);
 const chunks=[];for(let p=8;p<png.length;){const len=png.readUInt32BE(p),kind=png.toString('ascii',p+4,p+8);if(kind==='IDAT')chunks.push(png.subarray(p+8,p+8+len));p+=len+12;}
 const raw=zlib.inflateSync(Buffer.concat(chunks)),stride=w*4;
 let prev=Buffer.alloc(stride),offset=0,minX=w,minY=h,maxX=-1,maxY=-1,clear=0,solid=0;
 const paeth=(a,b,c)=>{const p=a+b-c,aa=Math.abs(p-a),bb=Math.abs(p-b),cc=Math.abs(p-c);return aa<=bb&&aa<=cc?a:bb<=cc?b:c;};
 for(let y=0;y<h;y++){
  const filter=raw[offset++],row=Buffer.from(raw.subarray(offset,offset+stride));offset+=stride;
  if(filter>4)throw Error('Invalid PNG filter');
  for(let i=0;i<stride;i++){const a=i>=4?row[i-4]:0,b=prev[i],c=i>=4?prev[i-4]:0;row[i]=(row[i]+(filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):filter===4?paeth(a,b,c):0))&255;}
  for(let x=0;x<w;x++){const alpha=row[x*4+3];if(alpha===0)clear++;if(alpha>0)solid++;if(alpha>=32){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}}
  prev=row;
 }
 if(!clear||!solid||w!==h)throw Error('Image must be square with real transparency: '+file);
 return {canvas:[w,h],alphaBounds:[minX,minY,maxX,maxY],boundsAlphaThreshold:32,transparentPixels:clear,occupiedPixels:solid,minimumMargin:Math.min(minX,minY,w-1-maxX,h-1-maxY),sha256:crypto.createHash('sha256').update(png).digest('hex')};
}
let total=0;
for(const item of manifest.entries){
 const dir=path.join(base,item.id,'v001'),file=path.join(dir,'base.png');if(!fs.existsSync(file))continue;
 const check=inspect(file),[w,h]=check.canvas,coords=item.coordinates;
 const generation=JSON.parse(fs.readFileSync(path.join(dir,'generation.json'),'utf8').replace(/^\uFEFF/,''));
 const originalHash=crypto.createHash('sha256').update(fs.readFileSync(generation.source)).digest('hex');
 if(originalHash!==check.sha256)throw Error('Saved PNG differs from generation original: '+item.id);
 const pixel=p=>[Math.round(p[0]*w),Math.round(p[1]*h)];
 const metadata={mechId:item.id,name:item.name,role:item.role,faction:item.faction,factionStatus:'provisional visual grouping; country names are not canon',renderMode:'single-image-code-motion',image:'base.png',canvas:check.canvas,coordinateSystem:'source pixels, top-left origin',measurement:'visual-estimate',anchor:pixel(coords.anchor),bodyHeight:check.alphaBounds[3]-check.alphaBounds[1]+1,attackKind:item.attackKind,effectOrigin:pixel(coords.origin),effectDirection:['shot','beam'].includes(item.attackKind)?[1,0]:null,nozzles:coords.nozzles.map(pixel),alphaBounds:check.alphaBounds,boundsAlphaThreshold:check.boundsAlphaThreshold,checks:{alphaVerified:true,smallSizeReviewed:Boolean(item.smallSizeReviewed),minimumMargin:check.minimumMargin,originalHashVerified:true},integrationStatus:'asset-only; not wired into battlefield'};
 fs.writeFileSync(path.join(dir,'sprite.json'),JSON.stringify(metadata,null,2)+'\n');
 fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify(check,null,2)+'\n');total++;
}
console.log(`${total}/${manifest.entries.length} soldier assets verified and metadata written.`);

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';

const file=name=>readFileSync(new URL('../../art/vfx/'+name,import.meta.url));
const catalog=JSON.parse(file('catalog.json'));
test('Eteru credits',()=>{
 assert.match(file('LICENSE').toString(),/Apache License/);
 assert.match(file('NOTICE').toString(),/SunneV/);
});
for(const id of ['cannon','beam','shield','rifle','blades'])test(id+' atlas and timing',()=>{
 const {hits,duration,life}=catalog[id];
 assert.ok(hits.length&&hits.every(t=>t>0&&t<1)&&life>0&&life<duration);
 const sheets=new Set();
 for(const mode of ['original','pixel','hybrid']){
  const width=mode==='pixel'?128:512,stride=width*4+1,cell=width/4;
  const png=file(id+'-'+mode+'.png');
  assert.equal(png.readUInt32BE(16),width);
  assert.equal(png.readUInt32BE(20),width);
  assert.equal(png[25],6);
  const pixels=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
  assert.equal(pixels.length,width*stride);
  sheets.add(png.toString('base64'));
  const peaks=Array(16).fill(0);
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
   const i=Math.floor(y/cell)*4+Math.floor(x/cell);
   peaks[i]=Math.max(peaks[i],pixels[y*stride+x*4+4]);
  }
  assert.ok(peaks[1]>100);
  assert.equal(peaks[15],0);
 }
 assert.equal(sheets.size,3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {factoryBattle} from '../../core/maps/stages.mjs';
import {boardProjection} from '../../web/src/camera/board-projection.mjs';
import {stopAngle} from '../../web/src/camera/camera-motion.mjs';
import {overviewFrame,coversMap} from '../../web/src/camera/overview.mjs';

const state=factoryBattle();
for(const [width,height,dock] of [[794,400,55],[568,320,55],[1280,800,74],[1920,1080,74]]){
 test(`overview keeps the factory clear of top and bottom controls at ${width}x${height}`,()=>{
  for(const view of ['flat','angled'])for(let i=0;i<(view==='flat'?1:8);i++){
   const p=boardProjection(state,view,stopAngle(i));
   const rail=width<=630?135:width<=930?149:190;
   const {left,top,zoom}=overviewFrame(p,width,height,dock,rail);
   const viewport={clientWidth:width,clientHeight:height,scrollLeft:Math.round(left),scrollTop:Math.round(top)};
   assert.ok(coversMap(p,viewport,zoom,dock));
   for(const x of [0,16])for(const y of [0,12]){
    const pos=p.ground(x*80,y*80);
    const px=width/2-left+pos.x*zoom/80,py=height/2-top+pos.y*zoom/80;
    assert.ok(px>=0&&px<=width&&py>=45&&py<height-dock);
   }
   for(let y=0;y<12;y++)for(let x=0;x<16;x++){
    const pos=p.point({x,y});
    const px=width/2-left+pos.x*zoom/80,py=height/2-top+pos.y*zoom/80;
    assert.ok(px<width-rail||py<height-dock-(height<=560?84:140),`covered cell ${x},${y} at stop ${i}`);
   }
   assert.ok(!coversMap(p,{...viewport,scrollTop:0},zoom,dock));
   assert.ok(!coversMap(p,viewport,zoom*2,dock));
  }
 });
}

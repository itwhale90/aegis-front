import test from 'node:test';
import assert from 'node:assert/strict';
import {icon,baseSpriteSource,boostSpriteSource,attackSpriteSource,attackMount} from '../../web/src/mechs/sprites.mjs';

const classes=['shield','scout','line','cannon'];
const imageGeometry=html=>html.replace(/data-pose="[^"]*"/,'');
test('all four classes keep exactly the same image, crop, size and anchor across idle, flight and attack',()=>{
 for(const type of classes)for(const team of ['ally','enemy'])for(const side of ['E','W']){
  const unit={id:'u',type,team,hp:10,acted:false};
  const idle=imageGeometry(icon(unit,[],null,side,'idle'));
  for(const pose of ['boost','attack'])assert.equal(imageGeometry(icon(unit,[],null,side,pose)),idle,`${type} ${team} ${side} ${pose}`);
  assert.deepEqual(boostSpriteSource(type),baseSpriteSource(type));
  assert.deepEqual(attackSpriteSource(type),baseSpriteSource(type));
 }
});
test('weapon mounts stay within the displayed source frame and mirror with the whole image',()=>{
 for(const type of classes){
  const unit={id:'u',type,team:'ally',hp:10};
  const html=icon(unit,[],null,'E','boost');
  const [,x,y,w,h]=html.match(/foreignObject x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/).map(Number);
  const east=attackMount(type,'E'),west=attackMount(type,'W');
  assert.ok(east.x>=x&&east.x<=x+w,`${type} mount x`);
  assert.ok(east.y>=y&&east.y<=y+h,`${type} mount y`);
  assert.equal(west.x,-east.x);assert.equal(west.y,east.y);
 }
});

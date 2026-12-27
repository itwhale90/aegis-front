import {audio} from '../effects/audio.mjs';
import {previewActive,previewFrame} from '../preview-frames.mjs';
import {hoverSprite} from '../effects/boost.mjs';
import {CLASSES} from '../../../core/battle/data.mjs';
import {MAPS} from '../../../core/maps/stages.mjs';
import {playEffect} from '../effects/effects.mjs';
import {preloadPixelFx} from '../effects/pixel-fx.mjs';
import {apply} from '../../../core/battle/rules.mjs';

const grid = document.querySelector('#battle-cards');
const viewBox = '0 -20 240 98';
const poses = {idle: '대기', attack: '공격', hit: '피격'};
const ground = (column, row) => ({x: 19 + column * 42, y: 34 + row * 42});
const projection = {ground, point: cell => ground(cell.x, cell.y)};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let stopActive = () => {};

preloadPixelFx();

// The archive can publish reviewed models before their battle rules are ready.
async function loadSpecialCards(){
 const response=await fetch('assets/special-mechs/gallery.json');
 if(!response.ok)throw Error('기체 목록을 불러오지 못했습니다.');
 const {entries}=await response.json();
 const cards=document.querySelector('#special-cards');
 for(const entry of entries){
  if(!entry.detailPage||!entry.preview)continue;
  const link=document.createElement('a');
  link.className='special-card';
  link.href=entry.detailPage;
  link.setAttribute('aria-label',entry.name+' '+entry.version+' 3D 모션 보기');
  const image=new Image();
  image.alt='';
  image.src=entry.preview;
  const info=document.createElement('div');
  const serial=document.createElement('small'),name=document.createElement('h3'),role=document.createElement('span');
  serial.textContent=String(entry.number).padStart(2,'0')+'  /  '+entry.version;
  name.textContent=entry.name;
  role.textContent=entry.role;
  const action=document.createElement('strong');
  action.textContent='3D 모션 보기 ↗';
  info.append(serial,name,role,action);
  link.append(image,info);
  cards.append(link);
 }
 document.querySelector('#special-section').hidden=!cards.childElementCount;
}
loadSpecialCards().catch(error=>console.error(error));

function unitAt(id, type, team, x) {
 const facing = team === 'ally' ? 'E' : 'W';
 return {
  id, type, team, x, y: 0, name: CLASSES[type].name,
  hp: CLASSES[type].hp, shieldHp: CLASSES[type].shieldHp ?? 0,
  facing, spriteSide: facing, charged: type === 'cannon'
 };
}

function sceneFor(type) {
 const opponent = type === 'shield' ? 'cannon' : 'line';
 return {
  mapId: 'legacy', objective: MAPS.legacy.objective, revision: 0, log: [],
  phase: 'player', units: {
   ally: unitAt('ally', type, 'ally', 1),
   enemy: unitAt('enemy', opponent, 'enemy', 4)
  }
 };
}

function place(unit) {
 const {x, y} = projection.point(unit);
 return `<g data-unit="${unit.id}" transform="translate(${x} ${y})">${hoverSprite(unit, [], null, unit.facing)}</g>`;
}

for (const [type, mech] of Object.entries(CLASSES)) {
 const card = document.createElement('article');
 card.className = 'codex-card';
 card.innerHTML = `
  <header><small>${mech.label}</small><h3>${mech.name}</h3></header>
  <div class="codex-stage" aria-hidden="true">
   <svg viewBox="${viewBox}"><g class="board-world"></g></svg>
   <div class="codex-effects"></div>
  </div>
  <footer>
   <div class="codex-actions" role="group" aria-label="${mech.name} 동작">
    ${Object.entries(poses).map(([pose, label]) => `<button type="button" data-pose="${pose}" aria-pressed="false">${label}</button>`).join('')}
   </div>
   <p class="codex-status" role="status"></p>
  </footer>`;

 const actors = card.querySelector('.board-world');
 const host = card.querySelector('.codex-effects');
 const buttons = [...card.querySelectorAll('button')];
 const status = card.querySelector('.codex-status');
 const attack = mech.attackName ?? (type === 'cannon' ? '기동 빔' : '5연사');
 const options = {host, actors, projection, viewBox, worldRoot: actors.ownerSVGElement};
 const initial = sceneFor(type);
 let selected = 'idle';
 let playing = false;

 function select(pose) {
  selected = pose;
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pose === pose)));
  status.textContent = pose === 'attack' ? attack : poses[pose];
 }

 function show(state) {
  actors.innerHTML = Object.values(state.units).map(place).join('');
 }

 async function approach(from, event) {
  const unit = actors.querySelector(`[data-unit="${event.id}"]`);
  unit.style.visibility = 'hidden';
  try {
   await playEffect(event, from, options);
  } finally {
   unit.style.visibility = '';
  }
 }

 async function retreat(state) {
  show(state);
  if (reducedMotion.matches) return;
  const motions = Object.values(state.units).filter(unit => unit.x !== initial.units[unit.id].x).map(unit => {
   const node = actors.querySelector(`[data-unit="${unit.id}"]`);
   const from = projection.point(unit), to = projection.point(initial.units[unit.id]);
   return node.animate([
    {transform: `translate(${from.x}px,${from.y}px)`},
    {transform: `translate(${to.x}px,${to.y}px)`}
   ], {duration: 300, easing: 'ease-in-out', fill: 'forwards'}).finished;
  });
  await Promise.all(motions);
 }

 async function cycle(pose) {
  const receiving = pose === 'hit';
  const id = receiving ? 'enemy' : 'ally';
  const target = receiving ? 'ally' : 'enemy';
  const attacker = initial.units[id];
  const from = {...initial, phase: attacker.team === 'enemy' ? 'enemy' : 'player'};
  const step = receiving || CLASSES[type].range === 1 ? 3 : 2;
  const movement = apply(from, {type: 'move', id, x: step, y: 0}, receiving);
  await approach(from, movement.events[0]);
  if (!previewActive()) await new Promise(previewFrame);
  show(movement.state);
  if (selected !== pose) {
   await retreat(movement.state);
   return;
  }

  const command = attacker.type === 'cannon'
   ? {type: 'beam', id, dir: receiving ? 'W' : 'E'}
   : {type: 'attack', id, target};
  const result = apply(movement.state, command, receiving);
  if (result.events.length) await playEffect(result.events[0], movement.state, options);
  await pause(200);
  if (!previewActive()) await new Promise(previewFrame);
  await retreat(result.state);
 }

 async function run() {
  if (playing || selected === 'idle') return;
  playing = true;
  try {
   while (selected !== 'idle') {
    // Finish the current effect, but never start another cycle behind a Studio tab.
    if (!previewActive()) await new Promise(previewFrame);
    if (selected === 'idle') break;
    await cycle(selected);
    show(initial);
    if (selected !== 'idle') await pause(680);
   }
  } catch (error) {
   console.error(error);
   select('idle');
  } finally {
   playing = false;
   show(initial);
  }
 }

 buttons.forEach(button => button.addEventListener('click', () => {
  const pose = button.dataset.pose;
  if (pose === 'idle' || selected === pose) {
   select('idle');
   return;
  }
  stopActive();
  stopActive = () => select('idle');
  void audio.unlock();
  select(pose);
  void run();
 }));
 select('idle');
 show(initial);
 grid.append(card);
}

window.addEventListener('previewvisibilitychange', () => audio.setVisible(previewActive() && !document.hidden));
document.addEventListener('visibilitychange', () => {
 audio.setVisible(previewActive() && !document.hidden);
 if (document.hidden) stopActive();
});
const back = document.querySelector('#back-to-battle');
if (document.referrer === back.href) {
 back.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.back();
 });
}

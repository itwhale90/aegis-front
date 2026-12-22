import {audio} from './audio.mjs';
import {boosterPlume, hoverShadow, hoverSprite} from './boost.mjs';
import {CLASSES, MAPS} from './data.mjs';
import {playEffect} from './effects.mjs';
import {preloadPixelFx} from './pixel-fx.mjs';
import {apply} from './rules.mjs';
import {icon} from './sprites.mjs';

const grid = document.querySelector('#battle-cards');
const viewBox = '0 -20 240 98';
const STRIDER_READY_FRAME = '196 151 385 572';
const STRIDER_ATTACK_FRAME = '878 212 853 485';
const poses = {idle: '대기', attack: '공격', hit: '피격'};
const ground = (column, row) => ({x: 19 + column * 42, y: 34 + row * 42});
const projection = {ground, point: cell => ground(cell.x, cell.y)};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let stopActive = () => {};

preloadPixelFx();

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
 const side = unit.facing;
 const body = unit.type === 'scout'
  ? `${hoverShadow}<g class="hover-air">${boosterPlume(unit.type, side)}${codexSprite(unit, [], null, side, 'boost')}</g>`
  : hoverSprite(unit, [], null, side);
 return `<g data-unit="${unit.id}" transform="translate(${x} ${y})">${body}</g>`;
}

function codexSprite(unit, units, target, side, pose) {
 if (unit.type !== 'scout') return icon(unit, units, target, side, pose);
 const attacking = pose === 'attack';
 const frame = attacking ? STRIDER_ATTACK_FRAME : STRIDER_READY_FRAME;
 const align = side === 'W' ? 'scale(-1 1)' : '';
 return `<g class="unit-shape"><g transform="${align}">
  <svg x="${attacking ? -33 : -35}" y="-36" width="${attacking ? 92 : 74}" height="62" viewBox="${frame}" data-mech="scout" data-pose="${pose}" aria-hidden="true">
   <image href="assets/strider-amber-blade.png" width="1774" height="887"/>
  </svg>
 </g></g>`;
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
 const attack = type === 'scout' ? '황색 빔 검' : mech.attackName ?? (type === 'cannon' ? '기동 빔' : '3연사');
 const options = {host, actors, projection, viewBox, worldRoot: actors.ownerSVGElement, renderSprite: codexSprite};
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
  await retreat(result.state);
 }

 async function run() {
  if (playing || selected === 'idle') return;
  playing = true;
  try {
   while (selected !== 'idle') {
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

document.addEventListener('visibilitychange', () => { if (document.hidden) stopActive(); });
const back = document.querySelector('#back-to-battle');
if (document.referrer === back.href) {
 back.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.back();
 });
}

import {audio} from './audio.mjs';
import {hoverSprite} from './boost.mjs';
import {CLASSES, MAPS} from './data.mjs';
import {playEffect} from './effects.mjs';
import {preloadPixelFx} from './pixel-fx.mjs';
import {apply} from './rules.mjs';

const grid = document.querySelector('#battle-cards');
const viewBox = '0 -18 280 112';
const poses = {idle: '대기', attack: '공격', hit: '피격'};
preloadPixelFx();

function unitAt(id, type, team, x) {
 return {
  id, type, team, x, y: 0, name: CLASSES[type].name,
  hp: CLASSES[type].hp, shieldHp: CLASSES[type].shieldHp ?? 0,
  facing: team === 'ally' ? 'E' : 'W', charged: type === 'cannon'
 };
}

function sceneFor(type, pose) {
 const receiving = pose === 'hit';
 const attackerType = receiving ? (type === 'shield' ? 'cannon' : 'line') : type;
 const melee = ['bash', 'melee'].includes(CLASSES[attackerType].attackKind);
 const x = attackerType === 'cannon' ? 3 : 1;
 const left = unitAt('left', attackerType, receiving ? 'enemy' : 'ally', x);
 const right = unitAt('right', receiving ? type : 'line', receiving ? 'ally' : 'enemy', x + (melee || attackerType === 'cannon' ? 1 : 2));
 const before = {
  mapId: 'legacy', objective: MAPS.legacy.objective, revision: 0, log: [],
  phase: receiving ? 'enemy' : 'player', units: {left, right}
 };
 const command = attackerType === 'cannon'
  ? {type: 'beam', id: left.id, dir: 'E'}
  : {type: 'attack', id: left.id, target: right.id};
 const {events} = apply(before, command, receiving);
 const ground = (column, row) => ({x: 52 + (column - x) * 80, y: 31 + row * 80});
 const projection = {ground, point: cell => ground(cell.x, cell.y)};
 return {before, event: events[0], projection};
}

function place(unit, x, y, direction) {
 return `<g data-unit="${unit.id}" transform="translate(${x} ${y})">${hoverSprite(unit, [], null, direction)}</g>`;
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
 const attack = mech.attackName ?? (type === 'cannon' ? '고출력 빔' : '3연사');
 let playing = false;

 function select(pose) {
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pose === pose)));
  status.textContent = pose === 'attack' ? attack : poses[pose];
 }

 function idle() {
  actors.innerHTML = place(unitAt('idle', type, 'ally', 0), 140, 31, 'E');
  select('idle');
 }

 async function run(pose) {
  if (playing) return;
  if (pose === 'idle') {
   idle();
   return;
  }
  const {before, event, projection} = sceneFor(type, pose);
  if (!event) return;
  playing = true;
  buttons.forEach(button => { button.disabled = true; });
  select(pose);
  actors.innerHTML = Object.values(before.units).map((unit, index) => {
   const {x, y} = projection.point(unit);
   return place(unit, x, y, index ? 'W' : 'E');
  }).join('');
  void audio.unlock();
  try {
   await playEffect(event, before, {host, actors, projection, viewBox, worldRoot: actors.ownerSVGElement});
  } finally {
   idle();
   playing = false;
   buttons.forEach(button => { button.disabled = false; });
  }
 }

 buttons.forEach(button => button.addEventListener('click', () => run(button.dataset.pose)));
 idle();
 grid.append(card);
}

const back = document.querySelector('#back-to-battle');
if (document.referrer === back.href) {
 back.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.back();
 });
}

import {CLASSES} from './data.mjs';
import {icon, spriteGroundOffset} from './sprites.mjs';

const entries = Object.entries(CLASSES).map(([type, mech]) => ({
 type,
 name: mech.name,
 label: mech.label,
 attack: mech.attackName ?? (type === 'cannon' ? mech.skill : '3연사'),
 effect: {line: 'shot', cannon: 'beam', shield: 'bash', scout: 'slash'}[type]
}));
const cavalry = [
 {name: '돌격창 기병', label: 'CAVALRY', image: 'charge-lancer.png', attack: '돌격창', effect: 'slash'},
 {name: '호버 바이크 기병', label: 'HOVER CAVALRY', image: 'hoverbike-lancer.png', attack: '탑승 돌격', effect: 'slash'}
];
const poses = {idle: '대기', attack: '공격', hit: '피격'};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = {
 hit: [{transform: 'translateX(0)', filter: 'brightness(1.8)'}, {transform: 'translateX(-7px) rotate(-4deg)', offset: .28}, {transform: 'none'}],
 bash: [{transform: 'translateX(-3px)'}, {transform: 'translateX(12px)', offset: .37}, {transform: 'none'}],
 slash: [{transform: 'translateX(-4px)'}, {transform: 'translateX(13px) rotate(3deg)', offset: .42}, {transform: 'none'}],
 shot: [{transform: 'none'}, {transform: 'translateX(-5px)', offset: .18}, {transform: 'none'}],
 beam: [{transform: 'none'}, {transform: 'translateX(-7px)', offset: .32}, {transform: 'none'}]
};

function addCards(container, mechs) {
 for (const mech of mechs) {
  const card = document.createElement('article');
  card.className = 'codex-card';
  card.innerHTML = `
   <header><small>${mech.label}</small><h3>${mech.name}</h3></header>
   <div class="codex-stage">
    <div class="codex-flight" aria-hidden="true">
     <div class="codex-actor"></div>
     <div class="codex-fx"></div>
    </div>
   </div>
   <footer>
    <div class="codex-actions" role="group" aria-label="${mech.name} 동작">
     ${Object.entries(poses).map(([pose, label]) => `<button type="button" data-pose="${pose}" aria-pressed="false">${label}</button>`).join('')}
    </div>
    <p class="codex-status" role="status"></p>
   </footer>`;
  const actor = card.querySelector('.codex-actor');
  const effect = card.querySelector('.codex-fx');
  const status = card.querySelector('.codex-status');
  const buttons = Array.from(card.querySelectorAll('button'));

  const unit = {type: mech.type, team: 'ally', x: 0, y: 0};
  function draw(pose) {
   if (mech.image) {
    if (!actor.firstElementChild) actor.innerHTML = `<img src="assets/cavalry/${mech.image}" alt="">`;
    return;
   }
   const lift = spriteGroundOffset(mech.type) + 16;
   actor.innerHTML = `<svg viewBox="-46 -51 92 98"><g transform="translate(0 ${lift})">${icon(unit, [unit], null, 'E', pose)}</g></svg>`;
  }

  function render(pose) {
   actor.getAnimations().forEach(animation => animation.cancel());
   effect.getAnimations().forEach(animation => animation.cancel());
   actor.style.filter = '';
   delete effect.dataset.effect;
   draw(pose === 'attack' ? 'attack' : 'boost');
   buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pose === pose)));
   status.textContent = pose === 'attack' ? mech.attack : poses[pose];
   if (pose === 'idle') return;
   const action = pose === 'hit' ? 'hit' : mech.effect;
   effect.dataset.effect = action;
   if (reducedMotion.matches) {
    if (pose === 'hit') actor.style.filter = 'brightness(1.35)';
    return;
   }
   const movement = actor.animate(motion[action], {duration: 420, easing: 'ease-out'});
   const flashes = action === 'shot'
    ? [1, 0, 1, 0, 1, 0].map(opacity => ({opacity}))
    : [{opacity: 0}, {opacity: 1, offset: .23}, {opacity: 0}];
   effect.animate(flashes, {duration: 360, fill: 'forwards'});
   movement.onfinish = () => {
    delete effect.dataset.effect;
    draw('boost');
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pose === 'idle')));
    status.textContent = poses.idle;
   };
  }
  buttons.forEach(button => button.addEventListener('click', () => render(button.dataset.pose)));
  render('idle');
  container.append(card);
 }
}

addCards(document.querySelector('#battle-cards'), entries);
addCards(document.querySelector('#cavalry-cards'), cavalry);
const back = document.querySelector('#back-to-battle');
if (document.referrer === back.href) {
 back.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.back();
 });
}

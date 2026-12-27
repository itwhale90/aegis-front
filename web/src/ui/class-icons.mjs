import {classTraits,mechOf,hasTraits} from '../../../core/battle/traits.mjs';
import {packaged,artPath} from '../../../core/battle/roster.mjs';
import {CLASSES,weaponFor} from '../../../core/battle/data.mjs';

// 20-unit silhouettes reused in the squad, on the field and in the detail panel.
const paths={
 line:'M3 9 10 4 17 9 M3 15 10 10 17 15',
 shield:'M10 2 17 5V10Q17 14 10 18Q3 14 3 10V5Z M10 6V13',
 scout:'M3 5H10L7 10H14L5 18 7 13H2L5 8H3Z M14 3H18L15 7',
 cannon:'M2 10H18L13 5 M18 10 13 15 M5 5V7 M5 13V15 M9 5V7 M9 13V15',
 tempest:'M2 14Q9 -5 16 12 M12 11 16 13 18 9 M8 17H18',
 sniper:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10 M10 1V6 M10 14V19 M1 10H6 M14 10H19 M10 10h.1'
};
const glyph=u=>'<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="'+paths[u.type]+'"/>';
const label=u=>mechOf(u).name+' · '+classTraits[u.type].name+' 특성 보기';
export const classIcon=u=>'<svg viewBox="0 0 20 20" aria-hidden="true">'+glyph(u)+'</svg>';
export const cardBadge=u=>'<button class="class-badge" data-role-unit="'+u.id+'" aria-label="'+label(u)+'" title="'+label(u)+'">'+classIcon(u)+'</button>';

export function fieldBadge(u,y,size){
 const scale=Math.max(.8,Math.min(1.65,58/size));
 const x=-Math.ceil(CLASSES[u.type].hp*3.75+12*scale);
 return '<g class="field-class '+u.team+'" data-role-unit="'+u.id+'" role="button" tabindex="0" aria-label="'+label(u)+'" transform="translate('+x+' '+y+') scale('+scale+') translate(-10 -10)" pointer-events="all"><title>'+label(u)+'</title><rect width="20" height="20" rx="5"/>'+glyph(u)+'</g>';
}

export function showTraits(panel,s,u,portrait){
 const role=classTraits[u.type],mech=mechOf(u),stats=CLASSES[u.type],hero=packaged(u);
 panel.style.setProperty('--package-main',hero?'url("'+artPath(hero,hero.main)+'")':'none');
 panel.classList.toggle('standard-info',!hero);
 panel.querySelector('.regulus-main').innerHTML=hero?'':portrait(u);
 panel.querySelector('small').innerHTML=classIcon(u)+role.name+'　/　'+(hero?hero.nameEn:stats.label);
 panel.querySelector('#regulus-title').textContent=(u.team==='enemy'?'적 ':'')+mech.name;
 const traits=panel.querySelector('.unit-traits');
 traits.replaceChildren();
 const row=(tag,name,effect)=>{
  const part=document.createElement('section'),heading=document.createElement('strong'),caption=document.createElement('span'),description=document.createElement('p');
  caption.textContent=tag;heading.append(caption,name);description.textContent=effect;
  part.append(heading,description);traits.append(part);
 };
 if(hasTraits(s)){
  row('병종',role.trait,role.effect);
  row('고유',mech.trait+(u.bladeGuard?' · 준비됨':''),mech.effect);
 }else row('훈련',role.name,stats.description);
 const link=panel.querySelector('a');
 link.hidden=!hero&&(u.type==='sniper'||u.type==='tempest');
 link.href=hero?.trial?hero.preview:hero?'./mech-viewer.html?id='+hero.id:'./mech-codex.html';
 const range=u.type==='cannon'?'소총 '+stats.shotRange+' · 빔 '+stats.range:u.type==='tempest'?'소총 '+stats.range+' · 미사일 '+stats.salvoRange:'사거리 '+weaponFor(u).range;
 panel.querySelector('#regulus-stats').textContent='HP '+u.hp+'/'+stats.hp+'　이동 '+Math.max(1,stats.move-(u.slow||0))+'　'+range;
 panel.showModal();
}

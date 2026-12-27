import {audio} from '../effects/audio.mjs';
export function installAudioControls(host){
 host.classList.add('audio-controls');host.setAttribute('role','group');host.setAttribute('aria-label','효과음');
 host.innerHTML='<button type="button" class="sound-mute" aria-label="효과음 음소거" aria-pressed="false"></button><input class="sound-volume" type="range" min="0" max="100" step="5" aria-label="효과음 볼륨"><output class="sound-level"></output>';
 const button=host.querySelector('button'),slider=host.querySelector('input'),level=host.querySelector('output');
 const render=s=>{button.textContent=s.muted||!s.volume?'소리 끔':'소리 켬';button.setAttribute('aria-pressed',String(s.muted));slider.value=Math.round(s.volume*100);level.value=`${Math.round(s.volume*100)}%`;slider.setAttribute('aria-valuetext',level.value);};
 render(audio.settings);audio.subscribe(render);
 button.addEventListener('click',()=>{const s=audio.settings;if(s.muted||!s.volume){if(!s.volume)audio.setVolume(.35);audio.setMuted(false);audio.unlock();}else audio.setMuted(true);});
 slider.addEventListener('input',()=>{audio.setVolume(Number(slider.value)/100);audio.unlock();});
 // These controls preserve an open attack menu and never trigger combat shortcuts.
 host.addEventListener('click',e=>e.stopPropagation());host.addEventListener('keydown',e=>e.stopPropagation());
 document.addEventListener('pointerdown',()=>{audio.unlock();},{capture:true});
 document.addEventListener('keydown',()=>{audio.unlock();},{capture:true});
 audio.setVisible(!document.hidden);document.addEventListener('visibilitychange',()=>audio.setVisible(!document.hidden));window.addEventListener('pagehide',()=>audio.stop());
 if(!globalThis.AudioContext&&!globalThis.webkitAudioContext){button.disabled=true;slider.disabled=true;button.textContent='소리 미지원';}
}

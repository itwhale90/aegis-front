import {CLASSES} from './data.mjs';
export const icon=(u)=>{
 const spent=u.team==='ally'&&u.acted;
 const color=spent?'#65717d':u.team==='enemy'?'#e78983':CLASSES[u.type].color;
 const base=`fill="${color}" stroke="#101c27" stroke-width="3" stroke-linejoin="round"`;
 const torso=u.type==='scout'?'M-13,-8 L0,-18 L13,-8 L9,12 L-9,12 Z':'M-17,-10 L-10,-17 L10,-17 L17,-10 L14,13 L-14,13 Z';
 return `<g class="unit-shape ${spent?'unit-spent':''}"><path d="M-14,12 L-5,12 L-7,25 L-19,25 Z M5,12 L14,12 L19,25 L7,25 Z" ${base}/><path d="${torso}" ${base}/><path d="M-6,-22 L6,-22 L8,-13 L-8,-13 Z" ${base}/><path d="M-4,-18 H5" stroke="${spent?'#a2abb3':'#efffff'}" stroke-width="3"/>${u.type==='shield'?`<path d="M-28,-13 L-13,-17 L-12,10 L-20,22 L-29,10 Z" ${base}/><path d="M-23,-7 V9" stroke="${spent?'#a2abb3':'#edfff9'}" stroke-width="2"/>`:u.type==='cannon'?`<path d="M7,-10 L28,-25 L33,-17 L16,2 Z" ${base}/><path d="M26,-22 L31,-17" stroke="${spent?'#a2abb3':'#f7e6ff'}" stroke-width="4"/>`:u.type==='scout'?`<path d="M-20,-6 L-29,-19 L-25,4 M20,-6 L29,-19 L25,4" fill="none" stroke="${color}" stroke-width="5"/>`:`<path d="M11,-2 H32 V6 H12 Z" ${base}/>`}</g>`;
};
export function shieldArc(u){if(!u.shield)return '';const angles={N:0,E:90,S:180,W:270};return `<g transform="rotate(${angles[u.shield.dir]})"><path d="M-30,-30 Q0,-48 30,-30" fill="none" stroke="#8ef6e4" stroke-width="6"/><path d="M-22,-28 L0,-38 L22,-28" fill="none" stroke="#ddfff6" stroke-width="2"/></g>`;}

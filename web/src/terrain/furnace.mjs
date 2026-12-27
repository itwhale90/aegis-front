import {sides} from '../../../core/maps/tile-links.mjs';

// Repeating streams meet at the tile boundaries. The lip covers only exposed edges.
const streams='M23 0V9H27V17H21V25H17V37H22V45H30V53H26V62H20V71H23V80 M54 0V12H47V20H41V32H49V38H59V50H53V58H44V68H50V74H54V80';
const currents=streams.split(/ (?=M)/).map(d=>'<path pathLength="96" d="'+d+'"/>').join('');
const rim=`<path fill="#202631" d="M0 0H80V16H0Z"/>
 <path fill="#661e19" d="M0 16H80V20H0Z"/>
 <path stroke="#b04219" stroke-width="3" d="M0 21H80"/>
 <path stroke="#ffbc42" stroke-width="2" d="M0 19H80"/>
 <path stroke="#65717a" stroke-width="2" d="M0 1H80M0 11H80"/>
 <path stroke="#ffc145" stroke-width="7" d="M5 9L11 3M21 9L27 3M37 9L43 3M53 9L59 3M69 9L75 3"/>`;

export function furnace(x,y,map){
 const walls=sides.map(([dx,dy],i)=>{
  if(map?.tiles[y+dy]?.[x+dx]==='furnace'&&map.heights[y+dy][x+dx]===map.heights[y][x])return '';
  return '<g class="furnace-rim" transform="rotate('+i*90+' 40 40)">'+rim+'</g>';
 }).join('');
 return `<g class="molten-pool">
  <rect width="80.1" height="80.1" fill="#b72c12"/>
  <path stroke="#ff5a0b" stroke-width="26" fill="none" d="${streams}"/>
  <path stroke="#ff9e16" stroke-width="13" fill="none" d="${streams}"/>
  <g class="molten-current" stroke="#fff48b" stroke-dasharray="13 7 4 24" stroke-width="6" fill="none">${currents}</g>
  <path fill="#862011" d="M34 26h8v5h-3v5h-9v-6h4zM44 46h6v6h-9v-3h3zM23 56h5v4h-5zM56 22h9v6h-9z"/>
  <path fill="#fffac5" class="molten-sparks" style="animation-delay:-${(x*7+y*13)%15/10}s" d="M28 46h3v5h-3zM47 37h4v4h-4zM39 57h2v3h-2zM56 50h2v3h-2z"/>
  ${walls}</g>`;
}

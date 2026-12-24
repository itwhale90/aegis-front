import {edges} from './tile-links.mjs';
const art={
 depot:['#465560','<path fill="#adb6b4" stroke="#263a46" stroke-width="4" d="M7 16H73V64H7Z"/><path stroke="#596f81" stroke-width="5" d="M16 19V61M28 19V61M40 19V61M52 19V61M64 19V61"/>'],
 silo:['#344453','<circle cx="40" cy="40" r="30" fill="#839a9e" stroke="#c2ced0" stroke-width="6"/><circle cx="40" cy="40" r="13" fill="#263d47"/>'],
 relay:['#354657','<path stroke="#99deea" stroke-width="5" fill="none" d="M18 10Q-5 35 18 52M62 10Q85 35 62 52M24 69L40 32L56 69Z"/><circle cx="40" cy="28" r="10" fill="#ffac55"/>'],
 grate:['#40515c','<path stroke="#8da2a6" stroke-width="5" d="M8 10H72M8 22H72M8 34H72M8 46H72M8 58H72M8 70H72"/>'],
 pad:['#465865','<circle cx="40" cy="40" r="32" stroke="#e5b364" stroke-width="4" fill="none"/><path stroke="#fff" stroke-width="7" d="M28 21V59M52 21V59M28 40H52"/>'],
 road:['#50595d','<path d="M0 5H80M0 75H80" stroke="#a9aeaa" stroke-width="2"/><path d="M8 40H54" stroke="#e6c486" stroke-width="3"/>'],
 cover:['#727b77','<path d="M9 54L21 29H70L59 54Z" fill="#3d4a4c" stroke="#263638" stroke-width="3"/><path d="M13 45L21 29H70L62 45Z" fill="#b2b6a7"/><path d="M28 32L23 42M38 32L33 42" stroke="#e6be71" stroke-width="5"/>'],
 rubble:['#6e6f64','<path d="M9 36L22 13L46 17L39 40ZM45 43L56 22L73 30L69 52ZM23 60L31 40L58 55L47 68Z" fill="#aea290" stroke="#504d46" stroke-width="4"/>'],
 stairs:['#55696c','<path d="M5 12H75M5 29H75M5 46H75M5 63H75" stroke="#b7c3b9" stroke-width="7"/><path d="M8 5V75M72 5V75" stroke="#dfbd72" stroke-width="4"/>'],
 high:['#788887','<path d="M4 75V5H76" fill="none" stroke="#a2b7ae" stroke-width="2"/><path d="M8 68H24" stroke="#485d62" stroke-width="4"/>'],
 wreck:['#39494f','<rect x="6" y="6" width="68" height="68" fill="#485860" stroke="#b5bab2" stroke-width="3"/><path d="M14 17H66M14 26H66M14 35H66" stroke="#22343d" stroke-width="4"/>'],
 furnace:['#30262a','<rect x="4" y="4" width="72" height="72" fill="none" stroke="#f4b447" stroke-width="7" stroke-dasharray="10 6"/><path d="M15 19H65V61H15Z" fill="#8d3021"/><path d="M24 26L56 54M56 26L24 54" stroke="#ffc077" stroke-width="8"/>'],
 fire:['#78483b','<path d="M40 70Q4 65 21 26L30 39L45 6Q75 45 59 60Z" fill="#ff783a" stroke="#522e27" stroke-width="3"/><path d="M39 65Q23 56 44 34Q60 63 39 65" fill="#ffdb75"/>'],
 tank:['#454a49','<rect x="16" y="10" width="48" height="60" rx="13" fill="#b44032" stroke="#321f23" stroke-width="4"/><path d="M17 22H63M17 57H63" stroke="#e3bd91" stroke-width="5"/><path d="M40 26L54 40L40 54L26 40Z" fill="#ffcd70"/><path d="M40 32V42M40 44V48" stroke="#602e24" stroke-width="4"/>']
};
const names={depot:'창고',relay:'통신탑',silo:'저장고',grate:'철망 바닥',pad:'착륙장',road:'수송도로',cover:'낮은 엄폐',rubble:'잔해 · 이동력 2',stairs:'계단',high:'고지',wreck:'공장',furnace:'용광로 · 추락 시 격파',fire:'화재 · 피해 1',tank:'연료 탱크 · 인접 피해 2',floor:'콘크리트'};
export function factorySurface(x,y,kind,map){
 let [fill,detail]=art[kind]??[['#737b77','#717976','#737c79'][(x+2*y)%3],(x+y)%3?'':'<path d="M0 23L23 30L29 25L41 39" stroke="#59645f" stroke-width="1.5" fill="none"/>'];
 if(map&&(kind==='road'||kind==='high')){
  detail=edges(map,x,y).map(({road,lip},i)=>{
   const line=kind==='road'?(road?'<path stroke="#ffce68" stroke-width="5" d="M40 0V30"/>':'<path stroke="#c7d2d4" stroke-width="4" d="M0 4H80"/>'):lip?'<path stroke="#ffba50" stroke-width="8" stroke-dasharray="10 4" d="M0 5H80"/>':'';
   return '<g transform="rotate('+i*90+' 40 40)">'+line+'</g>';
  }).join('');
 }
 return {kind,fill,name:names[kind],detail:'<g pointer-events="none"><path d="M0 80V0H80" stroke="#172329" opacity=".2" fill="none"/>'+detail+'</g>'};
}

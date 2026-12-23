// Surface art in tile coordinates, independent of passability and elevation.
export function relaySurface(x,y,terrain,mapId){
 const roadY=mapId==='depth'?8:3,roadX=mapId==='depth'?11:6;
 const loose=x===0&&(y===0||y===5);
 const fragments=terrain==='wreck'||terrain==='cover'||loose?`<g data-relay-debris="${loose?'loose':'terrain'}" ${loose?'transform="translate(8 17) scale(.76)"':''}><path d="M11,54 L22,37 L43,35 L50,46 L45,61 L25,66 Z M49,59 L60,48 L70,53 L68,65 L55,70 Z" fill="#333d39" opacity=".52"/>
  <path d="M14,50 L23,33 L43,31 L49,42 L43,58 L24,61 Z M48,55 L60,44 L71,50 L67,62 L54,66 Z M8,61 L17,59 L22,65 L14,70 Z" fill="#8c8c7d" stroke="#51584e" stroke-width="1.5"/>
  <path d="M23,33 L29,45 L49,42 M29,45 L24,61 M60,44 L62,55 L71,50" fill="none" stroke="#c7c2a9" stroke-opacity=".6" stroke-width="1.4"/></g>`:'';
 if(y===roadY||x===roadX&&(mapId==='depth'||y===2)){
  const horizontal=y===roadY;
  const stripes=horizontal
   ?'<path d="M0,8 H80 M0,72 H80" stroke="#a1a394" stroke-opacity=".65"/><path d="M8,40 H28 M48,40 H68" stroke="#c8bc98" stroke-width="2" stroke-opacity=".75"/>'
   :'<path d="M8,0 V80 M72,0 V80" stroke="#a1a394" stroke-opacity=".65"/><path d="M40,13 V31 M40,49 V67" stroke="#c8bc98" stroke-width="2" stroke-opacity=".75"/>';
  const junction=horizontal&&x===roadX;
  return {kind:'road',fill:'#555c5a',detail:`<g fill="none" pointer-events="none">${junction?'<path d="M0,8 H8 V0 M72,0 V8 H80 M0,72 H80" stroke="#a1a394" stroke-opacity=".65"/>':stripes}<path d="M3,27 L35,25 L62,29 L79,27 M2,55 L36,53 L69,56" stroke="#303b3b" stroke-opacity=".22" stroke-width="2"/>${fragments}</g>`};
 }
 const apron=mapId==='depth'?(y<roadY&&x>roadX||y>roadY&&x<roadX):y<=1&&x>=2||y>=4&&x>=2&&x<=6;
 const variant=(x*17+y*13+x*y)%5;
 const surface=apron?['#767b73','#747a72','#777c74','#757b73','#777c74']:['#686e62','#697064','#6a7063','#676e62','#697064'];
 const cracks=variant%2===0?`M${12+variant*5},4 l3,16 8,9 -2,13 11,13 4,17 M22,29 l-8,7`:`M0,${16+variant*6} l18,4 7,-3 12,8 17,-3 24,11`;
 const ground=`<path d="${cracks}" fill="none" stroke="#323b36" stroke-opacity=".32" stroke-width="1.25"/>`;
 const joints=apron?`<path d="${x%2===0?'M0,0 V80 ':''}${y%2===0?'M0,0 H80':''}" fill="none" stroke="#404f49" stroke-opacity=".55" stroke-width="1.5"/>`:'';
 return {kind:apron?'concrete':'shoulder',fill:surface[variant],detail:`<g pointer-events="none">${joints}${ground}${fragments}</g>`};
}

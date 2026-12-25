import {readFileSync,writeFileSync} from 'node:fs';
const dir=new URL('../02-blueprint/',import.meta.url);
const source=JSON.parse(readFileSync(new URL('profiles.json',dir)));
const colors={mask:'#151525',joint:'#37324d',steel:'#766988',ivory:'#e5dbe8',ion:'#69d7ff'};
const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1350" height="996" viewBox="0 0 1350 996" font-family="system-ui" fill="#edf6ff">',
 '<rect width="100%" height="100%" fill="#080c18"/><text x="38" y="58" font-size="29" font-weight="bold">09　펜리르　 /　 F23　외장 설계</text><text x="1310" y="56" text-anchor="end" fill="#7edaff" font-size="17">PROFILE　 /　 LOCAL UNITS</text>'];
for(const [i,{title,axes,layers}] of Object.values(source).entries()){
 const pts=layers.flatMap(l=>l[2]);
 const limits=[0,1].map(k=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))]);
 const [[l,r],[b,t]]=limits,scale=Math.min(468/(r-l),276/(t-b));
 const x=v=>315+(v-(l+r)/2)*scale,y=v=>226-(v-(b+t)/2)*scale;
 svg.push(`<g transform="translate(${34+i%2*650} ${96+Math.floor(i/2)*444})">
 <rect width="630" height="422" rx="15" fill="#101c2e" stroke="#2d405c"/>
 <text x="26" y="44" font-weight="bold" font-size="23">0${i+1}　${title}</text>
 <text x="600" y="44" text-anchor="end" font-size="16" fill="#92ceea">${axes}　 ·　${r-l} × ${t-b} U</text>`);
 for(let j=0;j<28;j++)svg.push(`<path d="M${40+j*20} 70v310 M38 ${70+j*11}h554" stroke="#182841"/>`);
 for(const [name,tone,poly] of layers)svg.push(`<polygon points="${poly.map(([u,v])=>x(u)+','+y(v)).join(' ')}" stroke="#060818" stroke-linejoin="round" stroke-width="3.5" fill="${colors[tone]}"><title>${name}</title></polygon>`);
 svg.push(`<path d="M${x(l)} 371v18h${x(r)-x(l)}v-18 M68 ${y(b)}h-12v${y(t)-y(b)}h12" fill="none" stroke="#74d6ed"/><text x="315" y="411" font-size="16" fill="#8de4f9" text-anchor="middle">${r-l} U</text></g>`);
}
writeFileSync(new URL('profiles.svg',dir),svg.join('\n')+'</svg>\n');

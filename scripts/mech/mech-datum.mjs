// Pre-production, before Blender. Measure the skeleton, not pixels of the concept art.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {draftFolder} from './draft-paths.mjs';
import {parents} from '../../web/src/mechs/humanoid.mjs';
export function datum(j){
 const distance=(a,b)=>Math.hypot(...j[a].map((v,i)=>v-j[b][i]));
 return [distance('shoulderL','shoulderR'),j.neck[1],j.waist[1],j.kneeL[1],j.nozzleL[1],distance('shoulderL','elbowL')+distance('elbowL','wristL')];
}
const n=v=>v.toFixed(2);
export function drawing(m,j){
 const points=['crown','neck','shoulderL','waist','hipL','kneeL','nozzleL','ankleL','toeL'].sort((a,b)=>j[b][1]-j[a][1]);
 const out=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 1000" width="1500" height="1000" fill="#e6eaff" font-family="Consolas,monospace">
 <rect width="1500" height="1000" fill="#0b1020"/>
 <text x="50" y="65" font-size="34">AF / ${m.id.toUpperCase()}　·　FRAME</text>
 <text x="1450" y="65" text-anchor="end" fill="#ffcd77" font-size="21">01　/　NEUTRAL　·　U</text>
 <rect x="44" y="96" width="1412" height="719" fill="#141e33" rx="18"/> `];
 const line=(x,y,a,b,c,w)=>out.push(`<path d="M${x} ${y} L${a} ${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`);
 const label=(x,y,s,c='#91b8eb',size=18)=>out.push(`<text x="${x}" y="${y}" fill="${c}" font-size="${size}">${s}</text>`);
 const Y=y=>769-y*4.9;
 for(let i=0;i<=120;i+=10)line(75,Y(i),1380,Y(i),'#25344d',1);
 let bottom=125;
 for(const k of points){
  const y=Y(j[k][1]);line(75,y,1320,y,'#3e5570',1);
  bottom=Math.max(y,bottom+22);
  label(1130,bottom-4,k);label(1330,bottom-4,n(j[k][1]),'#fcce84');
 }
 for(const [col,cx,name] of [[0,308,'FRONT'],[2,823,'LEFT　→ +Z']]){
  label(cx-88,140,name,'#fbce84',24);
  const X=k=>cx+4.9*j[k][col];
  line(cx,162,cx,780,'#576b91',1.8);
  for(const [k,v] of Object.entries(j)){
   if(col===2&&k.endsWith('R'))continue;
   const p=parents[k]??(k.startsWith('hip')?'waist':null);
   if(p)line(X(k),Y(v[1]),X(p),Y(j[p][1]),/booster|pack|nozzle|jet/.test(k)?'#a493dc':'#89b3d8',7);
  }
  for(const [k,v] of Object.entries(j))if(col!==2||!k.endsWith('R'))out.push(`<circle cx="${X(k)}" cy="${Y(v[1])}" r="6" fill="#ffce78" stroke="#0b1020" stroke-width="3"/>`);
  if(!col){
   const w=datum(j)[0];
   label(cx-54,345,n(w)+' U','#ffcf83');
   line(X('shoulderL'),354,X('shoulderR'),354,'#ffcf83',2);
  }
 }
 const labels=['SHOULDERS','NECK Y','WAIST Y','KNEE Y','NOZZLE Y','ARM LENGTH'];
 datum(j).forEach((a,i)=>{label(60+i*235,872,labels[i]);label(60+i*235,916,n(a),'#fff0ca',30)});
 label(60,968,'L / R = screen side in front view     ·     grip → tip  '+n(m.rig.length)+' U     ·     +Y up / +Z forward');
 return out.join('\n')+'\n</svg>\n';
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const id=process.argv[2];
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('Expected NN-slug');
 const base=process.argv.includes('--draft')?draftFolder(id):new URL('../../mechs/'+id+'/',import.meta.url);
 const read=k=>JSON.parse(readFileSync(new URL(k,base)));
 const m=read('mech.json'),{joints}=read('02-blueprint/skeleton.json');
 writeFileSync(new URL('02-blueprint/plan.svg',base),drawing(m,joints));
}

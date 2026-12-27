// Draw independent orthographic targets before measuring any meshes.
import {readFileSync,writeFileSync} from 'node:fs';
import {parents} from '../../../web/src/mechs/humanoid.mjs';
const at=n=>new URL('../02-blueprint/'+n,import.meta.url),read=n=>JSON.parse(readFileSync(at(n)));
const {anchors:a,shield,drum,hull}=read('design.json'),body=read('body.json');
body.anchors=a;
writeFileSync(at('body.json'),JSON.stringify(body,null,2)+'\n');
const k=7,screen=[],amber='#ffbf54',blue='#73daff';
const add=s=>screen.push(s);
function line(x,y,u,v,c='#344663',dash=''){add('<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+c+'" stroke-dasharray="'+dash+'"/>')}
function text(x,y,label,c='#eef4ff',size=18,anchor='start'){add('<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'">'+label+'</text>')}
add('<svg xmlns="http://www.w3.org/2000/svg" width="1840" height="1220" viewBox="0 0 1840 1220" font-family="system-ui,sans-serif"><rect width="100%" height="100%" fill="#091423"/>');
text(48,58,'18   RAMPART     /     조형 기준도',amber,32);
text(1788,52,'01    •    REST    /    100 U    /    +Y ↑    +Z 전방',blue,21,'end');
const Y=y=>1030-k*y;
for(let n=0;n<=130;n+=5)line(90,Y(n),1390,Y(n),n%10?'#122438':'#1c3248');
for(const h of [0,12,28,51,63,86,100,106,124]){
 line(90,Y(h),1390,Y(h),'#546988','6 6');text(73,Y(h)+6,h,blue,18,'end')
}
for(const side of [false,true]){
 const mid=side?1115:555, X=x=>mid+x*k;
 const project=([x,y,z])=>[X(side?z:x),Y(y)];
 text(mid,110,side?'측면     +Z →':'정면     ±X',blue,20,'middle');
 line(mid,135,mid,1040,amber,'8 4');
 function box(x,y,z,w,h,d,r=3,c='#96afdd'){
  const [u,v]=project([x,y,z]),b=(side?d:w)*k;
  add('<rect x="'+(u-b/2)+'" y="'+(v-k*h/2)+'" rx="'+(r*k)+'" width="'+b+'" height="'+(k*h)+'" fill="'+c+'" fill-opacity=".095" stroke="'+c+'" stroke-width="2"/>')
 }
 box(0,92,3,hull.head,16,23,6);box(0,75,0,hull.chest,22,37,6);box(0,55,0,33,15,25);
 for(const s of side?[1]:[-1,1]){
  box(30*s,87,0,23,17,21,6);box(15*s,40,0,17,25,18,4);box(17*s,20,-1,19,21,22,4);box(17*s,6,1,21,12,25);
  box(27*s,106,-16,drum.length,drum.radius*2,drum.radius*2,side?12:3,amber);
  box(27*s,121,-16,15,6,11,2,amber);
  const [x,y,z]=shield.center;box(x*s,y,z,shield.width,shield.height,shield.depth,2,amber);
  line(...project([46*s,49,6]),...project([x*s,y,z]),amber);
 }
 const idx=Object.keys(a).filter(key=>!side||!key.endsWith('L'));
 for(const key of idx)if(parents[key])line(...project(a[parents[key]]),...project(a[key]),blue);
 for(const key of idx){
  const [x,y]=project(a[key]);
  add('<circle cx="'+x+'" cy="'+y+'" r="4.7" fill="#07162a" stroke="#68f2ec" stroke-width="2.6"/>')
 }
}
text(1420,126,'중립 관절      X / Y / Z',amber,21);
const names=['허리','목','투구 상단','상부 센서','어깨','팔꿈치','손목','손 중심','축전기','손잡이','고관절','무릎','발목','발끝','추진기 축','노즐'];
Object.entries(a).filter(([n])=>!n.endsWith('L')).forEach(([,p],i)=>{
 const y=177+i*41;text(1420,y,names[i]);p.forEach((n,j)=>text(1626+j*79,y,n,blue,19,'end'));line(1420,y+11,1790,y+11)
});
text(1420,877,'장비 규격    /    U',amber,20);
['방패   '+[shield.width,shield.height,shield.depth].join(' × '),'방패 중심   ±'+shield.center.join(' / '),'축전기   Ø'+drum.radius*2+' × '+drum.length,'방어 시 중앙 간격   '+shield.guardGap].forEach((l,i)=>text(1420,921+i*36,l));
line(46,1086,1794,1086);
text(48,1134,'파랑   공용 관절축      /      흰색   본체 외장 기준      /      주황   장비 외곽과 중심선',blue,20);
text(48,1176,'투구 상단부터 발바닥까지 100U. 좌우 장착점은 X만 반전한다. 가려진 깊이와 축 위치는 설계값이며, 완성 도면과 따로 비교한다.');
add('</svg>');writeFileSync(at('blueprint.svg'),screen.join('\n'));

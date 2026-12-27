export const paints=Object.entries({crimson:'주 장갑',steel:'보조 장갑',joint:'내부 프레임',mask:'관절 · 틈',ivory:'장식 · 날',ion:'센서',core:'부스터'}).map(([id,label])=>({id,label}));
const swatch=(id,label,colors)=>({id,label,colors:Object.fromEntries(paints.map(({id},i)=>[id,'#'+colors[i]]))});
export const liveries=[
 swatch('velka','벨카 연방',['dc273b','484354','2c2537','171523','ffedcf','54ffce','ccfff1']),
 swatch('fleet','해군 청색',['345887','a1afbe','3c4354','131923','fff6da','ffd278','8edaff']),
 swatch('forest','야전 녹색',['778159','3f5046','372e2b','201e1d','efddb9','ff9e39','ffce7b']),
 swatch('snow','설원 백색',['d4d9e4','665884','393249','201d29','ffe299','79ecff','9fbfff'])
];

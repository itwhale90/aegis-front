// D03 direct 2D drafting. 10 drawing units = 1 U. Front X grows to screen right.
// Side projections use +Z toward the nose. No model is loaded or generated.
import {mountViews} from './mounting.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const {standard:j}=JSON.parse(read('../../../parts/frames/profiles.json'));
const crest=JSON.parse(read('../../../../art/factions/marks.json')).duchy.paths;
const ink='#080b1d', deep='#151933', navy='#272e50', steel='#484e70', rim='#8086a3',
 snow='#e8d8c8',shine='#fff6e6',shade='#a39195',cobalt='#324cb6',sky='#647ef5',blue='#192c7f',
 cyan='#36e7fe',gold='#ffcb5e',line='#35516d';
const P=(points,c=navy,w=6,s=ink)=>'<polygon points="'+points+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const Q=(points,c)=>P(points,c,0);
const S=(d,c=ink,w=4,dash='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>';
const B=(x,y,w,h,c=navy,r=3,k=4,s=ink)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+k+'"/>';
const C=(x,y,r,c=steel,w=4,s=ink)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const G=(t,content,attr='')=>'<g transform="'+t+'" '+attr+'>'+content+'</g>';
const at=(x,y,content,scale=1)=>G('translate('+x+' '+y+') scale('+scale+')',content);
const flip=(content,s=-1)=>G('scale('+s+' 1)',content);
const both=content=>content+flip(content);
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const vents=(x,y,n=3,w=9,h=17,dx=16)=>times(n,i=>B(x+i*dx,y,w,h,ink,1,1));
const bolt=(x,y,r=8)=>C(x,y,r,steel,3)+Q([x-r*.65,y,x-r*.35,y-r*.58,x+r*.42,y-r*.58,x+r*.65,y].join(' '),rim);
const disc=(x,y,r)=>C(x,y,r,deep,5)+C(x,y,.73*r,steel,3)+C(x,y,r*.44,navy,2)+S('M'+(x-.53*r)+' '+(y-.32*r)+'q'+.3*r+' '+(-.52*r)+' '+.94*r+' '+(-.1*r),rim,2.7);
const emblem=(x,y,size)=>at(x-size/2,y-size/2,crest.map(a=>Q(a.flat().join(' '),gold)).join(''),size/32);
const sideTag=(side,content)=>'<g class="gear '+side+'">'+content+'</g>';
const lens=C(0,58,26,deep,5)+C(0,58,16,'#008fc0',3)+C(0,58,11,cyan,0)+C(-4,54,3,shine,0);
const face=P('-54,20 -32,7 32,7 54,20 50,75 29,96 -29,96 -50,75',deep)+both(B(42,32,29,43,navy,5,5)+Q('45,35 65,35 69,42 47,42',steel)+B(48,51,14,7,ink,1,1))+P('-49,26 -32,0 32,0 49,26 41,39 -41,39',snow,5)+Q('-42,26 -30,4 -18,4 -25,30 30,30 39,35 -40,35',shine)+Q('-41,30 -24,30 -14,3 -28,3',shade)+B(-25,78,50,10,navy,2,2)+lens;
const {plate,topPlate,holder,sideHolder,topHolder,strip}=mountViews({P,Q,G,S,B,at,bolt,emblem,label,ink,navy,deep,steel,rim,sky,blue,cobalt,cyan,gold});
const pocket=B(-25,-4,50,102,deep,6,5)+B(-22,0,43,89,navy,3,2)+B(-24,0,46,22,steel)+B(-7,12,13,19,steel,1,3)+B(-5,14,9,6,rim,0,0)+S('M-12 60h22 M-12 73h22',ink,5);
const pouch=G('translate(-203 438) rotate(8)',pocket+at(50,0,pocket));
const arm=P('218,160 297,146 321,254 305,308 275,321 240,286',deep)+P('226,193 301,188 321,259 306,284 280,269 252,280 231,253',snow)+Q('235,224 269,260 303,255 316,248 304,278 278,264 253,273 235,248',shade)+disc(290,320,31)+P('282,331 324,328 361,365 366,424 349,455 303,466 272,411 259,360',snow)+Q('265,359 282,336 323,333 353,361 346,368 320,344 285,346',shine)+Q('263,363 287,384 314,451 305,459 277,412',shade)+G('translate(301 361) skewX(14)',vents(0,0,3,8,16,14))+B(307,444,52,34,snow,7,5)+B(309,480,54,60,navy,9,6)+P('309,487 335,481 354,490 354,526 316,530',steel,3)+G('rotate(-9 345 543)',times(3,k=>B(310,526+13*k,49-3*k,13,steel,3,3)))+P('310,497 293,513 293,540 304,547 316,526',navy,4);
const chest=P('-167,121 -102,101 102,101 167,121 206,180 177,296 86,332 -86,332 -177,296 -206,180')+
 both(P('18,126 149,127 188,179 161,272 103,303 53,270',navy)+Q('66,132 144,132 178,176 137,165 74,174',steel)+P('76,76 100,57 151,56 157,68 125,157 83,169 69,152',snow)+Q('81,81 104,61 142,61 133,69 101,70',shine)+Q('77,93 89,147 124,139 121,154 85,164 73,151',shade)+P('103,85 131,80 118,122 95,128',ink,2)+S('M102 99l22 -4 M100 111l20 -4',steel,5)+P('60,207 150,184 158,196 153,249 70,266 58,251',snow)+Q('66,211 150,190 137,203 68,221',shine)+Q('73,252 149,237 149,246 72,261',shade))+
 B(-50,92,100,44,navy,7,6)+P('-48,145 48,145 70,197 58,279 41,303 -41,303 -58,279 -70,197',navy)+Q('-44,150 43,150 64,196 -64,196',steel)+Q('-63,202 64,202 55,245 -54,245',deep)+S('M-42 153h83 M-60 196h118',rim,3)+B(-27,167,54,10,ink,2,1)+B(-27,218,54,9,ink,2,1)+B(-31,269,62,9,ink,2,1)+sideTag('right',G('translate(-135 209) skewY(12) skewX(-4)',vents(0,0,3,11,19,19)))+sideTag('left',G('translate(81 224) skewY(-12)',B(0,0,53,14,ink,2,1)));
const hip=P('-91,283 91,283 64,374 130,417 103,491 48,524 -48,524 -103,491 -130,417 -64,374',deep)+B(-82,320,164,42,navy,9)+B(-76,364,152,22,steel,3)+P('-43,388 43,388 55,410 32,509 -32,509 -55,410',navy)+P('-32,406 32,406 27,451 -27,451',steel,3)+both(P('57,384 129,349 148,385 124,422 69,440',snow)+Q('61,390 122,411 144,379 124,417 72,436',shade));
const legBase=P('38,426 119,411 174,468 170,614 152,710 169,836 179,925 134,942 93,873 80,744 54,662 65,574 19,516',deep)+disc(120,760,42)+P('137,885 185,888 206,931 177,1000 145,1000 119,940',navy)+Q('124,939 151,947 157,994 144,995',steel)+disc(150,890,24)+P('152,918 192,912 185,962 149,966 139,941',snow,4)+Q('143,940 153,922 187,917 159,927 154,951',shine)+P('173,800 208,793 230,836 210,858 175,843',navy,5)+P('197,851 227,835 237,856 209,873',steel,5)+P('209,872 236,857 238,865 215,882',cyan,3);
const leg=legBase+P('57,483 116,443 168,475 183,562 157,605 127,587 78,606 55,562',snow)+Q('63,482 88,491 80,556 64,567',shade)+Q('69,482 115,451 161,478 124,467 87,493',shine)+Q('78,573 132,562 179,546 154,600 127,579 78,598',shade)+P('72,569 132,557 167,602 153,706 125,737 75,723 61,630',deep)+P('88,577 141,578 163,623 142,710 95,714 74,657',cobalt,5)+Q('90,582 139,583 156,627 100,630',sky)+Q('102,635 158,632 138,705 96,709',blue)+S('M90 584l9 47 55 -1',rim,3)+P('75,708 96,730 147,728 174,699 205,734 199,796 178,876 116,876 92,799 66,766',snow)+Q('75,719 96,737 149,734 175,709 195,732 154,746 91,748',shine)+Q('71,764 103,783 123,871 116,871 95,797',shade)+P('111,752 166,750 162,853 126,856',blue,4)+Q('115,755 161,754 153,766 121,769',cobalt)+B(177,750,8,23,ink,1,1);
const rearLeg=legBase+P('46,475 109,443 165,460 180,561 151,598 81,567',shade)+P('65,513 146,492 152,553 105,574',navy)+B(97,573,43,157,steel,9,5)+B(104,595,29,120,deep,5)+B(102,650,33,20,rim,2)+P('70,729 114,740 165,720 204,738 188,798 111,814 81,793',snow)+P('110,762 170,750 184,841 126,868',navy)+B(128,769,35,52,ink)+times(3,k=>B(132,774+k*13,27,6,steel,1,0))+disc(150,890,26)+B(139,922,44,33,deep,4);
const rear=P('-155,110 155,110 181,177 148,281 83,313 -83,313 -148,281 -181,177',deep)+both(B(52,98,81,154,steel,12,6)+B(46,132,66,148,navy,9,5)+B(66,148,26,108,ink)+times(4,k=>B(69,154+k*13,20,7,steel,1,0)))+B(-49,122,98,161,navy,11,7)+B(-35,141,70,70,ink,4)+times(4,k=>B(-28,149+k*14,56,7,steel,1,0))+B(-27,231,54,28,steel,4)+B(-51,21,102,82,navy,16,6)+both(B(46,31,25,45,steel,5))+P('-46,27 -29,0 29,0 46,27 43,45 -43,45',snow)+B(-30,58,60,18,deep,2);
const rearPad=P('176,113 259,92 316,114 318,203 298,239 215,222',navy)+P('217,123 292,118 309,134 311,190 293,209 224,198',steel)+B(232,141,60,42,deep);
const front=both(leg)+hip+both(arm)+both(holder)+chest+face+sideTag('right',plate(0,1)+pouch)+sideTag('left',plate(0,-1));
const back=both(rearLeg)+hip+both(arm)+rear+both(rearPad)+sideTag('right',plate(180,1)+flip(pouch))+sideTag('left',plate(180,-1));
const profileLeg=P('-61,406 59,414 59,580 51,700 52,800 29,923 -57,939 -88,778 -64,679 -82,512',deep)+P('-68,476 11,445 79,483 96,554 56,609 -34,571',snow)+Q('4,454 73,487 88,532 59,497',shine)+Q('-63,481 -34,490 -2,570 -28,563',shade)+P('2,566 72,575 109,631 92,702 44,713 2,679',cobalt)+Q('11,572 70,581 103,633 54,626',sky)+Q('53,629 103,637 87,696 44,708',blue)+P('-77,696 -43,681 -15,720 39,718 95,697 78,762 36,870 -27,867 -48,795 -99,789 -111,756',snow)+Q('-100,749 -49,758 -35,787 -88,785',shade)+Q('30,729 88,705 74,738 31,753 -6,744',shine)+P('64,752 78,744 39,854 21,856',blue,3)+G('translate(21 770) rotate(18)',vents(0,0,1,10,21))+disc(-20,760,28)+P('-86,799 -34,809 -43,860 -101,857',navy)+P('-104,838 -48,852 -59,877 -112,863',steel,4)+P('-107,864 -60,877 -67,885 -110,875',cyan,3)+P('-60,894 22,871 63,916 116,973 117,1000 35,1000 -5,964 -74,954',navy)+P('-65,932 33,949 111,986 112,998 34,998 -7,962 -68,949',deep,3)+P('18,898 65,901 96,946 41,955 3,929',snow)+disc(-20,890,27);
const sideCore=profileLeg+P('-104,411 -68,317 -155,254 -158,124 -46,92 55,111 145,154 171,219 104,301 72,329 78,380 130,414 89,507 -30,509 -113,474',deep)+B(-198,119,85,150,navy,10,6)+B(-213,151,43,95,steel,4)+P('-73,135 94,122 151,159 170,205 166,253 126,274 -51,267',navy)+P('53,127 108,130 148,160 166,197 109,187',steel)+P('101,191 146,197 144,252 92,261',snow)+P('70,376 115,371 143,420 100,445 41,443',snow)+P('-91,103 -55,60 41,69 101,144 46,154',snow)+B(-41,293,112,39,steel)+P('-76,21 -44,4 41,5 84,39 90,67 68,95 -55,86',deep)+P('-66,21 -44,0 21,0 86,30 88,40 27,39 -64,24',snow)+Q('-41,4 22,4 70,28 37,26',shine)+B(-73,26,64,52,navy,6)+B(-58,41,30,12,deep,1)+B(66,39,31,42,navy,6)+B(87,46,8,23,cyan,2,2);
const profileArm=P('-102,115 35,139 26,259 -32,326 -104,305 -115,224',navy)+P('-113,213 -43,194 23,251 1,287 -33,276 -91,302',snow)+disc(-60,320,32)+P('-81,367 -59,338 1,326 42,367 20,440 -51,440 -85,401',snow)+Q('-52,344 -1,331 36,367 18,365',shine)+Q('-76,375 -21,397 14,435 -47,436',shade)+G('translate(-45 355) rotate(12)',vents(0,0))+P('-58,429 16,448 9,475 -68,456',snow,4)+B(-66,466,96,77,navy,14,6)+P('-54,481 -19,470 8,480 0,518 -52,518',steel,4)+times(3,i=>B(-57+23*i,517,22,43-i*3,steel,6,3));
const sidePanel=sideHolder+plate(90,1);
const sideR=sideCore+sideTag('right',B(-139,426,82,112,deep,8,5)+at(-98,439,pocket))+profileArm+sideTag('right',sidePanel);
const sideL=flip(sideCore+profileArm+sideTag('left',sidePanel));
// Top looks down, nose up. The pilot's right is on the page right.
const top=both(P('106,-105 215,-65 302,-79 308,100 77,127',navy)+disc(250,20,70))+B(-150,40,295,173,navy,12,6)+times(3,i=>B(-118,115+i*19,230,10,deep))+P('-174,-105 -53,-169 53,-169 174,-105 162,46 -159,46',navy)+both(P('67,-120 139,-103 141,15 73,21',snow)+B(90,-84,26,57,ink,2))+B(-67,-83,134,156,deep,18)+P('-46,-86 46,-86 42,52 -42,52',snow)+Q('-38,-75 36,-75 38,-20 -35,-20',shine)+B(-24,-99,48,15,cyan)+both(topHolder)+sideTag('right',topPlate(1))+sideTag('left',topPlate(-1));
const rifle=P('0,32 125,50 154,50 156,94 0,118',steel)+P('0,35 16,35 12,110 0,113',ink)+B(24,68,78,10,deep)+P('124,54 351,43 387,64 361,125 270,133 143,111',navy)+P('148,105 205,111 181,202 124,189',deep)+P('240,123 314,116 327,221 251,233',steel)+S('M259 126l11 92M288 125l11 92',ink,5)+P('188,55 219,-7 354,0 387,52 354,52 335,23 238,21 223,54',steel)+B(188,64,46,16,cyan)+B(356,58,240,70,navy,7,7)+Q('361,61 592,61 585,73 365,73',steel)+times(4,k=>B(380+k*53,86,37,12,ink,4,2))+B(596,82,108,22,steel)+B(697,74,65,39,steel,7,5)+B(714,85,37,15,ink)+B(756,81,10,22,ink)+S('M194 155h24l16 -32 M409 132v10h91v-11',steel,8);
function label(x,y,str,size=18,fill='#e6f1ff',anchor='start',weight=600){
 return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'">'+str+'</text>';
}
const grid='<defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#20344e" stroke-width="1"/></pattern></defs>';
const pin=(x,y)=>C(x,y,7,ink,2,cyan)+C(x,y,2.6,cyan,0);
const items=['neck','waist','shoulderL','elbowL','wristL','gripL','hipL','kneeL','ankleL','toeL'];
const baseY=913,scale=.635,y=v=>baseY-v*10*scale;
const proj=(name,axis)=>{
 const [x,h,z]=j[name],sign=axis==='front'||axis==='R'?1:-1;
 return [sign*(axis==='front'||axis==='back'?x:z)*10,1000-h*10]
};
const data=[['front',371,front,'01   정면','FRONT'],['R',816,sideR,'02   기체 오른쪽','RIGHT'],['back',1220,back,'03   후면','REAR'],['L',1666,sideL,'04   기체 왼쪽','LEFT']];
const panelTop=B(0,0,1920,1410,'#091323',0,0)+B(24,156,1872,795,'url(#grid)',0,0);
let svg='<svg role="img" aria-label="헤론 D03 정면, 양측면, 후면, 상면과 소총 접점 및 좌우 사양" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1410" width="1920" height="1410" font-family="Malgun Gothic, sans-serif" stroke-linejoin="round" stroke-linecap="round">'+grid+panelTop;
svg+=B(36,37,84,81,cobalt,4,0)+label(78,89,'42D',29,'white','middle',900)+label(147,72,'헤론   /   야전형',34)+label(149,111,'로엔 공국     ·     일반 전열기     /     외형 설계 초안    D03',19,'#9bb6d7')+label(1880,66,'HERON    /    ORTHOGRAPHIC    03',23,cyan,'end')+label(1880,107,'정수리 100 U    ·    지면 0 U    /    좌우는 탑승자 기준',18,'#9bb6d7','end');
svg+=S('M29 144H1890 M29 965H1890',line,2);
const dim=(l,r,h,text)=>S('M'+l+' '+h+'H'+r+' M'+l+' '+(h-6)+'v12 M'+r+' '+(h-6)+'v12','#89aecb',1.6)+label((l+r)/2,h-9,text,16,'#c5dff9','middle');
svg+='<g class="guides">'+dim(143,599,194,'견갑 외폭   약 72 U')+dim(816-135,816+108,194,'흉갑 · 등   38 U')+label(1220,187,'후면 장착부는 추정',17,gold,'middle')+label(1666,187,'←  전방',17,cyan,'middle');
for(const [h,title] of [[100,'정수리'],[87,'목'],[79.5,'어깨'],[68,'팔꿈치'],[57,'고관절'],[36,'무릎판'],[24,'무릎축'],[11,'발목'],[0,'발끝']]){
 const col=h===36?gold:'#83a9ca';
 svg+=label(99,y(h)-5,title,15,col,'end')+label(99,y(h)+14,h+'',15,col,'end')+S('M111 '+y(h)+'H1877',h===36?'#866334':'#395775',1.25,h===0?'':'6 9');
}
svg+='</g>';
for(const [type,x,art,title,sub] of data){
 const frontBack=type==='front'||type==='back';
 const keys=frontBack?items.concat(items.slice(2).map(name=>name.slice(0,-1)+'R')):items;
 let overlay=keys.map(k=>pin(...proj(k,type))).join('');
 for(const side of frontBack?['L','R']:['L']){
  for(const chain of [['shoulder','elbow','wrist','grip'],['hip','knee','ankle','toe']]){
   overlay+=S('M'+chain.map(k=>proj(k+side,type).join(' ')).join(' L'),cyan,1.9,'6 4');
  }
 }
 svg+=label(x,227,title,22,'#f0f5ff','middle')+label(x,251,sub,14,'#8bb6d7','middle');
 svg+=S('M'+x+' 262V930','#4a6882',1.2,'3 8')+at(x,y(100),'<g data-view-part="'+type+'">'+art+'</g>'+'<g class="pivots" style="display:none">'+overlay+'</g>',scale);
}
svg+=label(802,933,'전방 →',16,cyan,'middle')+label(370,940,'국장판 외측 장착  ·  전방 12°',16,'#bdcce4','middle');
svg+=S('M603 989V1375 M1298 989V1375',line,2);
svg+=label(41,1021,'05   상면',23)+label(563,1020,'↑   전방',17,cyan,'end')+at(315,1186,top,.62)+label(313,1365,'국장판  13 × 16 U    /    두께  1.5 U',17,'#9fb7d2','middle');
svg+=label(639,1021,'06   소총 분리도',23)+label(1260,1020,'지지점 간격   32 U',17,cyan,'end')+at(671,1088,rifle,.73);
for(const [xx,yy,offset,name] of [[163,156,0,'오른손 · 손잡이'],[483,137,0,'왼손 · 받침'],[761,92,-26,'총구']]){
 const x=671+.73*xx,y=1088+.73*yy;
 svg+=S('M'+x+' '+y+'V1282',gold,1.35,'4 4')+C(x,y,6,ink,2,gold)+label(x+offset,1309,name,16,gold,'middle');
}
svg+=dim(671,1227,1370,'전장   76 U   /   원화에서 추정');
svg+=label(1331,1021,'07   좌우 사양',23)+label(1875,1020,'장비 배치 검토용',16,gold,'end');
const notes=[['기체 오른쪽','기체 왼쪽'],['청색 국장판 · 볼트 4개','청색 국장판 · 볼트 4개'],['가슴 세로 슬롯 3개','가슴 가로 슬롯 1개'],['소총 손잡이','소총 앞쪽 지지'],['허리 파우치 2개','추가 장비 미표현']];
notes.forEach(([r,l],i)=>{
 const y=1078+49*i;
 svg+=label(1334,y,r,i?18:20,i?'#d7e2fa':gold)+label(1600,y,l,i?18:20,i?'#d7e2fa':cyan)+S('M1331 '+(y+17)+'H1878',line,1);
});
svg+=label(1331,1337,'금색 국장은 바깥면에만 새긴다. 안쪽은 고정 브래킷이다.',16,'#a1bfd9')+label(1331,1366,'오른쪽 허리의 파우치와 양쪽 가슴 슬롯은 기존 배치를 유지했다.',16,'#a1bfd9')+'</svg>';
writeFileSync(new URL('mounting-d03.svg',import.meta.url),strip);
writeFileSync(new URL('D03.svg',import.meta.url),svg);

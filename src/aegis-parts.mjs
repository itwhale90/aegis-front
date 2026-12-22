// Each artwork uses the same 192 × 192 assembly coordinates.
const ink='#17232d', shadow='#414858', steel='#796f7a', plate='#b4a3a5', light='#e0cbb5', glow='#73dfd0', copper='#d7955e';
const art={
 torso:{label:'몸통 · 머리와 연결부',shapes:[
  [ink,'61,57 78,41 111,38 134,55 143,78 135,109 110,125 77,115 61,93'],
  [shadow,'66,61 79,48 112,43 130,58 137,79 128,106 107,119 82,110 68,90'],
  [light,'67,62 81,48 111,45 130,58 110,72 84,73'],
  [plate,'68,65 84,73 110,72 130,58 136,77 120,94 86,97 70,86'],
  [steel,'86,97 120,94 131,84 126,106 107,117 85,108'],
  [ink,'87,77 114,74 123,80 112,89 92,90'],
  [glow,'91,78 113,76 118,80 110,86 94,87'],
  [ink,'82,29 93,19 115,22 126,33 125,49 110,59 88,52 81,43'],
  [light,'85,30 94,23 113,25 122,34 106,38 86,35'],
  [steel,'85,36 106,39 122,35 121,47 110,55 89,49'],
  [glow,'105,42 121,39 119,46 107,50'],
  [ink,'122,57 135,55 147,66 145,82 131,90 119,81'],
  [copper,'124,62 134,59 143,68 141,79 132,85 123,79'],
  [shadow,'127,67 134,64 139,69 138,77 132,81 127,77'],
  [glow,'132,68 136,70 135,76 131,77']
 ]},
 arms:{label:'팔 · 후방 팔과 방패 쪽 팔',shapes:[]},
 far:{shapes:[
  [ink,'61,51 76,54 81,69 72,86 62,95 61,114 47,123 35,114 38,95 44,83 43,64'],
  [light,'46,65 60,55 73,57 77,68 63,77 47,75'],
  [steel,'47,75 64,78 77,68 70,83 56,90 45,84'],
  [copper,'48,87 59,91 54,100 43,97'],
  [plate,'42,99 55,102 59,110 51,119 39,112']
 ]},
 near:{shapes:[
  [ink,'126,51 144,49 157,58 162,74 153,89 151,103 163,118 157,138 143,145 130,136 129,119 134,103 124,88 119,71'],
  [light,'123,64 132,55 144,53 155,61 159,72 145,79 125,75'],
  [plate,'125,75 145,79 159,72 151,86 136,91 124,84'],
  [shadow,'135,91 150,87 147,103 153,111 140,116 133,106'],
  [copper,'138,94 146,91 145,103 138,105'],
  [light,'139,115 152,111 160,119 155,130 137,132 133,124'],
  [steel,'137,132 155,130 152,138 143,141 133,135'],
  [glow,'141,116 150,113 151,117 142,120']
 ]},
 legs:{label:'다리 · 하체와 발',shapes:[
  [ink,'77,103 109,102 126,113 130,131 120,146 116,166 128,178 123,184 101,184 92,172 94,152 101,138 90,132 79,143 77,164 67,176 46,177 42,169 54,156 56,132 64,115'],
  [shadow,'78,107 105,108 122,116 125,129 115,145 112,167 123,178 104,180 97,171 101,152 110,132 89,127 73,141 72,161 64,172 48,173 48,169 59,157 60,134 69,117'],
  [light,'64,127 76,115 89,118 92,129 75,141 61,140'],
  [plate,'62,143 75,144 71,158 64,167 53,168 60,157'],
  [light,'106,115 120,118 124,128 117,140 102,138 101,130'],
  [plate,'102,145 117,143 111,164 118,173 105,177 99,169'],
  [copper,'63,139 74,140 73,146 62,148'],
  [glow,'105,141 115,139 113,145 104,147']
 ]},
 weapon:{label:'무기 · 공방 겸용 방패',shapes:[
  [ink,'145,75 161,67 176,74 184,97 186,130 183,154 168,172 151,168 143,155 138,119 138,94'],
  [light,'143,93 148,80 161,71 174,78 177,87 159,92 143,108'],
  [steel,'143,108 159,92 177,87 182,105 182,132 179,151 166,167 153,163 147,153'],
  [shadow,'159,98 177,90 179,114 179,141 167,157 157,153 152,126'],
  [plate,'148,139 153,152 166,160 179,148 177,155 165,167 153,162 147,153'],
  [glow,'162,101 168,99 170,132 166,137 163,127'],
  [copper,'146,113 150,111 153,132 149,134']
 ]}
};
function image(shapes){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=192;
 const ctx=canvas.getContext('2d');
 for(const [color,points] of shapes){
  ctx.fillStyle=color;
  ctx.fill(new Path2D('M'+points.replaceAll(' ','L')+'Z'));
 }
 return canvas;
}
const sprites=Object.fromEntries(['torso','far','near','legs','weapon'].map(id=>[id,image(art[id].shapes)]));
function thumbnail(ids){
 const canvas=image([]);
 const ctx=canvas.getContext('2d');
 ids.forEach(id=>ctx.drawImage(sprites[id],0,0));
 const pixels=ctx.getImageData(0,0,192,192).data;
 let left=192,right=0,top=192,bottom=0;
 for(let y=0;y<192;y++)for(let x=0;x<192;x++){
  if(!pixels[(y*192+x)*4+3])continue;
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 const width=right-left+1,height=bottom-top+1;
 const preview=image([]);
 preview.getContext('2d').drawImage(canvas,left,top,width,height,Math.round((192-width)/2),Math.round((192-height)/2),width,height);
 return preview.toDataURL();
}
for(const [id,ids] of [['torso',['torso']],['arms',['far','near']],['legs',['legs']],['weapon',['weapon']]]){
 const article=document.createElement('article');
 article.className='card';
 const heading=document.createElement('h3');
 heading.textContent=art[id].label;
 const frame=document.createElement('div');
 frame.className='art';
 const img=new Image();
 img.alt=art[id].label;
 img.src=thumbnail(ids);
 frame.append(img);
 article.append(heading,frame);
 document.getElementById('parts').append(article);
}
const canvas=document.querySelector('#assembly canvas');
const ctx=canvas.getContext('2d');
function assemble(state){
 ctx.clearRect(0,0,192,192);
 ctx.fillStyle='#0b151e';
 ctx.beginPath();ctx.ellipse(108,181,60,7,0,0,Math.PI*2);ctx.fill();
 for(const id of ['far','legs','torso',...(state==='arm'?[]:['near']),...(state==='intact'?['weapon']:[])]){
  ctx.drawImage(sprites[id],-13,0);
 }
}
document.querySelectorAll('[data-state]').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('[data-state]').forEach(option=>option.setAttribute('aria-pressed',String(option===button)));
 assemble(button.dataset.state);
}));
assemble('intact');

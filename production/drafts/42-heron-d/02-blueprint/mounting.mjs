// D03. Units in tenths of U, X positive to pilot right, Z forward.
// The local tangent runs from the rear of a plate toward its forward edge.
const rad = d => d * Math.PI / 180;
const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d));
const angle = 12, offset = 338, depth = -20, halfWidth = 65, thickness = 15;
const corners = [[-54,-80],[54,-80],[65,-69],[65,69],[54,80],[-54,80],[-65,69],[-65,-69]];
const round = n => +n.toFixed(3);
const list = points => points.map(pt=>pt.map(round).join(',')).join(' ');

// Camera yaw is measured toward the mech's right, screen right points along +Z at 90°.
function projection(yaw, side) {
  const face = sin(angle + side*yaw);
  const dx = -side*cos(angle + side*yaw);
  const x = -side*offset*cos(yaw)+depth*sin(yaw);
  return {face,dx,x, du:side*face};
}

export function mountViews({P,Q,G,S,B,at,bolt,emblem,label,ink,navy,deep,steel,rim,sky,blue,cobalt,cyan,gold}) {
  const points=list(corners);
  const bolts=[-46,46].map(u=>[-60,60].map(v=>bolt(u,v,7)).join('')).join('');
  const outer=P(points,cobalt,3,sky)+Q('-52,-78 53,-78 60,-71 -50,-71 -62,-60 -62,-68',sky)
    +Q('-62,64 -52,71 50,71 63,58 63,68 52,78 -53,78 -62,68',blue)+bolts+emblem(0,0,78);
  const inner=P(points,navy,5,cobalt)+B(-34,-58,68,116,deep,8,4)+B(-27,-49,54,98,steel,6,4)
    +B(-21,-26,42,52,navy,4,3)+bolts+bolt(0,-37,6)+bolt(0,37,6);

  function plate(yaw,side=1,local=false) {
    const {x,face,du,dx}=projection(yaw,side);
    const sideX = dx * thickness / 2;
    const direction=face>=0?1:-1;
    // Extrude the same chamfered polygon. Only the outward face carries paint.
    const near=sideX*direction;
    const outline=[...corners.slice(0,2).map(([u,v])=>[u*Math.abs(du)-Math.abs(near),v]),
      ...corners.slice(1,5).map(([u,v])=>[u*Math.abs(du)+Math.abs(near),v]),
      ...corners.slice(4).map(([u,v])=>[u*Math.abs(du)-Math.abs(near),v])];
    const body=P(list(outline),blue,6);
    const paint=G('matrix('+round(du)+' 0 0 1 '+round(near)+' 0)',direction>0?outer:inner);
    return at(local?0:round(x),local?0:180,body+paint);
  }

  function topPlate(side){
    const edge=(d)=>[-halfWidth,halfWidth].map(u=>[side*(offset-u*sin(angle)+d*cos(angle)),-depth-u*cos(angle)-d*sin(angle)]);
    const shell=P(list([...edge(thickness/2), ...edge(-thickness/2).reverse()]),cobalt,5);
    const [a,b]=edge(thickness/2);
    return shell+S('M'+list([a,b]),sky,2);
  }
  const holder=P('183,117 202,99 276,99 305,128 303,221 261,232 195,208 177,186',navy)
    +Q('204,105 287,105 310,126 246,143 187,137',steel)
    +S('M190 137H246L276 112',rim,3)+B(211,158,74,20,ink,4,2)+B(215,169,65,4,deep,1,0)
    +B(298,133,29,83,deep,5,4)+B(306,151,20,49,steel,3,4);
  const sideHolder=P('-132,110 -95,94 44,97 85,129 80,203 38,231 -114,222',navy)
    +Q('-112,106 41,102 77,131 49,153 -120,131',steel)+B(-120,152,52,34,deep);
  const topHolder=P('179,-50 264,-61 286,-52 297,-20 299,113 195,113',steel)
    +P('277,-13 320,-13 338,65 282,63',deep,4)+B(291,3,24,44,navy,5);
  const panelSection = (yaw,index,description,caption) => {
    const cx=250+index*500;
    const {face}=projection(yaw,1);
    const far=projection(yaw,-1);
    const body = B(-152,-99,304,220,deep,29,6)+B(-108,-121,216,244,navy,36,5)
      +B(-58,-81,116,140,steel,18,5)+P('-32,-76 32,-76 0,-115',cyan,3)
      +[-1,1].map(s=>G('scale('+s+' 1)',B(132,-27,118,94,steel,8,4)+B(192,-48,116,153,navy,21,6)
        +B(302,-7,30,54,deep,5,4))).join('')+topPlate(1)+topPlate(-1);
    let result=label(cx,42,description,23,'#e1edff','middle')
      +at(cx,160,G('rotate('+yaw+')',body),yaw===0?.48:yaw===45?.32:.25)
      +label(cx,283,caption,17,cyan,'middle')+S('M'+(cx-205)+' 302h410','#273c58',1.5);
    // Inspect full plate faces separately, without the shoulder blocking the far bracket.
    if(yaw===90) {
      result+=at(cx,398,plate(90,1,true),.94);
    }else{
      result+=at(cx-87,398,plate(yaw,1,true),.94)+at(cx+87,398,plate(yaw,-1,true),.94);
    }
    const detail = yaw===45?'바깥면 '+Math.round(face*100)+'%　　　뒷면 '+Math.round(-far.face*100)+'%':yaw===90?'바깥면 '+Math.round(face*100)+'% · 반대쪽은 가려짐':'양쪽 바깥면 각각 '+Math.round(face*100)+'%';
    return result+label(cx,506,detail,18,gold,'middle');
  };
  const strip='<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="530" viewBox="0 0 1500 530" font-family="Malgun Gothic,sans-serif" stroke-linejoin="round">'+
    B(0,0,1500,530,'#091323',0,0)+S('M500 20V512 M1000 20V512','#263953',2)+
    panelSection(0,0,'정면  0°','양쪽 판의 얇은 모서리')+
    panelSection(45,1,'사선  45°','가까운 국장과 먼 쪽 고정부')+
    panelSection(90,2,'측면  90°','국장과 볼트 네 개')+'</svg>';
  return {plate,topPlate,holder,sideHolder,topHolder,strip};
}

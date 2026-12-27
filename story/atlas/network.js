// 관계도는 기존 인물 이름을 기준으로 양쪽의 기록을 한 선에 표시한다.
const network = (() => {
  const colors={family:'#f6cf81',ally:'#7dcffb',rival:'#ff8d80',ties:'#83dac0'};
  const legend={family:'가족·양육',ally:'동료·지휘',rival:'대립·경쟁',ties:'인연·협상'};
  const edges=window.BONDS.map(([a,b,kind,label])=>({a,b,kind,label}));
  const related=(name,e)=>e.a===name?e.b:e.b===name?e.a:null;
  function relations(p){
    const direct=new Map(p.links);
    for(const edge of edges){
      const other=related(p.name,edge);
      if(other&&!direct.has(other)) direct.set(other,edge.label);
    }
    return [...direct];
  }
  const compact=matchMedia('(max-width: 720px)');
  const sealPath=k=>'../../art/factions/'+nations[k].seal+'.svg';
  const box=(key,x,y,w,h)=>({key,x,y,w,h});
  // 주요 인물은 CH 번호별로 위치를 고정한다. 선의 중간 지점을 지정해 이름과 문구를 피한다.
  const coreWide={
    width:1200,height:566,
    areas:[box('roen',0,0,729,566),box('empire',729,0,471,566)],
    coords:[[554,344],[554,99],[256,93],[94,226],[122,466],[301,346],[937,103],[1072,339],[860,464]],
    via:{
      '1-2':[554,223], '1-3':[421,196], '1-4':[251,220], '1-5':[385,483], '1-6':[423,347],
      '1-7':[755,248], '1-8':[832,346], '1-9':[678,434], '2-3':[403,91], '2-7':[720,99],
      '2-8':[899,256], '2-9':[666,248], '4-5':[96,356], '4-6':[201,293], '5-6':[211,435], '7-8':[1043,211]
    }
  };
  const coreTall={
    width:428,height:720,
    areas:[box('roen',0,0,428,424),box('empire',0,424,428,296)],
    coords:[[188,332],[361,324],[349,107],[58,85],[54,276],[197,153],[358,529],[204,648],[61,541]],
    via:{
      '1-2':[273,327], '1-3':[271,215], '1-4':[129,197], '1-5':[123,340], '1-6':[195,251],
      '1-7':[280,422], '1-8':[180,527], '1-9':[83,400], '2-3':[367,225], '2-7':[362,407],
      '2-8':[262,553], '2-9':[198,428], '4-5':[54,190], '4-6':[130,108], '5-6':[111,236], '7-8':[311,604]
    }
  };
  function coreLayout(mobile){
    const layout=mobile?coreTall:coreWide;
    const nodes=people.filter(p=>p.id).map(p=>{
      const id=Number(p.id.slice(3)),[x,y]=layout.coords[id-1];
      return {p,id,x,y,r:(id===1?1.18:1)*(mobile?31:48)};
    });
    return {...layout,nodes};
  }

  // 인물 사이를 자주 오가도 자리가 바뀌지 않도록 양국의 연결이 많은 인물을 국경 가까이에 둔다.
  const seating={
    roen:['한나','헤르만','루카스','레온하르트','에른스트',
      '마르타','유디트','리아','리베르','브루노',
      '펠릭스','엘레나','테아','마틸데'],
    empire:['콘라트','빅토르','일제','루트비히','호르스트','알브레히트',
      '오스카','디트리히','발터','레니','파울','도로테아',
      '모리츠','나디아','아델','클라라','카스파르'],
    serka:['루치아','마테오','이네스','다리오'],
    lumer:['누라','야신','자라','사미르']
  };
  // 좁은 화면에서는 국가별 영역을 세로로 쌓는다.
  function fullLayout(mobile){
    const width=mobile?420:1200, nodes=[], areas=[];
    const counts=mobile?[3,3,2,2]:[5,6,4,4];
    const rowHeight=mobile?114:121;
    let height=0;
    countries.forEach((key,i)=>{
      const list=people.filter(p=>p.nation===key);
      if(!mobile){
        const position=p=>seating[key].indexOf(p.name.split(' ')[0]);
        list.sort((a,b)=>position(a)-position(b));
      }
      const cols=counts[i], rows=Math.ceil(list.length/cols);
      const w=mobile?width:key==='roen'||key==='serka'?560:640;
      const x=mobile||i%2===0?0:width-w;
      const y=mobile?height:i<2?0:areas[0].h;
      const h=rows*rowHeight+46;
      areas.push(box(key,x,y,w,h));
      height=Math.max(height,y+h);
      list.forEach((p,j)=>{
        const row=Math.floor(j/cols), n=Math.min(cols,list.length-row*cols);
        const cx=x+w/2+(j%cols-(n-1)/2)*w/cols;
        nodes.push({p,x:cx,y:y+80+row*rowHeight,r:p.id?29:21});
      });
    });
    return {width,height,nodes,areas};
  }
  const curve=(a,b,c)=>`M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`;
  // 다른 인물의 얼굴이나 이름을 가로지르는 선은 빈 쪽으로 휜다.
  function autoCurve(a,b,layout){
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    const nearby=layout.nodes.filter(n=>n!==a&&n!==b);
    let best=Infinity,path;
    for(const bend of [0,48,-48,94,-94,152,-152,216,-216]){
      const c={x:(a.x+b.x)/2-dy/len*bend,y:(a.y+b.y)/2+dx/len*bend};
      let cost=Math.abs(bend)*.3;
      const steps=Math.ceil(len/17);
      for(let j=1;j<steps&&cost<best;j++){
        const t=j/steps,s=1-t;
        const x=s*s*a.x+2*s*t*c.x+t*t*b.x,y=s*s*a.y+2*s*t*c.y+t*t*b.y;
        if(x<8||y<8||x>layout.width-8||y>layout.height-8)cost+=500;
        for(const n of nearby){
          if(Math.abs(n.x-x)<41&&y>n.y-n.r-6&&y<n.y+49)cost+=30;
        }
      }
      if(cost<best){best=cost;path=curve(a,b,c);}
      if(!cost)break;
    }
    return path;
  }
  function diagram(core,mobile){
    const layout=core?coreLayout(mobile):fullLayout(mobile);
    const index=new Map(layout.nodes.map(n=>[n.p.name,n]));
    const lines=[];
    for(const e of edges){
      const a=index.get(e.a),b=index.get(e.b);
      if(!a||!b)continue;
      if(!core){lines.push({...e,path:autoCurve(a,b,layout)});continue;}
      const [x,y]=layout.via[[a.id,b.id].sort((i,j)=>i-j).join('-')];
      const c={x:2*x-(a.x+b.x)/2,y:2*y-(a.y+b.y)/2};
      lines.push({...e,x,y,path:curve(a,b,c)});
    }
    return {...layout,core,mobile,lines};
  }
  function region({key,x,y,w,h}){
    const n=nations[key];
    return `<g transform="translate(${x} ${y})" class="zone">
      <rect width="${w}" height="${h}" fill="${n.color}" fill-opacity=".05" stroke="${n.color}" stroke-opacity=".18"/>
      <image href="${sealPath(key)}" width="${w*.68}" height="${h*.79}" x="${w*.16}" y="${h*.105}" opacity=".044"/>
      </g>`;
  }
  function regionName({key,x,y},large){
    const n=nations[key],s=large?32:23;
    return `<g class="zone" transform="translate(${x} ${y})">
      <rect x="8" y="6" width="${large?172:132}" height="${s+8}" rx="4" fill="#0c1624" opacity=".92"/>
      <image href="${sealPath(key)}" width="${s}" height="${s}" x="15" y="10"/>
      <text x="${22+s}" y="${s/2+10}" dy=".36em" fill="${n.color}" font-size="${large?19:15}">${n.name}</text>
    </g>`;
  }
  function tag(x,y,text,color,size,cls=''){
    const w=Math.ceil([...text].reduce((sum,ch)=>sum+(ch===' ' ? .32 : 1),0)*size+15);
    return `<g class="net-tag ${cls}" transform="translate(${x} ${y})">
      <rect x="${-w/2}" y="${-(size+9)/2}" width="${w}" height="${size+9}" rx="5" fill="#0c1624" stroke="${color}" stroke-opacity=".35"/>
      <text dy=".35em" fill="${color}" font-size="${size}" text-anchor="middle">${text}</text></g>`;
  }
  function node({p,x,y,r},graph,scope,selected,neighbors){
    const tone=nations[p.nation].color, file=portraits[Number(p.id?.slice(3))-1];
    const focused=selected===p.name, relation=neighbors.get(p.name);
    const active=focused||relation||(!selected&&(!countries.includes(scope)||p.nation===scope));
    const name=graph.core&&!graph.mobile?p.name:p.name.split(' ')[0];
    const href=focused?'#cast/'+scope:castHref(p)+'/'+scope;
    const size=graph.core&&!graph.mobile?16:14;
    const avatar=file
      ? `<image x="${-r}" y="${-r}" width="${2*r}" height="${2*r}" clip-path="url(#clip-${p.id})" preserveAspectRatio="xMidYMin slice" href="../../art/characters/portraits/${file}.png"/>`
      : `<image href="${sealPath(p.nation)}" width="${1.32*r}" height="${1.32*r}" x="${-.66*r}" y="${-.66*r}"/>`;
    return `<a class="net-node${active?'':' muted'}${focused?' chosen':''}" href="${href}" data-person="${p.name}" aria-label="${p.name} · ${p.group}${relation?' · '+relation.label:''}" transform="translate(${x} ${y})">
      <title>${p.name} · ${p.role}${relation?' · '+relation.label:''}</title>
      <circle r="${r+5}" fill="#0c1523" stroke="${focused?'#ffdf98':tone}" stroke-opacity="${focused?1:.42}" stroke-width="${focused?3:1}"/>
      <circle r="${r}" fill="#2b394c"/>
      ${avatar}
      <circle class="frame" r="${r}" fill="none" stroke="${tone}" stroke-width="2"/>
      ${tag(0,r+10,name,focused?'#ffe0a0':'#edf3ff',size)}
      ${!graph.core&&relation&&selected?tag(0,r+32,relation.label,colors[relation.kind],12):''}
    </a>`;
  }
  function draw(graph,scope,selected){
    const {width,height,nodes,lines,core,mobile}=graph;
    const local=new Set(nodes.filter(n=>n.p.nation===scope).map(n=>n.p.name));
    const hot=e=>selected?!!related(selected,e):!local.size||local.has(e.a)||local.has(e.b);
    const neighbors=new Map();
    const paths=[],labels=[];
    for(const e of [...lines].sort((a,b)=>Number(hot(a))-Number(hot(b)))){
      const color=colors[e.kind], active=hot(e);
      if(active){
        if(selected)neighbors.set(related(selected,e),e);
        else if(local.size){
          neighbors.set(e.a,e);
          neighbors.set(e.b,e);
        }
      }
      const dim=active?'':' muted';
      paths.push(`<g class="bond ${e.kind}${dim}" stroke="${color}" data-a="${e.a}" data-b="${e.b}">
        <title>${e.a} · ${e.label} · ${e.b}</title><path d="${e.path}"/><path class="hit" d="${e.path}"/></g>`);
      if(core&&active) labels.push(tag(e.x,e.y,e.label,color,mobile?12:14,'bond-label'));
    }
    return `<svg class="chart ${core?'principal':'expanded'}${selected?' focused':''}" viewBox="0 0 ${width} ${height}" aria-label="국가별 인물 관계도">
      <defs>
        <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle r="1" cx="10" cy="10" fill="#71879e" opacity=".18"/></pattern>
        ${nodes.filter(n=>n.p.id).map(n=>`<clipPath id="clip-${n.p.id}"><circle r="${n.r}"/></clipPath>`).join('')}
      </defs>
      <rect fill="url(#dots)" width="100%" height="100%"/>
      ${graph.areas.map(region).join('')}
      ${paths.join('')}
      ${graph.areas.map(area=>regionName(area,core&&!mobile)).join('')}
      ${labels.join('')}
      ${nodes.map(n=>node(n,graph,scope,selected,neighbors)).join('')}
    </svg>`;
  }
  let lastGraph, current;
  function show(value,filter){
    const p=person(value), selected=p?.name;
    const requested=p?filter:value;
    const scope=countries.includes(requested)?requested:
      requested==='network'||(p&&!p.id)?'network':'core';
    const core=scope==='core', mobile=compact.matches;
    const previous=$('.network');
    const previousNode=previous?.querySelector('.net-node:focus')?.dataset.person;
    const preserve=previous&&current?.scope===scope&&previous.getBoundingClientRect().bottom>180&&
      (!p||[...previous.querySelectorAll('.net-node')].some(el=>{
        const rect=el.getBoundingClientRect();
        return el.dataset.person===p.name&&rect.bottom>100&&rect.top<innerHeight;
      }));
    const scroll=preserve?window.scrollY:0;
    const zoom=previous?.classList.contains('zoomed')&&preserve;
    const left=zoom?$('.net-viewport').scrollLeft:0;
    current={value,filter,scope};
    if(!lastGraph||lastGraph.core!==core||lastGraph.mobile!==mobile) lastGraph=diagram(core,mobile);
    const graph=lastGraph;
    const count=selected?graph.lines.filter(e=>related(selected,e)).length:graph.lines.length;
    const more=p&&core&&relations(p).length>count;
    const main=$('main');
    const modeHref=key=>p&&(key!=='core'||p.id)?castHref(p)+'/'+key:'#cast/'+key;
    main.innerHTML=`<section class="network${zoom?' zoomed':''}">
      <div class="net-top"><h1>인물 관계도</h1>
        <div class="net-controls">
          <a href="${modeHref('core')}" class="${core?'active':''}">주요 ${people.filter(p=>p.id).length}명</a>
          <a href="${modeHref('network')}" class="${scope==='network'?'active':''}">전체 ${people.length}명</a>
          ${countries.map(k=>`<a href="#cast/${k}" class="${scope===k?'active':''}" style="--tone:${nations[k].color}">${crest(k)}${nations[k].name.split(' ')[0]}</a>`).join('')}
        </div>
      </div>
      <div class="panel net-box">
        <div class="net-caption">
          <div class="line-key">${Object.entries(legend).map(([key,label])=>`<span class="${key}" style="--line:${colors[key]}">${label}</span>`).join('')}</div>
          <button class="zoom" aria-pressed="${!!zoom}">${zoom?'기본 크기':'확대 ＋'}</button>
        </div>
        <div class="net-viewport">${draw(graph,scope,selected)}</div>
        <div class="net-summary" aria-live="polite">
          ${p?`<strong>${p.name}</strong><span>직접 관계 ${count}명</span>
          ${more?`<a href="${modeHref('network')}">후보 포함 ${relations(p).length}명 ↗</a>`:''}
          <button class="to-bio">인물 정보 ↓</button><a href="#cast/${scope}">선택 해제</a>`:
          `<span>${countries.includes(scope)?nations[scope].name+'과 연결된 인물을 강조합니다.':'초상화나 문장을 선택하면 직접 연결된 관계가 강조됩니다.'}</span>
          <small>${core?'한글 이름 확정 · 세부 관계 검토 중':'후보 포함 · 초상화가 없는 인물은 국가 문장으로 표시'}</small>`}
        </div>
      </div>
    </section>
    ${p?castDetails(p,scope):''}`;
    const viewport=$('.net-viewport');
    viewport.scrollLeft=left;
    $('.zoom').onclick=()=>{
      const enlarged=$('.network').classList.toggle('zoomed');
      $('.zoom').setAttribute('aria-pressed',String(enlarged));
      $('.zoom').textContent=enlarged?'기본 크기':'확대 ＋';
      const target=graph.nodes.find(n=>n.p===p);
      viewport.scrollLeft=(target?target.x/graph.width:.5)*viewport.scrollWidth-viewport.clientWidth/2;
    };
    if(p){
      $('.to-bio').onclick=()=>$('#person-detail').scrollIntoView();
      const list=$('.roster'),active=list.querySelector('.active');
      if(active)list.scrollTop=active.offsetTop-list.clientHeight/3;
    }
    if(previousNode) Array.from(document.querySelectorAll('.net-node')).find(el=>el.dataset.person===previousNode)?.focus({preventScroll:true});
    window.scrollTo(0,scroll);
    if(!preserve&&!core&&mobile){
      const focus=graph.nodes.find(n=>n.p===p)||graph.nodes.find(n=>n.p.nation===scope);
      if(focus)window.scrollBy(0,viewport.getBoundingClientRect().top+focus.y/graph.height*viewport.clientHeight-innerHeight*.42);
    }
  }
  compact.addEventListener('change',()=>{if(document.querySelector('.network'))show(current.value,current.filter);});
  return {show,relations};
})();

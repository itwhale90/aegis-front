// Coordinates start at the north-west corner. Heights are half-levels.
const legend={'.':'floor','=':'road',r:'rubble',c:'cover',s:'stairs',h:'high','#':'wreck',f:'fire',X:'furnace',T:'tank'};
const rows=[
 '....shh.hhhs....',
 '...shhshhhhs....',
 '..c.shhchhhs.c..',
 '....shhhhhhs....',
 '.##...##..##..#.',
 '...c..r..c..r...',
 '================',
 '..c....r..#..c..',
 '....#X.T..#.f...',
 '..r.#X.f..T...#.',
 '....c...##..c...',
 '......r....r....'
];
const heights=[
 '0000122022210000',
 '0001223443210000',
 '0000122222210000',
 '0000122222210000'
];
export const deployment=[
 ['a1',4,6],['a2',3,3],['a3',3,5],['a4',2,6],['a5',3,8],
 ['e1',11,6],['e2',12,5],['e3',8,8],['e4',5,7],['e5',9,2],
 ['e6',11,9,'e3'],['e7',7,3,'e4'],['e8',14,7,'e5']
];
const tiles=rows.map(row=>Array.from(row,c=>legend[c]));
const terrain={wreck:[],cover:[],tank:[],furnace:[]};
tiles.forEach((row,y)=>row.forEach((t,x)=>terrain[t]?.push([x,y])));
export const factoryMap={
 name:'폐쇄된 군수 산업단지',width:16,height:12,orbit:true,objective:{x:14,y:6},
 tiles,terrain,unitCount:deployment.length,
 heights:tiles.map((row,y)=>row.map((_,x)=>Number(heights[y]?.[x]??0))),
 buildings:terrain.wreck.map(([x,y])=>({id:'plant-'+x+'-'+y,x:x+.06,y:y+.06,w:.88,d:.88,height:58+(x+y)%3*13}))
};

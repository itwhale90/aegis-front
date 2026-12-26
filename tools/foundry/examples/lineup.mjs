// Review candidates only. These names and roles are not game registry IDs.
export const lineup=[
 {id:'zephyr',name:'제피르',role:'고속 돌격',reference:'05-regulus',attack:'thrust',accent:'#60eed1'},
 {id:'vesper',name:'베스퍼',role:'전열 사격',reference:'37-flint',attack:'attack',accent:'#bba3ff'},
 {id:'mammoth',name:'매머드',role:'중장 근접',reference:'09-fenrir',attack:'rend',accent:'#ffb65b'}
];
export async function recipeFor(id){
 if(!lineup.some(item=>item.id===id))throw Error('등록되지 않은 조합');
 const response=await fetch(new URL(id+'.json',import.meta.url));
 if(!response.ok)throw Error('조합 설계를 읽을 수 없습니다.');
 return response.json();
}

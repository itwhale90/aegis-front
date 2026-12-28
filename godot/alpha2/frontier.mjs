// Factory relief corridor. Coordinates are zero-based; the rows below use
// stages.draw's [symbol, x, y, width, height, half-level] convention.
export const frontier={
 id:'frontier',name:'용광로 횡단 작전',size:[24,20],objective:[20,9],
 marks:[
  // Two north/south spines link the lanes at both ends. A shorter connector
  // behind the east abutment lets a flanking force meet the centre column.
  ['=',3,0,1,20],['=',20,0,1,20],['=',16,4,1,12],
  ['=',0,4,24],['=',6,6,1,10],
  // North. A raised firing ledge and a recessed crossing with a second,
  // covered path around the relay. Keep the axis of row four clear.
  ['s',2,2,8,5,1],['h',3,3,6,3,2],['c',7,4,1,1,2],
  ['R',4,2,1,1,1],['c',6,2,1,1,1],['r',8,1,3],
  ['G',10,3,4,3],['c',11,3],['c',13,5],['D',12,2],
  ['s',14,2,5,5,1],['h',15,3,3,3,2],['c',15,5,1,1,2],
  ['R',17,2,1,1,1],['c',18,1],['S',22,3],['D',21,6],
  // Centre. The open road rewards charging a beam; cover on the other
  // lane lets a shield cross alongside it and push enemies off the span.
  ['G',8,6,8,8],['X',10,6,4,3],['X',10,11,4,3],
  ['=',0,9,24,2],['c',9,10],['c',12,10],['c',14,10],
  ['D',7,7],['S',8,12],['r',9,12],['D',15,7],['R',15,12],
  ['c',5,11],['c',7,8],['c',17,8],['c',19,10],['P',20,9],
  ['R',1,8],['D',1,11],['R',22,8],['D',22,11],
  // South. A breakable depot closes the short route. Salvos reach over it
  // to hit the fuel store. The service loop stays open even without guns.
  ['G',7,14,9,4],['=',0,15,24],['=',5,18,14],
  ['=',5,16,1,2],['=',18,16,1,2],['=',16,13,1,2],
  ['D',9,15],['D',9,16],['T',8,14],['T',12,16],['T',14,15],
  ['c',7,15],['c',11,14],['c',13,17],['c',16,15],
  ['f',10,16],['f',14,14],['r',10,17,2],['r',15,16,2],
  ['D',2,14],['S',2,17],['D',7,19],['S',16,19],['D',21,16],['T',22,16]
 ],
 allies:[
  ['shield',6,9],['scout',4,5],['line',6,10],['cannon',5,9],['tempest',5,15],['sniper',3,4]
 ],
 enemies:[
  ['scout',13,4],['sniper',17,3],['line',15,9],['shield',16,9],
  ['cannon',18,10],['line',12,15],['tempest',19,15],['scout',19,12]
 ]
};

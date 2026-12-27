// Shoulder-local coordinates in the released GLBs. X points outboard
// (negate local x on L), Y up, Z forward. Allow ±1.2 U around these
// fitted planes for curved shells. The mesh itself clips the ink.
const velka=s=>({mesh:/^Paul_Shell(?:\.?001)?$/,x:2.7*s,y:4*s,z:13*s,width:8*s,height:8*s,slopeX:0,slopeY:-.15});
export const seats={
 // R15 attaches both sides to waist, with the sign of the vertex X determining side.
 '05-regulus':{mesh:/^Armor_Escutcheon(?:\.?001)?$/,x:20.25,y:19,z:9.5,width:8.2,height:8.55,slopeX:.32,slopeY:-.69,tolerance:2.1},
 '37-flint':velka(1),'38-crag':velka(1.23),'39-swift':velka(.88),'40-spire':velka(1),
 // F23: use the flat ivory front between the bevels, clear of side lights.
 '09-fenrir':{mesh:/^Pauldron(?:\.?001)?$/,x:10.5,y:1.5,z:13.13,width:6.4,height:6,slopeX:0,slopeY:.056},
 // P05: the shell spans the middle ridge above the gold lip.
 '10-paladin':{mesh:/^Paul_Shell(?:\.?001)?$/,x:3.5,y:6.7,z:11.2,width:8.8,height:9.4,slopeX:-.04,slopeY:-.29},
 // R21: keep the marking below the amber marker and its recessed socket.
 '18-rampart':{mesh:/^Shoulder(?:\.?001)?$/,x:.25,y:-1.45,z:14.32,width:7.2,height:5.25,slopeX:-.11,slopeY:-.43}
};
seats['41-regulus-royal']=seats['05-regulus'];

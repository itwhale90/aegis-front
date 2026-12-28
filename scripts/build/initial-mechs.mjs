// The old previews retain stable URLs. Publish only their runtime dependencies.
export const modelModules=['escort-model.mjs','lancer-model.mjs','tempest-model.mjs'];
export const initialRuntime=[
 'assets/mechs-retro.png','assets/mechs-retro-walk.png','assets/mechs-retro-attack.png',
 'assets/mechs-retro-boost.png','assets/mech-cannon-horizontal.png','assets/strider-amber-blade.png',
 'assets/tempest-idle.png','assets/tempest.glb'
];
const localFolders=['art/warden/','art/mechs/strider/','art/mechs/warden/',
 'assets/warden/','assets/mechs/','assets/aegis-classic/','assets/aegis-new/',
 'assets/aegis-rig/','assets/mech-studio/'];
export function archivedSource(file){
 if(/^mechs\/(37-flint|38-crag|39-swift|40-spire)\/06-production\//.test(file)){
  return 'tmp/initial-mechs/velka/'+file.slice('mechs/'.length);
 }
 if(initialRuntime.includes(file)||file==='assets/lancer.glb'||localFolders.some(folder=>file.startsWith(folder))){
  return 'tmp/initial-mechs/'+file;
 }
 return file;
}

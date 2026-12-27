import {packages} from '../../../core/mechs/packages.generated.mjs';
import {Vector3} from '../../../assets/three/three.module.min.js';
const {rig}=packages.find(m=>m.id==='05-regulus');
export const shaftAxis=()=>new Vector3(...rig.tip).normalize();
export const weaponLength=rig.length;

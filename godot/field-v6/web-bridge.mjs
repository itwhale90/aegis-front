import {dispatchJSON} from './engine.mjs';

// JavaScriptBridge passes a single JSON string in each direction, synchronously.
window.aegisDispatch=payload=>{
 try{
  return dispatchJSON(payload);
 }catch(error){
  console.error('V6 battle command failed',error);
  return 'null';
 }
};

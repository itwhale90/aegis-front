// Render the Foundry effect for the native and exported Godot players.
import {writeFileSync} from 'node:fs';
import {bladeRate,bladeSamples} from '../../tools/foundry/blade-sound.mjs';

const channels=bladeSamples(),bytes=channels[0].length*4;
const wav=Buffer.alloc(44+bytes);
wav.write('RIFF');wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
wav.writeUInt32LE(bladeRate,24);wav.writeUInt32LE(bladeRate*4,28);
wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);
wav.write('data',36);wav.writeUInt32LE(bytes,40);
channels.forEach((samples,c)=>samples.forEach((value,i)=>{
 wav.writeInt16LE(Math.round(value*32767),44+4*i+2*c);
}));
writeFileSync(new URL('./game/blade.wav',import.meta.url),wav);

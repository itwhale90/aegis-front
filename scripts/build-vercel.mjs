import {packages} from './build-mech-gallery.mjs';
import { cp, mkdir, readdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
for (const name of await readdir('.')) {
  if (/\.(html|css)$/.test(name) || name === 'assets' || name === 'src') {
    await cp(name, `dist/${name}`, { recursive: true });
  }
}

await cp('art/backdrops', 'dist/art/backdrops', { recursive: true });
await cp('tools', 'dist/tools', {recursive:true,filter:file=>!file.endsWith('.md')&&!/[\\/]foundry$/.test(file)});
for(const {files} of packages){
  for(const file of files)await cp(file,'dist/'+file);
}
await cp('art/warden', 'dist/art/warden', { recursive: true });

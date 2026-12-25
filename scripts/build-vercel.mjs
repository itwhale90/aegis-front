import { cp, mkdir, readdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
for (const name of await readdir('.')) {
  if (/\.(html|css)$/.test(name) || name === 'assets' || name === 'src') {
    await cp(name, `dist/${name}`, { recursive: true });
  }
}

await cp('art/backdrops', 'dist/art/backdrops', { recursive: true });
await cp('art/regulus/cutouts', 'dist/art/regulus/cutouts', { recursive: true });
await cp('art/regulus/04-plan.svg', 'dist/art/regulus/04-plan.svg');
await cp('art/regulus/regulus-r15.glb', 'dist/art/regulus/regulus-r15.glb');
await cp('art/warden', 'dist/art/warden', { recursive: true });

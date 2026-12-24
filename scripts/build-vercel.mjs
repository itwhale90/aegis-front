import { cp, mkdir, readdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
for (const name of await readdir('.')) {
  if (/\.(html|css)$/.test(name) || name === 'assets' || name === 'src') {
    await cp(name, `dist/${name}`, { recursive: true });
  }
}

// Use only the Chromium managed by Playwright. An explicit cache takes priority.
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
for(const dir of ['.local/pw','test-output/pw']){
 const cache=fileURLToPath(new URL('../../'+dir,import.meta.url));
 if(existsSync(cache)){
  process.env.PLAYWRIGHT_BROWSERS_PATH ||= cache;
  break;
 }
}

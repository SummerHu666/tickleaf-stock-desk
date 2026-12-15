import {writeFile} from 'node:fs/promises';
import {watch,download} from '../frontend/series.js';
const data = {};
for (const code of watch) {
  for(let i=0;i<3;i++) {
    try { data[code] = await download(code); break; }
    catch(e) { if(i===2) throw e; }
  }
  console.log(code,data[code].name,data[code].bars.length,data[code].bars.at(-1).date);
}
await writeFile('frontend/snapshot.json',JSON.stringify(data));

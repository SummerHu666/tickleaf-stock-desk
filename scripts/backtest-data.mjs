import {collectAnnouncements} from '../backend/announcements.mjs';
import {writeFile,readFile} from 'node:fs/promises';
const records=[],seen=new Set(),titles=new Set(),codes=['300750','600519'];
const from='2025-11-01',through='2026-12-04';
function add({code,id,title,publishedAt,url}){
  const day=new Date(Date.parse(publishedAt)+28800000).toISOString().slice(0,10);
  const key=[code,day,title].join('|');
  if(!codes.includes(code)||day<from||day>through||seen.has(id)||titles.has(key))return;
  seen.add(id);titles.add(key);records.push({code,id,title,publishedAt,url});
}
JSON.parse(await readFile('frontend/announcements.json','utf8')).records.forEach(add);
async function range(code,start,end){
  let count;
  const data=await collectAnnouncements(code,{fetcher:async(url,opts)=>{
    opts.body.set('seDate',start+'~'+end);
    const r=await fetch(url,opts);
    if(!r.ok)throw Error('CNINFO '+r.status);
    const payload=await r.json();
    count=payload.announcements?.length??0;
    return Response.json(payload);
  }});
  if(count===30 && start!==end){
    const mid=Math.floor((Date.parse(start)+Date.parse(end))/(2*86400000));
    const iso=d=>new Date(d*86400000).toISOString().slice(0,10);
    await range(code,start,iso(mid));await range(code,iso(mid+1),end);return;
  }
  data.records.forEach(add);
  console.log(code,start,end,data.records.length);
}
for(const code of codes)for(let m=10;m<=23;m++){
  const start=new Date(Date.UTC(2025,m,1)).toISOString().slice(0,10);
  const end=m===23?through:new Date(Date.UTC(2025,m+1,0)).toISOString().slice(0,10);
  for(let n=0;n<3;n++){
    try{await range(code,start,end);break;}catch(e){if(n===2)throw e;await new Promise(r=>setTimeout(r,1200));}
  }
  await new Promise(r=>setTimeout(r,400));
}
records.sort((a,b)=>a.publishedAt.localeCompare(b.publishedAt));
await writeFile('frontend/history.json',JSON.stringify({from,through,retrievedAt:new Date().toISOString(),records}));

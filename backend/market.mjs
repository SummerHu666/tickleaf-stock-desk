import { ticker, download } from '../frontend/series.js';
const cache = new Map();
export async function marketApi(request) {
  if (request.method!=='GET') return Response.json({error:'仅支持 GET'},{status:405});
  const code = new URL(request.url).searchParams.get('code')?.trim() || '';
  try { ticker(code); } catch(e) { return Response.json({error:e.message},{status:400}); }
  const saved = cache.get(code);
  if (saved && Date.now()-saved.time<300000) return Response.json(saved.data);
  try {
    const data = await download(code);
    if (cache.size>=64) cache.delete(cache.keys().next().value);
    cache.set(code,{time:Date.now(),data});
    return Response.json(data);
  } catch {
    if (saved) return Response.json({...saved.data,stale:true});
    return Response.json({error:'未获取到日线，请核对股票代码或稍后重试'},{status:502});
  }
}

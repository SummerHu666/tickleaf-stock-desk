// Shared by the Node/Worker API, the snapshot builder and static Pages.
export const watch = ['300750','600519','002594','000001','601318','688981','000858','600036'];
export function ticker(code) {
  if (!/^(?:60[0135]|688|00[0123]|30[01])\d{3}$/.test(code)) throw Error('请输入沪深 A 股六位代码');
  return (code.startsWith('6') ? 'sh' : 'sz') + code;
}
export function compute(rows) {
  let fast, slow, dea = 0;
  const round = x => +x.toFixed(4);
  const result = [];
  for (const row of rows) {
    const [date, open, close, high, low, volume] = row.slice(0,6).map((x,i)=>i ? Number(x) : x);
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || date <= result.at(-1)?.date ||
      ![open,close,high,low,volume].every(Number.isFinite) || low<=0 || volume<0 ||
      low>Math.min(open,close) || high<Math.max(open,close)) throw Error('日线数据异常');
    const bar = {date, open, close, high, low, volume};
    result.push(bar);
    for (const n of [5,10,20]) {
      if (result.length<n) continue;
      const window = result.slice(-n);
      const avg = window.reduce((s,b)=>s+b.close,0)/n;
      bar['ma'+n] = round(avg);
      if (n===20) {
        const sigma = Math.sqrt(window.reduce((s,b)=>s+(b.close-avg)**2,0)/n);
        bar.upper = round(avg+2*sigma);
        bar.lower = round(avg-2*sigma);
      }
    }
    fast = (fast ?? close) + 2/13*(close-(fast ?? close));
    slow = (slow ?? close) + 2/27*(close-(slow ?? close));
    const dif = fast-slow;
    dea += 0.2*(dif-dea);
    Object.assign(bar,{dif:round(dif),dea:round(dea),macd:round(2*(dif-dea))});
  }
  return result;
}
export async function download(code) {
  const id = ticker(code);
  const r = await fetch('https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+id+',day,,,320,qfq',
    {signal:AbortSignal.timeout(8500)});
  if (!r.ok) throw Error('行情源暂不可用');
  const data = (await r.json()).data?.[id];
  const rows = data?.qfqday ?? data?.day;
  if (!rows?.length || data.qt?.[id]?.[2]!==code) throw Error('未找到该股票日线');
  return {code,name:data.qt[id][1],source:'腾讯证券',bars:compute(rows)};
}

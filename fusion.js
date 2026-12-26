import {debate,roles} from './debate.js';
// Tickleaf · pure functions shared by browser and Node.js
const local = stamp => new Date(Date.parse(stamp) + 8*3600000).toISOString().slice(0,16).replace('T',' ');
const clamp = x => Math.max(-1, Math.min(1,x));
const fmt = n => n.toFixed(2);
const pct = n => fmt(n*100)+'%';
export function align(stamp, bars) {
  const time = local(stamp);
  return bars.findIndex(b => b.date+' 09:30' > time);
}

export function classify(title, body='') {
  const t = title.normalize('NFKC').replace(/\s/g,'');
  const full = body.normalize('NFKC').replace(/\s/g,'');
  const ignore = /取消|终止|澄清|未实施|不再|不进行|未进行|不减持|未减持|不增持|未增持|不回购|未回购|回购注销|限制性股票|未发生|不分配|不派发/;
  const hits = [];
  if (!ignore.test(t)) {
    const rules = [
      ['股份回购',/回购/,1],['股东增持',/增持/,1],['业绩向好',/预增|扭亏|业绩大增/,1],
      ['现金分红',/现金分红|派发现金|权益分派实施/,1],
      ['股东减持',/减持/,-1],['业绩承压',/预减|预亏|首亏|续亏/,-1],
      ['监管风险',/立案调查|行政处罚/,-1],['违约风险',/债务逾期|债券违约/,-1]
    ];
    for (const [label,re,value] of rules) {
      const match = t.match(re);
      if (match) hits.push({label,word:match[0],value});
    }
  }
  const amounts = hits.some(h=>h.label==='股份回购') ?
    [...full.matchAll(/累计回购(?:公司)?(?:A股)?股份([\d,]+)股/g)].map(m=>m[1]) : [];
  return {score:clamp(hits.reduce((sum,h)=>sum+h.value,0)),
    tag:hits.map(h=>h.label+'（'+h.word+'）').join('、') || (ignore.test(t)?'保守排除':'未命中'),
    shares:amounts.at(-1)};
}

export function analyze(market,news,asOf,{allowEmpty=false}={}) {
  if (!market?.bars || !news?.records) throw Error('缺少行情或公告，请更换股票。');
  const limit = local(news.fetchedAt);
  if (asOf && !/^\d{4}-\d\d-\d\d$/.test(asOf)) throw Error('日期格式应为 YYYY-MM-DD');
  const bars = market.bars.filter(b => b.date+' 15:00' <= limit && (!asOf || b.date<=asOf));
  const k=bars.length-1, last=bars[k];
  if (k<19 || !Number.isFinite(last.ma20) || !Number.isFinite(last.macd))
    throw Error('至少需要 20 个已收盘交易日及完整技术指标。');
  const seen = new Set(), events=[];
  for(const r of news.records) {
    if(Date.parse(r.publishedAt)>Date.parse(news.fetchedAt) || r.code!==market.code || !Number.isFinite(Date.parse(r.publishedAt))) continue;
    const key=r.id || r.publishedAt+r.title;
    if(seen.has(key)) continue;
    seen.add(key);
    const i=align(r.publishedAt,bars);
    if(i<k-9 || i===-1) continue;
    events.push({...classify(r.title,r.text),title:r.title,url:r.url,
      disclosed:local(r.publishedAt),date:bars[i].date,age:k-i,
      change:bars[i].close/bars[i-1].close-1});
  }
  if(!events.length && !allowEmpty) throw Error('最近 10 个交易日没有可匹配公告，无法进行双源研判。');
  events.sort((a,b)=>b.disclosed.localeCompare(a.disclosed));
  const daily = new Map();
  for(const e of events) daily.set(e.age,(daily.get(e.age)||0)+e.score);
  const textSignal=clamp([...daily].reduce((s,[age,v])=>s+clamp(v)*2**(-age/3),0));
  const trend=last.close/last.ma20-1, ret=last.close/bars[k-5].close-1;
  const avg=bars.slice(k-5,k).reduce((s,b)=>s+b.volume,0)/5;
  const volume=avg>0?last.volume/avg:null;
  const factors=[clamp(trend/.10),clamp(ret/.05),clamp(last.macd/(.01*last.close))];
  const tape=factors.reduce((s,x)=>s+x,0)/3;
  const T=50+50*textSignal,M=50+50*tape,S=.4*T+.6*M;
  return {market,events,last,first:bars[k-9].date,base:bars[k-5],trend,ret,volume,factors,T,M,S,
    cutoff:limit, verdict:S>=60?'偏强':S<=40?'偏弱':'中性'};
}

export function report(a) {
  const {market,events,last,first,base,trend,ret,volume,factors,T,M,S,cutoff,verdict}=a;
  const review=debate(a);
  const n = sign=>events.filter(x=>x.score===sign).length;
  const focus=events.find(x=>x.score!==0) || events[0];
  const direction=x=>x>50?'偏正':x<50?'偏负':'中性';
  const details=events.map(e=>'| '+[e.disclosed,e.date,e.title.replaceAll('|','／'),e.tag,e.score,pct(e.change)].join(' | ')+' |');
  return [
    '# '+market.name+'（'+market.code+'）场内外综合分析',
    '**截至 '+last.date+' 收盘 · 综合指数 '+fmt(S)+' / 100 · '+verdict+'**',
    '## 一、综合判断',
    '公告信号'+direction(T)+'（'+fmt(T)+' 分），盘面信号'+direction(M)+'（'+fmt(M)+' 分）。'+
      ((T-50)*(M-50)<0?'两类信号方向相反。':'')+
      '以 50 为中点，公告贡献 '+fmt(.4*(T-50))+' 分，盘面贡献 '+fmt(.6*(M-50))+' 分。'+
      (Math.abs(.4*(T-50))>Math.abs(.6*(M-50))?'公告对最终偏移的影响更大。':'盘面贡献的绝对值不低于公告。'),
    '## 二、时间对齐与文本证据',
    '巨潮资讯公告采集于 '+cutoff+'（北京时间）。取不晚于采集时刻的已收盘日线，分析窗口为 '+first+' 至 '+last.date+'，共 10 个交易日。按股票代码筛选并按公告 ID 去重。以披露后的首个 09:30 开盘为生效点，盘中及盘后披露顺延，休市或停牌按实际日线跳过。未到生效日的记录不计入。',
    '规则型 NLP 对清洗标题做全半角与空白归一化。回购、增持、业绩预增、现金分红等各计 +1，减持、预亏、行政处罚、债务逾期等各计 −1。否定、终止、限制性股票回购注销等保守计 0。每类每篇最多计一次，每篇与每日净分均截断到 [−1,1]。共 '+events.length+' 篇，正向 '+n(1)+' 篇，负向 '+n(-1)+' 篇，零分 '+n(0)+' 篇。零分仅表示规则没有给出净方向。',
    '《'+focus.title+'》于 '+focus.disclosed+' 披露，匹配 '+focus.date+'，当日收盘较前一交易日变动 '+pct(focus.change)+'。'+
      (focus.shares?'从首页正文提取到最后一处累计回购数量为 '+focus.shares+' 股。该数量仅作证据，不重复计分。':'')+
      (focus.score*focus.change<0?'该日价格方向与事件标签相反。':'')+'同期变动不能证明因果关系。',
    '## 三、同期盘面',
    '腾讯证券前复权收盘价 '+fmt(last.close)+' 元，MA20 为 '+fmt(last.ma20)+' 元，偏离 '+pct(trend)+'。相对 '+base.date+' 的 '+fmt(base.close)+' 元，五日收益为 '+pct(ret)+'。MACD（12、26、9）柱值为 '+last.macd+'，成交量 '+last.volume+' 手，'+(volume===null?'前五日均量为零。':'为此前五日均量的 '+fmt(volume)+' 倍。')+'成交量只用于解释。',
    '## 四、融合计算',
    '公告分 T = 50 + 50 × clip(Σ 每日净分 × 2^(−距截止日的交易日数 / 3))。半衰期为 3 个交易日。clip 将数值限制在 [−1,1]。',
    '盘面分 M = 50 + 50 × 三项因子的均值。三项分别为 MA20 偏离率 / 10%、五日收益率 / 5%、MACD 柱值 /（收盘价 × 1%），各自截断后为 '+factors.map(x=>x.toFixed(4)).join('、')+'。',
    '**综合指数 = 0.4 × '+fmt(T)+' + 0.6 × '+fmt(M)+' ≈ '+fmt(S)+'**。以未舍入值计算，达到 60 为偏强，不超过 40 为偏弱，其余为中性。盘面有连续观察值，公告较稀疏，因此给予盘面较高权重。',
    '## 五、多空辩论',
    review.source,
    ...review.turns.map((turn,i)=>'**'+roles[i]+'**　'+turn),
    '## 六、逐条核验',
    ['| 披露时间（北京） | 生效日 | 公告标题 | 规则 | 分值 | 生效日涨跌 |','|---|---|---|---|---:|---:|',...details].join('\n'),
    '重点公告原文 · '+focus.url,
    '## 七、局限与复现',
    '这是历史快照的描述性指数。阈值和权重为课程实验设定，未经回测校准，不能解释为上涨概率。标题词典可能漏掉正文中的反转信息，公告存档覆盖有限，事后前复权与行情共振也会影响解释。仅供教学。',
    '在项目根目录运行 node frontend/fusion.mjs '+market.code+' '+last.date+'，使用 frontend/announcements.json 与 frontend/snapshot.json 复现。'
  ].join('\n\n')+'\n';
}

if (typeof process !== 'undefined' && process.versions?.node) {
  const {pathToFileURL} = await import('node:url');
  if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const {readFile,writeFile} = await import('node:fs/promises');
    const read = async file => JSON.parse(await readFile(new URL(file,import.meta.url),'utf8'));
    const [code='300750',date]=process.argv.slice(2);
    if(!/^\d{6}$/.test(code)) throw Error('请输入六位股票代码。');
    const result=analyze((await read('snapshot.json'))[code],await read('announcements.json'),date);
    const file=code+'-'+result.last.date+'-fusion.md';
    await writeFile(file,report(result),'utf8');
    console.log(file, result.verdict, result.S.toFixed(2));
  }
}

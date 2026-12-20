// Only reuse model output when every input to the debate matches.
import { prepared } from './debate-samples.js';
export const roles=['多头分析师','空头分析师','综合分析师'];
const percent=x=>(x*100).toFixed(2)+'%';
export function evidence(a) {
  const {market,last,events,base,volume,T,M,S,verdict}=a;
  return {code:market.code,name:market.name,date:last.date,close:last.close,ma20:last.ma20,
    macd:last.macd,baseClose:base.close,baseMacd:base.macd,volumeRatio:volume?.toFixed(3),
    scores:[T,M,S].map(n=>n.toFixed(2)),verdict,
    events:events.map(e=>[e.title,e.disclosed,e.date,e.score,e.shares||'',percent(e.change)])};
}

export function debate(a) {
  const facts=evidence(a);
  const cached=prepared.find(row=>JSON.stringify(row.input)===JSON.stringify(facts));
  if(cached)return {source:'AI 预生成 · 历史快照',turns:cached.turns};
  const {events,T,M,S,last,base,trend,ret,verdict}=a;
  const positive=events.find(e=>e.score>0),negative=events.find(e=>e.score<0);
  const argue=sign=>{
    const e=sign>0?positive:negative;
    const reasons=[];
    if(e)reasons.push('《'+e.title+'》被标为'+(sign>0?'正向':'负向')+'，生效日涨跌为 '+percent(e.change)+'。');
    if(ret*sign>0)reasons.push('五日收益为 '+percent(ret)+'。');
    if(trend*sign>0)reasons.push('收盘价相对 MA20 偏离 '+percent(trend)+'。');
    if((last.macd-base.macd)*sign>0)reasons.push('MACD 柱值从 '+base.macd+' 变为 '+last.macd+'。');
    return reasons.slice(0,2).join('') || (sign>0?'当前窗口缺少支持偏强判断的直接证据。':'当前窗口缺少支持偏弱判断的直接证据。');
  };
  const response=(T-50)*(M-50)<0?'公告与盘面方向相反。':'';
  return {source:'规则生成 · 当前窗口',turns:[argue(1),argue(-1),
    response+'相对 50 分，公告贡献 '+(.4*(T-50)).toFixed(2)+' 分，盘面贡献 '+(.6*(M-50)).toFixed(2)+' 分。综合 '+S.toFixed(2)+' 分，判为'+verdict+'。']};
}

// Event-day returns use yesterday's close. Subsequent returns use the event close.
export function eventDays(a) {
  const bars=a.market.bars.filter(b=>b.date>=a.first&&b.date<=a.last.date);
  return bars.map((b,i)=>{
    const items=a.events.filter(e=>e.date===b.date).sort((x,y)=>Math.abs(y.score)-Math.abs(x.score));
    const net=Math.sign(items.reduce((s,e)=>s+e.score,0));
    const after=n=>bars[i+n]?bars[i+n].close/b.close-1:null;
    return {bar:b,items,net,change:items[0]?.change,next:after(1),third:after(3)};
  });
}

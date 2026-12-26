import {analyze} from './fusion.mjs';

export const defaults={start:'2025-12-05',end:'2026-12-04',buy:60,sell:40,stop:8,take:15,weight:80,fee:0.1};
export const capital=1000000;
const pct=n=>(n*100).toFixed(2)+'%';
const dateOk=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;

export function signals(market,archive){
  if(!market || !archive.records.some(r=>r.code===market.code))throw Error('该股票没有配套的公告样本');
  const news={records:archive.records.filter(r=>r.code===market.code),fetchedAt:archive.through+'T15:00:00+08:00'};
  return market.bars.filter(b=>b.date>=defaults.start&&b.date<=archive.through).map(b=>{
    const a=analyze(market,news,b.date,{allowEmpty:true});
    return {...b,score:a.S,text:a.T,tape:a.M,count:a.events.length,
      today:a.events.filter(e=>e.age===0).map(e=>e.title)};
  });
}

export function decision(bar,entry,p){
  const label='综合分 '+bar.score.toFixed(2);
  if(entry){
    const r=Number((bar.close/entry-1).toFixed(12)); // protect exact percentage thresholds
    if(r<=-p.stop/100)return ['卖出','相对买价 '+pct(r)+'，触发 '+p.stop+'% 止损'];
    if(r>=p.take/100)return ['卖出','相对买价 '+pct(r)+'，触发 '+p.take+'% 止盈'];
    if(bar.score<=p.sell)return ['卖出',label+' ≤ '+p.sell+'，评分离场'];
    return ['观望',label+' > '+p.sell+'，未触发止盈止损，继续持有'];
  }
  return bar.score>=p.buy?['买入',label+' ≥ '+p.buy+'，空仓入场']:['观望',label+' < '+p.buy+'，保持空仓'];
}
function drawdown(curve,key){
  let peak=capital,worst=0;
  for(const r of curve){peak=Math.max(peak,r[key]);worst=Math.max(worst,1-r[key]/peak);}
  return worst;
}
export function simulate(rows,options={}){
  const p={...defaults,...options};
  if(!dateOk(p.start)||!dateOk(p.end)||p.start>p.end||p.start<defaults.start||p.end>defaults.end)
    throw Error('请在样本期内选择有效的起止日期');
  if(!['buy','sell','stop','take','weight','fee'].every(k=>Number.isFinite(p[k])) ||
    !(0<=p.sell && p.sell<p.buy && p.buy<=100 && p.take>0 && p.stop>0 && p.stop<=100 &&
      p.weight>0 && p.weight<=100 && p.fee>=0 && p.fee<=2))throw Error('请检查阈值和仓位，买入分须高于卖出分');
  const sample=rows.filter(b=>b.date>=p.start&&b.date<=p.end);
  if(sample.length<2)throw Error('区间内至少需要两个交易日');
  const fee=p.fee/100;
  const lots=(cash,price)=>Math.floor(cash/(100*price*(1+fee)))*100;
  const baseShares=lots(capital,sample[0].open);
  const reserve=capital-baseShares*sample[0].open*(1+fee);
  const curve=[],fills=[],trades=[];
  let cash=capital,shares=0,entry=0,paid=0,prior=null,cost=0;
  for(const b of sample){
    if(![b.open,b.close].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(b.score))throw Error('行情或评分异常');
    let fill=null,skipped='';
    if(prior && prior.action!=='观望'){
      const buy=prior.action==='买入';
      const qty=buy?lots(cash*p.weight/100,b.open):shares;
      if(qty>0){
        const amount=b.open*qty,charge=amount*fee;
        fill={date:b.date,signalDate:prior.date,action:prior.action,reason:prior.reason,price:b.open,qty,charge};
        cost+=charge;
        if(buy){entry=b.open;shares=qty;paid=amount+charge;cash-=paid;}
        else{cash+=amount-charge;fill.pnl=amount-charge-paid;fill.ret=fill.pnl/paid;trades.push(fill);shares=0;entry=0;}
        fills.push(fill);
      }else if(buy)skipped='按设定仓位不足买入 100 股';
    }
    const [action,reason]=decision(b,entry,p);
    prior={...b,action,reason,fill,skipped,shares,nav:cash+shares*b.close,hold:reserve+baseShares*b.close};
    curve.push(prior);
  }
  const wins=trades.filter(x=>x.pnl>0).length;
  return {p,curve,fills,trades,cost,wins,winRate:trades.length?wins/trades.length:null,
    last:prior,return:prior.nav/capital-1,baseline:prior.hold/capital-1,
    maxDD:drawdown(curve,'nav'),baseDD:drawdown(curve,'hold')};
}

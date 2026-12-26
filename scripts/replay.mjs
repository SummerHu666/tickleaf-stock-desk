import {signals,simulate} from '../frontend/backtest.js';
import {readFileSync} from 'node:fs';
const json=k=>JSON.parse(readFileSync(new URL('../frontend/'+k+'.json',import.meta.url)));
const quotes=json('snapshot'),archive=json('history'),results=[];
for(const code of ['300750','600519']){
  const rows=signals(quotes[code],archive);
  for(const [label,p] of [['默认',{}],['买入55',{buy:55}],['买入65',{buy:65}],['仓位100%',{weight:100}],['前半年',{end:'2026-06-04'}],['后半年',{start:'2026-06-05'}],['文本固定50',{}]]){
    const r=simulate(label==='文本固定50'?rows.map(b=>({...b,score:20+0.6*b.tape,text:50})):rows,p);
    results.push({code,label,days:r.curve.length,ret:r.return,hold:r.baseline,dd:r.maxDD,holdDD:r.baseDD,win:r.winRate,closed:r.trades.length,wins:r.wins,fees:r.cost,nav:r.last.nav,shares:r.last.shares,action:r.last.action,signals:r.fills.length});
  }
}
console.log(JSON.stringify(results,null,2));

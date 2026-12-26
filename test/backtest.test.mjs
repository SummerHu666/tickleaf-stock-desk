import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {signals,simulate,decision,defaults,capital} from '../frontend/backtest.js';
const read=name=>JSON.parse(readFileSync(new URL('../frontend/'+name+'.json',import.meta.url)));
const history=read('history'),quotes=read('snapshot');
const row=(d,score,open,close)=>({date:'2026-06-0'+d,score,open,close});

test('entry and exit both wait for next open, use lots and charge both sides',()=>{
  const a=simulate([row(1,60,10,10),row(2,40,12,11),row(3,90,13,12)]);
  const n=Math.floor(capital*.8/12/1.001/100)*100;
  assert.equal(a.fills[0].qty,n);assert.equal(a.fills[0].price,12);
  assert.equal(a.fills[1].price,13);assert.equal(a.fills.length,2);
  assert.ok(Math.abs(a.last.nav-capital-n*(13*.999-12*1.001))<1e-6);
  assert.equal(a.winRate,1);assert.equal(a.last.action,'买入');
});
test('neutral day, protective exits, incomplete trade and gap',()=>{
  assert.equal(decision(row(1,59,100,100),0,defaults)[0],'观望');
  assert.equal(decision(row(1,100,100,115),100,defaults)[0],'卖出');
  const r=simulate([row(1,75,100,100),row(2,70,100,91),row(3,60,75,80)]);
  assert.match(r.fills[1].reason,/止损/);assert.ok(r.trades[0].ret<-.25);
  const open=simulate([row(1,75,100,100),row(2,70,100,91)]);
  assert.equal(open.winRate,null);assert.equal(open.last.shares,7900);
  assert.ok(Math.abs(open.maxDD-(capital-open.last.nav)/capital)<1e-12);
});
test('no entry, invalid range, equal thresholds',()=>{
  const rows=[row(1,50,10,10),row(2,55,10,11)];
  assert.equal(simulate(rows).return,0);
  const small=simulate([row(1,65,99,99),row(2,65,101,101)],{weight:1});
  assert.equal(small.curve[0].action,'买入');
  assert.match(small.last.skipped,/100 股/);
  assert.equal(small.fills.length,0);
  assert.throws(()=>simulate(rows,{sell:60}));
  assert.throws(()=>simulate(rows,{start:'2026-12-01'}));
});
test('future data cannot alter prior scores or fills',()=>{
  const q=quotes['300750'],date='2026-06-04';
  const full=signals(q,history),partial=signals({...q,bars:q.bars.filter(x=>x.date<=date)},
    {...history,records:history.records.filter(e=>e.publishedAt.slice(0,10)<=date)});
  assert.deepEqual(simulate(full,{end:date}).curve,simulate(partial).curve);
  assert.equal(full.at(-1).score.toFixed(2),'43.75');
  assert.ok(full.some(b=>b.count===0&&b.text===50));
});
test('archived comparison, identical with roundtrip calculation',()=>{
  for(const [code,ret,hold,n] of [['300750','-17.44','-45.31',9],['600519','5.64','9.77',6]]){
    const r=simulate(signals(quotes[code],history));
    assert.equal(r.curve.length,242);assert.equal((r.return*100).toFixed(2),ret);
    assert.equal((r.baseline*100).toFixed(2),hold);assert.equal(r.trades.length,n);
    assert.ok(r.fills.every(t=>t.signalDate<t.date));
    let cash=capital,qty=0;
    for(const x of r.fills){const delta=x.action==='买入'?x.qty:-x.qty;cash-=delta*x.price+x.charge;qty+=delta;}
    assert.ok(Math.abs(cash+qty*r.last.close-r.last.nav)<1e-6);
  }
});

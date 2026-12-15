import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compute,ticker} from '../frontend/series.js';
import {marketApi} from '../backend/market.mjs';
const rows=Array.from({length:20},(_,i)=>['2026-01-'+String(i+1).padStart(2,'0'),i+1,i+1,i+2,i+1,i*100]);
test('OHLC order, full moving windows and population bands',()=>{
  const bars=compute(rows), b=bars.at(-1);
  assert.equal(bars[3].ma5,undefined);
  assert.equal(bars[18].upper,undefined);
  assert.deepEqual([b.ma5,b.ma10,b.ma20,b.upper,b.lower],[18,15.5,10.5,22.0326,-1.0326]);
  assert.throws(()=>compute([...rows,rows[0]]));
  assert.throws(()=>compute([['2026-01-01',5,8,6,4,2]]));
});
test('MACD uses first close seed, signal EMA and double histogram',()=>{
  const [a,b]=compute(rows);
  assert.equal(a.macd,0);
  assert.deepEqual([b.dif,b.dea,b.macd],[0.0798,0.016,0.1276]);
});
test('Shanghai and Shenzhen codes and bad requests',async()=>{
  assert.equal(ticker('000001'),'sz000001');
  assert.equal(ticker('688981'),'sh688981');
  assert.equal((await marketApi(new Request('http://localhost/api/market?code=123'))).status,400);
});

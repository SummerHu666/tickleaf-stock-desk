import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, align, analyze, report } from '../frontend/fusion.mjs';

test('Shanghai time and non-trading days', () => {
  const bars = [{date:'2026-12-04'}, {date:'2026-12-07'}];
  assert.equal(align('2026-12-04T00:50:00Z', bars), 0);
  assert.equal(align('2026-12-04T01:30:00Z', bars), 1);
  assert.equal(align('2026-12-05T14:02:00Z', bars), 1);
  assert.equal(align('2026-12-07T11:30:00Z', bars), -1);
});

test('event polarity, negation and conflicting signals', () => {
  assert.equal(classify('关于回购公司A股股份的进展公告').score, 1);
  assert.equal(classify('关于股东减持股份的公告').score, -1);
  assert.equal(classify('关于不减持股份的承诺').score, 0);
  assert.equal(classify('关于回购注销限制性股票的公告').score, 0);
  assert.equal(classify('增持与减持进展').score, 0);
});

import { readFileSync } from 'node:fs';
const json = name => JSON.parse(readFileSync(new URL('../frontend/'+name+'.json',import.meta.url),'utf8'));
const market = json('snapshot')['300750'], news=json('announcements');
test('frozen reference, duplicate, after-close and future bars',()=>{
  const a=analyze(market,news);
  assert.equal(a.last.date,'2026-12-04');
  assert.equal(a.events.length,9);
  assert.equal(a.S.toFixed(2),'43.75');
  assert.equal(a.events.find(x=>x.score===1).shares,'26,159,295');
  const first=news.records.find(r=>r.code==='300750' && r.title.includes('回购'));
  const later={...first,id:'extra',title:'业绩预亏',publishedAt:'2026-12-04T11:00:00Z'};
  const b=analyze({...market,bars:market.bars.filter(x=>x.date<=a.last.date)},
    {...news,records:[...news.records,first,later]});
  assert.equal(report(a),report(b));
  assert.equal(analyze(market,news,'2026-12-02').T,50);
  assert.throws(()=>analyze(market,{...news,records:[]}));
});

import {debate,eventDays} from '../frontend/debate.js';

test('debate follows matching evidence and report includes all three roles',()=>{
  for(const code of ['300750','600519']){
    const a=analyze(json('snapshot')[code],news);
    assert.match(debate(a).source,/AI/);
    assert.equal(debate(a).turns.length,3);
    for(const role of ['多头分析师','空头分析师','综合分析师'])assert.ok(report(a).includes(role));
    assert.match(debate({...a,events:a.events.slice(1)}).source,/规则/);
  }
  assert.match(debate(analyze(market,news,'2026-12-02')).source,/规则/);
});

test('event markers group by session and stop at the chosen cutoff',()=>{
  const a=analyze(market,news);
  const days=eventDays(a);
  assert.equal(days.length,10);
  const d=days.find(x=>x.bar.date==='2026-12-03');
  assert.equal(d.items.length,4);
  assert.equal(d.net,1);
  assert.equal(d.next,205.02/211.65-1);
  assert.equal(d.third,null);
  assert.equal(eventDays(analyze(market,news,'2026-12-03')).at(-1).next,null);
  const negative=eventDays({...a,events:[{...d.items[0],score:-1}]});
  assert.equal(negative.at(-2).net,-1);
});

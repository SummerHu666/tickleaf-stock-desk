import {defaults,signals,simulate,capital} from './backtest.js';
const $=s=>document.querySelector(s),form=$('#settings'),fields=form.elements;
const percentage=x=>x==null?'—':(x*100).toFixed(2)+'%', money=x=>x.toLocaleString('zh-CN',{maximumFractionDigits:2,minimumFractionDigits:2});
const chart=echarts.init($('#equity')),cache=new Map();
new ResizeObserver(()=>chart.resize()).observe($('#equity'));
let quotes,archive;
const requested=new URLSearchParams(location.search).get('code');
function reset(){
  fields.symbol.value=['300750','600519'].includes(requested)?requested:'300750';
  for(const [key,v] of Object.entries(defaults))fields[key].value=v;
}
for(const el of [fields.start,fields.end]){el.min=defaults.start;el.max=defaults.end}
reset();
function add(parent,tag,value,cls=''){
  const el=document.createElement(tag);el.textContent=value;el.className=cls;parent.append(el);return el;
}
function display(r,code){
  const {p,curve,last}=r;
  $('#message').textContent=requested&&!['300750','600519'].includes(requested)?'当前标的暂无全年公告样本。已展示 '+quotes[code].name+' 的历史回测。':'';
  $('#results').hidden=false;
  $('#download').disabled=false;
  $('#scope').textContent=quotes[code].name+' · '+curve[0].date+' 至 '+last.date+' · '+curve.length+' 个交易日';
  $('#market').href='./?code='+code;$('#news').href=(document.body.hasAttribute('data-pages')?'./announcements.html':'/announcements')+'?q='+code;
  $('#fusion').href='./fusion.html?code='+code;
  history.replaceState(null,'','?code='+code);
  const diff=r.return-r.baseline;
  $('#metrics').replaceChildren();
  for(const [label,v,caption] of [
    ['策略收益',r.return,'期末 '+(last.nav/10000).toFixed(2)+' 万元'],
    ['买入持有',r.baseline,'差值 '+(diff>0?'+':'')+(diff*100).toFixed(2)+' 个百分点'],
    ['最大回撤',r.maxDD,'基准 '+percentage(r.baseDD)],
    ['平仓胜率',r.winRate,r.trades.length+' 笔中 '+r.wins+' 笔盈利']]){
    const card=add($('#metrics'),'div','','metric');add(card,'small',label);
    add(card,'strong',percentage(v),label.includes('收益')||label.includes('持有')?(v>0?'up':v<0?'down':''):'');
    add(card,'small',caption);
  }
  const line=(key,name,color)=>({type:'line',name,showSymbol:false,itemStyle:{color},lineStyle:{width:2,color},
    data:curve.map(x=>+((x[key]/capital-1)*100).toFixed(3))});
  const strategy=line('nav','融合策略','#6ce5cf');
  strategy.areaStyle={color:new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:'#46cbb833'},{offset:1,color:'#46cbb800'}])};
  strategy.markPoint={symbol:'circle',symbolSize:18,label:{color:'#09111d',fontSize:10,fontWeight:'bold'},
    data:curve.filter(x=>x.fill).map(x=>({coord:[x.date,(x.nav/capital-1)*100],value:x.fill.action[0],itemStyle:{color:x.fill.action==='买入'?'#ff8290':'#59d7b8'}}))};
  const label={color:'#91a6bd',fontSize:11};
  chart.resize();
  chart.setOption({animation:false,grid:{left:8,right:25,bottom:15,top:25,containLabel:true},
    tooltip:{trigger:'axis',confine:true,backgroundColor:'#142331',borderColor:'#31495b',textStyle:{color:'#f0f6ff'},
      formatter:items=>{const b=curve[items[0]?.dataIndex];return b?[b.date,'策略 '+percentage(b.nav/capital-1),'持有 '+percentage(b.hold/capital-1),'收盘信号 '+b.action+' · '+b.score.toFixed(2),b.fill?'当日开盘'+b.fill.action+' '+b.fill.qty+' 股':''].join('<br>'):''}},
    xAxis:{type:'category',boundaryGap:false,data:curve.map(x=>x.date),axisLabel:{...label,hideOverlap:true,formatter:x=>x.slice(5)},axisLine:{onZero:false}},
    yAxis:{type:'value',axisLabel:{...label,formatter:'{value}%'},splitLine:{lineStyle:{type:'dashed',color:'#273344'}}},
    series:[line('hold','买入持有','#92ade3'),strategy]},true);
  function explain(b){
    $('#when').textContent=b.date+' 收盘';$('#signal').textContent=b.action;
    $('#signal').className=b.action==='买入'?'up':b.action==='卖出'?'down':'';
    $('#why').textContent=b.reason;
    add($('#why'),'small','公告 '+b.text.toFixed(2)+' · 盘面 '+b.tape.toFixed(2)+' · 持仓 '+b.shares+' 股'+(b.count?'':' · 无公告，文本取中性'));
  }
  explain(last);
  chart.off('click');chart.on('click',e=>{const date=e.data?.coord?.[0];explain(date?curve.find(b=>b.date===date):curve[e.dataIndex]||last)});
  $('#latest').onclick=()=>explain(last);
  const missed=curve.filter(x=>x.skipped).length;
  $('#risk').textContent='风险提示　'+(missed?missed+' 次开盘因仓位不足 100 股未成交。':'')+(r.return<0?'策略期末仍亏损。':'')+(r.maxDD>=.2?'最大回撤达到 20% 以上。':'')+
    (last.shares?'期末持仓按收盘价估值，未计入平仓胜率。':'')+'止损按次日开盘执行，可能超过设定幅度。历史模拟仅供研究。';
  $('#summary').textContent=r.fills.length+' 次成交 · 费用 '+money(r.cost)+' 元 · 点击记录查看信号';
  const body=$('tbody');body.replaceChildren();
  for(const x of [...r.fills].reverse()){
    const row=body.insertRow();row.tabIndex=0;
    for(const v of [x.signalDate,x.date,x.action,money(x.price),x.qty,x.pnl==null?'—':money(x.pnl),x.reason])row.insertCell().textContent=v;
    row.cells[2].className=x.action==='买入'?'up':'down';
    row.onclick=()=>{const i=curve.findIndex(b=>b.date===x.signalDate);explain(curve[i]);chart.dispatchAction({type:'showTip',seriesIndex:1,dataIndex:i});$('#decision').scrollIntoView({block:'nearest'})};
    row.onkeydown=e=>{if(e.key==='Enter')row.click()};
  }
  if(!r.fills.length)add(body.insertRow(),'td','区间内无成交').colSpan=7;
  $('#download').onclick=()=>{
    const rows=[['日期','文本分','盘面分','综合分','收盘信号','理由','开盘成交','成交价','股数','费用','持仓股数','策略权益','基准权益'],
      ...curve.map(x=>[x.date,x.text,x.tape,x.score,x.action,x.reason,x.fill?.action||x.skipped,x.fill?.price,x.fill?.qty,x.fill?.charge,x.shares,x.nav,x.hold])];
    const link=document.createElement('a');link.download=code+'-'+p.start+'-'+p.end+'.csv';
    link.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  };
}
function run(){
  try{
    if(!quotes)return;
    const code=fields.symbol.value;
    if(!cache.has(code))cache.set(code,signals(quotes[code],archive));
    const p=Object.fromEntries(Object.keys(defaults).map(k=>[k,typeof defaults[k]==='number'?Number(fields[k].value):fields[k].value]));
    display(simulate(cache.get(code),p),code);
  }catch(e){$('#results').hidden=true;$('#download').disabled=true;$('#message').textContent=e.message;}
}
form.onsubmit=e=>{e.preventDefault();run()};
form.onreset=e=>{e.preventDefault();reset();if(quotes)run()};
form.oninput=()=>{$('#message').textContent='参数已变更，点击「运行回测」更新结果。';$('#download').disabled=true};
Promise.all(['snapshot','history'].map(k=>fetch('./'+k+'.json').then(r=>r.json()))).then(data=>{
  [quotes,archive]=data;$('.run').disabled=false;run();
}).catch(()=>$('#message').textContent='数据加载失败，请刷新重试。');

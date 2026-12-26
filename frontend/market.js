import {download,watch,ticker} from './series.js';
const $ = s=>document.querySelector(s);
const pages = document.body.hasAttribute('data-pages');
const params = new URLSearchParams(location.search);
if (pages && params.has('q')) location.replace('./announcements.html'+location.search);
const red='#ff6878', green='#34d4ad', gold='#ffc66c', blue='#66baff', violet='#c19bff';
const chart = echarts.init($('#chart'));
new ResizeObserver(()=>chart.resize()).observe($('#chart'));
const fmt = x=>x==null?'—':x.toFixed(2);
const vol = x=>x>=10000?fmt(x/10000)+'万':fmt(x);
const color = b=>b.close>=b.open?red:green;
const enabled = new Set(['MA','BOLL','MACD']);
let current, seq=0, count=66, range;
const stocks={};
function change(bars){
  const last=bars.at(-1).close, prev=bars.at(-2)?.close;
  const diff=last-prev;
  return {cls:diff>=0?'up':'down',value:prev?(diff>=0?'+':'')+fmt(diff):'—',
    percent:prev?(diff>=0?'+':'')+fmt(diff/prev*100)+'%':'—'};
}
function renderList(){
  $('#list').replaceChildren();
  for(const code of watch){
    if(!stocks[code])continue;
    const {name,bars}=stocks[code], c=change(bars);
    const prices=bars.slice(-25).map(b=>b.close);
    const min=Math.min(...prices),span=Math.max(...prices)-min||1;
    const points=prices.map((p,i)=>[i*3,29-27*(p-min)/span].join(',')).join(' ');
    const btn=document.createElement('button');
    btn.innerHTML='<span></span><svg width="74" height="32"><polyline stroke="'+(c.cls==='up'?red:green)+'" stroke-width="1.6" fill="none" points="'+points+'"/></svg><b class="'+c.cls+'">'+fmt(prices.at(-1))+'<small>'+c.percent+'</small></b>';
    btn.firstChild.textContent=name;
    btn.firstChild.append(Object.assign(document.createElement('small'),{textContent:code}));
    btn.title='日线截至 '+bars.at(-1).date;
    btn.classList.toggle('selected',current?.code===code);
    btn.onclick=()=>load(code);
    $('#list').append(btn);
  }
}
const snapshot=fetch('./snapshot.json').then(r=>r.json()).then(data=>{
  Object.assign(stocks,{...data,...stocks});renderList();return data;
}).catch(()=>({}));
function draw(){
  if(!current)return;
  const a=current.bars, macd=enabled.has('MACD');
  const grid=(top,height)=>({left:7,right:62,top,height});
  const grids=macd?[grid('2%','46%'),grid('54%','14%'),grid('74%','15%')]:[grid('2%','61%'),grid('70%','19%')];
  const axis={axisLine:{show:false},axisTick:{show:false},axisLabel:{color:'#899eb4',fontSize:10}};
  const line=(name,key,c,i=0)=>({name,type:'line',xAxisIndex:i,yAxisIndex:i,showSymbol:false,
    lineStyle:{width:1.35,color:c},itemStyle:{color:c},data:a.map(b=>b[key]??'-')});
  const hist=(name,key,i,paint)=>({name,type:'bar',xAxisIndex:i,yAxisIndex:i,barMaxWidth:12,
    data:a.map(b=>({value:b[key],itemStyle:{color:paint(b)}}))});
  const series=[{type:'candlestick',name:'日K',itemStyle:{color:red,color0:green,borderColor:red,borderColor0:green},
    data:a.map(b=>[b.open,b.close,b.low,b.high])},hist('成交量','volume',1,color)];
  const lines=[];
  if(enabled.has('MA'))lines.push(['MA5','ma5',gold],['MA10','ma10',blue]);
  if(enabled.has('MA')||enabled.has('BOLL'))lines.push(['MA20','ma20',violet]);
  if(enabled.has('BOLL'))lines.push(['上轨','upper','#9cb8ca'],['下轨','lower','#9cb8ca']);
  for(const item of lines)series.push(line(...item));
  if(macd)series.push(hist('MACD','macd',2,b=>b.macd>=0?red:green),line('DIF','dif',gold,2),line('DEA','dea',blue,2));
  function legend(b){
    $('#legend').innerHTML=lines.map(([n,k,c])=>'<span style="color:'+c+'">'+n+' '+fmt(b[k])+'</span>').join('');
  }
  legend(a.at(-1));
  chart.off('globalout');chart.on('globalout',()=>legend(a.at(-1)));
  chart.setOption({animation:false,grid:grids,backgroundColor:'transparent',
    graphic:[{type:'text',left:7,top:macd?'50%':'65%',style:{text:'成交量  /  手',fill:'#a0afc3'}},
      ...(macd?[{type:'text',left:7,top:'70%',style:{text:'MACD (12, 26, 9)     DIF  /  DEA',fill:'#a0afc3'}}]:[])],
    xAxis:grids.map((_,i)=>({...axis,gridIndex:i,type:'category',data:a.map(b=>b.date),
      axisLabel:{...axis.axisLabel,show:i===grids.length-1,formatter:v=>v.slice(5),hideOverlap:true}})),
    yAxis:grids.map((_,i)=>({...axis,gridIndex:i,position:'right',scale:i===0,splitNumber:i?2:5,
      splitLine:{lineStyle:{color:'#24303d',type:'dashed'}},axisLabel:{...axis.axisLabel,formatter:v=>i===1?vol(v):fmt(v)}})),
    axisPointer:{link:[{xAxisIndex:'all'}]},
    tooltip:{trigger:'axis',confine:true,backgroundColor:'#121f2bf5',borderColor:'#415567',textStyle:{color:'#edf4ff',fontSize:12},
      axisPointer:{type:'cross'},formatter:items=>{
        const b=a[items[0]?.dataIndex];if(!b)return '';
        legend(b);
        return [b.date,'开 '+fmt(b.open)+'　收 '+fmt(b.close),'高 '+fmt(b.high)+'　低 '+fmt(b.low),'成交量 '+vol(b.volume)+' 手',
          ...lines.map(([n,k])=>n+' '+fmt(b[k])),...(macd?['DIF '+fmt(b.dif)+'　DEA '+fmt(b.dea),'MACD '+fmt(b.macd)]:[])].join('<br>');
      }},
    dataZoom:['inside','slider'].map(type=>({type,xAxisIndex:grids.map((_,i)=>i),bottom:2,height:19,
      borderColor:'#2a3948',fillerColor:'#42ceae33',showDetail:false,minValueSpan:Math.min(4,a.length-1),
      ...(range??{startValue:Math.max(0,a.length-count),endValue:a.length-1})})),series},true);
}
chart.on('datazoom',()=>{const {start,end}=chart.getOption().dataZoom[0];range={start,end};$('#period .on')?.classList.remove('on')});
for(const b of document.querySelectorAll('#period button')) b.onclick=()=>{
  count=+b.dataset.n;range=null;$('#period .on')?.classList.remove('on');b.classList.add('on');draw();
};
for(const b of document.querySelectorAll('#lines button')) b.onclick=()=>{
  const on=b.classList.toggle('on');b.setAttribute('aria-pressed',on);
  if(on)enabled.add(b.textContent);else enabled.delete(b.textContent);draw();
};
function show(data,source){
  current=data;
  const {name,code,bars}=data,b=bars.at(-1),c=change(bars);
  $('#name').textContent=name;
  $('#code').textContent=(code.startsWith('6')?'沪市 ':'深市 ')+code;
  $('#replay').href='./backtest.html?code='+code;
  $('#fusion').href='./fusion.html?code='+code;
  $('#news').href=(pages?'./announcements.html':'/announcements')+'?q='+code;
  $('#price').textContent=fmt(b.close);$('#delta').textContent=c.value+'  '+c.percent;
  $('#price').className=$('#delta').className=c.cls;
  $('#stats').innerHTML=['开盘','最高','最低','成交量 (手)'].map((n,i)=>'<div><small>'+n+'</small>'+[fmt(b.open),fmt(b.high),fmt(b.low),vol(b.volume)][i]+'</div>').join('');
  $('#status').textContent=source+'　·　'+b.date+'　·　前复权日 K　·　'+bars.length+' 个交易日';
  stocks[code]=data;renderList();draw();
  history.replaceState(null,'','?code='+code);
}
async function load(code){
  const id=++seq;
  try{ticker(code)}catch(e){$('#status').textContent=e.message;return}
  $('#status').textContent='正在获取 '+code+' 的日线…';
  const task=pages?download(code):fetch('./api/market?code='+code,{signal:AbortSignal.timeout(11000)})
    .then(r=>{if(!r.ok)throw Error();return r.json()});
  if(!current)snapshot.then(data=>{if(seq===id&&!current&&data[code])show(data[code],'历史快照 · 更新中')});
  let data;
  try{data=await task}catch{
    const saved=(await snapshot)[code];
    if(id!==seq)return;
    if(saved)show(saved,'行情源不可用 · 腾讯证券历史快照');
    else $('#status').textContent=code+' 未获取到数据，请核对代码或稍后重试'+(current?'。仍显示 '+current.name:'');
    return;
  }
  if(id===seq)show(data,data.stale?'腾讯证券 · 缓存':'腾讯证券 · '+(pages?'在线日线':'后端日线'));
}
$('form').onsubmit=e=>{e.preventDefault();load($('input').value.trim())};
load(params.get('code')||'300750');

import {roles, debate, eventDays} from './debate.js';

const $=s=>document.querySelector(s);
const tones=['#35d5ad','#92a7c0','#ff7786'];
const signed=n=>n===null?'暂无数据':(n>0?'+':'')+(n*100).toFixed(2)+'%';
const tone=n=>tones[Math.sign(n)+1];
let chart;
function add(parent,tag,text,cls=''){
  const el=document.createElement(tag);
  el.textContent=text;el.className=cls;parent.append(el);
  return el;
}
export function renderReview(a){
  const review=debate(a);
  $('#method').textContent=review.source;
  $('#voices').replaceChildren();
  review.turns.forEach((line,i)=>{
    const box=add($('#voices'),'div','','voice');
    add(box,'b',roles[i]);add(box,'p',line);
  });
  const days=eventDays(a);
  const marked=days.filter(d=>d.items.length);
  const box=$('#event-chart');
  if(!chart && window.echarts){
    chart=window.echarts.init(box);
    new ResizeObserver(()=>chart.resize()).observe(box);
  }
  function select(day){
    const {bar,items,net,change,next,third}=day;
    const list=$('#sources');
    list.replaceChildren();
    $('#picked').textContent=bar.date+' 生效 · '+items.length+' 篇';
    for(const e of items){
      const row=add(list,'div','','evidence');
      const badge=add(row,'b',e.score>0?'+1':String(e.score));badge.style.color=tone(e.score);
      const title=add(row,'a',e.title+' ↗');
      if(/^https:\/\/static\.cninfo\.com\.cn\//.test(e.url)){
        title.href=e.url;title.target='_blank';title.rel='noopener noreferrer';
      }
      add(row,'small',e.disclosed+' 披露 · '+e.tag);
    }
    const flow=$('#flow');flow.replaceChildren();
    const parts=[['公告净方向',['负向','中性','正向'][net+1],net],['生效日',signed(change),change],
      ['后 1 日',signed(next),next],['后 3 日',signed(third),third]];
    for(const [key,value,n] of parts){
      const node=add(flow,'div','','step');add(node,'small',key);
      const v=add(node,'b',value);v.style.color=n===null?'#96a8bc':tone(n);
    }
    for(const button of $('#event-days').children)
      button.setAttribute('aria-pressed',String(button.dataset.day===bar.date));
    if(chart)chart.setOption({series:[{id:'bars',markLine:{silent:true,symbol:'none',label:{show:false},
      lineStyle:{color:'#73e2cd',type:'dashed'},data:[{xAxis:bar.date}]}}]});
  }
  $('#event-days').replaceChildren();
  for(const day of marked){
    const btn=add($('#event-days'),'button',day.bar.date.slice(5)+' · '+day.items.length);
    btn.dataset.day=day.bar.date;
    btn.onclick=()=>select(day);
  }
  if(chart){
    const high=Math.max(...days.map(d=>d.bar.high)),low=Math.min(...days.map(d=>d.bar.low));
    const span=high-low||1;
    chart.setOption({
      animation:false,grid:{left:5,right:62,top:6,bottom:28},
      xAxis:{type:'category',data:days.map(d=>d.bar.date),axisTick:{show:false},axisLine:{lineStyle:{color:'#354659'}},
        axisLabel:{color:'#94abbe',formatter:v=>v.slice(5),hideOverlap:true}},
      yAxis:{position:'right',min:low-span*.08,max:high+span*.32,scale:true,
        axisLabel:{color:'#94abbe',formatter:n=>n.toFixed(2)},splitLine:{lineStyle:{color:'#243342',type:'dashed'}}},
      tooltip:{trigger:'axis',renderMode:'richText',confine:true,backgroundColor:'#142230',borderColor:'#354659',
        textStyle:{color:'#eaf2fc'},formatter:rows=>{
          const d=days[rows[0]?.dataIndex];if(!d)return '';
          const b=d.bar;
          return [b.date,'开 '+b.open+'   收 '+b.close,'高 '+b.high+'   低 '+b.low,d.items.length+' 篇公告生效'].join('\n');
        }},
      series:[{id:'bars',type:'candlestick',barMaxWidth:26,
        itemStyle:{color:tones[2],color0:tones[0],borderColor:tones[2],borderColor0:tones[0]},
        data:days.map(({bar:b})=>[b.open,b.close,b.low,b.high])},
        {id:'events',type:'scatter',symbolSize:23,z:5,cursor:'pointer',
         label:{show:true,color:'#09131e',fontWeight:700,formatter:p=>p.data.tag},
         data:marked.map(d=>({value:[d.bar.date,d.bar.high+span*.155],tag:['−','·','+'][d.net+1],
           itemStyle:{color:tone(d.net),opacity:1}}))}]
    },true);
    chart.off('click');
    chart.on('click',p=>{
      const day=p.seriesId==='events'?marked[p.dataIndex]:days[p.dataIndex];
      if(day?.items.length)select(day);
    });
  }else box.hidden=true;
  select([...marked].reverse().find(d=>d.net!==0)||marked.at(-1));
}

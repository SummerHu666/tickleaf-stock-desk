import {renderReview} from './event-chart.js';
import {analyze,report} from './fusion.mjs';
const pages=document.body.hasAttribute('data-pages');
if(pages) document.querySelector('[value=live]').remove();
const params=new URLSearchParams(location.search);
document.querySelector('#code').value=params.get('code')||'300750';
async function read(url){
  const r=await fetch(url);
  if(!r.ok)throw Error('数据源不可用，请切换至历史快照。');
  return r.json();
}
async function inputs(code,mode) {
  if(mode==='live'&&!pages)return Promise.all([read('./api/market?code='+code),read('./api/announcements?q='+code)]);
  return Promise.all([read('./snapshot.json').then(x=>x[code]),read('./announcements.json')]);
}
const $=q=>document.querySelector(q);
function saveFile(data,name,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type}));
  a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function display(a){
  const {market,last,events}=a;
  const md=report(a);
  const links=document.querySelectorAll('header nav a');
  links[0].href='./?code='+market.code;
  links[1].href=(pages?'./announcements.html':'/announcements')+'?q='+market.code;
  $('#replay').href='./backtest.html?code='+market.code;
  links[2].href='./fusion.html?code='+market.code;
  history.replaceState(null,'','?code='+market.code);
  $('#notice').textContent=market.name+' · '+market.code+'　'+a.first+' 至 '+last.date+'　'+events.length+' 条公告 · '+a.verdict;
  $('#metrics').replaceChildren();
  for(const [key,n,c] of [['综合指数',a.S,'#70e2cb'],['公告 · 40%',a.T,'#86bfff'],['盘面 · 60%',a.M,'#ffbd73']]){
    const div=document.createElement('div');div.className='tile';
    div.innerHTML='<small>'+key+'</small><b style="color:'+c+'">'+n.toFixed(2)+'</b><div class="track"><div style="background:'+c+';width:'+n+'%"></div></div>';
    $('#metrics').append(div);
  }

  $('tbody').replaceChildren();
  for(const e of events){
    const row=$('tbody').insertRow();
    for(const v of [e.disclosed,e.date,e.title+' · '+e.tag,e.score,(e.change*100).toFixed(2)+'%'])row.insertCell().textContent=v;
  }
  $('pre').textContent=md;
  $('#save').disabled=false;
  $('#save').onclick=()=>saveFile(md,market.code+'-'+last.date+'-fusion.md','text/markdown;charset=utf-8');
  $('#result').hidden=false;
  renderReview(a);
}
let request=0;
async function run(){
  const id=++request,code=$('#code').value,day=$('#day').value;
  $('#result').hidden=true;$('#save').disabled=true;$('#notice').textContent='正在对齐公告与日线…';
  try {
    if(!/^\d{6}$/.test(code))throw Error('请输入六位股票代码');
    const [market,news]=await inputs(code,$('#mode').value);
    if(id!==request)return;
    display(analyze(market,news,day));
  }catch(e){if(id===request)$('#notice').textContent=e.message+' 可使用快照 300750 或 600519。'}
}
$('#choose').onsubmit=e=>{e.preventDefault();run()};
run();
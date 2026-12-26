import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
const dest='dist/pages/';
mkdirSync(dest,{recursive:true});
for (const file of ['sim-ui.js','history.json','backtest.css','debate.js','debate-samples.js','event-chart.js','review.css','series.js','market.js','market.css','snapshot.json',
  'announcements.js','announcements.css','announcements.json'])
  copyFileSync('frontend/'+file,dest+file);
writeFileSync(dest+'backtest.js',readFileSync('frontend/backtest.js','utf8').replace('./fusion.mjs','./fusion.js'));
// Publish both modules with the same JavaScript MIME type on static hosts.
copyFileSync('frontend/fusion.mjs',dest+'fusion.js');
writeFileSync(dest+'fusion-ui.js',readFileSync('frontend/fusion-ui.js','utf8').replace('./fusion.mjs','./fusion.js'));
copyFileSync('node_modules/echarts/dist/echarts.min.js',dest+'echarts.min.js');
copyFileSync('node_modules/echarts/LICENSE',dest+'echarts-LICENSE.txt');
for(const file of ['backtest.html','fusion.html','index.html','announcements.html']){
  const html=readFileSync('frontend/'+file,'utf8');
  writeFileSync(dest+file,(html.includes('<body>') ? html.replace('<body>','<body data-pages>') :
    html.replace('<header>','<body data-pages><header>')).replace(/href="\.?\/announcements"/,'href="./announcements.html"'));
}
writeFileSync(dest+'.nojekyll','');

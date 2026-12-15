import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const dest='dist/pages/';
mkdirSync(dest,{recursive:true});
for (const file of ['series.js','market.js','market.css','snapshot.json'])
  copyFileSync('frontend/'+file,dest+file);
copyFileSync('node_modules/echarts/dist/echarts.min.js',dest+'echarts.min.js');
copyFileSync('node_modules/echarts/LICENSE',dest+'echarts-LICENSE.txt');
writeFileSync(dest+'index.html',readFileSync('frontend/index.html','utf8')
  .replace('<header>','<body data-pages><header>').replace('href="/announcements"','href="./announcements.html"'));
const archive=execFileSync('git',['show','874398417a3573e666a04fda0e4f39fc3b71168f:index.html'],{encoding:'utf8',maxBuffer:8000000});
writeFileSync(dest+'announcements.html',archive.replace('<nav><a href="./"','<nav><a href="./">行情看板</a><a href="./announcements.html"'));
writeFileSync(dest+'.nojekyll','');

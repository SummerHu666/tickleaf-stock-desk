# 第五阶段 · 交易决策与历史回测

[打开策略回测](https://summerhu666.github.io/tickleaf-stock-desk/backtest.html?code=300750) · [切换贵州茅台](https://summerhu666.github.io/tickleaf-stock-desk/backtest.html?code=600519)

安装 Node.js 22.13 或更高版本。在项目根目录依次运行 `npm ci`、`npm start`，然后打开 http://127.0.0.1:4173/backtest.html 。也可使用 Windows 启动脚本。点击交易行可追溯发出信号的日期与理由，导出 CSV 可核对逐日权益。

- 固定样本为宁德时代、贵州茅台的腾讯证券前复权日线与巨潮资讯公告标题。回测区间为 2025-12-05 至 2026-12-04，共 242 个交易日。起点以前的数据供指标预热，区间开始时空仓。
- 每日收盘用已生效公告与当日及以前的行情评分，沿用综合研判的 40% 文本与 60% 盘面权重。无公告时回测用文本中性分 50。多空观点只供解释。
- 综合分达到 60 且空仓则买入，持仓时综合分不高于 40、较买价跌幅达到 8% 或涨幅达到 15% 则全部卖出，其他情况观望。下一交易日开盘模拟执行，末日信号无后续成交。
- 策略和买入持有基准各从 100 万元开始。策略每次使用 80% 现金，基准首日开盘尽量满仓。均按 100 股取整，单边费用 0.1%，闲置资金无息。期末按收盘价估值，胜率只统计已平仓交易。最大回撤从初始资金和历次收盘权益的峰值计算。
- 默认策略累计收益为宁德时代 −17.44%、贵州茅台 +5.64%，同期持有为 −45.31%、+9.77%。模拟未考虑停牌、涨跌停成交限制和滑点。小样本结果不能证明策略有效或保证收益。

运行 `node --test` 执行测试，运行 `node scripts/replay.mjs` 输出两只股票的默认结果、参数对照、分段实验和文本消融实验。复现实验无需联网或重新采集。运行 `node scripts/pages.mjs` 构建静态站。

如需另行采集，`node scripts/backtest-data.mjs` 将联网重建 frontend/history.json，`node scripts/snapshot.mjs` 会替换 frontend/snapshot.json。请保留原始快照用于复现，新数据需确保公告、行情与回测日期相匹配。

# 第四阶段 · 场内外综合分析

在项目根目录执行 `node frontend/fusion.mjs 300750 2026-12-04`，无需安装依赖即可用归档数据复现同名报告。执行 `node --test test/fusion.test.mjs` 测试核心模块。使用 Node.js 22.13 或更高版本。

运行 npm ci 和 npm start 后打开 http://127.0.0.1:4173/fusion.html 。历史快照默认使用公告采集日前最后一个已收盘交易日。可切换本地接口模式查询实时采集结果。无匹配公告时不输出双源指数。[在线综合研判](https://summerhu666.github.io/tickleaf-stock-desk/fusion.html?code=300750) 使用历史快照，支持宁德时代和贵州茅台。[查看宁德时代样例报告](./300750-2026-12-04-fusion.md)。

## 多空辩论与公告事件图

在「综合研判」查看三方观点。宁德时代、贵州茅台截至 2026-12-04 的两份样例为 ChatGPT 根据归档数据预生成的角色分析。只有输入证据匹配才复用，其他窗口标注为规则生成。观点不参与打分。点击 K 线标记可查看同日各公告和原始 PDF。生效日收益以昨收为基准，后 1 日和后 3 日均相对生效日收盘计算，不使用截止日以后的数据。事件图展示时间关联。

可选本地推理：在 127.0.0.1:11434 启动兼容 OpenAI Chat Completions 的本地模型服务，设置 TICKLEAF_MODEL 环境变量后运行 node scripts/generate-debate.mjs 300750 2026-12-04。程序将同一证据依次传给多头、空头和综合分析师，后两轮会收到前面的发言。核对生成内容后重启服务或重新构建静态站。默认演示无需模型服务。

# 叶脉行情 Tickleaf

[打开交互式日线看板](https://summerhu666.github.io/tickleaf-stock-desk/?code=300750) · [公告存档](https://summerhu666.github.io/tickleaf-stock-desk/announcements.html?q=300750)

输入沪深 A 股代码（例如 300750、600000）查询腾讯证券前复权日线。ECharts 联动展示 K 线、成交量（手）和 MACD，支持缩放、拖动、切换周期及指标。最新交易日在盘中可能尚未收盘，页面按查询更新。热门个股初始使用存档，点击后重新请求。

本地 Node 和 Worker 的 GET /api/market?code=300750 接口请求约 320 个交易日，校验日期及高低价，按收盘价计算 MA5、MA10、MA20 和布林带（20 日均值 ± 两倍总体标准差），窗口不足时留空。MACD 取首日收盘价初始化 EMA12、EMA26，DIF 为两者之差，DEA 为 DIF 的 EMA9，柱值为 2 × (DIF − DEA)。缓存五分钟，失败时标明缓存或快照。

GitHub Pages 是静态部署，浏览器直连腾讯证券并复用后端的计算模块。网络异常时可浏览八只股票的后端历史快照。公告页为已有存档，动态采集请运行本机版。运行 node scripts/snapshot.mjs 更新快照。运行 node scripts/pages.mjs 生成 dist/pages，发布其内容到 gh-pages 根目录。

## 本机运行

安装 Node.js 22.13 或更高版本。Git 用于克隆和生成源码镜像。

Windows 上可解压源码 ZIP，并双击 `Start-Tickleaf.cmd`。首次启动会安装依赖。看到 `Frontend` 地址后，打开 [行情看板](http://127.0.0.1:4173/) 或 [完整版公告页](http://127.0.0.1:4173/announcements?q=300750)，使用期间保持启动窗口开启。重启电脑或关闭启动窗口后，可再次双击启动。

```sh
git clone https://github.com/SummerHu666/tickleaf-stock-desk.git tickleaf
cd tickleaf
npm ci
npm start
```

浏览器打开 http://127.0.0.1:4173 。启动器同时监听独立的前端端口及后端端口，终端会打印两个地址。前端的同源代理将 `/api/` 请求转发到后端。使用 `PORT` 和 `API_PORT` 可以覆盖端口。Ctrl+C 停止服务。

## A 股公司公告

在导航栏点「公司公告」，输入 `300750`、`宁德时代` 或 `回购`。后端从[巨潮资讯网](https://www.cninfo.com.cn/)获取近 90 天的首批公告，最多处理上游返回的 30 条。六位代码按证券代码精确过滤，关键词由上游匹配。页面按披露时间排序，并保留每条公告的原始 PDF 链接。

后端尝试提取排序最前的三份 PDF 首页正文，最多保存每份 3,000 字符。其余记录展示采集的标题，公司名和披露时间。清洗去除检索高亮、零宽字符和多余空白，并解码常见 HTML 实体。按公告 ID 以及「代码、披露日、规范化标题」去重。检索结果和公告记录事务写入 `data/announcements.sqlite`，已有结果在十分钟内直接从数据库读取，上游故障时可展示上次入库结果。默认数据库文件随本地运行创建，`ANNOUNCEMENT_DB` 可覆盖路径。

接口为 `GET /api/announcements?q=300750`。返回抓取时刻、来源状态、去重数、代码、日期、原始及清洗标题/正文和原文链接。Node.js 24 在配置了 `HTTPS_PROXY` 的环境可通过 `NODE_USE_ENV_PROXY=1` 让出站请求使用系统提供的代理。

## 原模拟演示接口与验证（/demo.html）

- `GET /api/symbols` 返回六只样本股票及迷你走势图数据。
- `GET /api/quote?symbol=NVDA` 返回报价、昨收、涨跌幅及各时点的价格与成交量。代码忽略首尾空白和英文大小写。合法但未收录的代码返回 404，格式错误返回 400。
- 六只样本为 NVDA、AAPL、MSFT、600519、300750、000001。涨跌幅以昨收为分母，区间高低取样本价的最大值和最小值。时间均按交易所当地时间显示。
- `npm test` 启动临时的前端和后端端口，验证资源、接口及代理行为。

## 源码与部署

前端位于 `frontend/`，行情和公告后端位于 `backend/`。运行 `npm run build` 生成 ES Module Worker `dist/server/index.js`。Worker 的公告功能需要名为 `DB` 的 D1 绑定，迁移脚本位于 `drizzle/0000_announcements.sql`。本地版通过 `npm start` 使用 SQLite。

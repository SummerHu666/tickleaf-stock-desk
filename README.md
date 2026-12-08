# 叶脉行情 Tickleaf

股票代码查询的前后端分离演示。输入代码后，浏览器向后端请求 JSON，展示价格、涨跌幅、日内统计及五分钟序列。固定模拟日为 2025-06-18，所有报价和成交量均为构造数据。

## 在线查看

- [行情终端公开演示（基础版）](https://tickleaf-desk-7k4m.summer111.chatgpt.site/)
- [只读 Git 仓库与源码浏览](https://tickleaf-desk-7k4m.summer111.chatgpt.site/repository/)

## 本机运行

安装 Node.js 22.13 或更高版本。Git 用于克隆和生成源码镜像。

Windows 上可解压源码 ZIP，并双击 `Start-Tickleaf.cmd`。首次启动会安装依赖。看到 `Frontend` 地址后，打开 [完整版公告页](http://127.0.0.1:4173/announcements?q=300750)，使用期间保持启动窗口开启。重启电脑或关闭启动窗口后，可再次双击启动。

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

## 接口与验证

- `GET /api/symbols` 返回六只样本股票及迷你走势图数据。
- `GET /api/quote?symbol=NVDA` 返回报价、昨收、涨跌幅及各时点的价格与成交量。代码忽略首尾空白和英文大小写。合法但未收录的代码返回 404，格式错误返回 400。
- 六只样本为 NVDA、AAPL、MSFT、600519、300750、000001。涨跌幅以昨收为分母，区间高低取样本价的最大值和最小值。时间均按交易所当地时间显示。
- `npm test` 启动临时的前端和后端端口，验证资源、接口及代理行为。

## 源码与部署

前端位于 `frontend/`，行情和公告后端位于 `backend/`。运行 `npm run build` 生成 ES Module Worker `dist/server/index.js`。Worker 的公告功能需要名为 `DB` 的 D1 绑定，迁移脚本位于 `drizzle/0000_announcements.sql`。本地版通过 `npm start` 使用 SQLite。

# 叶脉行情 Tickleaf

股票代码查询的前后端分离演示。输入代码后，浏览器向后端请求 JSON，展示价格、涨跌幅、日内统计及五分钟序列。固定模拟日为 2025-06-18，所有报价和成交量均为构造数据。

## 在线查看

- [行情终端](https://tickleaf-desk-7k4m.summer111.chatgpt.site/)
- [只读 Git 仓库与源码浏览](https://tickleaf-desk-7k4m.summer111.chatgpt.site/repository/)

## 本机运行

安装 Node.js 20.11 或更高版本。Git 用于克隆和生成源码镜像。项目无第三方运行依赖。

```sh
git clone https://tickleaf-desk-7k4m.summer111.chatgpt.site/repository.git tickleaf
cd tickleaf
npm start
```

浏览器打开 http://127.0.0.1:4173 。启动器同时监听独立的前端端口及后端端口，终端会打印两个地址。前端的同源代理将 `/api/` 请求转发到后端。使用 `PORT` 和 `API_PORT` 可以覆盖端口。Ctrl+C 停止服务。

## 接口与验证

- `GET /api/symbols` 返回六只样本股票及迷你走势图数据。
- `GET /api/quote?symbol=NVDA` 返回报价、昨收、涨跌幅及各时点的价格与成交量。代码忽略首尾空白和英文大小写。合法但未收录的代码返回 404，格式错误返回 400。
- 六只样本为 NVDA、AAPL、MSFT、600519、300750、000001。涨跌幅以昨收为分母，区间高低取样本价的最大值和最小值。时间均按交易所当地时间显示。
- `npm test` 启动临时的前端和后端端口，验证资源、接口及代理行为。

## 源码与部署

前端位于 `frontend/`，后端行情逻辑位于 `backend/api.mjs`。本地启动器与打包脚本位于 `scripts/`。运行 `npm run build` 生成 `dist/server/index.js`，可部署到支持 Fetch 的 ES-module Worker 平台。云端由同一个 Worker 分发前端静态资源及独立 JSON 接口。发布时同步生成可匿名克隆的只读 Git 镜像。

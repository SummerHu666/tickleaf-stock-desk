import { drawChart, pointAt, sparkline } from "./chart.js";

const $ = (id) => document.getElementById(id);
const write = (id, value) => { $(id).textContent = value; };
const number = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n) => (n >= 0 ? "+" : "−") + number.format(Math.abs(n));
const canvas = $("chart");
let current = null, symbols = [], mode = "price", selected = null, latest = 0;

async function getJson(path) {
  const response = await fetch(path, { headers: { Accept: "application/json" } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "服务暂时不可用。");
  return data;
}
function message(text) {
  write("notice", text);
  $("notice").hidden = !text;
}
function renderChart() {
  if (!current) return;
  const volume = mode === "volume";
  drawChart(canvas, current, mode, selected);
  write("chart-title", volume ? "分时成交量" : "分时走势");
  write("legend", volume ? "每 5 分钟成交量（股）" : "成交价格（" + current.currency + "）");
  $("tip").hidden = selected === null;
  if (selected !== null) {
    const bar = current.history[selected];
    write("tip", bar.time + "  " + (volume ? bar.volume.toLocaleString("zh-CN") + " 股" : number.format(bar.price) + " " + current.currency));
  }
  canvas.setAttribute("aria-label", current.symbol + (volume ? " 分时成交量" : " 分时价格") + "，左右方向键查看各时点");
}
function renderQuote(q) {
  current = q;
  selected = null;
  for (const id of ["price", "open", "high", "low", "previousClose"]) write(id, number.format(q[id]));
  write("ticker", q.symbol); write("asset-name", q.name); write("exchange", q.market);
  write("currency", q.currency === "USD" ? "美元 / USD" : "人民币 / CNY");
  write("movement", signed(q.change) + "  (" + signed(q.changePercent) + "%)");
  $("movement").classList.toggle("down", q.change < 0);
  write("session-date", "交易日快照  /  " + q.date.replaceAll("-", "."));
  write("foot-date", "MOCK  /  " + q.date);
  write("zone", q.timezone);
  for (const row of $("watch").children) row.setAttribute("aria-pressed", String(row.dataset.symbol === q.symbol));
  renderChart();
}
async function lookup(symbol) {
  const request = ++latest;
  const quotePanel = document.querySelector(".quote");
  quotePanel.setAttribute("aria-busy", "true");
  message("正在查询 " + (symbol.trim().toUpperCase() || "代码") + "…");
  try {
    const q = await getJson("/api/quote?symbol=" + encodeURIComponent(symbol));
    if (request !== latest) return;
    renderQuote(q); $("symbol").value = q.symbol; message("");
  } catch (error) {
    if (request !== latest) return;
    const detail = error instanceof TypeError ? "行情服务连接失败，请重新查询。" : error.message;
    message(detail + (current ? " 当前仍显示 " + current.symbol + "。" : ""));
  } finally {
    if (request === latest) quotePanel.setAttribute("aria-busy", "false");
  }
}
function renderWatch() {
  const watch = $("watch");
  for (const item of symbols) {
    const row = document.createElement("button");
    row.type = "button"; row.className = "watch-row"; row.dataset.symbol = item.symbol;
    row.setAttribute("aria-pressed", String(current?.symbol === item.symbol));
    row.innerHTML = '<span><span class="row-name"></span><span class="row-code"></span></span><canvas class="spark" aria-hidden="true"></canvas><span class="numbers"><b></b><small></small></span>';
    row.querySelector(".row-name").textContent = item.name;
    row.querySelector(".row-code").textContent = item.symbol;
    row.querySelector("b").textContent = number.format(item.price);
    const small = row.querySelector("small");
    small.textContent = signed(item.changePercent) + "%"; small.classList.toggle("down", item.changePercent < 0);
    row.addEventListener("click", () => lookup(item.symbol));
    watch.append(row);
    const mini = row.querySelector("canvas");
    new ResizeObserver(() => sparkline(mini, item.trend, item.changePercent >= 0)).observe(mini);
  }
  write("count", symbols.length + " 只");
}
$("search").addEventListener("submit", event => { event.preventDefault(); lookup($("symbol").value); });
for (const button of document.querySelectorAll("[data-view]")) {
  button.addEventListener("click", () => {
    mode = button.dataset.view; selected = null;
    for (const choice of document.querySelectorAll("[data-view]")) choice.setAttribute("aria-pressed", String(choice === button));
    renderChart();
  });
}
canvas.addEventListener("pointermove", event => {
  if (current) { selected = pointAt(canvas, event.clientX, current.history.length); renderChart(); }
});
for (const event of ["pointerleave", "blur"]) canvas.addEventListener(event, () => { selected = null; renderChart(); });
canvas.addEventListener("keydown", event => {
  if (!current || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  const delta = event.key === "ArrowRight" ? 1 : -1;
  selected = Math.max(0, Math.min(current.history.length - 1, (selected ?? (delta > 0 ? -1 : current.history.length)) + delta));
  renderChart();
});
new ResizeObserver(renderChart).observe(canvas);
lookup("NVDA");
getJson("/api/symbols").then(data => { symbols = data.symbols; renderWatch(); }).catch(() => {
  $("watch").textContent = "样本列表加载失败，可在搜索框手动查询。";
});

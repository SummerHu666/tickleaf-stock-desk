// Reference prices are invented fixtures, denominated in the listing currency.
const catalog = [
  { symbol: "NVDA", name: "英伟达", market: "NASDAQ", currency: "USD", previousClose: 139.80, open: 140.35, close: 143.58, seed: 17 },
  { symbol: "AAPL", name: "苹果", market: "NASDAQ", currency: "USD", previousClose: 198.42, open: 198.31, close: 196.76, seed: 39 },
  { symbol: "600519", name: "贵州茅台", market: "SSE", currency: "CNY", previousClose: 1437.20, open: 1440.10, close: 1452.90, seed: 21 },
  { symbol: "MSFT", name: "微软", market: "NASDAQ", currency: "USD", previousClose: 460.00, open: 460.32, close: 462.35, seed: 84 },
  { symbol: "300750", name: "宁德时代", market: "SZSE", currency: "CNY", previousClose: 254.60, open: 253.20, close: 251.10, seed: 62 },
  { symbol: "000001", name: "平安银行", market: "SZSE", currency: "CNY", previousClose: 11.80, open: 11.81, close: 11.93, seed: 55 }
];
const round = (n) => Math.round(n * 100) / 100;
const date = "2025-06-18";

function makeQuote(stock) {
  const { symbol, name, market, currency, previousClose, open, close, seed } = stock;
  const us = currency === "USD";
  const minutes = [];
  for (let t = 570; t <= (us ? 960 : 900); t += 5) {
    if (us || t <= 690 || t >= 780) minutes.push(t);
  }
  let randomState = seed;
  const random = () => {
    randomState = (randomState * 1664525 + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  let noise = 0;
  const history = minutes.map((minute, i) => {
    const t = i / (minutes.length - 1);
    noise = noise * 0.77 + (random() - 0.49);
    const wave = Math.sin(t * Math.PI) * (noise + 0.45 * Math.sin(t * 13 + seed));
    const price = round(open + (close - open) * t + open * 0.009 * wave);
    const volume = 100 * (100 + Math.floor(random() * 610 + Math.abs(t - 0.5) * 400));
    const time = String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
    return { time, price, volume };
  });
  const prices = history.map((bar) => bar.price);
  const change = round(close - previousClose);
  return { symbol, name, market, currency, date, timezone: us ? "美东时间" : "北京时间",
    source: "mock", price: close, previousClose, open, high: Math.max(...prices), low: Math.min(...prices),
    change, changePercent: round(change / previousClose * 100),
    volume: history.reduce((total, bar) => total + bar.volume, 0), history };
}

const quotes = new Map(catalog.map(stock => [stock.symbol, makeQuote(stock)]));
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers });

export function quoteApi(request) {
  const url = new URL(request.url);
  if (request.method !== "GET") return json({ error: "此接口仅支持 GET 请求。" }, 405, { Allow: "GET" });
  if (url.pathname === "/api/symbols") {
    const symbols = Array.from(quotes.values(), q => ({
      symbol: q.symbol, name: q.name, price: q.price, changePercent: q.changePercent,
      trend: q.history.map(bar => bar.price).filter((_, i) => i % 3 === 0).concat(q.price)
    }));
    return json({ source: "mock", symbols });
  }
  if (url.pathname !== "/api/quote") return json({ error: "接口不存在。" }, 404);
  const symbol = (url.searchParams.get("symbol") || "").trim().toUpperCase();
  if (!/^(?:[A-Z]{1,5}|\d{6})$/.test(symbol)) return json({ error: "请输入 1–5 位英文字母或 6 位数字代码。" }, 400);
  const quote = quotes.get(symbol);
  return quote ? json(quote) : json({ error: "样本库中没有 " + symbol + "，请从右侧列表选择代码。" }, 404);
}

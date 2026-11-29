import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { start } from "../scripts/start.mjs";

let service;
before(async () => { service = await start({ port: 0, apiPort: 0 }); });
after(() => service.stop());
const query = (symbol, base = service.webUrl) => fetch(base + "/api/quote?symbol=" + encodeURIComponent(symbol));

test("frontend loads HTML and JavaScript", async () => {
  for (const path of ["/", "/app.js", "/chart.js", "/style.css"]) {
    assert.equal((await fetch(service.webUrl + path)).status, 200);
  }
});
test("all six symbols return internally consistent quotes via the frontend proxy", async () => {
  const { symbols } = await (await fetch(service.webUrl + "/api/symbols")).json();
  assert.equal(symbols.length, 6);
  for (const item of symbols) {
    const r = await query(item.symbol);
    assert.equal(r.status, 200);
    const q = await r.json(), bars = q.history;
    assert.equal(q.source, "mock"); assert.equal(q.symbol, item.symbol); assert.equal(q.price, item.price);
    assert.equal(bars.length, q.currency === "USD" ? 79 : 50);
    assert.equal(q.price, bars.at(-1).price); assert.equal(q.open, bars[0].price);
    assert.equal(q.high, Math.max(...bars.map(b => b.price))); assert.equal(q.low, Math.min(...bars.map(b => b.price)));
    assert.equal(q.volume, bars.reduce((n, b) => n + b.volume, 0));
    assert.equal(q.change, Number((q.price - q.previousClose).toFixed(2)));
    assert.equal(q.changePercent, Number((q.change / q.previousClose * 100).toFixed(2)));
  }
});
test("lowercase and outer whitespace normalize; direct and proxied responses agree", async () => {
  const a = await (await query(" aapl ")).json();
  assert.equal(a.symbol, "AAPL"); assert.equal(a.price, 196.76);
  assert.deepEqual(a, await (await query("AAPL", service.apiUrl)).json());
});
test("six-digit numeric identifiers retain leading zeroes", async () => {
  assert.equal((await (await query("000001")).json()).symbol, "000001");
});
test("missing and malformed codes yield 400 with a readable error", async () => {
  for (const symbol of ["", "A?PL", "12345"]) {
    const r = await query(symbol); assert.equal(r.status, 400); assert.ok((await r.json()).error);
  }
});
test("valid but unknown code yields 404", async () => {
  const r = await query("ZZZZ"); assert.equal(r.status, 404); assert.match((await r.json()).error, /ZZZZ/);
});
test("unsupported method yields 405", async () => {
  const r = await fetch(service.webUrl + "/api/quote?symbol=NVDA", { method: "POST" });
  assert.equal(r.status, 405); assert.equal(r.headers.get("allow"), "GET");
});

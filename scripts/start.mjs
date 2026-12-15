import { marketApi } from "../backend/market.mjs";
import http from "node:http";
import { dirname, resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { quoteApi } from "../backend/api.mjs";
import { serveAsset } from "../backend/static.mjs";
import { frontendAssets, repositoryAssets } from "./assets.mjs";
import { collectAnnouncements, createAnnouncementApi } from "../backend/announcements.mjs";
import { sqliteStore } from "../backend/announcement-store.mjs";
import { extractFirstPage } from "../backend/pdf-text.mjs";

const host = "127.0.0.1";
function listen(handler, port) {
  const server = http.createServer(async (req, res) => {
    try {
      const request = new Request(new URL(req.url, "http://localhost"), { method: req.method });
      const result = await handler(request);
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
    } catch (err) {
      console.error(err.message);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "服务响应失败。" }));
    }
  });
  return new Promise((ok, fail) => server.once("error", fail).listen(port, host, () => ok(server)));
}
export async function start({ port = 4173, apiPort = 0, dbPath = ":memory:", collect } = {}) {
  const assets = frontendAssets();
  let repository;
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const database = new DatabaseSync(dbPath);
  const announcements = createAnnouncementApi(sqliteStore(database),
    collect ?? (query => collectAnnouncements(query, { extract: extractFirstPage })));
  let api;
  try {
    api = await listen(request => new URL(request.url).pathname === "/api/market" ? marketApi(request) : new URL(request.url).pathname === "/api/announcements"
      ? announcements(request) : quoteApi(request), apiPort);
  } catch (error) { database.close(); throw error; }
  const apiUrl = "http://" + host + ":" + api.address().port;
  let web;
  try {
    web = await listen(request => {
      const url = new URL(request.url);
      if (url.pathname.startsWith("/api/")) return fetch(apiUrl + url.pathname + url.search, { method: request.method });
      if (url.pathname.startsWith("/repository")) {
        repository ??= repositoryAssets();
        return serveAsset(request, repository);
      }
      return serveAsset(request, assets);
    }, port);
  } catch (error) { api.close(); database.close(); throw error; }
  const webUrl = "http://" + host + ":" + web.address().port;
  const stop = async () => {
    await Promise.all([web, api].map(server => new Promise(ok => server.close(ok))));
    database.close();
  };
  return { webUrl, apiUrl, stop };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const service = await start({ port: Number(process.env.PORT || 4173), apiPort: Number(process.env.API_PORT || 0),
    dbPath: process.env.ANNOUNCEMENT_DB || "data/announcements.sqlite" });
  console.log("Frontend " + service.webUrl + "\nBackend  " + service.apiUrl);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => service.stop());
}

import { marketApi } from "./market.mjs";
import { quoteApi } from "./api.mjs";
import { serveAsset } from "./static.mjs";
import { collectAnnouncements, createAnnouncementApi } from "./announcements.mjs";
import { d1Store } from "./announcement-store.mjs";
import { extractFirstPage } from "./pdf-text.mjs";

export function makeWorker(assets) {
  const handlers = new WeakMap();
  return {
    fetch(request, env) {
      const path = new URL(request.url).pathname;
      if (path === "/api/market") return marketApi(request);
      if (path === "/api/announcements") {
        if (!env.DB) return Response.json({ error: "公告数据库暂不可用。" }, { status: 503 });
        if (!handlers.has(env.DB)) handlers.set(env.DB, createAnnouncementApi(d1Store(env.DB),
          query => collectAnnouncements(query, { extract: extractFirstPage })));
        return handlers.get(env.DB)(request);
      }
      return path.startsWith("/api/") ? quoteApi(request) : serveAsset(request, assets);
    },
  };
}

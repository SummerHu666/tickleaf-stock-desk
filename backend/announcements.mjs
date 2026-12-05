const provider = "巨潮资讯网";
const endpoint = "https://www.cninfo.com.cn/new/hisAnnouncement/query";
const originalHost = "https://static.cninfo.com.cn/";
const shanghai = "Asia/Shanghai";
const day = new Intl.DateTimeFormat("en-CA", { timeZone: shanghai });
const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const cacheTime = 10 * 60 * 1000;

export function cleanText(raw) {
  return raw.replace(/<\/?(?:em|strong|b|font|span)(?:\s[^<>]*)?>/gi, "")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (token, entity) => {
      if (!entity.startsWith("#")) return entities[entity.toLowerCase()] ?? token;
      const value = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff)
        ? String.fromCodePoint(value) : token;
    })
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/[\p{White_Space}\p{Cc}]+/gu, " ").trim();
}

export async function collectAnnouncements(query, { fetcher = fetch, now = new Date(), extract } = {}) {
  const start = new Date(now.getTime() - 90 * 86400000);
  const form = new URLSearchParams({
    pageNum: "1", pageSize: "30", column: "szse", tabName: "fulltext", plate: "",
    stock: "", searchkey: query, secid: "", category: "", trade: "",
    seDate: day.format(start) + "~" + day.format(now), sortName: "", sortType: "", isHLtitle: "true",
  });
  const response = await fetcher(endpoint, {
    method: "POST", body: form, headers: { Accept: "application/json", Referer: "https://www.cninfo.com.cn/" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("巨潮资讯网 HTTP " + response.status);
  const payload = await response.json();
  if (!Array.isArray(payload.announcements) && !(payload.announcements === null && payload.totalAnnouncement === 0)) {
    throw new Error("巨潮资讯网返回了无法识别的公告列表");
  }
  const rows = payload.announcements ?? [];
  const records = [], ids = new Set(), keys = new Set();
  let duplicates = 0;
  for (const row of rows) {
    const { announcementId: id, secCode: code, announcementTime: time, adjunctUrl: path } = row;
    if (!/^\d+$/.test(id) || !/^(?:[036]\d{5}|[489]\d{5})$/.test(code) ||
        !/^finalpage\/\d{4}-\d\d-\d\d\/[\w-]+\.pdf$/i.test(path) || !Number.isFinite(time)) continue;
    if (/^\d{6}$/.test(query) && query !== code) continue;
    const rawTitle = String(row.announcementTitle ?? "");
    const title = cleanText(rawTitle);
    const publishedAt = new Date(time).toISOString();
    const key = JSON.stringify([code, day.format(new Date(time)), title.normalize("NFKC")]);
    if (!title) continue;
    if (ids.has(id) || keys.has(key)) { duplicates++; continue; }
    ids.add(id); keys.add(key);
    records.push({
      id, code, company: cleanText(String(row.secName ?? "")), rawCompany: String(row.secName ?? ""),
      title, rawTitle, publishedAt, url: originalHost + path, source: provider,
      rawText: "", text: "",
    });
  }
  records.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (extract) {
    await Promise.all(records.slice(0, 3).map(async record => {
      try {
        const raw = await extract(record.url);
        const text = cleanText(raw);
        if (text) { record.rawText = raw; record.text = text; }
      } catch (error) { console.warn("公告 PDF 提取失败", record.id, error.message); }
    }));
  }
  return { records, duplicates, upstreamCount: rows.length, fetchedAt: now.toISOString() };
}

export function createAnnouncementApi(store, collect = collectAnnouncements) {
  const pending = new Map();
  return async function announcementApi(request) {
    const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
    if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
    const query = (new URL(request.url).searchParams.get("q") ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
    if (query.length < 2 || query.length > 60 || !/[\p{L}\p{N}]/u.test(query)) {
      return reply({ error: "请输入六位 A 股代码或 2–60 个字符的关键词。" }, 400);
    }
    let saved;
    try {
      saved = await store.read(query);
      if (saved && Date.now() - Date.parse(saved.fetchedAt) < cacheTime) return reply({ ...saved, query, status: "stored" });
      if (!pending.has(query)) pending.set(query, (async () => {
        const result = await collect(query);
        await store.save(query, result);
        return result;
      })().finally(() => pending.delete(query)));
      return reply({ ...await pending.get(query), query, status: "live" });
    } catch (error) {
      console.warn("公告查询失败", error.message);
      if (saved) return reply({ ...saved, query, status: "stale" });
      return reply({ error: "暂时无法获取或保存公告，请稍后重试。" }, 502);
    }
  };
}

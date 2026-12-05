const get = id => document.getElementById(id);
const dayTime = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const clock = date => dayTime.format(new Date(date));
const status = { live: "已从来源抓取并入库", stored: "已读取数据库", stale: "来源暂不可用，显示上次入库结果" };
let activeRequest;

function show(record, item) {
  document.querySelectorAll(".ann-item").forEach(button => button.setAttribute("aria-pressed", String(button === item)));
  get("detail-meta").textContent = [record.code, record.company, clock(record.publishedAt), record.source].join("  ·  ");
  get("detail-title").textContent = record.title;
  get("pdf-link").href = record.url;
  get("raw").textContent = record.rawCompany + "\n" + record.rawTitle + (record.rawText ? "\n\n" + record.rawText : "");
  get("clean").textContent = record.company + "\n" + record.title + (record.text ? "\n\n" + record.text : "");
  get("raw").scrollTop = get("clean").scrollTop = 0;
  get("text-note").textContent = record.text
    ? "正文范围为 PDF 首页。清洗移除检索高亮标签、零宽字符，并合并多余换行和空白。"
    : "这条记录已保存标题。正文可通过上方链接查看原始 PDF。";
}

async function search(query) {
  activeRequest?.abort();
  const request = new AbortController();
  activeRequest = request;
  get("query").value = query;
  get("results").hidden = true;
  get("status").textContent = "正在检索巨潮资讯公告并处理文本…";
  try {
    const response = await fetch("/api/announcements?q=" + encodeURIComponent(query), { signal: request.signal });
    const data = await response.json();
    if (request.signal.aborted) return;
    if (!response.ok) throw new Error(data.error ?? "公告检索失败。");
    get("status").textContent = data.query + " · " + status[data.status] + " · 返回 " + data.records.length +
      " 条 · 去重 " + data.duplicates + " 条 · " + clock(data.fetchedAt) + "（北京时间）";
    if (!data.records.length) { get("status").textContent += " · 近 90 天无匹配公告"; return; }
    get("items").replaceChildren();
    for (const record of data.records) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ann-item";
      button.setAttribute("aria-pressed", "false");
      const title = document.createElement("b");
      const meta = document.createElement("small");
      title.textContent = record.title;
      meta.textContent = record.code + " " + record.company + " · " + clock(record.publishedAt);
      button.append(title, meta);
      button.addEventListener("click", () => show(record, button));
      get("items").append(button);
    }
    get("results").hidden = false;
    const firstText = data.records.findIndex(record => record.text);
    get("items").children[Math.max(0, firstText)].click();
  } catch (error) {
    if (!request.signal.aborted) get("status").textContent = error instanceof TypeError ? "与公告服务的连接失败，请重试。" : error.message;
  }
}
get("lookup").addEventListener("submit", event => { event.preventDefault(); search(get("query").value.trim()); });
document.querySelector(".examples").addEventListener("click", event => {
  if (event.target instanceof HTMLButtonElement) search(event.target.dataset.query);
});
const initial = new URLSearchParams(location.search).get("q");
if (initial) search(initial);

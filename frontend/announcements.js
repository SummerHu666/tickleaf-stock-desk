const get = id => document.getElementById(id);
const dayTime = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const clock = date => dayTime.format(new Date(date));
const status = { live: "已从来源抓取并入库", stored: "已读取数据库", stale: "来源暂不可用，显示上次入库结果" };
let activeRequest;
const archived = document.body.hasAttribute("data-pages");
if (archived) get("scope").textContent = "公告存档";
let snapshot;
async function searchArchive(query, signal) {
  const term = query.normalize("NFKC").trim().toLowerCase();
  if (term.length < 2 || term.length > 60) throw Error("请输入六位股票代码或 2–60 个字符的关键词。");
  if (!snapshot) {
    const response = await fetch("./announcements.json", { signal });
    if (!response.ok) throw Error("公告存档加载失败，请刷新重试。");
    snapshot = await response.json();
  }
  const records = snapshot.records.filter(record => /^\d{6}$/.test(term) ? record.code === term :
    [record.title, record.company, record.code, record.text].some(value => value?.normalize("NFKC").toLowerCase().includes(term)));
  return Response.json({records, fetchedAt:snapshot.fetchedAt});
}

function show(record, item) {
  document.querySelectorAll(".ann-item").forEach(button => button.setAttribute("aria-pressed", String(button === item)));
  get("replay").href="./backtest.html?code="+encodeURIComponent(record.code);
  get("fusion").href = "./fusion.html?code=" + encodeURIComponent(record.code);
  get("market").href = "./?code=" + encodeURIComponent(record.code);
  get("detail-meta").textContent = [record.code, record.company, clock(record.publishedAt), record.source].join("  ·  ");
  get("detail-title").textContent = record.title;
  get("pdf-link").href = record.url;
  get("raw").textContent = record.rawCompany + "\n" + record.rawTitle + (record.rawText ? "\n\n" + record.rawText : "");
  get("clean").textContent = record.company + "\n" + record.title + (record.text ? "\n\n" + record.text : "");
  for (const key of ["raw","clean"]) get(key + "-count").textContent = get(key).textContent.length + " 字符";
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
  for (const button of document.querySelectorAll("[data-query]")) button.classList.toggle("on", button.dataset.query === query);
  get("results").hidden = true;
  get("status").textContent = archived ? "正在筛选公告存档…" : "正在检索巨潮资讯公告并处理文本…";
  try {
    const response = archived ? await searchArchive(query, request.signal) : await fetch("/api/announcements?q=" + encodeURIComponent(query), { signal: request.signal });
    const data = await response.json();
    if (request.signal.aborted) return;
    if (!response.ok) throw new Error(data.error ?? "公告检索失败。");
    history.replaceState(null, "", "?q=" + encodeURIComponent(query));
    const count = data.records.length;
    get("status").textContent = "巨潮资讯 · " + (archived ? "公告存档" : status[data.status] + " · 去重 " + data.duplicates + " 条") +
      " · " + clock(data.fetchedAt) + "（北京时间）";
    if (!count) {
      get("status").textContent += archived ? " · 存档无匹配记录，请试试快捷查询" : " · 近 90 天无匹配公告";
      return;
    }
    get("total").textContent = count + " 条";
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
    const firstText = data.records.findIndex(record => record.text?.length >= 100);
    const selected = get("items").children[firstText >= 0 ? firstText : Math.max(0, data.records.findIndex(record => record.text))];
    selected.click();
    get("items").scrollTop = Math.max(0, selected.offsetTop - get("items").firstChild.offsetTop - get("items").clientHeight / 2);
  } catch (error) {
    if (!request.signal.aborted) get("status").textContent = error instanceof TypeError ? "与公告服务的连接失败，请重试。" : error.message;
  }
}
get("lookup").addEventListener("submit", event => { event.preventDefault(); search(get("query").value.trim()); });
document.querySelector(".examples").addEventListener("click", event => {
  if (event.target instanceof HTMLButtonElement) search(event.target.dataset.query);
});
const initial = new URLSearchParams(location.search).get("q");
search(initial || "300750");

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
function filesUnder(dir, base = "") {
  return readdirSync(join(dir, base), { withFileTypes: true }).flatMap(entry => {
    const path = base ? base + "/" + entry.name : entry.name;
    return entry.isDirectory() ? filesUnder(dir, path) : entry.isFile() ? [path] : [];
  });
}
const sourceFiles = ["Start-Tickleaf.cmd", "README.md", "package.json", "package-lock.json", ".gitignore", ".openai/hosting.json",
  ...["frontend", "backend", "scripts", "test", "drizzle"].flatMap(dir => filesUnder(root, dir))];
const mime = { mjs: "text/javascript", json: "application/json", html: "text/html", css: "text/css", js: "text/javascript" };
const utf = type => type + "; charset=utf-8";

export function frontendAssets() {
  const result = { "/echarts.min.js": [utf(mime.js),readFileSync(join(root,"node_modules/echarts/dist/echarts.min.js"),"utf8")] };
  for (const path of filesUnder(root, "frontend")) {
    const key = path === "frontend/index.html" ? "/" : path === "frontend/announcements.html"
      ? "/announcements" : path.slice("frontend".length);
    result[key] = [utf(mime[path.split(".").pop()]), readFileSync(join(root, path), "utf8")];
  }
  return result;
}

// Only the explicit project source is mirrored. Account Git configuration,
// local history, credentials, build products and working files stay outside it.
export function repositoryAssets() {
  const result = {};
  const temp = mkdtempSync(join(tmpdir(), "tickleaf-git-"));
  try {
    const run = (...args) => execFileSync("git", args, { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    run("init", "--bare", "--initial-branch=main", temp);
    const opts = ["--git-dir=" + temp, "--work-tree=" + root, "-c", "core.autocrlf=false", "-c", "core.hooksPath=/dev/null",
      "-c", "user.name=Tickleaf", "-c", "user.email=release@tickleaf.invalid", "-c", "commit.gpgsign=false"];
    run(...opts, "add", "--force", "--", ...sourceFiles);
    run(...opts, "commit", "-m", "Publish stock desk source");
    run("--git-dir=" + temp, "update-server-info");
    for (const path of ["HEAD", "info/refs", "refs/heads/main", ...filesUnder(temp, "objects")]) {
      const data = readFileSync(join(temp, path));
      result["/repository.git/" + path] = ["application/octet-stream", data.toString("base64"), "base64"];
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  for (const path of sourceFiles) result["/repository/src/" + path] = [utf("text/plain"), readFileSync(join(root, path), "utf8")];
  const entries = sourceFiles.map(path => '<li><a href="/repository/src/' + path + '">' + path + '</a></li>').join("");
  const html = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>叶脉行情 · 代码仓库</title><link rel="stylesheet" href="/style.css"><style>main{max-width:950px;padding-block:36px}h1{font-size:32px}main a{color:var(--accent);text-decoration:underline;text-underline-offset:3px}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:16px;background:var(--panel);border:1px solid var(--rule);border-radius:8px}ul{padding-left:22px}li{padding:3px 0;font-family:Consolas,monospace}</style><main><a href="/">返回行情终端</a><h1>叶脉行情代码仓库</h1><p>这是当前发布版本的只读 Git 仓库。可浏览文件，也可在安装 Node.js 20.11+ 与 Git 的计算机上克隆运行。</p><pre id="clone"></pre><h2>项目文件</h2><ul>' + entries + '</ul></main><script>document.getElementById("clone").textContent="git clone "+location.origin+"/repository.git tickleaf\\ncd tickleaf\\nnpm start";</script></html>';
  result["/repository/"] = [utf("text/html"), html];
  result["/repository.git"] = result["/repository/"];
  return result;
}

import { getDocumentProxy } from "unpdf";

const maxSize = 4 * 1024 * 1024;

export async function extractFirstPage(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000), redirect: "error" });
  if (!response.ok || !response.body) throw new Error("PDF 下载失败");
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxSize) { await reader.cancel(); throw new Error("PDF 超过 4 MB"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") throw new Error("来源没有返回 PDF 文件");
  const document = await getDocumentProxy(bytes);
  try {
    const page = await document.getPage(1);
    const content = await page.getTextContent();
    return content.items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").slice(0, 3000);
  } finally {
    await document.loadingTask.destroy();
  }
}

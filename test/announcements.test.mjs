import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { collectAnnouncements, createAnnouncementApi } from "../backend/announcements.mjs";
import { sqliteStore } from "../backend/announcement-store.mjs";

test("announcement collector cleans labels and PDF text, rejecting duplicate IDs and titles", async () => {
  const row = { secCode: "300750", secName: "<em>宁德时代</em>", announcementId: "123",
    announcementTitle: "关于<em>回购</em>&nbsp;的公告", announcementTime: Date.parse("2026-12-02T10:00:00Z"),
    adjunctUrl: "finalpage/2026-12-02/123.PDF" };
  const result = await collectAnnouncements("300750", {
    now: new Date("2026-12-05T12:00:00Z"),
    fetcher: async (_, request) => {
      assert.equal(request.body.get("searchkey"), "300750");
      return Response.json({ announcements: [row, row, { ...row, announcementId: "456" }, { ...row, secCode: "600519" }] });
    },
    extract: async () => "说明\u200b\n股份　回购",
  });
  assert.equal(result.records.length, 1);
  assert.equal(result.duplicates, 2);
  const record = result.records[0];
  assert.equal(record.rawTitle, row.announcementTitle);
  assert.equal(record.title, "关于回购 的公告");
  assert.equal(record.company, "宁德时代");
  assert.equal(record.rawText, "说明\u200b\n股份　回购");
  assert.equal(record.text, "说明 股份 回购");
});

test("SQLite persists records across connections, cache avoids a repeated fetch, and upstream errors use stored data", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tickleaf-test-"));
  const file = join(dir, "db.sqlite");
  const request = new Request("http://localhost/api/announcements?q=300750");
  const current = { records: [{ id: "123", code: "300750", title: "公告", publishedAt: "2026-12-02", text: "正文" }],
    fetchedAt: new Date().toISOString(), duplicates: 0 };
  let db;
  try {
    db = new DatabaseSync(file);
    const collect = async () => current;
    assert.equal((await (await createAnnouncementApi(sqliteStore(db), collect)(request)).json()).status, "live");
    db.close();
    db = new DatabaseSync(file);
    const store = sqliteStore(db);
    const unavailable = async () => { throw new Error("upstream offline"); };
    const api = createAnnouncementApi(store, unavailable);
    assert.equal((await (await api(request)).json()).status, "stored");
    store.save("300750", { ...current, fetchedAt: "2020-01-01T00:00:00.000Z" });
    store.save("回购", { ...current, records: [{ ...current.records[0], text: "" }] });
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM announcements").get().n, 1);
    assert.equal(JSON.parse(db.prepare("SELECT record_json FROM announcements").get().record_json).text, "正文");
    assert.equal((await (await api(request)).json()).status, "stale");
    assert.equal((await api(new Request("http://localhost/api/announcements?q=a"))).status, 400);
  } finally { db?.close(); rmSync(dir, { recursive: true, force: true }); }
});

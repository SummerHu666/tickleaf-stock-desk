export const createTables = [
  "CREATE TABLE IF NOT EXISTS announcements (id TEXT PRIMARY KEY, code TEXT NOT NULL, title TEXT NOT NULL, published_at TEXT NOT NULL, record_json TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS announcements_by_code ON announcements (code, published_at DESC)",
  "CREATE TABLE IF NOT EXISTS announcement_searches (query TEXT PRIMARY KEY, fetched_at TEXT NOT NULL, result_json TEXT NOT NULL)",
];
const readResult = "SELECT result_json FROM announcement_searches WHERE query = ?";
const writeRecord = "INSERT INTO announcements (id, code, title, published_at, record_json) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET code=excluded.code, title=excluded.title, published_at=excluded.published_at, record_json=excluded.record_json WHERE json_extract(excluded.record_json, '$.text') <> '' OR json_extract(announcements.record_json, '$.text') = ''";
const writeResult = "INSERT INTO announcement_searches (query, fetched_at, result_json) VALUES (?, ?, ?) ON CONFLICT(query) DO UPDATE SET fetched_at=excluded.fetched_at, result_json=excluded.result_json";
const recordArgs = record => [record.id, record.code, record.title, record.publishedAt, JSON.stringify(record)];
const resultArgs = (query, result) => [query, result.fetchedAt, JSON.stringify(result)];
const decodeResult = row => row ? JSON.parse(row.result_json) : null;

export function sqliteStore(database) {
  for (const statement of createTables) database.exec(statement);
  const read = database.prepare(readResult);
  const record = database.prepare(writeRecord);
  const resultStatement = database.prepare(writeResult);
  return {
    read: query => decodeResult(read.get(query)),
    save(query, result) {
      database.exec("BEGIN IMMEDIATE");
      try {
        for (const row of result.records) record.run(...recordArgs(row));
        resultStatement.run(...resultArgs(query, result));
        database.exec("COMMIT");
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

export function d1Store(database) {
  return {
    read: async query => decodeResult(await database.prepare(readResult).bind(query).first()),
    save: (query, result) => database.batch([
      ...result.records.map(row => database.prepare(writeRecord).bind(...recordArgs(row))),
      database.prepare(writeResult).bind(...resultArgs(query, result)),
    ]),
  };
}

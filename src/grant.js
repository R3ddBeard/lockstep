import sqlite3 from "sqlite3";

const DB_PATH = process.env.GRANT_DB || "grants.db";

function openDb() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) return reject(err);
      db.exec(
        `CREATE TABLE IF NOT EXISTS grants (
          host TEXT PRIMARY KEY,
          start INTEGER,
          end INTEGER,
          grantedBy TEXT
        )`,
        (err2) => (err2 ? reject(err2) : resolve(db))
      );
    });
  });
}

export async function addGrant(hostName, durationMinutes, grantedBy) {
  const db = await openDb();
  const start = Date.now();
  const end = start + durationMinutes * 60 * 1000;
  await new Promise((resolve, reject) => {
    db.run(
      "INSERT OR REPLACE INTO grants(host,start,end,grantedBy) VALUES(?,?,?,?)",
      [hostName, start, end, grantedBy],
      (err) => (err ? reject(err) : resolve())
    );
  });
  db.close();
}

export async function checkGrant(hostName) {
  const db = await openDb();
  const row = await new Promise((resolve, reject) => {
    db.get("SELECT end FROM grants WHERE host=?", [hostName], (err, row) =>
      err ? reject(err) : resolve(row)
    );
  });
  db.close();
  if (!row) return false;
  return Date.now() < row.end;
}

export async function listGrants() {
  const db = await openDb();
  const rows = await new Promise((resolve, reject) => {
    db.all("SELECT host, start, end FROM grants", (err, rows) =>
      err ? reject(err) : resolve(rows)
    );
  });
  db.close();
  return rows.map((r) => ({ host: r.host, start: r.start, end: r.end }));
}

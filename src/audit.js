import sqlite3 from "sqlite3";

const DB_PATH = process.env.AUDIT_DB || "audit.db";

export async function logCommand(hostName, command, status) {
  const db = new sqlite3.Database(DB_PATH);
  await new Promise((resolve, reject) => {
    db.exec(
      `CREATE TABLE IF NOT EXISTS audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts INTEGER,
        host TEXT,
        command TEXT,
        status TEXT
      )`,
      (err) => (err ? reject(err) : resolve())
    );
  });
  await new Promise((resolve, reject) => {
    db.run(
      "INSERT INTO audit(ts,host,command,status) VALUES(?,?,?,?)",
      [Date.now(), hostName, command, status],
      (err) => (err ? reject(err) : resolve())
    );
  });
  db.close();
}

import sqlite3 from "sqlite3";
import { open } from "sqlite";

const DB_PATH = process.env.AUDIT_DB || "audit.db";

export async function logCommand(hostName, command, status) {
  const db = await open({ filename: DB_PATH, driver: sqlite3.Database });
  await db.exec(`CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts INTEGER,
    host TEXT,
    command TEXT,
    status TEXT
  )`);
  await db.run(
    "INSERT INTO audit(ts,host,command,status) VALUES(?,?,?,?)",
    [Date.now(), hostName, command, status]
  );
}

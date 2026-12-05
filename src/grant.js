import sqlite3 from "sqlite3";
import { open } from "sqlite";

const DB_PATH = process.env.GRANT_DB || "grants.db";

export async function addGrant(hostName, durationMinutes, grantedBy) {
  const db = await open({ filename: DB_PATH, driver: sqlite3.Database });
  await db.exec(`CREATE TABLE IF NOT EXISTS grants (
    host TEXT PRIMARY KEY,
    start INTEGER,
    end INTEGER,
    grantedBy TEXT
  )`);
  const start = Date.now();
  const end = start + durationMinutes * 60 * 1000;
  await db.run(
    "INSERT OR REPLACE INTO grants(host,start,end,grantedBy) VALUES(?,?,?,?)",
    [hostName, start, end, grantedBy]
  );
}

export async function checkGrant(hostName) {
  const db = await open({ filename: DB_PATH, driver: sqlite3.Database });
  const row = await db.get("SELECT end FROM grants WHERE host=?", [hostName]);
  if (!row) return false;
  return Date.now() < row.end;
}

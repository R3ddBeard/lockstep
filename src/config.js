import fs from "fs";
import path from "path";

const CONFIG_PATH = process.env.LOCKSTEP_CONFIG || "config.json";

export function loadConfig() {
  const stats = fs.statSync(CONFIG_PATH);
  const perm = stats.mode & 0o777;
  if (perm > 0o600) {
    throw new Error(`Config file ${CONFIG_PATH} is too permissive: ${perm.toString(8)}`);
  }
  const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
  return JSON.parse(raw);
}

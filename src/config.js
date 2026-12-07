import fs from "fs";
import { z } from "zod";

const CONFIG_PATH = process.env.LOCKSTEP_CONFIG || "config.json";

export const ConfigSchema = z.object({
  hosts: z.record(z.object({
    host: z.string().ip(),
    username: z.string(),
    privateKeyPath: z.string().min(1)
  })),
  policy: z.object({
    blocklist: z.array(z.string())
  }).default({ blocklist: [] })
});

// eslint-disable-next-line no-unused-vars
// Type definition (for documentation/type-checking tools only)
// export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig() {
  const stats = fs.statSync(CONFIG_PATH);
  const perm = stats.mode & 0o777;
  if (perm > 0o600) {
    throw new Error(`Config file ${CONFIG_PATH} is too permissive: ${perm.toString(8)}`);
  }
  const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
  const parsed = JSON.parse(raw);
  const config = ConfigSchema.parse(parsed);

  return config;
}

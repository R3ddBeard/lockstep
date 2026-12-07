import { Client } from "ssh2";
import fs from "fs";

/**
 * Execute a command on a managed host via SSH2.
 *
 * Returns { stdout, stderr, code }. On transport/auth failure it rejects with
 * a descriptive Error so the caller (index.js) can log and report it.
 */
export function runSshCommand(host, command) {
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";

    const conn = new Client();

    conn.on("ready", () => {
      conn.exec(command, (err, stream) => {
        if (err) {
          conn.end();
          return reject(new Error(`Failed to run command: ${err.message}`));
        }

        let streamDone = false;
        const finish = () => {
          if (streamDone) return;
          streamDone = true;
          conn.end();
          resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
        };

        stream
          .on("data", (data) => {
            stdout += data.toString("utf8");
          })
          .on("stderr", (data) => {
            stderr += data.toString("utf8");
          })
          .on("close", (code, signal) => {
            finish();
          });
      });
    }).on("error", (err) => {
      reject(new Error(`SSH error: ${err.message}`));
    }).connect({
      host: host.host,
      port: host.port || 22,
      username: host.username,
      privateKey: fs.readFileSync(host.privateKeyPath),
      // Allow agents to connect to fresh host keys without a prompt.
      // NOTE: In ssh2, hostVerifier returning `true` ACCEPTS the host key.
      // This is a deliberate trade-off for an interactive agent context.
      // See security note in README about host key verification.
      hostVerifier: () => true,
      readyTimeout: 15000
    });
  });
}

import { Client } from "ssh2";
import fs from "fs";
import crypto from "crypto";

/**
 * Compute the SHA-256 fingerprint of a server public key, in the same
 * `SHA-256:base64` format that `ssh-keyscan -E sha256` / `ssh-keygen -l`
 * print. Used to pin a host's key so a MITM cannot present an arbitrary
 * key and the agent would be handed fabricated output.
 */
function fingerprintSha256(key) {
  const hash = crypto.createHash("sha256").update(key).digest();
  return `SHA-256:${Buffer.from(hash).toString("base64")}`;
}

/**
 * Execute a command on a managed host via SSH2.
 *
 * Returns { stdout, stderr, code }. On transport/auth failure it rejects with
 * a descriptive Error so the caller (index.js) can log and report it.
 *
 * Host key verification: if the host config sets `hostKeyFingerprint`
 * (SHA-256:base64) the negotiated key must match it. If it is omitted the
 * connection FAILS CLOSED — auto-accepting an unknown host key is disabled.
 */
export function runSshCommand(host, command) {
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";

    const expected = host.hostKeyFingerprint
      ? host.hostKeyFingerprint.trim().toLowerCase()
      : null;

    const conn = new Client();

    conn.on("ready", () => {
      conn.exec(command, (err, stream) => {
        if (err) {
          conn.end();
          return reject(new Error(`Failed to run command: ${err.message}`));
        }

        let streamDone = false;
        const finish = (code) => {
          if (streamDone) return;
          streamDone = true;
          conn.end();
          resolve({ stdout: stdout.trim(), stderr: stderr.trim(), code });
        };

        // Cap captured output so a single noisy command cannot exhaust memory.
        const MAX_BYTES = 1_000_000;

        stream
          .on("data", (data) => {
            if (stdout.length < MAX_BYTES) stdout += data.toString("utf8");
          })
          .on("stderr", (data) => {
            if (stderr.length < MAX_BYTES) stderr += data.toString("utf8");
          })
          .on("close", (code, signal) => {
            finish(code ?? 0);
          });
      });
    }).on("error", (err) => {
      reject(new Error(`SSH error: ${err.message}`));
    }).connect({
      host: host.host,
      port: host.port || 22,
      username: host.username,
      privateKey: fs.readFileSync(host.privateKeyPath),
      hostVerifier: (key) => {
        // ssh2 invokes the verifier and uses the return value; returning
        // false aborts the handshake. Do NOT throw here.
        const fp = fingerprintSha256(key).toLowerCase();
        if (!expected) {
          // Fail closed: no pin is worse than trusting an unknown host.
          return false;
        }
        return fp === expected;
      },
      readyTimeout: 15000
    });
  });
}

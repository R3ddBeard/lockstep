import { exec } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(exec);

/**
 * Execute a command on the machine running the Lockstep server.
 *
 * This is the one tool that bypasses SSH entirely: it runs on the host where
 * the MCP server process lives. Because that host is often the agent's own
 * machine, this command is gated by `isLocalDangerous()` in policy.js *before*
 * it runs, and every attempt is written to the audit log.
 */
export async function execLocalCommand(command) {
  // Shell builtins (&& ; | ` $( ) etc.) are intentionally allowed here because
  // this is a single, logged, policy-gated entry point. The denylist is the
  // safety boundary, not command composition.
  const { stdout, stderr } = await execAsync(command, {
    maxBuffer: 1024 * 1024,
    timeout: 30000
  });
  return { stdout, stderr };
}

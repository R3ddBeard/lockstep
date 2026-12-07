#!/usr/bin/env node
import { addGrant, checkGrant, listGrants } from "../src/grant.js";

/**
 * Grant management CLI.
 *
 * Usage:
 *   lockstep grant add <host> <minutes> [grantedBy]
 *   lockstep grant check <host>
 *   lockstep grant list
 */
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);

  if (cmd === "add") {
    const [hostName, minutesStr, grantedBy = "cli"] = rest;
    if (!hostName || !minutesStr) {
      console.error("Usage: lockstep grant add <host> <minutes> [grantedBy]");
      process.exit(1);
    }
    const minutes = parseInt(minutesStr, 10);
    if (isNaN(minutes) || minutes <= 0) {
      console.error("minutes must be a positive number");
      process.exit(1);
    }
    await addGrant(hostName, minutes, grantedBy);
    console.log(`Grant added: ${hostName} for ${minutes} minutes`);
  } else if (cmd === "check") {
    const [hostName] = rest;
    if (!hostName) {
      console.error("Usage: lockstep grant check <host>");
      process.exit(1);
    }
    const active = await checkGrant(hostName);
    console.log(active ? "active" : "inactive");
    process.exit(active ? 0 : 1);
  } else if (cmd === "list") {
    const grants = await listGrants();
    if (grants.length === 0) {
      console.log("No grants");
      return;
    }
    for (const g of grants) {
      const active = Date.now() < g.end;
      console.log(`${g.host}\t${active ? "active" : "expired"}\texpires in ${Math.max(0, Math.round((g.end - Date.now()) / 60000))} min`);
    }
  } else {
    console.log("Usage: lockstep grant {add <host> <minutes> [grantedBy]|check <host>|list}");
  }
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});

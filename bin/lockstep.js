#!/usr/bin/env node
import fs from "fs";

const CONFIG_PATH = process.env.LOCKSTEP_CONFIG || "config.json";
import path from "path";

const CONFIG_PATH = process.env.LOCKSTEP_CONFIG || "config.json";

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return { hosts: {}, policy: { blocklist: [] } };
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

const [cmd, sub, ...args] = process.argv.slice(2);

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return { hosts: {}, policy: { blocklist: [] } };
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

if (cmd === "config" && sub === "show") {
  const cfg = loadConfig();
  console.log(JSON.stringify(cfg, null, 2));
} else if (cmd === "host" && sub === "add") {
  const [name, host, user, key] = args;
  const cfg = loadConfig();
  cfg.hosts[name] = { host, username: user, privateKeyPath: key };
  saveConfig(cfg);
  console.log(`Host ${name} added`);
} else if (cmd === "grant") {
  console.log("Use node src/grant.js for grants");
} else if (cmd === "policy" && sub === "set") {
  const cfg = loadConfig();
  cfg.policy.blocklist = args;
  saveConfig(cfg);
  console.log("Policy updated");
} else {
  console.log("Usage: node cli.js host add <name> <host> <user> <keypath>");
  console.log("       node cli.js policy set <pattern>...");
}

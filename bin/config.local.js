#!/usr/bin/env node
import fs from "fs";
import { encrypt, decrypt, exists, setSecret } from "../src/config.local.js";

const LOCAL_CONFIG = process.env.LOCKSTEP_LOCAL_CONFIG || "config.local.json";

function runLocal(args) {
  const [cmd, sub, ...rest] = args;

  if (cmd === "init") {
    if (exists(LOCAL_CONFIG)) {
      console.error(`Config already exists: ${LOCAL_CONFIG}`);
      return;
    }
    const pass = sub || process.env.LOCKSTEP_LOCAL_PASSPHRASE;
    if (!pass) {
      console.error("Passphrase required. Use: lockstep local init <passphrase>");
      return;
    }
    encrypt(LOCAL_CONFIG, { passphrase: pass }, pass);
    console.log(`Encrypted local config initialized at ${LOCAL_CONFIG}`);
  } else if (cmd === "set") {
    const key = sub;
    const value = rest[0];
    if (!key) {
      console.error("Usage: lockstep local set <key> <value>");
      return;
    }
    const v = value ?? "";
    const pass = process.env.LOCKSTEP_LOCAL_PASSPHRASE;
    if (!pass) {
      console.error("Passphrase required via LOCKSTEP_LOCAL_PASSPHRASE");
      return;
    }
    setSecret(LOCAL_CONFIG, key, v, pass);
    console.log(`Set ${key}`);
  } else if (cmd === "show") {
    if (!exists(LOCAL_CONFIG)) {
      console.error("No local config found. Run: lockstep local init");
      return;
    }
    const pass = process.env.LOCKSTEP_LOCAL_PASSPHRASE;
    if (!pass) {
      console.error("Passphrase required via LOCKSTEP_LOCAL_PASSPHRASE");
      return;
    }
    const decrypted = decrypt(LOCAL_CONFIG, pass);
    console.log(JSON.stringify(decrypted, null, 2));
  } else if (cmd === "unset") {
    const key = sub;
    if (!key) {
      console.error("Usage: lockstep local unset <key>");
      return;
    }
    const pass = process.env.LOCKSTEP_LOCAL_PASSPHRASE;
    if (!pass) {
      console.error("Passphrase required via LOCKSTEP_LOCAL_PASSPHRASE");
      return;
    }
    setSecret(LOCAL_CONFIG, key, undefined, pass);
    console.log(`Unset ${key}`);
  } else {
    console.log("Usage: lockstep local {init <passphrase>|set <key> <value>|unset <key>|show}");
  }
}

runLocal(process.argv.slice(2));

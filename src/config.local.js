import crypto from "crypto";
import fs from "fs";

/**
 * Local config handling for encrypted secrets.
 *
 * Stores sensitive values (private keys, passphrases) in config.local.json,
 * encrypted with AES-256-GCM using a PBKDF2-derived key from a passphrase.
 * The base config.json never contains secrets.
 */

const ALGORITHM = "aes-256-gcm";
const KEYLEN = 32;
const IVELEN = 12;
const ITERATIONS = 100000;
const PBKDF2LEN = 32;

export function exists(filePath) {
  try {
    fs.statSync(filePath);
    return true;
  } catch {
    return false;
  }
}

function deriveKey(passphrase, salt) {
  return crypto.pbkdf2Sync(passphrase, salt, ITERATIONS, PBKDF2LEN, "sha512");
}

export function encrypt(filePath, data, passphrase) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(IVELEN);
  const key = deriveKey(passphrase, salt);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final()
  ]);

  const authTag = cipher.getAuthTag();

  const payload = {
    version: 1,
    salt: salt.toString("hex"),
    iv: iv.toString("hex"),
    authTag: authTag.toString("hex"),
    data: ciphertext.toString("hex")
  };

  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
  return payload;
}

export function decrypt(filePath, passphrase) {
  const raw = fs.readFileSync(filePath, "utf8");
  const payload = JSON.parse(raw);

  const salt = Buffer.from(payload.salt, "hex");
  const iv = Buffer.from(payload.iv, "hex");
  const authTag = Buffer.from(payload.authTag, "hex");
  const ciphertext = Buffer.from(payload.data, "hex");

  if (!passphrase) {
    throw new Error("Passphrase required to decrypt local config");
  }

  const key = deriveKey(passphrase, salt);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]);

  return JSON.parse(decrypted.toString("utf8"));
}

export function setSecret(filePath, key, value, passphrase) {
  const pass = passphrase || process.env.LOCKSTEP_LOCAL_PASSPHRASE;
  if (!pass) {
    throw new Error("Passphrase required via LOCKSTEP_LOCAL_PASSPHRASE");
  }
  const existing = exists(filePath)
    ? decrypt(filePath, pass)
    : {};

  if (value === undefined) {
    delete existing[key];
  } else {
    existing[key] = value;
  }

  encrypt(filePath, existing, pass);
  return existing;
}

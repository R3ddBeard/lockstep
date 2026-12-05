const BLOCKLIST = ["rm -rf", "mkfs", "dd if=", ":(){", "chmod 777"];

export function isDangerous(command) {
  return BLOCKLIST.some(pattern => command.includes(pattern));
}

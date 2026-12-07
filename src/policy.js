// Shared blocklist for remote (SSH) commands.
const SSH_BLOCKLIST = ["rm -rf", "mkfs", "dd if=", ":(){", "chmod 777"];

export function isDangerous(command) {
  return SSH_BLOCKLIST.some(pattern => command.includes(pattern));
}

// Shared blocklist for remote (SSH) commands.
const SSH_BLOCKLIST = ["rm -rf", "mkfs", "dd if=", ":(){", "chmod 777"];

// Local commands run directly on the Lockstep host (often the agent's machine),
// so the denylist is broader to protect the local filesystem, processes, and
// credentials stored on that box.
const LOCAL_BLOCKLIST = [
  "rm -rf",
  "mkfs",
  "dd if=",
  ":(){",
  "chmod 777",
  "chmod -R 777",
  "rm -rf /",
  ">/dev/sda",
  "> /dev/sda",
  "/dev/sda",
  "chmod 777",
  "sudo",
  "su ",
  "passwd",
  "useradd",
  "usermod",
  "deluser",
  "killall",
  "/etc/shadow",
  "authorized_keys",
  "~/.ssh",
  ".ssh/",
  "/etc/passwd",
  ">> ~/.ssh/authorized_keys",
  "curl | sh",
  "wget -O - |",
  "curl http | sh",
  "chmod 666"
];

export function isDangerous(command) {
  return SSH_BLOCKLIST.some(pattern => command.includes(pattern));
}

export function isLocalDangerous(command) {
  return LOCAL_BLOCKLIST.some(pattern => command.includes(pattern));
}

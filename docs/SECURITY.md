# Security Model

Lockstep ensures credential opacity: private SSH keys are never exposed to agents.

## Threat Model
* Agents run on untrusted harness machines
* Keys must remain on wrapper host only
* Commands must be auditable and policy enforced

## Controls
* Private keys owned by dedicated system user, 600 permissions
* MCP server mediates all access
* Single execution path: every command runs over SSH through the granted, logged path
* Command blocklist
* Time-bound grants per host
* Audit log to SQLite

## Deployment Hardening
* Run wrapper as non-root system user
* Use AppArmor/SELinux profile
* Restrict network via firewall to wrapper IP only

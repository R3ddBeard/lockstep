# Architecture

Lockstep is an MCP server that mediates SSH access for AI agents.

```
Pi Harness -> MCP -> Lockstep -> Policy/Audit/Grant -> SSH -> Remote Host
```

## Components
* **MCP Server** - exposes `execute_ssh_command`
* **Policy Engine** - blocklist/allowlist
* **Grant Store** - SQLite time-bound access
* **Audit Logger** - SQLite audit trail
* **Config Loader** - JSON config for hosts/keys

## Data Flow
1. Agent calls tool via MCP
2. Lockstep checks grant, policy
3. If allowed, executes via ssh2
4. Logs result

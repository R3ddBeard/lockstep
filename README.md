# Lockstep

Secure, audited SSH access for AI agents via Model Context Protocol.

Agents can execute commands on remote hosts **without ever seeing private SSH keys**. Access is mediated through an MCP server that enforces command policies, audit logging, and time-bound grants.

## Architecture

```
┌─────────────┐     JSON-RPC (stdio)     ┌─────────────────┐    SSH    ┌───────────────┐
│  Agent       │ ◄──────────────────────► │  Lockstep MCP    │ ◄──────── │  Remote Host  │
│              │      tools/call          │  Wrapper Server  │  private │               │
│  Sends only  │                          │                   │  key     │               │
│  commands    │  ┌─────────────────┐    │ • Policy check   │          │               │
└─────────────┘  │  Audit Log (DB)   │    │ • Grant check    │          │               │
                 │  Policy Denylist  │    │ • Key management │          │               │
                 └─────────────────┘    └─────────────────┘          └───────────────┘
```

The agent only ever sends command strings. Private keys, host credentials, and SSH transport live entirely on the Lockstep server side.

## Features

- **Credential opacity** — Private keys never reach the agent. The wrapper server owns all keys.
- **Real SSH execution** — Commands run over `ssh2` with full stdout/stderr capture.
- **Single execution path** — All command execution goes through the mediated, granted, logged SSH path; there is no separate local command path.
- **Command policy engine** — Denylist blocks destructive commands (mass deletion, `mkfs`, fork bombs, `chmod 777`).
- **Audit logging** — Every command attempt (executed, blocked, failed) is recorded to SQLite with timestamp.
- **Time-bound grants** — Per-host access is gated by SQLite-backed grants with explicit expiry.
- **Multi-host config** — Manage many servers from one MCP server.

## Installation

```bash
git clone https://github.com/R3ddBeard/lockstep.git
cd lockstep
npm install
```

## Configuration

### 1. Host config

```bash
cp config.example.json config.json
chmod 600 config.json
```

Edit `config.json` with your hosts:

```json
{
  "hosts": {
    "myserver": {
      "host": "192.168.1.10",
      "username": "deploy",
      "privateKeyPath": "/home/user/.ssh/id_ed25519"
    }
  },
  "policy": {
    "blocklist": ["rm -rf", "mkfs", "dd if="]
  }
}
```

Use the CLI to manage hosts:

```bash
node bin/lockstep.js host add myserver 192.168.1.10 deploy /home/user/.ssh/id_ed25519
node bin/lockstep.js config show
```

### 2. File permissions

Lockstep enforces `0600` permissions on `config.json`. The server refuses to start if the config is world-readable.

## Usage

### Start the MCP server

```bash
npm start
```

### Add to an MCP harness

Lockstep is a standard MCP server that speaks JSON-RPC over stdio, so it works with any MCP client (Pi, Claude Desktop, Cline, Roo Code, Warp, etc.). Add it with the server configuration that your harness uses. For example, add a `servers` entry to your harness's `mcp.json`:

```json
{
  "servers": {
    "lockstep": {
      "command": "node",
      "args": ["/path/to/lockstep/src/index.js"]
    }
  }
}
```

Or from the command line (e.g. Pi):

```bash
pi mcp add lockstep -- node /path/to/lockstep/src/index.js
```

### Tools

The MCP server exposes one tool:

#### `execute_ssh_command`

Execute a command on a managed host over SSH.

- **hostName** (string): The `hostName` key defined in `config.json`.
- **command** (string): The command to run.

**Requires an active grant** for the host (see below).

## Grants

Time-bound grants control which hosts an agent may access and when. Grants are stored in a SQLite database (`grants.db` by default, override with `GRANT_DB`).

### Grant CLI

```bash
# Grant access to a host for 60 minutes
node bin/grant.js add <host> 60 [grantedBy]

# Check if a grant is active
node bin/grant.js check <host>

# List all grants
node bin/grant.js list
```

Example:

```bash
$ node bin/grant.js add myserver 60 admin
Grant added: myserver for 60 minutes

$ node bin/grant.js check myserver
active

$ node bin/grant.js list
myserver	active	expires in 59 min
```

A grant must be active for an `execute_ssh_command` call to succeed. Without an active grant, the call fails with `No active grant for host`.

## Policy

### Command denylist

Applied to every `execute_ssh_command` call. Commands matching any of these substrings are blocked and logged with status `blocked`:

- `rm -rf`
- `mkfs`
- `dd if=`
- `:(){` (fork bomb)
- `chmod 777`

> **Note:** this is a denylist (a speed bump), not a security boundary. The real protection is the grant + audit model: every command is logged, and the wrapper host owns the keys so the agent never touches them directly.

## Audit Log

Every command attempt is recorded to SQLite (`audit.db` by default, override with `AUDIT_DB`):

| Column  | Description                          |
|---------|--------------------------------------|
| `id`    | Auto-increment primary key           |
| `ts`    | Unix timestamp (ms)                  |
| `host`  | The host name the command ran on       |
| `command` | The command string                |
| `status`| `executed`, `blocked`, or `failed`   |

## Security Model

- **Credential opacity**: The agent never sees private keys. Keys are read from disk by the wrapper server only.
- **Least privilege**: Commands are policy-checked before execution. Dangerous commands are blocked.
- **Single execution path**: All command execution goes through the mediated, granted, logged SSH path. There is no separate local command path, so the agent cannot bypass grants, the audit log, or policy.
- **Bounded access**: Grants expire; without an active grant, hosts are inaccessible.
- **Auditability**: Every attempt is logged for forensic review.
- **Defense in depth**: Config file permissions are enforced, and host keys are pinned (see below).

### Host key verification

Host keys are **pinned**: each host in `config.json` must set `hostKeyFingerprint` (the `SHA-256:base64` value printed by `ssh-keyscan -E sha256 <host>`). The SSH client compares the negotiated host key against the pin on every connection and rejects the connection on a mismatch — and also refuses to connect when no pin is configured. There is no auto-accept fallback, so a man-in-the-middle cannot present an arbitrary key.

## Project Structure

```
lockstep/
├── src/
│   ├── index.js        # MCP server: tools/list, tools/call, dispatch
│   ├── ssh.js          # ssh2 execution: runSshCommand(host, command)
│   ├── grant.js        # SQLite grant store: addGrant, checkGrant, listGrants
│   ├── policy.js       # Denylist + isDangerous
│   ├── audit.js        # SQLite audit log: logCommand(host, command, status)
│   └── config.js       # Config loader + Zod validation
├── bin/
│   ├── lockstep.js     # Main CLI: config, host, grant, policy
│   └── grant.js        # Grant management CLI
├── package.json
├── config.example.json
├── .gitignore
└── README.md
```

## License

Apache 2.0 - See [LICENSE](LICENSE)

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
- **Local command execution** — A policy-gated tool to run commands on the server host itself.
- **Command policy engine** — Denylist blocks dangerous commands (destructive filesystem ops, privilege escalation, credential theft, piped downloads).
- **Audit logging** — Every command attempt (executed, blocked, failed) is recorded to SQLite with timestamp.
- **Time-bound grants** — Per-host access is gated by SQLite-backed grants with explicit expiry.
- **Multi-host config** — Manage many servers from one MCP server.
- **Encrypted local config** — Store sensitive values (SSH key paths, passphrases) encrypted with AES-256-GCM, gated behind a passphrase.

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

### 2. Encrypted local config (optional)

For values you do not want in git (SSH key paths, passphrases, tokens):

```bash
export LOCKSTEP_LOCAL_PASSPHRASE="your-passphrase"
node bin/config.local.js init "$LOCKSTEP_LOCAL_PASSPHRASE"
node bin/config.local.js set myKey /home/user/.ssh/id_ed25519
node bin/config.local.js set myToken "s3cr3t"

LOCKSTEP_LOCAL_PASSPHRASE="$LOCKSTEP_LOCAL_PASSPHRASE" node bin/config.local.js show
```

`config.local.json` is encrypted with AES-256-GCM + PBKDF2 (100k iterations) and excluded from git. Secrets are merged into the runtime config by `loadConfig()`.

### 3. File permissions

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

The MCP server exposes two tools:

#### `execute_ssh_command`

Execute a command on a managed host over SSH.

- **hostName** (string): The `hostName` key defined in `config.json`.
- **command** (string): The command to run.

**Requires an active grant** for the host (see below).

#### `execute_local_command`

Execute a command on the machine running the Lockstep server. Subject to the same policy and audit logs as remote commands.

- **command** (string): The command to run.

**No grant required**, but gated by the local policy denylist (broader than the SSH denylist).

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

### SSH command denylist

Applied to remote (`execute_ssh_command`) calls:

- `rm -rf`
- `mkfs`
- `dd if=`
- `:(){` (fork bomb)
- `chmod 777`

### Local command denylist

Applied to `execute_local_command` calls (broader, since it runs on the server host):

- Destructive filesystem ops: `rm -rf`, `rm -rf /`, `mkfs`, `dd if=`, `> /dev/sda`, `chmod 777`
- Privilege escalation: `sudo`, `su `, `passwd`, `useradd`, `usermod`, `deluser`
- Credential access: `/etc/shadow`, `authorized_keys`, `~/.ssh`, `.ssh/`, `/etc/passwd`, `>> ~/.ssh/authorized_keys`
- Process destruction: `killall`
- Piped downloads: `curl | sh`, `wget -O - |`, `curl http | sh`

Commands matching the denylist are blocked and logged with status `blocked`.

## Audit Log

Every command attempt is recorded to SQLite (`audit.db` by default, override with `AUDIT_DB`):

| Column  | Description                          |
|---------|--------------------------------------|
| `id`    | Auto-increment primary key           |
| `ts`    | Unix timestamp (ms)                  |
| `host`  | Host name (`local` for local commands) |
| `command` | The command string                |
| `status`| `executed`, `blocked`, or `failed`   |

## Security Model

- **Credential opacity**: The agent never sees private keys. Keys are read from disk by the wrapper server only.
- **Least privilege**: Commands are policy-checked before execution. Dangerous commands are blocked.
- **Bounded access**: Grants expire; without an active grant, hosts are inaccessible.
- **Auditability**: Every attempt is logged for forensic review.
- **Defense in depth**: Config file permissions are enforced; secrets can be stored encrypted.

### Host key verification

By default, `hostVerifier: () => true` accepts host keys without prompt (deliberate trade-off for interactive agent contexts). For production, consider pinning host keys or using a known_hosts file to prevent MITM attacks.

## Project Structure

```
lockstep/
├── src/
│   ├── index.js        # MCP server: tools/list, tools/call, dispatch
│   ├── ssh.js          # ssh2 execution: runSshCommand(host, command)
│   ├── local.js        # Local command execution: execLocalCommand(command)
│   ├── grant.js        # SQLite grant store: addGrant, checkGrant, listGrants
│   ├── policy.js       # Denylist + isDangerous/isLocalDangerous
│   ├── audit.js        # SQLite audit log: logCommand(host, command, status)
│   ├── config.js       # Config loader + Zod validation + encrypted merge
│   └── config.local.js # Encrypted local config helpers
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

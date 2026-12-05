# Lockstep

Secure, audited SSH access for AI agents via Model Context Protocol.

Agents can execute commands on remote hosts **without ever seeing private SSH keys**. Access is mediated through an MCP server that enforces command policies, audit logging, and optional time-bound grants.

## Features

- Credential opacity: private keys never leave the wrapper
- Command policy engine: blocklist/allowlist dangerous commands
- Audit logging: every attempt is recorded to SQLite
- Time-bound grants: optional per-host access windows
- Multi-host config: manage many servers from one server
- Encrypted local config: store sensitive values (passphrases, keys) encrypted, gated behind a passphrase

## Configuration

```bash
cp config.example.json config.json
chmod 600 config.json
```

For values you do not want in git (SSH key paths, passphrases, tokens), store them in the encrypted local config:

```bash
export LOCKSTEP_LOCAL_PASSPHRASE="your-passphrase"
node bin/config.local.js init "$LOCKSTEP_LOCAL_PASSPHRASE"
node bin/config.local.js set myKey /home/user/.ssh/id_ed25519
node bin/config.local.js set myToken "s3cr3t"

LOCKSTEP_LOCAL_PASSPHRASE="$LOCKSTEP_LOCAL_PASSPHRASE" node bin/config.local.js show
``` `config.local.json` is encrypted with AES-256-GCM and excluded from git. These secrets are merged into the runtime config by `loadConfig()`.

## Installation

```bash
git clone https://github.com/R3ddBeard/Lockstep.git
cd Lockstep
npm install
```

## Configuration

```bash
cp config.example.json config.json
chmod 600 config.json
```

Edit `config.json` with your hosts and key paths.

Use the CLI to manage config:
```bash
node bin/lockstep.js host add myserver 192.168.1.10 user /home/user/.ssh/id_ed25519
node bin/lockstep.js config show
```

## Usage

Start the MCP server:
```bash
npm start
```

Add to Pi:
```bash
pi mcp add lockstep -- node /path/to/lockstep/src/index.js
```

## Security Model

See [docs/SECURITY.md](docs/SECURITY.md)

## License

Apache 2.0 - See [LICENSE](LICENSE)

# Lockstep

Secure, audited SSH access for AI agents via Model Context Protocol.

Agents can execute commands on remote hosts **without ever seeing private SSH keys**. Access is mediated through an MCP server that enforces command policies, audit logging, and optional time-bound grants.

## Features

- Credential opacity: private keys never leave the wrapper
- Command policy engine: blocklist/allowlist dangerous commands
- Audit logging: every attempt is recorded to SQLite
- Time-bound grants: optional per-host access windows
- Multi-host config: manage many servers from one server

## Quick Start

```bash
npm install
cp config.example.json config.json
# edit config.json with your hosts and key paths
npm start
```

Add to Pi:
```bash
pi mcp add lockstep -- node /path/to/lockstep/src/index.js
```

## Security Model

See [docs/SECURITY.md](docs/SECURITY.md)

## License

MIT

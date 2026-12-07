# Changelog

All notable changes to Lockstep will be documented in this file.

## [0.1.0] - 2026-12-04

### Added
- Initial MVP scaffold
- MCP server with `execute_ssh_command` tool
- Time-bound grants via SQLite
- Policy engine with command blocklist
- Audit logging
- CLI for config management
- CI workflow with lint and test

### Changed
- License switched to Apache 2.0
- CLI moved to `bin/lockstep.js`

### Security
- Config file permission validation on load
- Config files excluded from git
- Config validation with strict permission checks (`config.json` must be `0o600`)

## [0.2.0] - 2026-12-06

### Removed
- Removed `execute_local_command` tool and the `src/local.js` executor. It let the agent run arbitrary commands on the wrapper host (the same machine that holds the SSH keys and DBs), which undermined the credential-opacity security model. All command execution now goes through the mediated, granted, logged SSH path only.

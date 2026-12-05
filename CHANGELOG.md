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
- Encrypted local config (`config.local.json`) via AES-256-GCM + PBKDF2 (100k iterations, SHA-512)
- `lockstep local` CLI to set/get/unset encrypted secrets, passphrase-gated via `LOCKSTEP_LOCAL_PASSPHRASE`
- `loadConfig()` merges encrypted local secrets into the base config

# Security Policy

Noxidian is a local-first desktop app. Its most important security boundary is the vault folder selected by the user.

## Supported Versions

The project is pre-release. Security fixes target the current `main` branch until versioned releases exist.

## Reporting A Vulnerability

Please open a private report or contact the maintainer before publishing exploit details. Include:

- affected version or commit
- operating system
- reproduction steps
- expected and actual behavior
- whether local files outside the vault can be read or written

## Local File Safety

The app should:

- keep note and metadata operations inside the selected vault
- validate IPC input from the renderer
- write metadata atomically where possible
- treat MCP tools as trusted-local automation, not a remote security boundary

Do not expose a vault or MCP process to untrusted users.

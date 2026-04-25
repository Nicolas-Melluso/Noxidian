# Noxidian MCP Prototype

Minimal stdio bridge for a local Noxidian vault. This package is experimental, dependency-free, and intended for trusted local automation only. It is not yet a full supported MCP server and should not be treated as an authentication or sandbox boundary.

Set `NOXIDIAN_VAULT` to a vault path and start:

```bash
NOXIDIAN_VAULT=/path/to/vault node server.mjs
```

Tools exposed:

- `vault.list_notes`
- `note.read`
- `search.notes`
- `graph.get`

This is a prototype contract for the future MCP module. The desktop app remains local-first; MCP is an optional intelligence/interoperability layer.

Safety notes:

- `NOXIDIAN_VAULT` is the root scope for file access.
- Current tools are read-only.
- Run it only against vaults you trust.
- Do not expose the stdio process to untrusted users or remote callers.

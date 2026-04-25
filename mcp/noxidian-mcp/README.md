# Noxidian MCP Prototype

Minimal stdio bridge for a local Noxidian vault. It intentionally has no dependencies yet, so it can run anywhere Node runs.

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

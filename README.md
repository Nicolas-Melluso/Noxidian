# Noxidian

Noxidian is an independent, local-first Markdown knowledge editor with an actionable graph workspace. Notes stay as real `.md` files on disk; the graph is not just a visualization, but a workspace for opening notes, creating links, expanding headings, saving layouts, and exploring relationships.

> Project status: early MVP. The app is usable for local experiments, but packaging, plugin APIs, sync, and full MCP support are still roadmap items.

## What Works Today

- Local vaults backed by real folders and Markdown files.
- Note creation, editing, autosave, tabs, split preview, wiki links, backlinks, tags, headings, and basic frontmatter indexing.
- Search by title and note content.
- Interactive graph with note nodes, heading nodes, drag, pan, zoom, focus, manual links, persisted layout, persisted camera, and named views.
- Optional heuristic link suggestions that work without a cloud AI provider.
- Experimental MCP-style local server under `mcp/noxidian-mcp`.
- Sample vault for quick testing.

## Screenshots

Screenshots and a short demo GIF should be added before the first public release. Suggested captures:

- editor + graph split view
- graph linking workflow
- command palette
- sample vault first run

## Requirements

Use `fnm` or another Node version manager instead of installing Node globally.

```powershell
fnm install 24.15.0
fnm use 24.15.0
node --version
npm --version
```

The project expects Node `>=24.15.0`.

## Development

```powershell
npm install
npm run dev:electron
```

Useful scripts:

```powershell
npm run typecheck
npm test
npm run smoke
npm run build
```

If PowerShell cannot find `npm`, initialize `fnm` in your shell profile or run it through the installed fnm Node path.

## Data And Privacy

- Vaults are plain folders on your computer.
- Notes are Markdown files.
- Metadata lives in `.noxidian/` inside the vault.
- AI is optional and currently local/heuristic by default.
- No sync, telemetry, account system, or mandatory cloud service exists in this MVP.

## MCP Prototype

`mcp/noxidian-mcp` is experimental and intended for trusted local use only. It is scoped by `NOXIDIAN_VAULT`, currently exposes local vault/search/graph capabilities, and is not an authentication boundary.

## Roadmap

See [ROADMAP.md](./ROADMAP.md) for the long-term direction: richer graph manipulation, safer file operations, optional AI providers, a real MCP layer, large-vault performance, packaging, and extensibility.

## Independence

Noxidian is an original project inspired by local-first Markdown workflows and visual knowledge tools. It is not affiliated with Obsidian, OpenAI, or any AI provider.

## License

MIT. See [LICENSE](./LICENSE).

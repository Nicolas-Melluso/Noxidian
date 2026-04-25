# Noxidian Roadmap

## Immediate Product Gaps

- Make the graph feel alive: importance sizing, neighbor highlighting, smoother focus mode, and saved camera state.
- Make knowledge manipulation faster: drag-to-link, multi-select, group creation, and context menus.
- Make AI useful before it is flashy: explain suggested links, find orphan notes, detect duplicate concepts, and propose bridge notes.
- Make MCP a first-class optional layer: expose vault/search/graph tools through a stricter MCP server and let external agents operate on the vault.
- Make the editor feel trustworthy: better Markdown rendering, command palette, hotkeys, and safe file operations.

## Applied In This Iteration

- Persist graph node positions in `.noxidian/layout.json`.
- Add focus/clear controls, AI suggestion panel, and local heuristic link suggestions.
- Add a dependency-free MCP prototype with vault, note, search, and graph tools.
- Add graph affordances for selection, inspector actions, pan, zoom, and reset.

## Next High-Impact Iterations

- Persist viewport/camera and named graph views.
- Add drag-to-link previews and multi-node selection.
- Replace heuristic suggestions with embeddings or provider-backed semantic search.
- Promote MCP prototype to a full package with validation, errors, and write tools.
- Add visual regression/smoke tests for Electron UI flows.

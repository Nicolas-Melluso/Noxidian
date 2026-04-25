# Noxidian Long Roadmap

## North Star

Noxidian should become a local-first thinking environment where Markdown is the storage layer, the graph is the primary manipulation surface, and AI/MCP are optional intelligence layers that help the user see, connect, restructure, and extend their knowledge.

The goal is to build an original editor for people who want to think through dense personal knowledge visually and with agentic assistance, while preserving plain Markdown files and local ownership.

## Phase 0: Foundation Already Landed

- Electron + React + TypeScript desktop app.
- Local vaults backed by real folders and Markdown files.
- Markdown note creation, editing, autosave, preview, wiki links, tags, headings, backlinks, and search.
- Interactive graph with drag, pan, zoom, focus, selection, link preview, persisted positions, and persisted camera.
- Local heuristic AI suggestions for missing links and isolated notes.
- Dependency-free MCP prototype exposing vault, note, search, and graph tools.

## Phase 1: Make The Graph Feel Like A Mind

- Persist named graph views: workspace, project map, daily map, concept map.
- Add manual graph groups and visual clusters with labels.
- Add multi-select, box select, group move, and group linking.
- Add drag-to-link from node handles instead of toolbar-only linking.
- Add smooth expand/collapse animations for headings and neighborhoods.
- Add semantic coloring by tag, folder, manual group, or AI cluster.
- Add node importance modes: degree, recency, edit frequency, AI centrality.
- Add minimap and zoom-to-fit.
- Add graph history: undo layout move, undo link creation, restore previous graph view.

## Phase 2: Make The Editor Trustworthy

- Replace the basic preview renderer with a full Markdown pipeline.
- Add command palette.
- Add hotkeys for open note, create note, link note, toggle preview, focus graph, and search.
- Add rename note with link rewriting.
- Add delete/move note with confirmation and backlink impact preview.
- Add frontmatter editor.
- Add backlinks and outgoing links side panels with context snippets.
- Add embedded attachments and image preview.
- Add safe file operations with path validation and recovery.
- Add startup restore for the last vault and last active note.

## Phase 3: Make AI Actually Useful

- Build a local index pipeline: parse notes, chunk sections, compute terms, track backlinks, track orphan status.
- Add semantic embeddings as an optional provider.
- Add configurable providers: local, OpenAI-compatible endpoint, and later offline models.
- Add AI actions:
  - suggest missing links
  - explain why two notes relate
  - detect duplicate concepts
  - find orphan notes
  - suggest bridge notes between clusters
  - summarize a neighborhood
  - propose refactors for messy notes
  - generate a concept map from selected notes
- Keep all AI changes reviewable: suggestions first, explicit accept/apply second.
- Store AI metadata locally and make it disposable/rebuildable.

## Phase 4: MCP And Agent Layer

- Promote `mcp/noxidian-mcp` from prototype to full MCP server.
- Add strict schemas, useful errors, and streaming responses where needed.
- Add read tools:
  - `vault.list_notes`
  - `note.read`
  - `search.notes`
  - `graph.get`
  - `graph.neighborhood`
  - `ai.suggest_links`
- Add write tools:
  - `note.create`
  - `note.update`
  - `graph.create_link`
  - `graph.save_view`
  - `vault.apply_patch`
- Add permission controls for write tools.
- Let external agents inspect and improve the vault without bypassing local-first guarantees.
- Add an in-app MCP status panel showing connected tools and last operations.

## Phase 5: Scale And Performance

- Add incremental indexing and file watching.
- Cache parsed notes and graph snapshots.
- Support large vaults with thousands of notes.
- Move expensive graph/AI work off the renderer thread.
- Add virtualized note lists and search results.
- Add graph level-of-detail rendering.
- Add performance budgets and telemetry-free local diagnostics.

## Phase 6: Customization And Extensibility

- Add theme system with CSS variables and theme files.
- Add plugin API with safe boundaries.
- Add command registration for plugins.
- Add graph renderer extension points.
- Add custom AI providers.
- Add local settings UI.
- Add import/export of layouts, views, and AI metadata.

## Phase 7: Productization

- Package Windows installer.
- Add app icon, signing path, and updater strategy.
- Add onboarding vault and guided first-run flow.
- Add backup/export flow.
- Add crash-safe writes and recovery.
- Add visual smoke tests for core workflows.
- Add release checklist and changelog.

## Phase 8: Graph-Centric Markdown Workflows

- Make graph manipulation a first-class editing experience, not a secondary visualization.
- Make AI suggestions spatial and reviewable directly on the graph.
- Make agents able to operate through MCP while respecting user approval.
- Make dense knowledge feel navigable: focus, clusters, bridges, orphans, importance, and saved mental views.
- Preserve the key promise: local Markdown files, no lock-in, no mandatory cloud.

## Current Next Tasks

- Add in-app roadmap view so product direction is visible while using the app.
- Add named graph views.
- Add context snippets to backlinks.
- Add drag-to-link handles.
- Add startup restore for last vault.

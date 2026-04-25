import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GraphFilters, GraphLayout, KnowledgeGraph, NoteDocument, NoteId, SearchResult, VaultState, WikiLinkSuggestion } from "../shared/types";
import { EditorPane } from "./components/EditorPane";
import type { BacklinkView } from "./components/EditorPane";
import { CommandPalette } from "./components/CommandPalette";
import type { CommandItem } from "./components/CommandPalette";
import { GraphView } from "./components/GraphView";
import { SearchPanel } from "./components/SearchPanel";
import { Sidebar } from "./components/Sidebar";

type SaveState = "idle" | "saving" | "saved" | "error";

export function App() {
  const [vault, setVault] = useState<VaultState | null>(null);
  const [activeNote, setActiveNote] = useState<NoteDocument | null>(null);
  const [openTabs, setOpenTabs] = useState<NoteDocument[]>([]);
  const [content, setContent] = useState("");
  const [graph, setGraph] = useState<KnowledgeGraph>({ nodes: [], edges: [] });
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [suggestions, setSuggestions] = useState<WikiLinkSuggestion[]>([]);
  const [graphLayout, setGraphLayout] = useState<GraphLayout | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [status, setStatus] = useState<string>("Ready");
  const [error, setError] = useState<string | null>(null);
  const [draftNoteTitle, setDraftNoteTitle] = useState("");
  const [isCreateNoteOpen, setIsCreateNoteOpen] = useState(false);
  const [expandedNoteIds, setExpandedNoteIds] = useState<NoteId[]>([]);
  const [filters, setFilters] = useState<GraphFilters>({ groupBy: "tag", depth: 2 });
  const [mode, setMode] = useState<"edit" | "split" | "preview">("split");
  const [rightPanel, setRightPanel] = useState<"graph" | "roadmap">("graph");
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const activeNoteRef = useRef<NoteDocument | null>(null);
  const contentRef = useRef("");
  const saveTimeoutRef = useRef<number | null>(null);

  const allTags = useMemo(() => Array.from(new Set(vault?.notes.flatMap((note) => note.tags) || [])).sort(), [vault]);
  const allFolders = useMemo(() => Array.from(new Set(vault?.notes.map((note) => note.folder).filter(Boolean) || [])).sort(), [vault]);
  const activeBacklinks = useMemo<BacklinkView[]>(() => {
    if (!activeNote || !vault) {
      return [];
    }
    return graph.edges
      .filter((edge) => edge.kind === "backlink" && edge.source === activeNote.id)
      .map((edge) => {
        const note = vault.notes.find((item) => item.id === edge.target);
        return {
          noteId: edge.target,
          title: note?.title || edge.target,
          reason: "Links to this note"
        };
      });
  }, [activeNote, graph.edges, vault]);

  const runAction = useCallback(async <T,>(label: string, action: () => Promise<T>): Promise<T | null> => {
    try {
      setStatus(label);
      setError(null);
      const result = await action();
      setStatus("Ready");
      return result;
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message);
      setStatus("Error");
      return null;
    }
  }, []);

  const flushActiveNote = useCallback(async () => {
    const note = activeNoteRef.current;
    const nextContent = contentRef.current;
    if (!note || nextContent === note.content) {
      return note;
    }
    if (saveTimeoutRef.current !== null) {
      window.clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    setSaveState("saving");
    const saved = await window.noxidian.writeNote(note.id, nextContent);
    activeNoteRef.current = saved;
    setActiveNote(saved);
    setOpenTabs((current) => current.map((tab) => tab.id === saved.id ? saved : tab));
    setSaveState("saved");
    return saved;
  }, []);

  const refreshGraph = useCallback(async (nextFilters = filters) => {
    const nextGraph = await window.noxidian.getGraph({
      ...nextFilters,
      expandedNoteIds,
      focusNoteId: nextFilters.focusNoteId
    });
    setGraph(nextGraph);
  }, [expandedNoteIds, filters]);

  const refreshVault = useCallback(async () => {
    return runAction("Refreshing vault", async () => {
      const nextVault = await window.noxidian.refreshIndex();
      setVault(nextVault);
      return nextVault;
    });
  }, [runAction]);

  const openVaultFrom = useCallback(async (loader: () => Promise<VaultState | null>) => {
    await runAction("Opening vault", async () => {
      await flushActiveNote();
      const nextVault = await loader();
      if (!nextVault) {
        return null;
      }
      setVault(nextVault);
      setGraphLayout(await window.noxidian.getGraphLayout());
      if (nextVault?.notes[0]) {
        const document = await window.noxidian.readNote(nextVault.notes[0].id);
        setActiveNote(document);
        activeNoteRef.current = document;
        setOpenTabs([document]);
        setContent(document.content);
        contentRef.current = document.content;
      } else {
        setActiveNote(null);
        activeNoteRef.current = null;
        setOpenTabs([]);
        setContent("");
        contentRef.current = "";
      }
      return nextVault;
    });
  }, [flushActiveNote, runAction]);

  const openVault = useCallback(async () => {
    setStatus("Clicked Open folder");
    await openVaultFrom(() => window.noxidian.openVault());
  }, [openVaultFrom]);

  const openSampleVault = useCallback(async () => {
    setStatus("Clicked Open sample vault");
    await openVaultFrom(() => window.noxidian.openSampleVault());
  }, [openVaultFrom]);

  const openNote = useCallback(async (noteId: NoteId) => {
    await runAction("Opening note", async () => {
      await flushActiveNote();
      const document = await window.noxidian.readNote(noteId);
      setActiveNote(document);
      activeNoteRef.current = document;
      setOpenTabs((current) => {
        const withoutDuplicate = current.filter((tab) => tab.id !== document.id);
        return [...withoutDuplicate, document];
      });
      setContent(document.content);
      contentRef.current = document.content;
      setFilters((current) => ({ ...current, focusNoteId: noteId }));
      return document;
    });
  }, [flushActiveNote, runAction]);

  const createNote = useCallback(async (title?: string) => {
    if (!title) {
      setStatus("Clicked New note");
      setDraftNoteTitle("");
      setIsCreateNoteOpen(true);
      return;
    }
    const noteTitle = title;
    if (!noteTitle.trim()) {
      return;
    }
    await runAction("Creating note", async () => {
      const document = await window.noxidian.createNote(noteTitle);
      setActiveNote(document);
      activeNoteRef.current = document;
      setOpenTabs((current) => [...current.filter((tab) => tab.id !== document.id), document]);
      setContent(document.content);
      contentRef.current = document.content;
      await refreshVault();
      await refreshGraph();
      return document;
    });
  }, [refreshGraph, refreshVault, runAction]);

  const createGraphLink = useCallback(async (source: NoteId, target: NoteId) => {
    await runAction("Creating graph link", async () => {
      const nextGraph = await window.noxidian.createGraphLink(source, target);
      setGraph(nextGraph);
      await refreshVault();
      if (activeNote?.id === source) {
        const document = await window.noxidian.readNote(source);
        setActiveNote(document);
        activeNoteRef.current = document;
        setContent(document.content);
        contentRef.current = document.content;
      }
      return nextGraph;
    });
  }, [activeNote?.id, refreshVault, runAction]);

  const runSearch = useCallback(async (query: string) => {
    const results = await runAction("Searching", () => window.noxidian.search(query));
    setSearchResults(results || []);
    setFilters((current) => ({ ...current, query }));
  }, [runAction]);

  const loadSuggestions = useCallback(async () => {
    if (!activeNote) {
      setError("Open a note before asking for suggestions.");
      return;
    }
    const nextSuggestions = await runAction("Analyzing vault", () => window.noxidian.aiSuggestLinks(activeNote.id));
    setSuggestions(nextSuggestions || []);
  }, [activeNote, runAction]);

  const acceptSuggestion = useCallback(async (suggestion: WikiLinkSuggestion) => {
    await createGraphLink(suggestion.source, suggestion.target);
    setSuggestions((current) => current.filter((item) => !(item.source === suggestion.source && item.target === suggestion.target)));
  }, [createGraphLink]);

  const saveGraphLayout = useCallback(async (layout: GraphLayout) => {
    setGraphLayout(layout);
    await window.noxidian.saveGraphLayout(layout);
  }, []);

  useEffect(() => {
    activeNoteRef.current = activeNote;
  }, [activeNote]);

  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  useEffect(() => {
    if (!window.noxidian) {
      setError("Electron preload API is not available. Restart the app with npm.cmd start.");
      return;
    }
    runAction("Restoring workspace", async () => {
      const currentVault = await window.noxidian.getVault();
      const restoredVault = currentVault || await window.noxidian.openLastVault();
      setVault(restoredVault);
      if (restoredVault?.notes[0]) {
        const document = await window.noxidian.readNote(restoredVault.notes[0].id);
        setActiveNote(document);
        activeNoteRef.current = document;
        setOpenTabs([document]);
        setContent(document.content);
        contentRef.current = document.content;
        setGraphLayout(await window.noxidian.getGraphLayout());
      }
      return restoredVault;
    });
  }, [runAction]);

  useEffect(() => {
    if (!vault) {
      setGraph({ nodes: [], edges: [] });
      return;
    }
    refreshGraph();
  }, [expandedNoteIds, filters, refreshGraph, vault]);

  useEffect(() => {
    if (!activeNote || content === activeNote.content) {
      return;
    }
    setSaveState("saving");
    const timeout = window.setTimeout(async () => {
      try {
        const saved = await window.noxidian.writeNote(activeNote.id, content);
        setActiveNote(saved);
        activeNoteRef.current = saved;
        setOpenTabs((current) => current.map((tab) => tab.id === saved.id ? saved : tab));
        await refreshVault();
        await refreshGraph();
        setSaveState("saved");
      } catch {
        setSaveState("error");
      } finally {
        saveTimeoutRef.current = null;
      }
    }, 650);
    saveTimeoutRef.current = timeout;
    return () => window.clearTimeout(timeout);
  }, [activeNote, content, refreshGraph, refreshVault]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const patchFilters = (patch: Partial<GraphFilters>) => {
    setStatus("Changed graph filter");
    setFilters((current) => ({ ...current, ...patch }));
  };

  const confirmCreateNote = async () => {
    const title = draftNoteTitle.trim();
    if (!title) {
      setError("Write a note title first.");
      return;
    }
    setIsCreateNoteOpen(false);
    await createNote(title);
  };

  const activateTab = async (noteId: NoteId) => {
    await flushActiveNote();
    await openNote(noteId);
  };

  const closeTab = async (noteId: NoteId) => {
    await flushActiveNote();
    const nextTabs = openTabs.filter((tab) => tab.id !== noteId);
    setOpenTabs(nextTabs);
    if (activeNote?.id !== noteId) {
      return;
    }
    const nextActive = nextTabs[nextTabs.length - 1] || null;
    setActiveNote(nextActive);
    activeNoteRef.current = nextActive;
    setContent(nextActive?.content || "");
    contentRef.current = nextActive?.content || "";
  };

  const commands = useMemo<CommandItem[]>(() => [
    { id: "open-vault", title: "Open vault", hint: "Choose a local folder", run: () => void openVault() },
    { id: "open-sample", title: "Open sample vault", hint: "Load the bundled demo vault", run: () => void openSampleVault() },
    { id: "new-note", title: "New note", hint: "Create a Markdown note", run: () => void createNote() },
    { id: "show-graph", title: "Show graph", hint: "Switch right panel to graph", run: () => setRightPanel("graph") },
    { id: "show-roadmap", title: "Show roadmap", hint: "Switch right panel to product roadmap", run: () => setRightPanel("roadmap") },
    { id: "ai-suggestions", title: "Suggest links", hint: "Analyze active note for missing links", run: () => void loadSuggestions() },
    { id: "clear-focus", title: "Clear graph focus", hint: "Show the full graph again", run: () => setFilters((current) => ({ ...current, focusNoteId: undefined })) }
  ], [createNote, loadSuggestions, openSampleVault, openVault]);

  if (!vault) {
    return (
      <main className="empty-shell">
        <section className="empty-panel">
          <p className="eyebrow">NOXIDIAN</p>
          <h1>Open a local vault</h1>
          <p>Markdown files stay on disk. The graph becomes your workspace.</p>
          <div className="empty-actions">
            <button className="primary-action" onClick={openVault}>Open folder</button>
            <button className="secondary-action" onClick={openSampleVault}>Open sample vault</button>
          </div>
          <StatusBar status={status} error={error} />
          <button className="palette-launcher" onClick={() => setIsPaletteOpen(true)}>Commands</button>
          <CommandPalette isOpen={isPaletteOpen} commands={commands} onClose={() => setIsPaletteOpen(false)} />
          <CreateNoteDialog
            isOpen={isCreateNoteOpen}
            title={draftNoteTitle}
            onTitleChange={setDraftNoteTitle}
            onCancel={() => setIsCreateNoteOpen(false)}
            onConfirm={confirmCreateNote}
          />
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <Sidebar
        vault={vault}
        activeNoteId={activeNote?.id}
        allTags={allTags}
        allFolders={allFolders}
        filters={filters}
        onOpenVault={openVault}
        onOpenNote={openNote}
        onCreateNote={createNote}
        onFilterChange={patchFilters}
      />
      <StatusBar status={status} error={error} />
      <button className="palette-launcher" onClick={() => setIsPaletteOpen(true)}>Commands</button>
      <CommandPalette isOpen={isPaletteOpen} commands={commands} onClose={() => setIsPaletteOpen(false)} />
      <CreateNoteDialog
        isOpen={isCreateNoteOpen}
        title={draftNoteTitle}
        onTitleChange={setDraftNoteTitle}
        onCancel={() => setIsCreateNoteOpen(false)}
        onConfirm={confirmCreateNote}
      />
      <section className="workbench">
        <SearchPanel results={searchResults} onSearch={runSearch} onOpenNote={openNote} />
        <TabBar
          tabs={openTabs}
          activeNoteId={activeNote?.id}
          onActivate={activateTab}
          onClose={closeTab}
        />
        <EditorPane
          note={activeNote}
          notes={vault.notes}
          content={content}
          mode={mode}
          saveState={saveState}
          backlinks={activeBacklinks}
          onContentChange={setContent}
          onModeChange={setMode}
          onOpenBacklink={openNote}
        />
      </section>
      <aside className="right-panel">
        <div className="right-panel-tabs">
          <button className={rightPanel === "graph" ? "selected" : ""} onClick={() => setRightPanel("graph")}>Graph</button>
          <button className={rightPanel === "roadmap" ? "selected" : ""} onClick={() => setRightPanel("roadmap")}>Roadmap</button>
        </div>
        {rightPanel === "graph" ? (
          <GraphView
            graph={graph}
            layout={graphLayout}
            activeNoteId={activeNote?.id}
            expandedNoteIds={expandedNoteIds}
            suggestions={suggestions}
            onOpenNote={openNote}
            onCreateNote={createNote}
            onCreateLink={createGraphLink}
            onSaveLayout={saveGraphLayout}
            onSuggestLinks={loadSuggestions}
            onAcceptSuggestion={acceptSuggestion}
            onFocusNote={(noteId) => setFilters((current) => ({ ...current, focusNoteId: noteId, depth: 1 }))}
            onClearFocus={() => setFilters((current) => ({ ...current, focusNoteId: undefined }))}
            onToggleExpand={(noteId) =>
              setExpandedNoteIds((current) =>
                current.includes(noteId) ? current.filter((id) => id !== noteId) : [...current, noteId]
              )
            }
          />
        ) : (
          <RoadmapPanel />
        )}
      </aside>
    </main>
  );
}

function TabBar({ tabs, activeNoteId, onActivate, onClose }: { tabs: NoteDocument[]; activeNoteId?: NoteId; onActivate(noteId: NoteId): void; onClose(noteId: NoteId): void }) {
  if (tabs.length === 0) {
    return null;
  }

  return (
    <div className="tab-bar">
      {tabs.map((tab) => (
        <button key={tab.id} className={tab.id === activeNoteId ? "tab active" : "tab"} onClick={() => onActivate(tab.id)}>
          <span>{tab.title}</span>
          <i onClick={(event) => {
            event.stopPropagation();
            onClose(tab.id);
          }}>x</i>
        </button>
      ))}
    </div>
  );
}

function RoadmapPanel() {
  const phases = [
    ["Mind Graph", "Named graph views, clusters, multi-select, drag-to-link handles, semantic coloring, minimap."],
    ["Trustworthy Editor", "Command palette, hotkeys, full Markdown rendering, rename with link rewriting, safer file operations."],
    ["Useful AI", "Embeddings, duplicate concepts, orphan notes, bridge notes, neighborhood summaries, reviewable changes."],
    ["MCP Layer", "Strict tool schemas, read/write tools, permissions, external agents that respect local-first data."],
    ["Scale", "Incremental indexing, file watching, graph LOD, worker threads, large-vault performance budgets."],
    ["Productization", "Installer, onboarding vault, crash-safe writes, backups, visual smoke tests, releases."]
  ];

  return (
    <section className="roadmap-panel">
      <p className="eyebrow">LONG ROADMAP</p>
      <h2>Better for visual thinking</h2>
      <p className="roadmap-intro">Noxidian should beat generic note apps by making dense knowledge spatial, manipulable, and agent-readable without giving up local Markdown.</p>
      <div className="roadmap-list">
        {phases.map(([title, body], index) => (
          <article key={title}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <div>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

interface CreateNoteDialogProps {
  isOpen: boolean;
  title: string;
  onTitleChange(title: string): void;
  onCancel(): void;
  onConfirm(): void;
}

function CreateNoteDialog({ isOpen, title, onTitleChange, onCancel, onConfirm }: CreateNoteDialogProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <section className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <p className="eyebrow">NEW NOTE</p>
        <h2>Create note</h2>
        <input
          autoFocus
          value={title}
          placeholder="Note title"
          onChange={(event) => onTitleChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              onConfirm();
            }
            if (event.key === "Escape") {
              onCancel();
            }
          }}
        />
        <div className="modal-actions">
          <button className="secondary-action" onClick={onCancel}>Cancel</button>
          <button className="primary-action" onClick={onConfirm}>Create</button>
        </div>
      </section>
    </div>
  );
}

function StatusBar({ status, error }: { status: string; error: string | null }) {
  return (
    <div className={error ? "status-bar error" : "status-bar"}>
      {error || status}
    </div>
  );
}

import type { GraphFilters, NoteId, VaultState } from "../../shared/types";

interface SidebarProps {
  vault: VaultState;
  activeNoteId?: NoteId;
  allTags: string[];
  allFolders: string[];
  filters: GraphFilters;
  onOpenVault(): void;
  onOpenNote(noteId: NoteId): void;
  onCreateNote(): void;
  onFilterChange(filters: Partial<GraphFilters>): void;
}

export function Sidebar(props: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-row">
        <div>
          <p className="eyebrow">NOXIDIAN</p>
          <h1>{props.vault.config.name}</h1>
        </div>
        <button className="icon-button" title="Open vault" onClick={props.onOpenVault}>O</button>
      </div>

      <button className="primary-action full" onClick={() => props.onCreateNote()}>New note</button>

      <div className="control-stack">
        <label>
          Tag
          <select value={props.filters.tag || ""} onChange={(event) => props.onFilterChange({ tag: event.target.value || undefined })}>
            <option value="">All tags</option>
            {props.allTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
          </select>
        </label>
        <label>
          Folder
          <select value={props.filters.folder || ""} onChange={(event) => props.onFilterChange({ folder: event.target.value || undefined })}>
            <option value="">All folders</option>
            {props.allFolders.map((folder) => <option key={folder} value={folder}>{folder}</option>)}
          </select>
        </label>
        <label>
          Depth
          <input
            type="range"
            min="0"
            max="4"
            value={props.filters.depth ?? 2}
            onChange={(event) => props.onFilterChange({ depth: Number(event.target.value) })}
          />
        </label>
        <label>
          Group
          <select value={props.filters.groupBy || "none"} onChange={(event) => props.onFilterChange({ groupBy: event.target.value as GraphFilters["groupBy"] })}>
            <option value="tag">Tag</option>
            <option value="folder">Folder</option>
            <option value="manual">Manual</option>
            <option value="none">None</option>
          </select>
        </label>
      </div>

      <nav className="note-list">
        {props.vault.notes.map((note) => (
          <button
            key={note.id}
            className={note.id === props.activeNoteId ? "note-link active" : "note-link"}
            onClick={() => props.onOpenNote(note.id)}
          >
            <span>{note.title}</span>
            <small>{note.folder || "root"}</small>
          </button>
        ))}
      </nav>
    </aside>
  );
}

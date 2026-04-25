import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { GraphFilters, NoteId, NoteSummary, VaultState } from "../../shared/types";

interface FolderTreeNode {
  name: string;
  path: string;
  folders: FolderTreeNode[];
  notes: NoteSummary[];
}

function createFolderNode(name: string, path: string): FolderTreeNode {
  return {
    name,
    path,
    folders: [],
    notes: [],
  };
}

function getOrCreateFolder(parent: FolderTreeNode, name: string): FolderTreeNode {
  const path = parent.path ? `${parent.path}/${name}` : name;
  let folder = parent.folders.find((child) => child.name === name);

  if (!folder) {
    folder = createFolderNode(name, path);
    parent.folders.push(folder);
  }

  return folder;
}

function buildFolderTree(notes: NoteSummary[]): FolderTreeNode {
  const root = createFolderNode("root", "");

  for (const note of notes) {
    const folders = note.folder.split("/").filter(Boolean);
    const parent = folders.reduce((node, folderName) => getOrCreateFolder(node, folderName), root);
    parent.notes.push(note);
  }

  sortFolderTree(root);
  return root;
}

function sortFolderTree(folder: FolderTreeNode) {
  folder.folders.sort((left, right) => left.name.localeCompare(right.name));
  folder.notes.sort((left, right) => left.title.localeCompare(right.title));

  for (const child of folder.folders) {
    sortFolderTree(child);
  }
}

interface FolderBranchProps {
  folder: FolderTreeNode;
  activeNoteId?: NoteId;
  depth: number;
  collapsedFolders: Set<string>;
  onToggleFolder(path: string): void;
  onOpenNote(noteId: NoteId): void;
}

function FolderBranch(props: FolderBranchProps) {
  const noteCount = props.folder.notes.length;
  const childNoteCount = props.folder.folders.reduce((count, folder) => count + countFolderNotes(folder), noteCount);
  const isRoot = props.folder.path === "";
  const isCollapsed = !isRoot && props.collapsedFolders.has(props.folder.path);

  return (
    <div className="folder-branch">
      {!isRoot && (
        <button
          className="folder-row"
          style={{ "--depth": props.depth } as CSSProperties}
          aria-expanded={!isCollapsed}
          onClick={() => props.onToggleFolder(props.folder.path)}
        >
          <span className="folder-caret">{isCollapsed ? ">" : "v"}</span>
          <span className="folder-name">{props.folder.name}</span>
          <span className="folder-count">{childNoteCount}</span>
        </button>
      )}

      {!isCollapsed && props.folder.notes.map((note) => (
        <button
          key={note.id}
          className={note.id === props.activeNoteId ? "note-link active" : "note-link"}
          style={{ "--depth": props.depth + (isRoot ? 0 : 1) } as CSSProperties}
          onClick={() => props.onOpenNote(note.id)}
        >
          <span>{note.title}</span>
          <small>{note.relativePath}</small>
        </button>
      ))}

      {!isCollapsed && props.folder.folders.map((folder) => (
        <FolderBranch
          key={folder.path}
          folder={folder}
          activeNoteId={props.activeNoteId}
          depth={props.depth + (isRoot ? 0 : 1)}
          collapsedFolders={props.collapsedFolders}
          onToggleFolder={props.onToggleFolder}
          onOpenNote={props.onOpenNote}
        />
      ))}
    </div>
  );
}

function FileTree({ notes, activeNoteId, onOpenNote }: { notes: NoteSummary[]; activeNoteId?: NoteId; onOpenNote(noteId: NoteId): void }) {
  const folderTree = useMemo(() => buildFolderTree(notes), [notes]);
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(() => new Set());

  const toggleFolder = (folderPath: string) => {
    setCollapsedFolders((current) => {
      const next = new Set(current);
      if (next.has(folderPath)) {
        next.delete(folderPath);
      } else {
        next.add(folderPath);
      }
      return next;
    });
  };

  return (
    <FolderBranch
      folder={folderTree}
      activeNoteId={activeNoteId}
      depth={0}
      collapsedFolders={collapsedFolders}
      onToggleFolder={toggleFolder}
      onOpenNote={onOpenNote}
    />
  );
}

function countFolderNotes(folder: FolderTreeNode): number {
  return folder.notes.length + folder.folders.reduce((count, child) => count + countFolderNotes(child), 0);
}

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

      <nav className="file-explorer" aria-label="File explorer">
        <div className="pane-heading">
          <span>Files</span>
          <small>{props.vault.notes.length}</small>
        </div>
        {props.vault.notes.length > 0 ? (
          <FileTree
            notes={props.vault.notes}
            activeNoteId={props.activeNoteId}
            onOpenNote={props.onOpenNote}
          />
        ) : (
          <p className="empty-note-list">No notes yet</p>
        )}
      </nav>
    </aside>
  );
}

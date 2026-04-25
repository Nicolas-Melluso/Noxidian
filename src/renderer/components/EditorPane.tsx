import type { NoteDocument, NoteId } from "../../shared/types";

export interface BacklinkView {
  noteId: NoteId;
  title: string;
  reason: string;
}

interface EditorPaneProps {
  note: NoteDocument | null;
  content: string;
  mode: "edit" | "split" | "preview";
  saveState: "idle" | "saving" | "saved" | "error";
  backlinks: BacklinkView[];
  onContentChange(content: string): void;
  onModeChange(mode: "edit" | "split" | "preview"): void;
  onOpenBacklink(noteId: NoteId): void;
}

export function EditorPane({ note, content, mode, saveState, backlinks, onContentChange, onModeChange, onOpenBacklink }: EditorPaneProps) {
  if (!note) {
    return <section className="editor-empty">Select or create a note</section>;
  }

  return (
    <section className="editor-pane">
      <header className="editor-header">
        <div>
          <h2>{note.title}</h2>
          <p>{note.relativePath}</p>
        </div>
        <div className="header-actions">
          <span className={`save-state ${saveState}`}>{saveState}</span>
          <div className="segmented">
            <button className={mode === "edit" ? "selected" : ""} onClick={() => onModeChange("edit")}>Edit</button>
            <button className={mode === "split" ? "selected" : ""} onClick={() => onModeChange("split")}>Split</button>
            <button className={mode === "preview" ? "selected" : ""} onClick={() => onModeChange("preview")}>Preview</button>
          </div>
        </div>
      </header>
      <div className={`editor-body mode-${mode}`}>
        {mode !== "preview" && (
          <textarea
            spellCheck={false}
            value={content}
            onChange={(event) => onContentChange(event.target.value)}
          />
        )}
        {mode !== "edit" && (
          <article className="markdown-preview" dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
        )}
      </div>
      <aside className="backlinks-panel">
        <div>
          <p className="eyebrow">BACKLINKS</p>
          <strong>{backlinks.length}</strong>
        </div>
        {backlinks.length === 0 ? (
          <span>No notes point here yet.</span>
        ) : (
          backlinks.map((backlink) => (
            <button key={backlink.noteId} onClick={() => onOpenBacklink(backlink.noteId)}>
              <strong>{backlink.title}</strong>
              <span>{backlink.reason}</span>
            </button>
          ))
        )}
      </aside>
    </section>
  );
}

function renderMarkdown(content: string): string {
  return content
    .split(/\r?\n/)
    .map((line) => {
      const escaped = escapeHtml(line);
      if (/^#{1,6}\s/.test(line)) {
        const level = line.match(/^#+/)?.[0].length || 1;
        const text = escaped.replace(/^#{1,6}\s/, "");
        return `<h${level}>${renderInline(text)}</h${level}>`;
      }
      if (/^-\s+/.test(line)) {
        return `<p class="bullet">${renderInline(escaped.replace(/^-\s+/, ""))}</p>`;
      }
      if (!line.trim()) {
        return "<br />";
      }
      return `<p>${renderInline(escaped)}</p>`;
    })
    .join("");
}

function renderInline(value: string): string {
  return value
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, target: string, alias?: string) => `<span class="wiki-link">${alias || target}</span>`)
    .replace(/(^|\s)#([A-Za-z0-9_/-]+)/g, "$1<span class=\"tag-chip\">#$2</span>");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

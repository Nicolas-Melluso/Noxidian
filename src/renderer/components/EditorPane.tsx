import { useMemo, useRef, useState } from "react";
import type { NoteDocument, NoteId, NoteSummary } from "../../shared/types";
import { findWikiLinkCompletionBounds, formatWikiLink, rankWikiLinkSuggestions, renderMarkdown } from "./editorModel";

export interface BacklinkView {
  noteId: NoteId;
  title: string;
  reason: string;
}

interface EditorPaneProps {
  note: NoteDocument | null;
  notes: NoteSummary[];
  content: string;
  mode: "edit" | "split" | "preview";
  saveState: "idle" | "saving" | "saved" | "error";
  backlinks: BacklinkView[];
  onContentChange(content: string): void;
  onModeChange(mode: "edit" | "split" | "preview"): void;
  onOpenBacklink(noteId: NoteId): void;
}

interface WikiLinkCompletion {
  query: string;
  start: number;
  end: number;
  top: number;
  left: number;
}

export function EditorPane({ note, notes, content, mode, saveState, backlinks, onContentChange, onModeChange, onOpenBacklink }: EditorPaneProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [completion, setCompletion] = useState<WikiLinkCompletion | null>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState(0);

  const wikiLinkSuggestions = useMemo(() => {
    if (!completion) {
      return [];
    }
    return rankWikiLinkSuggestions(notes, completion.query);
  }, [completion, notes]);

  if (!note) {
    return <section className="editor-empty">Select or create a note</section>;
  }

  const refreshCompletion = (value: string, cursor: number) => {
    const nextCompletion = findWikiLinkCompletion(value, cursor, textareaRef.current);
    setCompletion(nextCompletion);
    setSelectedSuggestion(0);
  };

  const insertWikiLink = (targetNote: NoteSummary) => {
    if (!completion) {
      return;
    }

    const link = formatWikiLink(targetNote);
    const nextContent = `${content.slice(0, completion.start)}${link}${content.slice(completion.end)}`;
    const nextCursor = completion.start + link.length;
    onContentChange(nextContent);
    setCompletion(null);

    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  };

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
          <div className="editor-input-wrap">
            <textarea
              ref={textareaRef}
              spellCheck={false}
              value={content}
              onChange={(event) => {
                onContentChange(event.target.value);
                refreshCompletion(event.target.value, event.target.selectionStart);
              }}
              onClick={(event) => refreshCompletion(content, event.currentTarget.selectionStart)}
              onKeyUp={(event) => {
                if (!["ArrowDown", "ArrowUp", "Enter", "Escape", "Tab"].includes(event.key)) {
                  refreshCompletion(content, event.currentTarget.selectionStart);
                }
              }}
              onKeyDown={(event) => {
                if (!completion || wikiLinkSuggestions.length === 0) {
                  return;
                }

                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setSelectedSuggestion((current) => (current + 1) % wikiLinkSuggestions.length);
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setSelectedSuggestion((current) => (current - 1 + wikiLinkSuggestions.length) % wikiLinkSuggestions.length);
                }
                if (event.key === "Enter" || event.key === "Tab") {
                  event.preventDefault();
                  insertWikiLink(wikiLinkSuggestions[selectedSuggestion] || wikiLinkSuggestions[0]);
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  setCompletion(null);
                }
              }}
              onScroll={() => {
                const cursor = textareaRef.current?.selectionStart ?? 0;
                refreshCompletion(content, cursor);
              }}
            />
            {completion && wikiLinkSuggestions.length > 0 && (
              <div className="wiki-autocomplete" style={{ top: completion.top, left: completion.left }}>
                {wikiLinkSuggestions.map((suggestion, index) => (
                  <button
                    key={suggestion.id}
                    className={index === selectedSuggestion ? "selected" : ""}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      insertWikiLink(suggestion);
                    }}
                  >
                    <strong>{suggestion.title}</strong>
                    <span>{suggestion.id === suggestion.title ? suggestion.relativePath : `${suggestion.id} | ${suggestion.relativePath}`}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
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

function findWikiLinkCompletion(content: string, cursor: number, textarea: HTMLTextAreaElement | null): WikiLinkCompletion | null {
  const bounds = findWikiLinkCompletionBounds(content, cursor);
  if (!bounds) {
    return null;
  }

  return {
    ...bounds,
    ...estimateCompletionPosition(content.slice(0, cursor), bounds.start, textarea)
  };
}

function estimateCompletionPosition(beforeCursor: string, triggerStart: number, textarea: HTMLTextAreaElement | null): { top: number; left: number } {
  if (!textarea) {
    return { top: 48, left: 24 };
  }

  const textBeforeTrigger = beforeCursor.slice(0, triggerStart);
  const lines = textBeforeTrigger.split(/\r?\n/);
  const line = lines.length - 1;
  const column = lines[lines.length - 1]?.length || 0;
  const styles = window.getComputedStyle(textarea);
  const fontSize = Number.parseFloat(styles.fontSize) || 14;
  const lineHeight = Number.parseFloat(styles.lineHeight) || fontSize * 1.65;
  const charWidth = fontSize * 0.62;
  const top = Math.max(12, Math.min(textarea.clientHeight - 180, 24 + line * lineHeight - textarea.scrollTop + lineHeight + 4));
  const left = Math.max(12, Math.min(textarea.clientWidth - 280, 24 + column * charWidth - textarea.scrollLeft));

  return { top, left };
}

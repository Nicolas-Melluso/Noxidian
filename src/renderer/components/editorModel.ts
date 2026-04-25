import type { NoteSummary } from "../../shared/types";

export interface WikiLinkCompletion {
  query: string;
  start: number;
  end: number;
}

export function findWikiLinkCompletionBounds(content: string, cursor: number): WikiLinkCompletion | null {
  const beforeCursor = content.slice(0, cursor);
  const start = beforeCursor.lastIndexOf("[[");
  if (start === -1) {
    return null;
  }

  const query = beforeCursor.slice(start + 2);
  if (query.includes("]]") || query.includes("\n") || query.includes("\r") || query.includes("|")) {
    return null;
  }

  return { query, start, end: cursor };
}

export function rankWikiLinkSuggestions(notes: NoteSummary[], query: string): NoteSummary[] {
  const normalizedQuery = query.trim().toLowerCase();
  return notes
    .map((item) => {
      const title = item.title.toLowerCase();
      const id = item.id.toLowerCase();
      const notePath = item.relativePath.toLowerCase();
      const startsWithQuery = title.startsWith(normalizedQuery) || id.startsWith(normalizedQuery);
      const includesQuery = title.includes(normalizedQuery) || id.includes(normalizedQuery) || notePath.includes(normalizedQuery);
      return { note: item, startsWithQuery, includesQuery };
    })
    .filter((item) => !normalizedQuery || item.includesQuery)
    .sort((a, b) => {
      if (a.startsWithQuery !== b.startsWithQuery) {
        return a.startsWithQuery ? -1 : 1;
      }
      return a.note.title.localeCompare(b.note.title);
    })
    .slice(0, 8)
    .map((item) => item.note);
}

export function formatWikiLink(note: NoteSummary): string {
  return note.id === note.title ? `[[${note.title}]]` : `[[${note.id}|${note.title}]]`;
}

export function renderMarkdown(content: string): string {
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

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderInline(value: string): string {
  return value
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, target: string, alias?: string) => `<span class="wiki-link">${alias || target}</span>`)
    .replace(/(^|\s)#([A-Za-z0-9_/-]+)/g, "$1<span class=\"tag-chip\">#$2</span>");
}

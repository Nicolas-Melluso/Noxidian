import type { NoteDocument, SearchResult } from "../../shared/types.js";

export class SearchService {
  query(documents: NoteDocument[], query: string): SearchResult[] {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return [];
    }

    return documents
      .map((document) => {
        const titleIndex = document.title.toLowerCase().indexOf(normalized);
        const pathIndex = document.relativePath.toLowerCase().indexOf(normalized);
        const contentIndex = document.content.toLowerCase().indexOf(normalized);
        const found = titleIndex >= 0 || pathIndex >= 0 || contentIndex >= 0;
        if (!found) {
          return null;
        }

        const score = (titleIndex >= 0 ? 50 : 0) + (pathIndex >= 0 ? 20 : 0) + (contentIndex >= 0 ? 10 : 0);
        return {
          noteId: document.id,
          title: document.title,
          relativePath: document.relativePath,
          match: contentIndex >= 0 ? excerpt(document.content, contentIndex, normalized.length) : document.relativePath,
          score
        };
      })
      .filter((result): result is SearchResult => result !== null)
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  }
}

function excerpt(content: string, index: number, length: number): string {
  const start = Math.max(0, index - 48);
  const end = Math.min(content.length, index + length + 96);
  return content.slice(start, end).replace(/\s+/g, " ").trim();
}

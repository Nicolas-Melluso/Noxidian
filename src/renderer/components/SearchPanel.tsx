import { useState } from "react";
import type { NoteId, SearchResult } from "../../shared/types";

interface SearchPanelProps {
  results: SearchResult[];
  onSearch(query: string): void;
  onOpenNote(noteId: NoteId): void;
}

export function SearchPanel({ results, onSearch, onOpenNote }: SearchPanelProps) {
  const [query, setQuery] = useState("");

  return (
    <section className="search-panel">
      <input
        value={query}
        placeholder="Search notes"
        onChange={(event) => {
          setQuery(event.target.value);
          onSearch(event.target.value);
        }}
      />
      {results.length > 0 && (
        <div className="search-results">
          {results.slice(0, 8).map((result) => (
            <button key={result.noteId} onClick={() => onOpenNote(result.noteId)}>
              <strong>{result.title}</strong>
              <span>{result.match}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

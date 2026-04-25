import type { AICluster, AIProvider, NoteDocument, NoteId, WikiLinkSuggestion } from "../../shared/types.js";
import { normalizeNoteId } from "./IndexService.js";

const STOP_WORDS = new Set([
  "the",
  "and",
  "para",
  "con",
  "una",
  "los",
  "las",
  "que",
  "this",
  "that",
  "from",
  "nota",
  "note"
]);

export class HeuristicAIProvider implements AIProvider {
  isEnabled(): boolean {
    return true;
  }

  async suggestLinks(noteId: NoteId, notes: NoteDocument[]): Promise<WikiLinkSuggestion[]> {
    const source = notes.find((note) => note.id === normalizeNoteId(noteId));
    if (!source) {
      return [];
    }

    const existingTargets = new Set(source.links.map((link) => normalizeNoteId(link.target)));
    const inboundCount = notes.filter((note) => note.links.some((link) => normalizeNoteId(link.target) === source.id)).length;
    const sourceTerms = termsFor(source);

    return notes
      .filter((target) => target.id !== source.id && !existingTargets.has(target.id))
      .map((target) => {
        const sharedTags = source.tags.filter((tag) => target.tags.includes(tag));
        const targetTerms = termsFor(target);
        const sharedTerms = Array.from(sourceTerms).filter((term) => targetTerms.has(term));
        const titleMention = source.content.toLowerCase().includes(target.title.toLowerCase()) ? 3 : 0;
        const orphanBoost = existingTargets.size === 0 && inboundCount === 0 ? 2 : 0;
        const score = sharedTags.length * 4 + Math.min(sharedTerms.length, 8) + titleMention + orphanBoost;
        return {
          target,
          score,
          isSourceOrphan: orphanBoost > 0,
          sharedTags,
          sharedTerms: sharedTerms.slice(0, 5)
        };
      })
      .filter((candidate) => candidate.score >= 3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((candidate) => ({
        source: source.id,
        target: candidate.target.id,
        reason: reasonFor(candidate.sharedTags, candidate.sharedTerms, candidate.isSourceOrphan)
      }));
  }

  async clusterNotes(notes: NoteDocument[]): Promise<AICluster[]> {
    const clusters = new Map<string, NoteId[]>();
    for (const note of notes) {
      const label = note.tags[0] || note.folder || "uncategorized";
      clusters.set(label, [...(clusters.get(label) || []), note.id]);
    }
    return Array.from(clusters.entries())
      .filter(([, noteIds]) => noteIds.length > 1)
      .map(([label, noteIds]) => ({ label, noteIds }));
  }
}

function reasonFor(sharedTags: string[], sharedTerms: string[], isSourceOrphan: boolean): string {
  const prefix = isSourceOrphan ? "This note is isolated. " : "";
  if (sharedTags.length > 0 && sharedTerms.length > 0) {
    return `${prefix}Shared tags ${sharedTags.join(", ")} and concepts ${sharedTerms.join(", ")}`;
  }
  if (sharedTags.length > 0) {
    return `${prefix}Shared tags ${sharedTags.join(", ")}`;
  }
  return `${prefix}Shared concepts ${sharedTerms.join(", ")}`;
}

function termsFor(note: NoteDocument): Set<string> {
  const text = `${note.title} ${note.headings.map((heading) => heading.text).join(" ")} ${note.content}`.toLowerCase();
  const terms = new Set<string>();
  for (const match of text.matchAll(/[\p{L}0-9]{4,}/gu)) {
    const term = match[0].toLowerCase();
    if (!STOP_WORDS.has(term)) {
      terms.add(term);
    }
  }
  return terms;
}

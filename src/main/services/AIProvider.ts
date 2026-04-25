import type { AICluster, AIProvider, NoteId, WikiLinkSuggestion } from "../../shared/types.js";

export class DisabledAIProvider implements AIProvider {
  isEnabled(): boolean {
    return false;
  }

  async suggestLinks(_noteId: NoteId): Promise<WikiLinkSuggestion[]> {
    return [];
  }

  async clusterNotes(): Promise<AICluster[]> {
    return [];
  }
}

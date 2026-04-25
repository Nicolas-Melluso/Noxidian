import type { GraphEdge, GraphFilters, GraphNode, KnowledgeGraph, ManualRelation, NoteDocument, NoteId } from "../../shared/types.js";
import { normalizeNoteId } from "./IndexService.js";

export class GraphService {
  buildGraph(documents: NoteDocument[], manualRelations: ManualRelation[], filters: GraphFilters = {}): KnowledgeGraph {
    const expanded = new Set(filters.expandedNoteIds || []);
    const allNoteIds = new Set(documents.map((document) => document.id));
    const visibleDocuments = this.filterDocuments(documents, filters);
    const visibleIds = this.applyDepthFilter(visibleDocuments, documents, filters);
    const scopedDocuments = visibleDocuments.filter((document) => visibleIds.has(document.id));
    const scopedIds = new Set(scopedDocuments.map((document) => document.id));
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];

    for (const document of scopedDocuments) {
      nodes.push({
        id: document.id,
        noteId: document.id,
        label: document.title,
        kind: "note",
        tags: document.tags,
        folder: document.folder,
        group: this.resolveGroup(document, filters.groupBy, manualRelations)
      });

      if (expanded.has(document.id)) {
        for (const heading of document.headings) {
          nodes.push({
            id: heading.id,
            noteId: document.id,
            label: heading.text,
            kind: "heading",
            level: heading.level,
            tags: document.tags,
            folder: document.folder,
            group: this.resolveGroup(document, filters.groupBy, manualRelations)
          });
          edges.push({
            id: `${document.id}->${heading.id}:contains`,
            source: document.id,
            target: heading.id,
            kind: "contains"
          });
        }
      }
    }

    for (const document of scopedDocuments) {
      for (const link of document.links) {
        const target = normalizeNoteId(link.target);
        if (allNoteIds.has(target) && scopedIds.has(target)) {
          edges.push({
            id: `${document.id}->${target}:link`,
            source: document.id,
            target,
            kind: "link",
            label: link.alias
          });
          edges.push({
            id: `${target}->${document.id}:backlink`,
            source: target,
            target: document.id,
            kind: "backlink",
            label: "backlink"
          });
        }
      }
    }

    for (const relation of manualRelations) {
      if (scopedIds.has(relation.source) && scopedIds.has(relation.target)) {
        edges.push({
          id: `${relation.source}->${relation.target}:manual`,
          source: relation.source,
          target: relation.target,
          kind: "manual",
          label: relation.label
        });
      }
    }

    this.addTagEdges(scopedDocuments, edges);

    return {
      nodes,
      edges: dedupeEdges(edges)
    };
  }

  private filterDocuments(documents: NoteDocument[], filters: GraphFilters): NoteDocument[] {
    const query = filters.query?.trim().toLowerCase();
    return documents.filter((document) => {
      if (filters.tag && !document.tags.includes(filters.tag)) {
        return false;
      }
      if (filters.folder && document.folder !== filters.folder) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        document.title.toLowerCase().includes(query) ||
        document.relativePath.toLowerCase().includes(query) ||
        document.content.toLowerCase().includes(query)
      );
    });
  }

  private applyDepthFilter(visibleDocuments: NoteDocument[], allDocuments: NoteDocument[], filters: GraphFilters): Set<NoteId> {
    const visibleIds = new Set(visibleDocuments.map((document) => document.id));
    if (!filters.focusNoteId || filters.depth === undefined || filters.depth < 0) {
      return visibleIds;
    }

    const focus = normalizeNoteId(filters.focusNoteId);
    const adjacency = new Map<NoteId, Set<NoteId>>();
    for (const document of allDocuments) {
      if (!adjacency.has(document.id)) {
        adjacency.set(document.id, new Set());
      }
      for (const link of document.links) {
        const target = normalizeNoteId(link.target);
        if (!adjacency.has(target)) {
          adjacency.set(target, new Set());
        }
        adjacency.get(document.id)?.add(target);
        adjacency.get(target)?.add(document.id);
      }
    }

    const depth = filters.depth;
    const queue: Array<{ id: NoteId; distance: number }> = [{ id: focus, distance: 0 }];
    const reached = new Set<NoteId>();
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item || reached.has(item.id) || item.distance > depth) {
        continue;
      }
      reached.add(item.id);
      for (const next of adjacency.get(item.id) || []) {
        queue.push({ id: next, distance: item.distance + 1 });
      }
    }

    return new Set(Array.from(visibleIds).filter((id) => reached.has(id)));
  }

  private addTagEdges(documents: NoteDocument[], edges: GraphEdge[]): void {
    for (let i = 0; i < documents.length; i += 1) {
      for (let j = i + 1; j < documents.length; j += 1) {
        const sharedTags = documents[i].tags.filter((tag) => documents[j].tags.includes(tag));
        if (sharedTags.length > 0) {
          edges.push({
            id: `${documents[i].id}->${documents[j].id}:tag:${sharedTags.join(",")}`,
            source: documents[i].id,
            target: documents[j].id,
            kind: "tag",
            label: sharedTags.slice(0, 2).join(", ")
          });
        }
      }
    }
  }

  private resolveGroup(document: NoteDocument, groupBy: GraphFilters["groupBy"], manualRelations: ManualRelation[]): string {
    if (groupBy === "tag") {
      return document.tags[0] || "untagged";
    }
    if (groupBy === "folder") {
      return document.folder || "root";
    }
    if (groupBy === "manual") {
      return manualRelations.some((relation) => relation.source === document.id || relation.target === document.id) ? "manual" : "unlinked";
    }
    return "all";
  }
}

function dedupeEdges(edges: GraphEdge[]): GraphEdge[] {
  const seen = new Set<string>();
  return edges.filter((edge) => {
    if (seen.has(edge.id)) {
      return false;
    }
    seen.add(edge.id);
    return true;
  });
}

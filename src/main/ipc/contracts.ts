import type { GraphFilters, GraphLayout, NoteId } from "../../shared/types.js";

export const IPC_CHANNELS = {
  vaultOpen: "vault.open",
  vaultOpenSample: "vault.openSample",
  vaultOpenLast: "vault.openLast",
  vaultGet: "vault.get",
  appStateGet: "appState.get",
  indexRefresh: "index.refresh",
  noteRead: "note.read",
  noteWrite: "note.write",
  noteCreate: "note.create",
  graphGet: "graph.get",
  graphLinkCreate: "graph.link.create",
  graphLayoutGet: "graph.layout.get",
  graphLayoutSave: "graph.layout.save",
  searchQuery: "search.query",
  aiSuggestLinks: "ai.suggestLinks"
} as const;

const MAX_TEXT_LENGTH = 2_000_000;
const MAX_NOTE_ID_LENGTH = 260;
const MAX_QUERY_LENGTH = 500;

export function requireNoteId(value: unknown, label = "noteId"): NoteId {
  if (typeof value !== "string" || !value.trim() || value.length > MAX_NOTE_ID_LENGTH || value.includes("\0")) {
    throw new Error(`Invalid ${label}.`);
  }
  return value;
}

export function requireText(value: unknown, label: string, maxLength = MAX_TEXT_LENGTH): string {
  if (typeof value !== "string" || value.length > maxLength || value.includes("\0")) {
    throw new Error(`Invalid ${label}.`);
  }
  return value;
}

export function optionalText(value: unknown, label: string, maxLength = MAX_TEXT_LENGTH): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  return requireText(value, label, maxLength);
}

export function parseSearchQuery(value: unknown): string {
  return requireText(value, "search query", MAX_QUERY_LENGTH).trim();
}

export function parseGraphFilters(value: unknown): GraphFilters | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new Error("Invalid graph filters.");
  }

  const filters: GraphFilters = {};
  if (value.query !== undefined) {
    filters.query = requireText(value.query, "graph query", MAX_QUERY_LENGTH);
  }
  if (value.tag !== undefined) {
    filters.tag = requireText(value.tag, "graph tag", 120);
  }
  if (value.folder !== undefined) {
    filters.folder = requireText(value.folder, "graph folder", 260);
  }
  if (value.focusNoteId !== undefined) {
    filters.focusNoteId = requireNoteId(value.focusNoteId, "focus note id");
  }
  if (value.depth !== undefined) {
    if (typeof value.depth !== "number" || !Number.isInteger(value.depth) || value.depth < 0 || value.depth > 8) {
      throw new Error("Invalid graph depth.");
    }
    filters.depth = value.depth;
  }
  if (value.expandedNoteIds !== undefined) {
    if (!Array.isArray(value.expandedNoteIds) || value.expandedNoteIds.length > 500) {
      throw new Error("Invalid expanded note ids.");
    }
    filters.expandedNoteIds = value.expandedNoteIds.map((id) => requireNoteId(id, "expanded note id"));
  }
  if (value.groupBy !== undefined) {
    if (!["none", "tag", "folder", "manual"].includes(String(value.groupBy))) {
      throw new Error("Invalid graph grouping.");
    }
    filters.groupBy = value.groupBy as GraphFilters["groupBy"];
  }
  return filters;
}

export function parseGraphLayout(value: unknown): GraphLayout {
  if (!isRecord(value) || !isRecord(value.positions)) {
    throw new Error("Invalid graph layout.");
  }

  const positions: GraphLayout["positions"] = {};
  for (const [id, point] of Object.entries(value.positions)) {
    if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) {
      throw new Error("Invalid graph position.");
    }
    positions[requireNoteId(id, "graph node id")] = { x: point.x, y: point.y };
  }

  const layout: GraphLayout = {
    positions,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString()
  };
  if (value.viewport !== undefined) {
    if (!isRecord(value.viewport) || !isFiniteNumber(value.viewport.x) || !isFiniteNumber(value.viewport.y) || !isFiniteNumber(value.viewport.scale)) {
      throw new Error("Invalid graph viewport.");
    }
    layout.viewport = {
      x: value.viewport.x,
      y: value.viewport.y,
      scale: Math.min(4, Math.max(0.1, value.viewport.scale))
    };
  }
  if (value.views !== undefined) {
    if (!Array.isArray(value.views) || value.views.length > 100) {
      throw new Error("Invalid graph views.");
    }
    layout.views = value.views.map((view) => parseGraphView(view));
  }
  return layout;
}

function parseGraphView(value: unknown): NonNullable<GraphLayout["views"]>[number] {
  if (!isRecord(value)) {
    throw new Error("Invalid graph view.");
  }
  return {
    id: requireText(value.id, "graph view id", 160),
    name: requireText(value.name, "graph view name", 120).trim(),
    positions: parseGraphLayout({ positions: value.positions }).positions,
    viewport: value.viewport === undefined ? undefined : parseGraphLayout({ positions: {}, viewport: value.viewport }).viewport,
    createdAt: typeof value.createdAt === "string" ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString()
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

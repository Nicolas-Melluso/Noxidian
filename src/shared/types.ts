export type NoteId = string;

export interface VaultConfig {
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultState {
  rootPath: string;
  config: VaultConfig;
  notes: NoteSummary[];
}

export interface AppState {
  lastVaultPath?: string;
}

export interface NoteSummary {
  id: NoteId;
  title: string;
  relativePath: string;
  folder: string;
  tags: string[];
  headings: Heading[];
  updatedAt: string;
}

export interface NoteDocument extends NoteSummary {
  content: string;
  frontmatter: Record<string, string>;
  links: WikiLink[];
}

export interface Heading {
  id: string;
  noteId: NoteId;
  level: number;
  text: string;
  line: number;
}

export interface WikiLink {
  target: string;
  alias?: string;
  raw: string;
}

export interface ManualRelation {
  source: NoteId;
  target: NoteId;
  label?: string;
  createdAt: string;
}

export type GraphNodeKind = "note" | "heading";
export type GraphEdgeKind = "link" | "backlink" | "tag" | "manual" | "contains";

export interface GraphNode {
  id: string;
  noteId: NoteId;
  label: string;
  kind: GraphNodeKind;
  tags: string[];
  folder: string;
  level?: number;
  group?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  kind: GraphEdgeKind;
  label?: string;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GraphLayout {
  positions: Record<string, { x: number; y: number }>;
  viewport?: { x: number; y: number; scale: number };
  views?: GraphViewSnapshot[];
  updatedAt: string;
}

export interface GraphViewSnapshot {
  id: string;
  name: string;
  positions: Record<string, { x: number; y: number }>;
  viewport?: { x: number; y: number; scale: number };
  createdAt: string;
  updatedAt: string;
}

export interface GraphFilters {
  query?: string;
  tag?: string;
  folder?: string;
  depth?: number;
  focusNoteId?: NoteId;
  expandedNoteIds?: NoteId[];
  groupBy?: "none" | "tag" | "folder" | "manual";
}

export interface SearchResult {
  noteId: NoteId;
  title: string;
  relativePath: string;
  match: string;
  score: number;
}

export interface AIProvider {
  isEnabled(): boolean;
  suggestLinks(noteId: NoteId, notes: NoteDocument[]): Promise<WikiLinkSuggestion[]>;
  clusterNotes(notes: NoteDocument[]): Promise<AICluster[]>;
}

export interface WikiLinkSuggestion {
  source: NoteId;
  target: NoteId;
  reason: string;
}

export interface AICluster {
  label: string;
  noteIds: NoteId[];
}

export interface NoxidianApi {
  openVault(): Promise<VaultState | null>;
  openSampleVault(): Promise<VaultState>;
  openLastVault(): Promise<VaultState | null>;
  getAppState(): Promise<AppState>;
  getVault(): Promise<VaultState | null>;
  readNote(noteId: NoteId): Promise<NoteDocument>;
  writeNote(noteId: NoteId, content: string): Promise<NoteDocument>;
  createNote(title: string, content?: string): Promise<NoteDocument>;
  refreshIndex(): Promise<VaultState>;
  getGraph(filters?: GraphFilters): Promise<KnowledgeGraph>;
  createGraphLink(source: NoteId, target: NoteId, label?: string): Promise<KnowledgeGraph>;
  getGraphLayout(): Promise<GraphLayout>;
  saveGraphLayout(layout: GraphLayout): Promise<GraphLayout>;
  search(query: string): Promise<SearchResult[]>;
  aiSuggestLinks(noteId: NoteId): Promise<WikiLinkSuggestion[]>;
}

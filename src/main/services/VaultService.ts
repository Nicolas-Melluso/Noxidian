import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { GraphLayout, ManualRelation, NoteDocument, NoteId, NoteSummary, VaultConfig, VaultState } from "../../shared/types.js";
import { IndexService, normalizeNoteId } from "./IndexService.js";
import { atomicWriteText, readJsonFile, writeJsonFile } from "./PersistenceStore.js";

const NOXIDIAN_DIR = ".noxidian";
const CONFIG_FILE = "config.json";
const RELATIONS_FILE = "relations.json";
const LAYOUT_FILE = "layout.json";
const ATTACHMENTS_DIR = "attachments";

export class VaultService {
  private rootPath: string | null = null;
  private readonly indexService = new IndexService();
  private readonly documents = new Map<NoteId, NoteDocument>();
  private relationQueue: Promise<ManualRelation[]> = Promise.resolve([]);

  async open(rootPath: string): Promise<VaultState> {
    const nextRootPath = path.resolve(rootPath);
    await mkdir(path.join(nextRootPath, NOXIDIAN_DIR), { recursive: true });
    await mkdir(path.join(nextRootPath, ATTACHMENTS_DIR), { recursive: true });
    const config = await this.ensureConfig(nextRootPath);
    const documents = await this.loadDocuments(nextRootPath);

    this.rootPath = nextRootPath;
    this.documents.clear();
    for (const document of documents.values()) {
      this.documents.set(document.id, document);
    }

    return this.toState(config);
  }

  async current(): Promise<VaultState | null> {
    if (!this.rootPath) {
      return null;
    }
    return this.toState();
  }

  async refreshIndex(): Promise<VaultState> {
    const rootPath = this.requireRoot();
    const documents = await this.loadDocuments(rootPath);
    this.documents.clear();
    for (const document of documents.values()) {
      this.documents.set(document.id, document);
    }

    return this.toState();
  }

  getDocuments(): NoteDocument[] {
    return Array.from(this.documents.values()).sort((a, b) => a.title.localeCompare(b.title));
  }

  async readNote(noteId: NoteId): Promise<NoteDocument> {
    const normalized = normalizeNoteId(noteId);
    const relativePath = `${normalized}.md`;
    const filePath = this.safePath(relativePath);
    const fileStat = await stat(filePath);
    const existing = this.documents.get(normalized);
    if (existing && Math.abs(fileStat.mtime.getTime() - Date.parse(existing.updatedAt)) < 2) {
      return existing;
    }
    const content = await readFile(filePath, "utf8");
    const document = this.indexService.buildDocument(normalized, relativePath, content, fileStat.mtime.toISOString());
    this.documents.set(normalized, document);
    return document;
  }

  async writeNote(noteId: NoteId, content: string): Promise<NoteDocument> {
    const normalized = normalizeNoteId(noteId);
    const relativePath = `${normalized}.md`;
    const filePath = this.safePath(relativePath);
    await mkdir(path.dirname(filePath), { recursive: true });
    await atomicWriteText(filePath, content);
    const fileStat = await stat(filePath);
    const document = this.indexService.buildDocument(normalized, relativePath, content, fileStat.mtime.toISOString());
    this.documents.set(normalized, document);
    await this.touchConfig();
    return document;
  }

  async createNote(title: string, content = ""): Promise<NoteDocument> {
    const safeTitle = title.trim() || "Untitled";
    const id = await this.nextAvailableId(slugNoteTitle(safeTitle));
    const initialContent = content || `# ${safeTitle}\n\n`;
    return this.writeNote(id, initialContent);
  }

  async readManualRelations(): Promise<ManualRelation[]> {
    try {
      return readJsonFile(this.safeMetaPath(RELATIONS_FILE), [], validateRelations);
    } catch {
      return [];
    }
  }

  async addManualRelation(source: NoteId, target: NoteId, label?: string): Promise<ManualRelation[]> {
    const next = this.relationQueue.then(async () => {
      const relations = await this.readManualRelations();
      const normalizedSource = normalizeNoteId(source);
      const normalizedTarget = normalizeNoteId(target);
      const exists = relations.some((relation) => relation.source === normalizedSource && relation.target === normalizedTarget);
      if (!exists && normalizedSource !== normalizedTarget) {
        relations.push({
          source: normalizedSource,
          target: normalizedTarget,
          label,
          createdAt: new Date().toISOString()
        });
        await writeJsonFile(this.safeMetaPath(RELATIONS_FILE), relations);
      }
      return relations;
    }, async () => this.readManualRelations());
    this.relationQueue = next;
    return next;
  }

  async readGraphLayout(): Promise<GraphLayout> {
    try {
      return readJsonFile(this.safeMetaPath(LAYOUT_FILE), emptyLayout(), validateLayout);
    } catch {
      return emptyLayout();
    }
  }

  async saveGraphLayout(layout: GraphLayout): Promise<GraphLayout> {
    const nextLayout = {
      positions: layout.positions,
      viewport: layout.viewport,
      views: layout.views || [],
      updatedAt: new Date().toISOString()
    };
    await writeJsonFile(this.safeMetaPath(LAYOUT_FILE), nextLayout);
    return nextLayout;
  }

  private async toState(config?: VaultConfig): Promise<VaultState> {
    const rootPath = this.requireRoot();
    const nextConfig = config ?? await this.ensureConfig(rootPath);
    return {
      rootPath,
      config: nextConfig,
      notes: this.getDocuments().map(toSummary)
    };
  }

  private async ensureConfig(rootPath = this.requireRoot()): Promise<VaultConfig> {
    const configPath = this.safeMetaPath(CONFIG_FILE, rootPath);
    const fallback = createConfig(path.basename(rootPath));
    const config = await readJsonFile(configPath, fallback, validateConfig);
    if (config === fallback) {
      await writeJsonFile(configPath, config);
    }
    return config;
  }

  private async touchConfig(): Promise<void> {
    const config = await this.ensureConfig();
    config.updatedAt = new Date().toISOString();
    await writeJsonFile(this.safeMetaPath(CONFIG_FILE), config);
  }

  private async loadDocuments(rootPath: string): Promise<Map<NoteId, NoteDocument>> {
    const documents = new Map<NoteId, NoteDocument>();
    const markdownFiles = await this.listMarkdownFiles(rootPath);

    for (const filePath of markdownFiles) {
      const relativePath = toPosix(path.relative(rootPath, filePath));
      const id = normalizeNoteId(relativePath);
      const fileStat = await stat(filePath);
      const content = await readFile(filePath, "utf8");
      documents.set(id, this.indexService.buildDocument(id, relativePath, content, fileStat.mtime.toISOString()));
    }
    return documents;
  }

  private async listMarkdownFiles(directory: string): Promise<string[]> {
    const entries = await readdir(directory, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      if (entry.name === NOXIDIAN_DIR || entry.name === "node_modules" || entry.name.startsWith(".")) {
        continue;
      }
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        files.push(...(await this.listMarkdownFiles(entryPath)));
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
        files.push(entryPath);
      }
    }
    return files;
  }

  private async nextAvailableId(baseId: NoteId): Promise<NoteId> {
    let candidate = normalizeNoteId(baseId);
    let suffix = 2;
    while (this.documents.has(candidate)) {
      candidate = `${baseId}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  private requireRoot(): string {
    if (!this.rootPath) {
      throw new Error("No vault is open.");
    }
    return this.rootPath;
  }

  private safePath(relativePath: string, rootPath = this.requireRoot()): string {
    const resolved = path.resolve(rootPath, relativePath);
    const relative = path.relative(rootPath, resolved);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new Error("Path escapes the current vault.");
    }
    return resolved;
  }

  private safeMetaPath(fileName: string, rootPath = this.requireRoot()): string {
    return this.safePath(path.join(NOXIDIAN_DIR, fileName), rootPath);
  }
}

function createConfig(name: string): VaultConfig {
  const now = new Date().toISOString();
  return {
    name,
    createdAt: now,
    updatedAt: now
  };
}

function validateConfig(value: unknown): VaultConfig | null {
  if (!isRecord(value) || typeof value.name !== "string" || typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") {
    return null;
  }
  return {
    name: value.name,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt
  };
}

function validateRelations(value: unknown): ManualRelation[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value
    .filter((relation): relation is Record<string, unknown> => isRecord(relation))
    .filter((relation) => typeof relation.source === "string" && typeof relation.target === "string" && typeof relation.createdAt === "string")
    .map((relation) => ({
      source: normalizeNoteId(relation.source as string),
      target: normalizeNoteId(relation.target as string),
      label: typeof relation.label === "string" ? relation.label : undefined,
      createdAt: relation.createdAt as string
    }));
}

function validateLayout(value: unknown): GraphLayout | null {
  if (!isRecord(value) || !isRecord(value.positions)) {
    return null;
  }
  const positions: GraphLayout["positions"] = {};
  for (const [id, point] of Object.entries(value.positions)) {
    if (isRecord(point) && typeof point.x === "number" && typeof point.y === "number") {
      positions[id] = { x: point.x, y: point.y };
    }
  }
  return {
    positions,
    viewport: isRecord(value.viewport) && typeof value.viewport.x === "number" && typeof value.viewport.y === "number" && typeof value.viewport.scale === "number"
      ? { x: value.viewport.x, y: value.viewport.y, scale: value.viewport.scale }
      : undefined,
    views: Array.isArray(value.views) ? value.views.filter(isGraphView) : [],
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString()
  };
}

function isGraphView(value: unknown): value is NonNullable<GraphLayout["views"]>[number] {
  return isRecord(value) && typeof value.id === "string" && typeof value.name === "string" && isRecord(value.positions) && typeof value.createdAt === "string" && typeof value.updatedAt === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toSummary(document: NoteDocument): NoteSummary {
  const { content: _content, frontmatter: _frontmatter, links: _links, ...summary } = document;
  return summary;
}

function toPosix(value: string): string {
  return value.replace(/\\/g, "/");
}

function slugNoteTitle(title: string): string {
  return title
    .trim()
    .replace(/[<>:"\\|?*]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "") || "Untitled";
}

function emptyLayout(): GraphLayout {
  return {
    positions: {},
    views: [],
    updatedAt: new Date().toISOString()
  };
}

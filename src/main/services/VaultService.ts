import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { GraphLayout, ManualRelation, NoteDocument, NoteId, NoteSummary, VaultConfig, VaultState } from "../../shared/types.js";
import { IndexService, normalizeNoteId } from "./IndexService.js";

const NOXIDIAN_DIR = ".noxidian";
const CONFIG_FILE = "config.json";
const RELATIONS_FILE = "relations.json";
const LAYOUT_FILE = "layout.json";
const ATTACHMENTS_DIR = "attachments";

export class VaultService {
  private rootPath: string | null = null;
  private readonly indexService = new IndexService();
  private readonly documents = new Map<NoteId, NoteDocument>();

  async open(rootPath: string): Promise<VaultState> {
    this.rootPath = path.resolve(rootPath);
    await mkdir(path.join(this.rootPath, NOXIDIAN_DIR), { recursive: true });
    await mkdir(path.join(this.rootPath, ATTACHMENTS_DIR), { recursive: true });
    await this.ensureConfig();
    return this.refreshIndex();
  }

  async current(): Promise<VaultState | null> {
    if (!this.rootPath) {
      return null;
    }
    return this.toState();
  }

  async refreshIndex(): Promise<VaultState> {
    const rootPath = this.requireRoot();
    this.documents.clear();
    const markdownFiles = await this.listMarkdownFiles(rootPath);

    for (const filePath of markdownFiles) {
      const relativePath = toPosix(path.relative(rootPath, filePath));
      const id = normalizeNoteId(relativePath);
      const fileStat = await stat(filePath);
      const content = await readFile(filePath, "utf8");
      this.documents.set(id, this.indexService.buildDocument(id, relativePath, content, fileStat.mtime.toISOString()));
    }

    return this.toState();
  }

  getDocuments(): NoteDocument[] {
    return Array.from(this.documents.values()).sort((a, b) => a.title.localeCompare(b.title));
  }

  async readNote(noteId: NoteId): Promise<NoteDocument> {
    const normalized = normalizeNoteId(noteId);
    const existing = this.documents.get(normalized);
    if (existing) {
      return existing;
    }
    const relativePath = `${normalized}.md`;
    const filePath = this.safePath(relativePath);
    const fileStat = await stat(filePath);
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
    await writeFile(filePath, content, "utf8");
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
      const content = await readFile(this.safeMetaPath(RELATIONS_FILE), "utf8");
      const parsed = JSON.parse(content) as ManualRelation[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async addManualRelation(source: NoteId, target: NoteId, label?: string): Promise<ManualRelation[]> {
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
      await writeFile(this.safeMetaPath(RELATIONS_FILE), JSON.stringify(relations, null, 2), "utf8");
    }
    return relations;
  }

  async readGraphLayout(): Promise<GraphLayout> {
    try {
      const content = await readFile(this.safeMetaPath(LAYOUT_FILE), "utf8");
      const parsed = JSON.parse(content) as GraphLayout;
      return parsed && parsed.positions ? parsed : emptyLayout();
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
    await writeFile(this.safeMetaPath(LAYOUT_FILE), JSON.stringify(nextLayout, null, 2), "utf8");
    return nextLayout;
  }

  private async toState(): Promise<VaultState> {
    const rootPath = this.requireRoot();
    const config = await this.ensureConfig();
    return {
      rootPath,
      config,
      notes: this.getDocuments().map(toSummary)
    };
  }

  private async ensureConfig(): Promise<VaultConfig> {
    const configPath = this.safeMetaPath(CONFIG_FILE);
    try {
      return JSON.parse(await readFile(configPath, "utf8")) as VaultConfig;
    } catch {
      const now = new Date().toISOString();
      const config: VaultConfig = {
        name: path.basename(this.requireRoot()),
        createdAt: now,
        updatedAt: now
      };
      await writeFile(configPath, JSON.stringify(config, null, 2), "utf8");
      return config;
    }
  }

  private async touchConfig(): Promise<void> {
    const config = await this.ensureConfig();
    config.updatedAt = new Date().toISOString();
    await writeFile(this.safeMetaPath(CONFIG_FILE), JSON.stringify(config, null, 2), "utf8");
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

  private safePath(relativePath: string): string {
    const rootPath = this.requireRoot();
    const resolved = path.resolve(rootPath, relativePath);
    const relative = path.relative(rootPath, resolved);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new Error("Path escapes the current vault.");
    }
    return resolved;
  }

  private safeMetaPath(fileName: string): string {
    return this.safePath(path.join(NOXIDIAN_DIR, fileName));
  }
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

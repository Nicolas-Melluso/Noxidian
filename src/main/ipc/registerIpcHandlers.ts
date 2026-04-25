import { BrowserWindow, app, dialog, ipcMain } from "electron";
import { access, cp, mkdir } from "node:fs/promises";
import path from "node:path";
import type { AppStateService } from "../services/AppStateService.js";
import type { HeuristicAIProvider } from "../services/AIProvider.js";
import type { GraphService } from "../services/GraphService.js";
import type { SearchService } from "../services/SearchService.js";
import type { VaultService } from "../services/VaultService.js";
import { IPC_CHANNELS, optionalText, parseGraphFilters, parseGraphLayout, parseSearchQuery, requireNoteId, requireText } from "./contracts.js";

interface IpcServices {
  appStateService: AppStateService;
  aiProvider: HeuristicAIProvider;
  graphService: GraphService;
  searchService: SearchService;
  vaultService: VaultService;
}

export function registerIpcHandlers(services: IpcServices): void {
  const { appStateService, aiProvider, graphService, searchService, vaultService } = services;

  ipcMain.handle(IPC_CHANNELS.vaultOpen, async () => {
    const parent = BrowserWindow.getFocusedWindow() ?? undefined;
    const result = await dialog.showOpenDialog({
      ...(parent ? { parent } : {}),
      title: "Open Noxidian vault",
      properties: ["openDirectory", "createDirectory"]
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const state = await vaultService.open(result.filePaths[0]);
    await appStateService.save({ lastVaultPath: state.rootPath });
    return state;
  });

  ipcMain.handle(IPC_CHANNELS.vaultOpenSample, async () => {
    const state = await vaultService.open(await ensureWritableSampleVault());
    await appStateService.save({ lastVaultPath: state.rootPath });
    return state;
  });

  ipcMain.handle(IPC_CHANNELS.vaultOpenLast, async () => {
    const state = await appStateService.read();
    if (!state.lastVaultPath) {
      return null;
    }
    try {
      return await vaultService.open(state.lastVaultPath);
    } catch {
      return null;
    }
  });

  ipcMain.handle(IPC_CHANNELS.appStateGet, () => appStateService.read());
  ipcMain.handle(IPC_CHANNELS.vaultGet, () => vaultService.current());
  ipcMain.handle(IPC_CHANNELS.indexRefresh, () => vaultService.refreshIndex());
  ipcMain.handle(IPC_CHANNELS.noteRead, (_event, noteId) => vaultService.readNote(requireNoteId(noteId)));
  ipcMain.handle(IPC_CHANNELS.noteWrite, (_event, noteId, content) => vaultService.writeNote(requireNoteId(noteId), requireText(content, "note content")));
  ipcMain.handle(IPC_CHANNELS.noteCreate, (_event, title, content) =>
    vaultService.createNote(requireText(title, "note title", 180), optionalText(content, "note content"))
  );
  ipcMain.handle(IPC_CHANNELS.graphGet, async (_event, filters) =>
    graphService.buildGraph(vaultService.getDocuments(), await vaultService.readManualRelations(), parseGraphFilters(filters))
  );
  ipcMain.handle(IPC_CHANNELS.graphLinkCreate, async (_event, source, target, label) => {
    const sourceId = requireNoteId(source, "source note id");
    const targetId = requireNoteId(target, "target note id");
    const sourceDocument = await vaultService.readNote(sourceId);
    const targetDocument = await vaultService.readNote(targetId);
    const link = targetDocument.title === targetDocument.id ? `[[${targetDocument.id}]]` : `[[${targetDocument.id}|${targetDocument.title}]]`;
    if (!sourceDocument.content.includes(`[[${targetDocument.id}]]`) && !sourceDocument.content.includes(`[[${targetDocument.id}|`)) {
      await vaultService.writeNote(sourceId, `${sourceDocument.content.trimEnd()}\n\n${link}\n`);
    }
    const relations = await vaultService.addManualRelation(sourceId, targetId, optionalText(label, "relation label", 120));
    return graphService.buildGraph(vaultService.getDocuments(), relations);
  });
  ipcMain.handle(IPC_CHANNELS.graphLayoutGet, () => vaultService.readGraphLayout());
  ipcMain.handle(IPC_CHANNELS.graphLayoutSave, (_event, layout) => vaultService.saveGraphLayout(parseGraphLayout(layout)));
  ipcMain.handle(IPC_CHANNELS.searchQuery, (_event, query) => searchService.query(vaultService.getDocuments(), parseSearchQuery(query)));
  ipcMain.handle(IPC_CHANNELS.aiSuggestLinks, (_event, noteId) => aiProvider.suggestLinks(requireNoteId(noteId), vaultService.getDocuments()));
}

async function ensureWritableSampleVault(): Promise<string> {
  const samplePath = path.join(app.getPath("userData"), "sample-vault");
  try {
    await access(path.join(samplePath, "Index.md"));
    return samplePath;
  } catch {
    await mkdir(samplePath, { recursive: true });
    await cp(path.join(app.getAppPath(), "sample-vault"), samplePath, { recursive: true, force: false });
    return samplePath;
  }
}

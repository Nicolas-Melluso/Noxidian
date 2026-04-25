import { app, BrowserWindow, dialog, ipcMain } from "electron";
import path from "node:path";
import type { GraphFilters, NoteId } from "../shared/types.js";
import { HeuristicAIProvider } from "./services/AIProvider.js";
import { GraphService } from "./services/GraphService.js";
import { SearchService } from "./services/SearchService.js";
import { VaultService } from "./services/VaultService.js";

const isDevelopment = Boolean(process.env.VITE_DEV_SERVER_URL);

const vaultService = new VaultService();
const graphService = new GraphService();
const searchService = new SearchService();
const aiProvider = new HeuristicAIProvider();

async function createWindow(): Promise<void> {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#0b0f14",
    title: "Noxidian",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (isDevelopment && process.env.VITE_DEV_SERVER_URL) {
    await window.loadURL(process.env.VITE_DEV_SERVER_URL);
    window.webContents.openDevTools({ mode: "detach" });
  } else {
    await window.loadFile(path.join(__dirname, "../../dist/index.html"));
  }
}

app.whenReady().then(async () => {
  registerIpcHandlers();
  await createWindow();

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

function registerIpcHandlers(): void {
  ipcMain.handle("vault.open", async () => {
    const parent = BrowserWindow.getFocusedWindow() ?? undefined;
    const result = await dialog.showOpenDialog({
      ...(parent ? { parent } : {}),
      title: "Open Noxidian vault",
      properties: ["openDirectory", "createDirectory"]
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return vaultService.open(result.filePaths[0]);
  });

  ipcMain.handle("vault.openSample", () => {
    return vaultService.open(path.join(app.getAppPath(), "sample-vault"));
  });

  ipcMain.handle("vault.get", () => vaultService.current());
  ipcMain.handle("index.refresh", () => vaultService.refreshIndex());
  ipcMain.handle("note.read", (_event, noteId: NoteId) => vaultService.readNote(noteId));
  ipcMain.handle("note.write", (_event, noteId: NoteId, content: string) => vaultService.writeNote(noteId, content));
  ipcMain.handle("note.create", (_event, title: string, content?: string) => vaultService.createNote(title, content));
  ipcMain.handle("graph.get", async (_event, filters?: GraphFilters) =>
    graphService.buildGraph(vaultService.getDocuments(), await vaultService.readManualRelations(), filters)
  );
  ipcMain.handle("graph.link.create", async (_event, source: NoteId, target: NoteId, label?: string) => {
    const sourceDocument = await vaultService.readNote(source);
    const targetDocument = await vaultService.readNote(target);
    const link = targetDocument.title === targetDocument.id ? `[[${targetDocument.id}]]` : `[[${targetDocument.id}|${targetDocument.title}]]`;
    if (!sourceDocument.content.includes(`[[${targetDocument.id}]]`) && !sourceDocument.content.includes(`[[${targetDocument.id}|`)) {
      const nextContent = `${sourceDocument.content.trimEnd()}\n\n${link}\n`;
      await vaultService.writeNote(source, nextContent);
    }
    const relations = await vaultService.addManualRelation(source, target, label);
    return graphService.buildGraph(vaultService.getDocuments(), relations);
  });
  ipcMain.handle("graph.layout.get", () => vaultService.readGraphLayout());
  ipcMain.handle("graph.layout.save", (_event, layout) => vaultService.saveGraphLayout(layout));
  ipcMain.handle("search.query", (_event, query: string) => searchService.query(vaultService.getDocuments(), query));
  ipcMain.handle("ai.suggestLinks", (_event, noteId: NoteId) => aiProvider.suggestLinks(noteId, vaultService.getDocuments()));
}

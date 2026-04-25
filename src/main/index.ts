import { app, BrowserWindow } from "electron";
import path from "node:path";
import { AppStateService } from "./services/AppStateService.js";
import { HeuristicAIProvider } from "./services/AIProvider.js";
import { GraphService } from "./services/GraphService.js";
import { SearchService } from "./services/SearchService.js";
import { VaultService } from "./services/VaultService.js";
import { registerIpcHandlers } from "./ipc/registerIpcHandlers.js";

const isDevelopment = Boolean(process.env.VITE_DEV_SERVER_URL);

const vaultService = new VaultService();
const graphService = new GraphService();
const searchService = new SearchService();
const aiProvider = new HeuristicAIProvider();
let appStateService: AppStateService;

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
  appStateService = new AppStateService(app.getPath("userData"));
  registerIpcHandlers({ appStateService, aiProvider, graphService, searchService, vaultService });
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

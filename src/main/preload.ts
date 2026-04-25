import { contextBridge, ipcRenderer } from "electron";
import type { GraphFilters, NoteId, NoxidianApi } from "../shared/types.js";

const api: NoxidianApi = {
  openVault: () => ipcRenderer.invoke("vault.open"),
  openSampleVault: () => ipcRenderer.invoke("vault.openSample"),
  openLastVault: () => ipcRenderer.invoke("vault.openLast"),
  getAppState: () => ipcRenderer.invoke("appState.get"),
  getVault: () => ipcRenderer.invoke("vault.get"),
  readNote: (noteId: NoteId) => ipcRenderer.invoke("note.read", noteId),
  writeNote: (noteId: NoteId, content: string) => ipcRenderer.invoke("note.write", noteId, content),
  createNote: (title: string, content?: string) => ipcRenderer.invoke("note.create", title, content),
  refreshIndex: () => ipcRenderer.invoke("index.refresh"),
  getGraph: (filters?: GraphFilters) => ipcRenderer.invoke("graph.get", filters),
  createGraphLink: (source: NoteId, target: NoteId, label?: string) => ipcRenderer.invoke("graph.link.create", source, target, label),
  getGraphLayout: () => ipcRenderer.invoke("graph.layout.get"),
  saveGraphLayout: (layout) => ipcRenderer.invoke("graph.layout.save", layout),
  search: (query: string) => ipcRenderer.invoke("search.query", query),
  aiSuggestLinks: (noteId: NoteId) => ipcRenderer.invoke("ai.suggestLinks", noteId)
};

contextBridge.exposeInMainWorld("noxidian", api);

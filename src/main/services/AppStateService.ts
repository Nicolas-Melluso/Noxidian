import path from "node:path";
import type { AppState } from "../../shared/types.js";
import { readJsonFile, writeJsonFile } from "./PersistenceStore.js";

const APP_STATE_FILE = "app-state.json";

export class AppStateService {
  constructor(private readonly userDataPath: string) {}

  async read(): Promise<AppState> {
    return readJsonFile(this.statePath(), {}, validateAppState);
  }

  async save(patch: AppState): Promise<AppState> {
    const current = await this.read();
    const next = { ...current, ...patch };
    return writeJsonFile(this.statePath(), next);
  }

  private statePath(): string {
    return path.join(this.userDataPath, APP_STATE_FILE);
  }
}

function validateAppState(value: unknown): AppState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const candidate = value as AppState;
  return {
    lastVaultPath: typeof candidate.lastVaultPath === "string" ? candidate.lastVaultPath : undefined
  };
}

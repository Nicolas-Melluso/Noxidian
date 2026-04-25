import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AppState } from "../../shared/types.js";

const APP_STATE_FILE = "app-state.json";

export class AppStateService {
  constructor(private readonly userDataPath: string) {}

  async read(): Promise<AppState> {
    try {
      const content = await readFile(this.statePath(), "utf8");
      return JSON.parse(content) as AppState;
    } catch {
      return {};
    }
  }

  async save(patch: AppState): Promise<AppState> {
    const current = await this.read();
    const next = { ...current, ...patch };
    await mkdir(this.userDataPath, { recursive: true });
    await writeFile(this.statePath(), JSON.stringify(next, null, 2), "utf8");
    return next;
  }

  private statePath(): string {
    return path.join(this.userDataPath, APP_STATE_FILE);
  }
}

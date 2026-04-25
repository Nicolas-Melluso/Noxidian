import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AppStateService } from "./AppStateService.js";

let tempDir: string | null = null;

describe("AppStateService", () => {
  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it("persists the last vault path", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "noxidian-app-state-"));
    const service = new AppStateService(tempDir);

    await service.save({ lastVaultPath: "C:/vault" });

    expect(await service.read()).toEqual({ lastVaultPath: "C:/vault" });
  });
});

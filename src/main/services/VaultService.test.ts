import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { VaultService } from "./VaultService.js";

let tempDir: string | null = null;

describe("VaultService", () => {
  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it("opens, indexes, creates, and writes notes", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "noxidian-"));
    await writeFile(path.join(tempDir, "Alpha.md"), "# Alpha\n\n[[Beta]] #mvp\n", "utf8");

    const service = new VaultService();
    const state = await service.open(tempDir);
    expect(state.notes).toHaveLength(1);
    expect(state.notes[0].tags).toEqual(["mvp"]);

    const beta = await service.createNote("Beta");
    expect(beta.id).toBe("Beta");

    const saved = await service.writeNote("Beta", "# Beta\n\nBack to [[Alpha]].\n");
    expect(saved.links[0].target).toBe("Alpha");

    const diskContent = await readFile(path.join(tempDir, "Beta.md"), "utf8");
    expect(diskContent).toContain("[[Alpha]]");
  });

  it("persists graph layout inside the vault metadata", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "noxidian-"));
    const service = new VaultService();
    await service.open(tempDir);

    await service.saveGraphLayout({
      positions: { Alpha: { x: 120, y: 240 } },
      viewport: { x: 10, y: -20, scale: 1.4 },
      views: [{
        id: "main",
        name: "Main",
        positions: { Alpha: { x: 120, y: 240 } },
        viewport: { x: 10, y: -20, scale: 1.4 },
        createdAt: "2026-04-25T00:00:00.000Z",
        updatedAt: "2026-04-25T00:00:00.000Z"
      }],
      updatedAt: "ignored"
    });

    const layout = await service.readGraphLayout();
    expect(layout.positions.Alpha).toEqual({ x: 120, y: 240 });
    expect(layout.viewport).toEqual({ x: 10, y: -20, scale: 1.4 });
    expect(layout.views?.[0]?.name).toBe("Main");
  });
});

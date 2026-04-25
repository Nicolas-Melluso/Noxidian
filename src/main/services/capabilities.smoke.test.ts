import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GraphService } from "./GraphService.js";
import { SearchService } from "./SearchService.js";
import { VaultService } from "./VaultService.js";

let tempDir: string | null = null;

describe("Noxidian capabilities smoke", () => {
  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it("creates, edits, indexes, searches, links, graphs, and persists layout", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "noxidian-smoke-"));
    const vault = new VaultService();
    const graph = new GraphService();
    const search = new SearchService();

    await vault.open(tempDir);
    const alpha = await vault.createNote("Alpha", "# Alpha\n\n#idea\n");
    const beta = await vault.createNote("Beta", "# Beta\n\nConnects to [[Alpha]].\n");
    await vault.writeNote(alpha.id, "# Alpha\n\nThis is the neural workspace seed. [[Beta]] #idea\n");
    await vault.refreshIndex();

    const results = search.query(vault.getDocuments(), "neural workspace");
    expect(results[0]?.noteId).toBe("Alpha");

    await vault.addManualRelation(alpha.id, beta.id, "related");
    const builtGraph = graph.buildGraph(vault.getDocuments(), await vault.readManualRelations(), { expandedNoteIds: [alpha.id] });
    expect(builtGraph.nodes.some((node) => node.id === "Alpha")).toBe(true);
    expect(builtGraph.edges.map((edge) => edge.kind)).toEqual(expect.arrayContaining(["link", "backlink", "manual"]));

    await vault.saveGraphLayout({
      positions: { Alpha: { x: 100, y: 200 } },
      viewport: { x: 8, y: 12, scale: 1.2 },
      views: [{
        id: "daily",
        name: "Daily",
        positions: { Alpha: { x: 100, y: 200 } },
        viewport: { x: 8, y: 12, scale: 1.2 },
        createdAt: "2026-04-25T00:00:00.000Z",
        updatedAt: "2026-04-25T00:00:00.000Z"
      }],
      updatedAt: "ignored"
    });

    const reopened = new VaultService();
    await reopened.open(tempDir);
    expect((await reopened.readGraphLayout()).views?.[0]?.name).toBe("Daily");
    expect((await reopened.readNote("Alpha")).content).toContain("[[Beta]]");
  });
});

import { describe, expect, it } from "vitest";
import { parseGraphFilters, parseGraphLayout, requireNoteId } from "./contracts.js";

describe("IPC contracts", () => {
  it("accepts valid graph filters and rejects malformed input", () => {
    expect(parseGraphFilters({ query: "alpha", depth: 2, groupBy: "tag", expandedNoteIds: ["Alpha"] })).toEqual({
      query: "alpha",
      depth: 2,
      groupBy: "tag",
      expandedNoteIds: ["Alpha"]
    });

    expect(() => parseGraphFilters({ depth: 999 })).toThrow("Invalid graph depth");
    expect(() => parseGraphFilters({ groupBy: "vendor" })).toThrow("Invalid graph grouping");
  });

  it("validates note ids and graph layouts", () => {
    expect(requireNoteId("Alpha")).toBe("Alpha");
    expect(() => requireNoteId("")).toThrow("Invalid noteId");
    expect(() => requireNoteId("bad\0id")).toThrow("Invalid noteId");

    const layout = parseGraphLayout({
      positions: { Alpha: { x: 10, y: 20 } },
      viewport: { x: 1, y: 2, scale: 9 },
      views: [{
        id: "main",
        name: "Main",
        positions: { Alpha: { x: 10, y: 20 } },
        createdAt: "2026-04-25T00:00:00.000Z",
        updatedAt: "2026-04-25T00:00:00.000Z"
      }]
    });

    expect(layout.positions.Alpha).toEqual({ x: 10, y: 20 });
    expect(layout.viewport?.scale).toBe(4);
    expect(layout.views?.[0]?.name).toBe("Main");
    expect(() => parseGraphLayout({ positions: { Alpha: { x: "x", y: 1 } } })).toThrow("Invalid graph position");
  });
});

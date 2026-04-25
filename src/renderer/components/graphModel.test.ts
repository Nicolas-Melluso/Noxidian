import { describe, expect, it } from "vitest";
import type { GraphEdge, GraphNode } from "../../shared/types";
import { buildNodeStats, layoutGraph, screenToWorldPoint, zoomViewport } from "./graphModel";

const nodes: GraphNode[] = [
  { id: "Alpha", noteId: "Alpha", label: "Alpha", kind: "note", tags: [], folder: "", group: "core" },
  { id: "Beta", noteId: "Beta", label: "Beta", kind: "note", tags: [], folder: "", group: "core" },
  { id: "Alpha#one", noteId: "Alpha", label: "One", kind: "heading", tags: [], folder: "", level: 1 }
];

const edges: GraphEdge[] = [
  { id: "Alpha->Beta", source: "Alpha", target: "Beta", kind: "link" },
  { id: "Alpha->Alpha#one", source: "Alpha", target: "Alpha#one", kind: "contains" }
];

describe("graph model", () => {
  it("creates stable positions and node stats", () => {
    const layout = layoutGraph(nodes, edges);
    expect(layout.get("Alpha")).toBeDefined();
    expect(layout.get("Alpha#one")).toBeDefined();

    const stats = buildNodeStats(edges, "Alpha");
    expect(stats.degree.get("Alpha")).toBe(2);
    expect(stats.neighbors.has("Beta")).toBe(true);
  });

  it("maps screen coordinates through the viewport", () => {
    const point = screenToWorldPoint({ x: 110, y: 70 }, { left: 10, top: 20 } as DOMRect, { x: 50, y: 10, scale: 2 });
    expect(point).toEqual({ x: 25, y: 20 });

    expect(zoomViewport({ x: 0, y: 0, scale: 1 }, { x: 25, y: 20 }, { x: 100, y: 100 }, 2)).toEqual({
      x: 50,
      y: 60,
      scale: 2
    });
  });
});

import type { GraphEdge, GraphNode } from "../../shared/types";

export interface Point {
  x: number;
  y: number;
}

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 760;

export function layoutGraph(nodes: GraphNode[], edges: GraphEdge[]): Map<string, Point> {
  const layout = new Map<string, Point>();
  const noteNodes = nodes.filter((node) => node.kind === "note");
  const headingNodes = nodes.filter((node) => node.kind === "heading");
  const degree = buildNodeStats(edges, null).degree;

  noteNodes.forEach((node, index) => {
    const groupSeed = hash(node.group || "all");
    const ring = 180 + (groupSeed % 4) * 55;
    const jitter = (hash(node.id) % 64) - 32;
    const angle = goldenAngle(index) + (groupSeed % 36) * (Math.PI / 180);
    const pull = Math.min((degree.get(node.id) || 0) * 12, 70);
    layout.set(node.id, {
      x: CANVAS_WIDTH / 2 + Math.cos(angle) * (ring - pull) + jitter,
      y: CANVAS_HEIGHT / 2 + Math.sin(angle) * (ring - pull) + jitter * 0.55
    });
  });

  headingNodes.forEach((node) => {
    const parent = layout.get(node.noteId) || { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 };
    const siblings = headingNodes.filter((heading) => heading.noteId === node.noteId);
    const siblingIndex = siblings.findIndex((heading) => heading.id === node.id);
    const angle = goldenAngle(siblingIndex) + hash(node.id) * 0.01;
    const radius = 58 + (node.level || 1) * 12;
    layout.set(node.id, {
      x: parent.x + Math.cos(angle) * radius,
      y: parent.y + Math.sin(angle) * radius
    });
  });

  return layout;
}

export function buildNodeStats(edges: GraphEdge[], selectedNodeId: string | null): { degree: Map<string, number>; neighbors: Set<string> } {
  const degree = new Map<string, number>();
  const neighbors = new Set<string>();
  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) || 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) || 0) + 1);
    if (selectedNodeId && edge.source === selectedNodeId) {
      neighbors.add(edge.target);
    }
    if (selectedNodeId && edge.target === selectedNodeId) {
      neighbors.add(edge.source);
    }
  }
  return { degree, neighbors };
}

export function screenToWorldPoint(client: Point, rect: DOMRect | null, viewport: Viewport): Point {
  if (!rect) {
    return client;
  }
  return {
    x: (client.x - rect.left - viewport.x) / viewport.scale,
    y: (client.y - rect.top - viewport.y) / viewport.scale
  };
}

export function zoomViewport(viewport: Viewport, worldPoint: Point, screenPoint: Point, scale: number): Viewport {
  return {
    scale,
    x: screenPoint.x - worldPoint.x * scale,
    y: screenPoint.y - worldPoint.y * scale
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function slugViewId(name: string, timestamp: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}-${Date.parse(timestamp)}`;
}

function goldenAngle(index: number): number {
  return index * Math.PI * (3 - Math.sqrt(5));
}

function hash(value: string): number {
  return value.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
}

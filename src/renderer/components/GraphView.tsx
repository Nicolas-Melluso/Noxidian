import { PointerEvent, WheelEvent, useEffect, useMemo, useRef, useState } from "react";
import type { GraphEdge, GraphLayout, GraphNode, GraphViewSnapshot, KnowledgeGraph, NoteId, WikiLinkSuggestion } from "../../shared/types";

interface GraphViewProps {
  graph: KnowledgeGraph;
  layout: GraphLayout | null;
  activeNoteId?: NoteId;
  expandedNoteIds: NoteId[];
  suggestions: WikiLinkSuggestion[];
  onOpenNote(noteId: NoteId): void;
  onCreateNote(title?: string): void;
  onCreateLink(source: NoteId, target: NoteId): void;
  onSaveLayout(layout: GraphLayout): void;
  onSuggestLinks(): void;
  onAcceptSuggestion(suggestion: WikiLinkSuggestion): void;
  onFocusNote(noteId: NoteId): void;
  onClearFocus(): void;
  onToggleExpand(noteId: NoteId): void;
}

interface Point {
  x: number;
  y: number;
}

interface Viewport {
  x: number;
  y: number;
  scale: number;
}

type DragState =
  | { kind: "node"; id: string; offset: Point; moved: boolean }
  | { kind: "pan"; origin: Point; viewport: Viewport };

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 760;

export function GraphView(props: GraphViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [linkSource, setLinkSource] = useState<NoteId | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [positions, setPositions] = useState<Map<string, Point>>(() => new Map());
  const positionsRef = useRef<Map<string, Point>>(new Map());
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 });
  const viewportRef = useRef<Viewport>({ x: 0, y: 0, scale: 1 });
  const [pointerWorld, setPointerWorld] = useState<Point | null>(null);
  const [layoutDirty, setLayoutDirty] = useState(false);
  const graphViews = props.layout?.views || [];

  const suggestedLayout = useMemo(() => layoutGraph(props.graph.nodes, props.graph.edges), [props.graph.edges, props.graph.nodes]);
  const visiblePositions = useMemo(() => {
    const next = new Map<string, Point>();
    for (const node of props.graph.nodes) {
      next.set(node.id, positions.get(node.id) || suggestedLayout.get(node.id) || { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 });
    }
    return next;
  }, [positions, props.graph.nodes, suggestedLayout]);

  useEffect(() => {
    positionsRef.current = positions;
  }, [positions]);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  const selectedNode = props.graph.nodes.find((node) => node.id === selectedNodeId) || null;
  const noteCount = props.graph.nodes.filter((node) => node.kind === "note").length;
  const headingCount = props.graph.nodes.length - noteCount;
  const nodeStats = useMemo(() => buildNodeStats(props.graph.edges, selectedNodeId), [props.graph.edges, selectedNodeId]);

  useEffect(() => {
    setPositions((current) => {
      const next = new Map(current);
      let changed = false;
      for (const node of props.graph.nodes) {
        if (!next.has(node.id)) {
          const point = suggestedLayout.get(node.id);
          if (point) {
            next.set(node.id, point);
            changed = true;
          }
        }
      }
      for (const id of Array.from(next.keys())) {
        if (!props.graph.nodes.some((node) => node.id === id)) {
          next.delete(id);
          changed = true;
        }
      }
      if (changed) {
        positionsRef.current = next;
      }
      return changed ? next : current;
    });
  }, [props.graph.nodes, suggestedLayout]);

  useEffect(() => {
    if (!props.layout) {
      return;
    }
    const nextPositions = new Map(Object.entries(props.layout.positions));
    positionsRef.current = nextPositions;
    setPositions(nextPositions);
    if (props.layout.viewport) {
      viewportRef.current = props.layout.viewport;
      setViewport(props.layout.viewport);
    }
  }, [props.layout]);

  const beginLink = () => {
    const source = selectedNode?.kind === "note" ? selectedNode.noteId : props.activeNoteId;
    if (source) {
      setLinkSource(source);
      setSelectedNodeId(source);
    }
  };

  const resetLayout = () => {
    const nextPositions = new Map(suggestedLayout);
    positionsRef.current = nextPositions;
    setPositions(nextPositions);
    const nextViewport = { x: 0, y: 0, scale: 1 };
    viewportRef.current = nextViewport;
    setViewport(nextViewport);
    persistLayout(nextPositions);
  };

  const saveNamedView = () => {
    const name = window.prompt("Graph view name");
    if (!name?.trim()) {
      return;
    }
    const now = new Date().toISOString();
    const view: GraphViewSnapshot = {
      id: slugViewId(name, now),
      name: name.trim(),
      positions: Object.fromEntries(positionsRef.current.entries()),
      viewport: viewportRef.current,
      createdAt: now,
      updatedAt: now
    };
    props.onSaveLayout({
      positions: view.positions,
      viewport: view.viewport,
      views: [...graphViews.filter((item) => item.name !== view.name), view],
      updatedAt: now
    });
  };

  const applyNamedView = (viewId: string) => {
    const view = graphViews.find((item) => item.id === viewId);
    if (!view) {
      return;
    }
    const nextPositions = new Map(Object.entries(view.positions));
    positionsRef.current = nextPositions;
    setPositions(nextPositions);
    if (view.viewport) {
      viewportRef.current = view.viewport;
      setViewport(view.viewport);
    }
    props.onSaveLayout({
      positions: view.positions,
      viewport: view.viewport,
      views: graphViews,
      updatedAt: new Date().toISOString()
    });
  };

  const handleNodeClick = (node: GraphNode) => {
    setSelectedNodeId(node.id);
    if (linkSource && node.kind === "note" && linkSource !== node.noteId) {
      props.onCreateLink(linkSource, node.noteId);
      setLinkSource(null);
      return;
    }
    if (node.kind === "heading") {
      props.onOpenNote(node.noteId);
    }
  };

  const handleNodeDoubleClick = (node: GraphNode) => {
    if (node.kind === "note") {
      props.onToggleExpand(node.noteId);
    }
    props.onOpenNote(node.noteId);
  };

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.target !== svgRef.current) {
      return;
    }
    setDragState({
      kind: "pan",
      origin: { x: event.clientX, y: event.clientY },
      viewport
    });
  };

  const handleNodePointerDown = (event: PointerEvent<SVGGElement>, node: GraphNode) => {
    event.stopPropagation();
    const point = screenToWorld(event.clientX, event.clientY);
    const nodePoint = visiblePositions.get(node.id) || { x: 0, y: 0 };
    setSelectedNodeId(node.id);
    setDragState({
      kind: "node",
      id: node.id,
      offset: { x: nodePoint.x - point.x, y: nodePoint.y - point.y },
      moved: false
    });
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!dragState) {
      setPointerWorld(screenToWorld(event.clientX, event.clientY));
      return;
    }
    if (dragState.kind === "pan") {
      const nextViewport = {
        ...dragState.viewport,
        x: dragState.viewport.x + (event.clientX - dragState.origin.x),
        y: dragState.viewport.y + (event.clientY - dragState.origin.y)
      };
      viewportRef.current = nextViewport;
      setViewport(nextViewport);
      return;
    }
    const point = screenToWorld(event.clientX, event.clientY);
    setPositions((current) => {
      const next = new Map(current);
      next.set(dragState.id, {
        x: point.x + dragState.offset.x,
        y: point.y + dragState.offset.y
      });
      positionsRef.current = next;
      return next;
    });
    setDragState({ ...dragState, moved: true });
    setLayoutDirty(true);
  };

  const handlePointerUp = () => {
    if (layoutDirty || dragState?.kind === "pan") {
      persistLayout(positionsRef.current);
    }
    setDragState(null);
    setLayoutDirty(false);
  };

  const handleWheel = (event: WheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    const delta = event.deltaY > 0 ? 0.92 : 1.08;
    const nextScale = clamp(viewport.scale * delta, 0.45, 2.4);
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) {
      const nextViewport = { ...viewport, scale: nextScale };
      viewportRef.current = nextViewport;
      setViewport(nextViewport);
      return;
    }
    const mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const worldBefore = screenToWorld(event.clientX, event.clientY);
    const nextViewport = {
      scale: nextScale,
      x: mouse.x - worldBefore.x * nextScale,
      y: mouse.y - worldBefore.y * nextScale
    };
    viewportRef.current = nextViewport;
    setViewport(nextViewport);
    window.setTimeout(() => persistLayout(positionsRef.current), 0);
  };

  const persistLayout = (nextPositions: Map<string, Point>) => {
    props.onSaveLayout({
      positions: Object.fromEntries(nextPositions.entries()),
      viewport: viewportRef.current,
      updatedAt: new Date().toISOString()
    });
  };

  const screenToWorld = (clientX: number, clientY: number): Point => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) {
      return { x: clientX, y: clientY };
    }
    return {
      x: (clientX - rect.left - viewport.x) / viewport.scale,
      y: (clientY - rect.top - viewport.y) / viewport.scale
    };
  };

  return (
    <aside className="graph-panel">
      <header className="graph-header">
        <div>
          <p className="eyebrow">ACTIVE GRAPH</p>
          <h2>{noteCount} notes | {headingCount} headings</h2>
        </div>
        <div className="graph-actions">
          <button onClick={() => props.onCreateNote()}>New</button>
          <button className={linkSource ? "armed" : ""} onClick={beginLink}>Link</button>
          <button onClick={props.onSuggestLinks}>AI</button>
          <button onClick={saveNamedView}>Save view</button>
          <button onClick={resetLayout}>Reset</button>
        </div>
      </header>
      {graphViews.length > 0 && (
        <div className="graph-view-strip">
          {graphViews.map((view) => (
            <button key={view.id} onClick={() => applyNamedView(view.id)}>{view.name}</button>
          ))}
        </div>
      )}

      <div className="graph-stage">
        <svg
          ref={svgRef}
          className="graph-canvas"
          viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
          role="img"
          aria-label="Knowledge graph"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={handleWheel}
        >
          <defs>
            <radialGradient id="noteGradient" cx="35%" cy="30%">
              <stop offset="0%" stopColor="#ff6868" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#5b1118" stopOpacity="0.95" />
            </radialGradient>
            <filter id="nodeGlow">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
            {props.graph.edges.map((edge) => (
              <GraphEdgeLine key={edge.id} edge={edge} layout={visiblePositions} selectedNodeId={selectedNodeId} />
            ))}
            {linkSource && pointerWorld && visiblePositions.get(linkSource) && (
              <path
                className="graph-link-preview"
                d={`M ${visiblePositions.get(linkSource)?.x} ${visiblePositions.get(linkSource)?.y} Q ${(visiblePositions.get(linkSource)?.x || 0) + 80} ${(visiblePositions.get(linkSource)?.y || 0) - 80} ${pointerWorld.x} ${pointerWorld.y}`}
              />
            )}
            {props.graph.nodes.map((node) => {
              const point = visiblePositions.get(node.id) || { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 };
              const isActive = node.noteId === props.activeNoteId;
              const isSelected = node.id === selectedNodeId;
              const isNeighbor = nodeStats.neighbors.has(node.id);
              const isLinkTarget = Boolean(linkSource && node.kind === "note" && node.noteId !== linkSource);
              const isDimmed = Boolean(selectedNodeId) && !isSelected && !isNeighbor;
              const isExpanded = props.expandedNoteIds.includes(node.noteId);
              const radius = node.kind === "note" ? 21 + Math.min(nodeStats.degree.get(node.id) || 0, 7) * 2.2 : 13;
              return (
                <g
                  key={node.id}
                  className={`graph-node ${node.kind} ${isActive ? "active" : ""} ${isSelected ? "selected" : ""} ${isNeighbor ? "neighbor" : ""} ${isLinkTarget ? "link-target" : ""} ${isDimmed ? "dimmed" : ""}`}
                  transform={`translate(${point.x} ${point.y})`}
                  onPointerDown={(event) => handleNodePointerDown(event, node)}
                  onClick={() => handleNodeClick(node)}
                  onDoubleClick={() => handleNodeDoubleClick(node)}
                >
                  <circle r={radius} filter={isActive || isSelected || isNeighbor ? "url(#nodeGlow)" : undefined} />
                  {node.kind === "note" && <circle className="node-core" r="8" />}
                  <text y={node.kind === "note" ? 44 : 31}>{node.label}</text>
                  {node.kind === "note" && (
                    <text className="node-meta" y={60}>{isExpanded ? "expanded" : node.group || "all"}</text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {selectedNode && (
          <div className="node-inspector">
            <p className="eyebrow">{selectedNode.kind.toUpperCase()}</p>
            <h3>{selectedNode.label}</h3>
            <div className="node-inspector-actions">
                  <button onClick={() => props.onOpenNote(selectedNode.noteId)}>Open</button>
                  {selectedNode.kind === "note" && (
                    <>
                      <button onClick={() => props.onToggleExpand(selectedNode.noteId)}>
                        {props.expandedNoteIds.includes(selectedNode.noteId) ? "Collapse" : "Expand"}
                      </button>
                      <button onClick={() => props.onFocusNote(selectedNode.noteId)}>Focus</button>
                      <button onClick={() => setLinkSource(selectedNode.noteId)}>Link from</button>
                    </>
                  )}
                  <button onClick={props.onClearFocus}>Clear</button>
                </div>
              </div>
            )}

        {props.suggestions.length > 0 && (
          <div className="suggestions-panel">
            <p className="eyebrow">AI SUGGESTIONS</p>
            {props.suggestions.map((suggestion) => (
              <button key={`${suggestion.source}-${suggestion.target}`} onClick={() => props.onAcceptSuggestion(suggestion)}>
                <strong>{suggestion.source} -&gt; {suggestion.target}</strong>
                <span>{suggestion.reason}</span>
                <em>Click to create this link</em>
              </button>
            ))}
          </div>
        )}
      </div>

      <footer className="graph-footer">
        {linkSource ? <span>Choose a target note for {linkSource}; the red line previews the new connection.</span> : <span>Drag nodes | wheel to zoom | drag empty space to pan | double click note to expand</span>}
      </footer>
    </aside>
  );
}

function GraphEdgeLine({ edge, layout, selectedNodeId }: { edge: GraphEdge; layout: Map<string, Point>; selectedNodeId: string | null }) {
  const source = layout.get(edge.source);
  const target = layout.get(edge.target);
  if (!source || !target) {
    return null;
  }
  const midX = (source.x + target.x) / 2;
  const midY = (source.y + target.y) / 2;
  const curve = edge.kind === "manual" ? 42 : edge.kind === "tag" ? -28 : 18;
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const length = Math.hypot(dx, dy) || 1;
  const control = {
    x: midX + (-dy / length) * curve,
    y: midY + (dx / length) * curve
  };
  return (
    <path
      className={`graph-edge ${edge.kind} ${selectedNodeId && (edge.source === selectedNodeId || edge.target === selectedNodeId) ? "connected" : ""} ${selectedNodeId && edge.source !== selectedNodeId && edge.target !== selectedNodeId ? "dimmed" : ""}`}
      d={`M ${source.x} ${source.y} Q ${control.x} ${control.y} ${target.x} ${target.y}`}
    />
  );
}

function layoutGraph(nodes: GraphNode[], edges: GraphEdge[]): Map<string, Point> {
  const layout = new Map<string, Point>();
  const noteNodes = nodes.filter((node) => node.kind === "note");
  const headingNodes = nodes.filter((node) => node.kind === "heading");
  const degree = new Map<string, number>();
  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) || 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) || 0) + 1);
  }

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

function goldenAngle(index: number): number {
  return index * Math.PI * (3 - Math.sqrt(5));
}

function hash(value: string): number {
  return value.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function slugViewId(name: string, timestamp: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}-${Date.parse(timestamp)}`;
}

function buildNodeStats(edges: GraphEdge[], selectedNodeId: string | null): { degree: Map<string, number>; neighbors: Set<string> } {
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

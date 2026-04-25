import { describe, expect, it } from "vitest";
import type { NoteDocument } from "../../shared/types.js";
import { GraphService } from "./GraphService.js";

const baseNote = (note: Partial<NoteDocument> & Pick<NoteDocument, "id" | "title">): NoteDocument => ({
  relativePath: `${note.id}.md`,
  folder: "",
  tags: [],
  headings: [],
  updatedAt: "2026-04-25T00:00:00.000Z",
  content: "",
  frontmatter: {},
  links: [],
  ...note
});

describe("GraphService", () => {
  it("builds link, tag, manual, and heading edges", () => {
    const service = new GraphService();
    const documents = [
      baseNote({
        id: "Alpha",
        title: "Alpha",
        tags: ["mvp"],
        links: [{ target: "Beta", raw: "[[Beta]]" }],
        headings: [{ id: "Alpha#overview-1", noteId: "Alpha", level: 1, text: "Overview", line: 1 }]
      }),
      baseNote({ id: "Beta", title: "Beta", tags: ["mvp"] })
    ];

    const graph = service.buildGraph(
      documents,
      [{ source: "Beta", target: "Alpha", createdAt: "2026-04-25T00:00:00.000Z" }],
      { expandedNoteIds: ["Alpha"] }
    );

    expect(graph.nodes.map((node) => node.id)).toContain("Alpha#overview-1");
    expect(graph.edges.map((edge) => edge.kind)).toEqual(expect.arrayContaining(["link", "backlink", "tag", "manual", "contains"]));
  });

  it("applies focus depth filtering", () => {
    const service = new GraphService();
    const documents = [
      baseNote({ id: "A", title: "A", links: [{ target: "B", raw: "[[B]]" }] }),
      baseNote({ id: "B", title: "B", links: [{ target: "C", raw: "[[C]]" }] }),
      baseNote({ id: "C", title: "C" })
    ];

    const graph = service.buildGraph(documents, [], { focusNoteId: "A", depth: 1 });
    expect(graph.nodes.map((node) => node.id).sort()).toEqual(["A", "B"]);
  });
});

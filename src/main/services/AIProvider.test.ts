import { describe, expect, it } from "vitest";
import type { NoteDocument } from "../../shared/types.js";
import { HeuristicAIProvider } from "./AIProvider.js";

const note = (partial: Partial<NoteDocument> & Pick<NoteDocument, "id" | "title" | "content">): NoteDocument => ({
  relativePath: `${partial.id}.md`,
  folder: "",
  tags: [],
  headings: [],
  updatedAt: "2026-04-25T00:00:00.000Z",
  frontmatter: {},
  links: [],
  ...partial
});

describe("HeuristicAIProvider", () => {
  it("suggests missing links from shared tags and concepts", async () => {
    const provider = new HeuristicAIProvider();
    const suggestions = await provider.suggestLinks("Index", [
      note({ id: "Index", title: "Index", tags: ["graph"], content: "A neural workspace for knowledge graphs." }),
      note({ id: "Graph", title: "Graph", tags: ["graph"], content: "Knowledge graph workspace and links." }),
      note({ id: "Cooking", title: "Cooking", tags: ["food"], content: "Pasta and sauce." })
    ]);

    expect(suggestions).toEqual([
      expect.objectContaining({
        source: "Index",
        target: "Graph"
      })
    ]);
  });
});

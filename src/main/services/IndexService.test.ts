import { describe, expect, it } from "vitest";
import { IndexService, normalizeNoteId } from "./IndexService.js";

describe("IndexService", () => {
  it("parses frontmatter, headings, tags, wiki links, and aliases", () => {
    const service = new IndexService();
    const parsed = service.parseMarkdown(
      "Projects/Noxidian",
      [
        "---",
        "title: Neural Workspace",
        "tags: product, graph",
        "---",
        "# Overview",
        "Connect [[Ideas]] and [[Roadmap|the roadmap]].",
        "Ship #mvp notes."
      ].join("\n"),
      "Noxidian"
    );

    expect(parsed.title).toBe("Neural Workspace");
    expect(parsed.frontmatter.tags).toBe("product, graph");
    expect(parsed.headings).toMatchObject([{ text: "Overview", level: 1, line: 1 }]);
    expect(parsed.links).toEqual([
      { target: "Ideas", alias: undefined, raw: "[[Ideas]]" },
      { target: "Roadmap", alias: "the roadmap", raw: "[[Roadmap|the roadmap]]" }
    ]);
    expect(parsed.tags).toEqual(["graph", "mvp", "product"]);
  });

  it("normalizes note ids across paths and extensions", () => {
    expect(normalizeNoteId("\\Inbox\\Idea.md")).toBe("Inbox/Idea");
  });
});

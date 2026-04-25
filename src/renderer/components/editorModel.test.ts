import { describe, expect, it } from "vitest";
import type { NoteSummary } from "../../shared/types";
import { escapeHtml, findWikiLinkCompletionBounds, formatWikiLink, rankWikiLinkSuggestions, renderMarkdown } from "./editorModel";

const note = (id: string, title = id): NoteSummary => ({
  id,
  title,
  relativePath: `${id}.md`,
  folder: "",
  tags: [],
  headings: [],
  updatedAt: "2026-04-25T00:00:00.000Z"
});

describe("editor model", () => {
  it("detects wiki-link completion bounds", () => {
    expect(findWikiLinkCompletionBounds("Link [[Al", 9)).toEqual({ query: "Al", start: 5, end: 9 });
    expect(findWikiLinkCompletionBounds("Link [[Alpha]]", 14)).toBeNull();
    expect(findWikiLinkCompletionBounds("Link [[Alpha|", 13)).toBeNull();
  });

  it("ranks and formats wiki-link suggestions", () => {
    const suggestions = rankWikiLinkSuggestions([note("Beta"), note("Alpha"), note("Archive/Alpine", "Alpine")], "al");
    expect(suggestions.map((item) => item.title)).toEqual(["Alpha", "Alpine"]);
    expect(formatWikiLink(note("Alpha"))).toBe("[[Alpha]]");
    expect(formatWikiLink(note("Archive/Alpine", "Alpine"))).toBe("[[Archive/Alpine|Alpine]]");
  });

  it("escapes HTML before rendering markdown", () => {
    expect(escapeHtml("<script>")).toBe("&lt;script&gt;");
    expect(renderMarkdown("# Hello <script>\n\n[[Alpha|A]] #tag")).toContain("&lt;script&gt;");
    expect(renderMarkdown("[[Alpha|A]]")).toContain('<span class="wiki-link">A</span>');
  });
});

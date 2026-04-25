import type { Heading, NoteDocument, NoteId, WikiLink } from "../../shared/types.js";

export interface ParsedMarkdown {
  title: string;
  frontmatter: Record<string, string>;
  links: WikiLink[];
  headings: Heading[];
  tags: string[];
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const LINK_RE = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
const TAG_RE = /(^|\s)#([A-Za-z0-9_/-]+)/g;
const HEADING_RE = /^(#{1,6})\s+(.+)$/;

export class IndexService {
  parseMarkdown(noteId: NoteId, content: string, fallbackTitle: string): ParsedMarkdown {
    const { frontmatter, body } = this.parseFrontmatter(content);
    const links = this.parseLinks(content);
    const headings = this.parseHeadings(noteId, body);
    const tags = this.parseTags(body, frontmatter);
    const title = String(frontmatter.title || headings[0]?.text || fallbackTitle);

    return {
      title,
      frontmatter,
      links,
      headings,
      tags
    };
  }

  buildDocument(noteId: NoteId, relativePath: string, content: string, updatedAt: string): NoteDocument {
    const folder = relativePath.includes("/") ? relativePath.slice(0, relativePath.lastIndexOf("/")) : "";
    const fallbackTitle = relativePath.split("/").pop()?.replace(/\.md$/i, "") || noteId;
    const parsed = this.parseMarkdown(noteId, content, fallbackTitle);

    return {
      id: noteId,
      title: parsed.title,
      relativePath,
      folder,
      tags: parsed.tags,
      headings: parsed.headings,
      updatedAt,
      content,
      frontmatter: parsed.frontmatter,
      links: parsed.links
    };
  }

  private parseFrontmatter(content: string): { frontmatter: Record<string, string>; body: string } {
    const match = content.match(FRONTMATTER_RE);
    if (!match) {
      return { frontmatter: {}, body: content };
    }

    const frontmatter: Record<string, string> = {};
    for (const line of match[1].split(/\r?\n/)) {
      const separator = line.indexOf(":");
      if (separator === -1) {
        continue;
      }
      const key = line.slice(0, separator).trim();
      const value = line.slice(separator + 1).trim().replace(/^["']|["']$/g, "");
      if (key) {
        frontmatter[key] = value;
      }
    }

    return {
      frontmatter,
      body: content.slice(match[0].length)
    };
  }

  private parseLinks(content: string): WikiLink[] {
    const links: WikiLink[] = [];
    for (const match of content.matchAll(LINK_RE)) {
      links.push({
        target: normalizeNoteId(match[1]),
        alias: match[2]?.trim(),
        raw: match[0]
      });
    }
    return links;
  }

  private parseHeadings(noteId: NoteId, body: string): Heading[] {
    const headings: Heading[] = [];
    const lines = body.split(/\r?\n/);
    lines.forEach((line, index) => {
      const match = line.match(HEADING_RE);
      if (!match) {
        return;
      }
      const text = match[2].trim();
      headings.push({
        id: `${noteId}#${slugify(text)}-${index + 1}`,
        noteId,
        level: match[1].length,
        text,
        line: index + 1
      });
    });
    return headings;
  }

  private parseTags(body: string, frontmatter: Record<string, string>): string[] {
    const tags = new Set<string>();
    const fmTags = frontmatter.tags || frontmatter.tag;
    if (fmTags) {
      fmTags
        .split(",")
        .map((tag) => tag.trim().replace(/^#/, ""))
        .filter(Boolean)
        .forEach((tag) => tags.add(tag));
    }

    for (const match of body.matchAll(TAG_RE)) {
      tags.add(match[2]);
    }

    return Array.from(tags).sort((a, b) => a.localeCompare(b));
  }
}

export function normalizeNoteId(value: string): NoteId {
  return value
    .trim()
    .replace(/\\/g, "/")
    .replace(/\.md$/i, "")
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

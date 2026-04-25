import { createInterface } from "node:readline";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const vaultRoot = process.env.NOXIDIAN_VAULT ? path.resolve(process.env.NOXIDIAN_VAULT) : null;

const tools = [
  {
    name: "vault.list_notes",
    description: "List Markdown notes in the configured Noxidian vault.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "note.read",
    description: "Read one Markdown note by note id.",
    inputSchema: {
      type: "object",
      properties: { noteId: { type: "string" } },
      required: ["noteId"]
    }
  },
  {
    name: "search.notes",
    description: "Search note titles and contents.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string" } },
      required: ["query"]
    }
  },
  {
    name: "graph.get",
    description: "Return note nodes and wiki-link edges for the vault.",
    inputSchema: { type: "object", properties: {} }
  }
];

const rl = createInterface({ input: process.stdin });
rl.on("line", async (line) => {
  if (!line.trim()) {
    return;
  }
  try {
    const request = JSON.parse(line);
    const result = await handleRequest(request);
    process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: request.id, result })}\n`);
  } catch (error) {
    process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32000, message: error.message } })}\n`);
  }
});

async function handleRequest(request) {
  if (request.method === "initialize") {
    return {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "noxidian-mcp", version: "0.1.0" }
    };
  }
  if (request.method === "tools/list") {
    return { tools };
  }
  if (request.method === "tools/call") {
    return callTool(request.params?.name, request.params?.arguments || {});
  }
  return {};
}

async function callTool(name, args) {
  const notes = await loadNotes();
  if (name === "vault.list_notes") {
    return asText(notes.map(({ content: _content, ...note }) => note));
  }
  if (name === "note.read") {
    const note = notes.find((item) => item.id === normalizeNoteId(args.noteId));
    return asText(note || null);
  }
  if (name === "search.notes") {
    const query = String(args.query || "").toLowerCase();
    return asText(notes.filter((note) => note.title.toLowerCase().includes(query) || note.content.toLowerCase().includes(query)));
  }
  if (name === "graph.get") {
    return asText({
      nodes: notes.map((note) => ({ id: note.id, label: note.title })),
      edges: notes.flatMap((note) =>
        parseLinks(note.content)
          .filter((target) => notes.some((candidate) => candidate.id === target))
          .map((target) => ({ source: note.id, target, kind: "link" }))
      )
    });
  }
  throw new Error(`Unknown tool: ${name}`);
}

async function loadNotes() {
  if (!vaultRoot) {
    throw new Error("NOXIDIAN_VAULT is required.");
  }
  const files = await listMarkdownFiles(vaultRoot);
  return Promise.all(files.map(async (filePath) => {
    const relativePath = toPosix(path.relative(vaultRoot, filePath));
    const content = await readFile(filePath, "utf8");
    return {
      id: normalizeNoteId(relativePath),
      title: firstHeading(content) || path.basename(relativePath, ".md"),
      relativePath,
      content
    };
  }));
}

async function listMarkdownFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".noxidian" || entry.name === "node_modules" || entry.name.startsWith(".")) {
      continue;
    }
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listMarkdownFiles(entryPath));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      files.push(entryPath);
    }
  }
  return files;
}

function asText(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function parseLinks(content) {
  return Array.from(content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)).map((match) => normalizeNoteId(match[1]));
}

function firstHeading(content) {
  return content.match(/^#\s+(.+)$/m)?.[1]?.trim();
}

function normalizeNoteId(value) {
  return value.trim().replace(/\\/g, "/").replace(/\.md$/i, "").replace(/^\/+/, "").replace(/\/+/g, "/");
}

function toPosix(value) {
  return value.replace(/\\/g, "/");
}

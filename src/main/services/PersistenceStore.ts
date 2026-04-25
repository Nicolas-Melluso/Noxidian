import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

type Validator<T> = (value: unknown) => T | null;

const writeQueues = new Map<string, Promise<unknown>>();

export async function atomicWriteText(filePath: string, content: string): Promise<void> {
  await enqueueWrite(filePath, async () => {
    await mkdir(path.dirname(filePath), { recursive: true });
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tempPath, content, "utf8");
    await rename(tempPath, filePath);
  });
}

export async function readJsonFile<T>(filePath: string, fallback: T, validate?: Validator<T>): Promise<T> {
  try {
    const parsed = JSON.parse(await readFile(filePath, "utf8")) as unknown;
    if (!validate) {
      return parsed as T;
    }
    return validate(parsed) ?? fallback;
  } catch (error) {
    if (error instanceof SyntaxError) {
      await quarantineFile(filePath);
    }
    return fallback;
  }
}

export async function writeJsonFile<T>(filePath: string, value: T): Promise<T> {
  await atomicWriteText(filePath, JSON.stringify(value, null, 2));
  return value;
}

async function enqueueWrite(filePath: string, action: () => Promise<void>): Promise<void> {
  const previous = writeQueues.get(filePath) ?? Promise.resolve();
  const next = previous.then(action, action);
  writeQueues.set(filePath, next.finally(() => {
    if (writeQueues.get(filePath) === next) {
      writeQueues.delete(filePath);
    }
  }));
  await next;
}

async function quarantineFile(filePath: string): Promise<void> {
  try {
    await rename(filePath, `${filePath}.corrupt-${Date.now()}`);
  } catch {
    // If quarantine fails, keep falling back to a safe default.
  }
}

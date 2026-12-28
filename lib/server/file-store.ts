import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NewMessage, Store } from "./store";

type StoredVisitor = {
  id: string;
  serial: number;
  deviceHash: string;
  city: string | null;
  country: string | null;
  firstSeen: string;
};
type StoredMessage = NewMessage & { createdAt: string; emailedAt: string | null };

const HOUR = 60 * 60 * 1000;
const folder = path.join(/* turbopackIgnore: true */ process.cwd(), ".data");

// Each route can be bundled with its own copy of this module, so the queue lives on globalThis.
const shared = globalThis as typeof globalThis & { __portfolioFileQueue?: Promise<unknown> };

function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const result = (shared.__portfolioFileQueue ?? Promise.resolve()).then(task, task);
  shared.__portfolioFileQueue = result.catch(() => undefined);
  return result;
}

async function read<T>(name: string): Promise<T[]> {
  try {
    return JSON.parse(await readFile(path.join(folder, name), "utf8")) as T[];
  } catch (error) {
    // Only a missing file counts as empty. A damaged one must not be silently replaced.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function write(name: string, rows: unknown[]): Promise<void> {
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, ".gitignore"), "*\n");
  const target = path.join(folder, name);
  const draft = `${target}.${randomUUID()}.tmp`;
  await writeFile(draft, JSON.stringify(rows, null, 2));
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(draft, target);
      return;
    } catch (error) {
      // Windows refuses the swap for a moment while a scanner or editor has the file open.
      if (attempt === 5) {
        await rm(draft, { force: true });
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt));
    }
  }
}

export const fileStore: Store = {
  recordVisit({ cookieId, deviceHash, city, country }) {
    return inTurn(async () => {
      const visitors = await read<StoredVisitor>("visitors.json");
      let visitor =
        visitors.find((row) => row.id === cookieId) ?? visitors.find((row) => row.deviceHash === deviceHash);
      if (!visitor) {
        const serial = visitors.reduce((highest, row) => Math.max(highest, row.serial), 0) + 1;
        visitor = { id: randomUUID(), serial, deviceHash, city, country, firstSeen: new Date().toISOString() };
        visitors.push(visitor);
        await write("visitors.json", visitors);
      }
      return {
        id: visitor.id,
        serial: visitor.serial,
        city: visitor.city,
        country: visitor.country,
        total: visitors.length,
      };
    });
  },

  saveMessage(message, hourlyLimit) {
    return inTurn(async () => {
      const messages = await read<StoredMessage>("messages.json");
      const since = Date.now() - HOUR;
      const recent = messages.filter(
        (row) => row.senderHash === message.senderHash && Date.parse(row.createdAt) > since,
      );
      if (recent.length >= hourlyLimit) return "limited";
      messages.push({ ...message, createdAt: new Date().toISOString(), emailedAt: null });
      await write("messages.json", messages);
      return "saved";
    });
  },

  markEmailed(messageId) {
    return inTurn(async () => {
      const messages = await read<StoredMessage>("messages.json");
      const message = messages.find((row) => row.id === messageId);
      if (!message) return;
      message.emailedAt = new Date().toISOString();
      await write("messages.json", messages);
    });
  },
};

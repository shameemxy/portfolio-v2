import { onVercel } from "./env";

export type VisitInput = {
  cookieId: string | null;
  deviceHash: string;
  city: string | null;
  country: string | null;
};

export type VisitRecord = {
  id: string;
  serial: number;
  city: string | null;
  country: string | null;
  total: number;
};

export type NewMessage = {
  id: string;
  name: string;
  contact: string;
  details: string;
  intent: string;
  source: string;
  senderHash: string;
};

export interface Store {
  /** Cookie match first, then device hash, then one new row. The stored place never changes. */
  recordVisit(input: VisitInput): Promise<VisitRecord>;
  /** Checks the hourly limit and saves as one step, so parallel sends can't pass it together. */
  saveMessage(message: NewMessage, hourlyLimit: number): Promise<"saved" | "limited">;
  markEmailed(messageId: string): Promise<void>;
}

/** Null when there is nowhere durable to write: on Vercel without a database. */
export async function getStore(): Promise<Store | null> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return (await import("./neon-store")).neonStore(url);
  if (onVercel()) return null;
  return (await import("./file-store")).fileStore;
}

import { site } from "@/lib/site";
import { INTENTS, type ContactDraft, type FieldName } from "./fields";

export type SendResult =
  | { ok: true; delivery: "sent" | "saved" }
  | { ok: false; message: string; fields: Partial<Record<FieldName, string>>; mailto: string };

// Windows drops mailto links beyond roughly 2,000 characters without saying so.
const MAILTO_MAX = 1900;

export function buildMailto(draft: ContactDraft): string {
  const subject = `${INTENTS[draft.intent]}: ${draft.name}`;
  const link = (details: string) =>
    `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
      `${details}\n\n${draft.name}\n${draft.contact}`,
    )}`;

  let href = link(draft.details);
  let letters = Array.from(draft.details);
  while (href.length > MAILTO_MAX && letters.length > 0) {
    letters = letters.slice(0, Math.floor(letters.length * 0.85));
    href = link(`${letters.join("")}\n[Shortened to fit. Paste the rest here.]`);
  }
  return href;
}

export async function sendContact(draft: ContactDraft, website = ""): Promise<SendResult> {
  const fail = (message: string, fields: Partial<Record<FieldName, string>> = {}): SendResult => ({
    ok: false,
    message,
    fields,
    mailto: buildMailto(draft),
  });

  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, website }),
      signal: AbortSignal.timeout(20_000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.status === "ok") return { ok: true, delivery: result.delivery };
    return fail(result?.message ?? "The message was not sent because the server had a problem.", result?.fields);
  } catch {
    return fail("The site couldn't confirm that your message arrived. Check your connection, or use email instead.");
  }
}

export const deliveryText = (delivery: "sent" | "saved") =>
  delivery === "sent"
    ? "Sent. Your message is in Shameem's inbox."
    : "Saved. Your message is stored for Shameem to read.";

import { INTENTS } from "@/components/contact/fields";
import type { ContactMessage } from "./contact-schema";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => ENTITIES[character]);

export async function emailMessage(id: string, message: ContactMessage): Promise<"sent" | "failed" | "off"> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.CONTACT_FROM?.trim();
  const to = process.env.CONTACT_TO?.trim();
  if (!key || !from || !to) return "off";

  const rows: [string, string][] = [
    ["Name", message.name],
    ["Reach them at", message.contact],
    ["About", INTENTS[message.intent]],
    ["Sent from", message.source],
  ];
  const text = `${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\n${message.details}`;
  const html =
    rows.map(([label, value]) => `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>`).join("") +
    `<p style="white-space:pre-wrap">${escapeHtml(message.details)}</p>`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify({
        from,
        to: [to],
        ...(message.contact.includes("@") ? { reply_to: message.contact } : {}),
        subject: `${INTENTS[message.intent]}: ${message.name}`,
        text,
        html,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error(`Contact email was refused with status ${response.status}`);
    return response.ok ? "sent" : "failed";
  } catch {
    console.error("Contact email could not be sent");
    return "failed";
  }
}

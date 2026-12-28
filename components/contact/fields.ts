// One set of rules for the form, the terminal and the server.

export const INTENTS = {
  role: "Hiring for a role",
  build: "Custom build",
  crm: "Custom CRM",
  website: "Website + SEO",
  agent: "AI agent",
  general: "General message",
} as const;

export const SOURCES = ["contact-form", "terminal"] as const;

export type Intent = keyof typeof INTENTS;
export type Source = (typeof SOURCES)[number];
export type FieldName = "name" | "contact" | "details";
export type ContactDraft = Record<FieldName, string> & { intent: Intent; source: Source };
export type Checked = { ok: true; value: string } | { ok: false; error: string };

export const LIMITS = { name: 80, contact: 254, details: 2000 } as const;

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

function checkName(raw: string): Checked {
  const value = raw.replace(/[\p{Cc}\s]+/gu, " ").trim();
  if (value.length < 2) return { ok: false, error: "Enter your name, at least 2 characters." };
  if (value.length > LIMITS.name) return { ok: false, error: `Keep the name under ${LIMITS.name} characters.` };
  return { ok: true, value };
}

function checkContact(raw: string): Checked {
  const value = raw.trim();
  if (value.length > LIMITS.contact) return { ok: false, error: "That address is too long." };
  if (value.includes("@")) {
    return EMAIL.test(value)
      ? { ok: true, value }
      : { ok: false, error: "That email doesn't look complete. Check it and try again." };
  }
  const number = value.replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (/^\+[1-9]\d{7,14}$/.test(number)) return { ok: true, value: number };
  return {
    ok: false,
    error: /^\+?\d{6,}$/.test(number)
      ? "Start the WhatsApp number with + and the country code."
      : "Enter an email, or a WhatsApp number starting with + and the country code.",
  };
}

function checkDetails(raw: string): Checked {
  const value = raw.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n\t]/gu, "").trim();
  if (value.length < 10) return { ok: false, error: "Add a little more detail, at least 10 characters." };
  if (value.length > LIMITS.details) {
    return { ok: false, error: `Keep the details under ${LIMITS.details.toLocaleString("en-US")} characters.` };
  }
  return { ok: true, value };
}

export const checkField: Record<FieldName, (raw: string) => Checked> = {
  name: checkName,
  contact: checkContact,
  details: checkDetails,
};

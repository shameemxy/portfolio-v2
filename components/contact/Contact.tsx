"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { site } from "@/lib/site";
import { checkField, LIMITS, type FieldName } from "./fields";
import { deliveryText, sendContact, type SendResult } from "./submit";
import s from "./contact.module.css";

const MODES = {
  role: {
    tab: "Hire for a Role",
    intro: "Tell me about the role and what the team needs built. The resume and the code behind every project are here to check first.",
    label: "About the role",
    hint: "Title, team, location or remote, and a link to the listing if there is one.",
  },
  build: {
    tab: "Start a Custom Build",
    intro: "Describe what you want built and who will use it. A few plain sentences are enough to start.",
    label: "About the project",
    hint: "What it should do, who it's for, and what you use today.",
  },
} as const;

type Mode = keyof typeof MODES;
const FIELDS: FieldName[] = ["name", "contact", "details"];
const EMPTY = { name: "", contact: "", details: "" };

export function Contact() {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<Mode>("role");
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);
  const [copied, setCopied] = useState("");
  const text = MODES[mode];

  const focusField = (name: FieldName) => form.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();

  function change(name: FieldName, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    if (errors[name]) {
      const checked = checkField[name](value);
      setErrors((current) => ({ ...current, [name]: checked.ok ? undefined : checked.error }));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const website = String(new FormData(event.currentTarget).get("website") ?? "");
    const clean = { ...EMPTY };
    const found: Partial<Record<FieldName, string>> = {};
    for (const name of FIELDS) {
      const checked = checkField[name](values[name]);
      if (checked.ok) clean[name] = checked.value;
      else found[name] = checked.error;
    }
    setErrors(found);
    setResult(null);
    const first = FIELDS.find((name) => found[name]);
    if (first) return focusField(first);

    setSending(true);
    const sent = await sendContact({ ...clean, intent: mode, source: "contact-form" }, website);
    setSending(false);
    setResult(sent);
    if (sent.ok) setValues(EMPTY);
    else setErrors(sent.fields);
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied("Copied");
    } catch {
      // Clipboard access can be blocked, so select the address for a manual copy instead.
      const address = document.getElementById(`${id}-email`);
      if (address) getSelection()?.selectAllChildren(address);
      setCopied("Selected, press Ctrl C");
    }
    setTimeout(() => setCopied(""), 2500);
  }

  const describe = (name: FieldName, hint?: boolean) =>
    [hint && `${id}-${name}-hint`, errors[name] && `${id}-${name}-error`].filter(Boolean).join(" ") || undefined;

  const shared = (name: FieldName, hint?: boolean) => ({
    id: `${id}-${name}`,
    name,
    value: values[name],
    maxLength: LIMITS[name],
    required: true,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": describe(name, hint),
  });

  const error = (name: FieldName) =>
    errors[name] && (
      <p id={`${id}-${name}-error`} className={s.error}>
        {errors[name]}
      </p>
    );

  return (
    <section id="contact" className={s.section} aria-labelledby="contact-title">
      <div className={`wrap ${s.grid}`}>
        <div className={s.side}>
          <h2 id="contact-title" className="section-title">
            Tell me what you need
          </h2>
          <p className={s.intro}>{text.intro}</p>

          <div className={s.email}>
            <a id={`${id}-email`} href={`mailto:${site.email}`}>
              {site.email}
            </a>
            <button type="button" className="btn btn-line" onClick={copyEmail}>
              Copy
            </button>
            <span role="status" className={s.copied}>
              {copied}
            </span>
          </div>
          <ul className={s.links}>
            <li>
              <a className="link" href={site.resume} target="_blank" rel="noopener noreferrer">
                Resume (PDF)
              </a>
            </li>
            <li>
              <a className="link" href={site.github} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </li>
            <li>
              <a className="link" href={site.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn
              </a>
            </li>
          </ul>
        </div>

        <form ref={form} className={s.form} onSubmit={submit} noValidate>
          <fieldset className={s.switch}>
            <legend className="sr-only">What is this about?</legend>
            {(Object.keys(MODES) as Mode[]).map((key) => (
              <label key={key}>
                <input type="radio" name="mode" value={key} checked={mode === key} onChange={() => setMode(key)} />
                <span>{MODES[key].tab}</span>
              </label>
            ))}
          </fieldset>

          <div className={s.field}>
            <label htmlFor={`${id}-name`}>Your name</label>
            <input {...shared("name")} autoComplete="name" onChange={(event) => change("name", event.target.value)} />
            {error("name")}
          </div>

          <div className={s.field}>
            <label htmlFor={`${id}-contact`}>Email or WhatsApp number</label>
            <p id={`${id}-contact-hint`} className={s.hint}>
              Start a number with + and the country code.
            </p>
            <input
              {...shared("contact", true)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => change("contact", event.target.value)}
            />
            {error("contact")}
          </div>

          <div className={s.field}>
            <label htmlFor={`${id}-details`}>{text.label}</label>
            <p id={`${id}-details-hint`} className={s.hint}>
              {text.hint}
            </p>
            <textarea {...shared("details", true)} rows={5} onChange={(event) => change("details", event.target.value)} />
            {error("details")}
          </div>

          <div className={s.trap} aria-hidden="true">
            <label>
              Leave this empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          <button type="submit" className="btn btn-primary" aria-disabled={sending || undefined}>
            {sending ? "Sending" : "Send message"}
          </button>

          <div role="status" className={s.result}>
            {result?.ok && <p>{deliveryText(result.delivery)}</p>}
            {result && !result.ok && (
              <p>
                {result.message}{" "}
                <a className="link" href={result.mailto}>
                  Open it in your email app
                </a>{" "}
                with your text filled in.
              </p>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}

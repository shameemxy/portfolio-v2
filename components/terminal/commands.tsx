"use client";

import type { ReactNode } from "react";
import { placeLabel, serialLabel, useVisitor } from "@/hooks/useVisitor";
import { achievements } from "@/lib/achievements";
import { projects } from "@/lib/projects";
import { site } from "@/lib/site";
import type { Intent } from "@/components/contact/fields";
import s from "./terminal.module.css";

export const PROMPT = "shameem@xy:~$";

export const CHIPS: { label: string; intent: Intent }[] = [
  { label: "Build me a custom CRM", intent: "crm" },
  { label: "Build me a website + SEO", intent: "website" },
  { label: "Build me an AI agent", intent: "agent" },
  { label: "Hiring for a Software / AI role", intent: "role" },
];

export const COMMANDS = {
  help: "List every command",
  whoami: "Who is behind this",
  projects: "Every project, with links",
  stack: "Tools, and where each one was used",
  achievements: "Prizes and awards",
  resume: "One page, PDF",
  beary: "The language model in progress",
  visitors: "Your number and the total",
  artifact: "Go to your keepsake",
  contact: "Send a message from here",
  clear: "Empty the screen",
} as const;

export type Command = keyof typeof COMMANDS;
export const commandNames = Object.keys(COMMANDS) as Command[];
export const isCommand = (word: string): word is Command => Object.hasOwn(COMMANDS, word);

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** Buttons with data-run are handled by the panel, so output never holds a stale handler. */
export function Run({ command }: { command: Command }) {
  return (
    <button type="button" className={s.run} data-run={command}>
      {command}
    </button>
  );
}

function Help() {
  return (
    <dl className={s.pairs}>
      {commandNames.map((name) => (
        <div key={name}>
          <dt>
            <Run command={name} />
          </dt>
          <dd>{COMMANDS[name]}</dd>
        </div>
      ))}
    </dl>
  );
}

function Projects() {
  return (
    <ul className={s.items}>
      {projects.map((project) => (
        <li key={project.slug}>
          <a href={`#project-${project.slug}`}>{project.name}</a>
          <span>{project.summary}</span>
        </li>
      ))}
    </ul>
  );
}

function Stack() {
  const used = new Map<string, string[]>();
  for (const project of projects) {
    for (const tool of project.stack) used.set(tool, [...(used.get(tool) ?? []), project.name]);
  }
  const rows = [...used].sort((a, b) => b[1].length - a[1].length);
  return (
    <dl className={s.pairs}>
      {rows.map(([tool, names]) => (
        <div key={tool}>
          <dt>{tool}</dt>
          <dd>{names.join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}

function Achievements() {
  return (
    <>
      <ul className={s.items}>
        {achievements.map((item) => (
          <li key={item.slug}>
            <strong>
              {item.result}, {item.title}
            </strong>
            <span>
              {[item.event === item.title ? null : item.event, item.project, item.date].filter(Boolean).join(", ")}
            </span>
          </li>
        ))}
      </ul>
      <p>
        <a href="#achievements">See the certificates</a>
      </p>
    </>
  );
}

function Beary() {
  const project = projects.find((item) => item.slug === "beary-ai");
  if (!project) return <p>That project is not listed right now.</p>;
  return (
    <>
      <p>{project.summary}</p>
      <ul className={s.items}>
        {project.proof.map((line) => (
          <li key={line}>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <p className={s.links}>
        <a href={`#project-${project.slug}`}>Open the project</a>
        {project.site && <Out href={project.site.href}>{project.site.label}</Out>}
      </p>
    </>
  );
}

function Visitors() {
  const { status, visitor } = useVisitor();
  if (status === "loading") return <p>Checking the counter.</p>;
  if (!visitor) return <p>The visitor counter isn&apos;t available right now.</p>;
  const place = placeLabel(visitor);
  return (
    <p>
      You are visitor {serialLabel(visitor.serial)}
      {place && ` from ${place}`}. {visitor.total.toLocaleString("en-IN")} unique{" "}
      {visitor.total === 1 ? "visitor" : "visitors"} so far. Reloads don&apos;t count twice.
    </p>
  );
}

export function commandOutput(command: Exclude<Command, "clear" | "contact">): ReactNode {
  switch (command) {
    case "help":
      return <Help />;
    case "whoami":
      return (
        <>
          <p>
            {site.name}. {site.role}, based in Mangaluru, India.
          </p>
          <p className={s.links}>
            <Out href={site.github}>GitHub</Out>
            <Out href={site.linkedin}>LinkedIn</Out>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
        </>
      );
    case "projects":
      return <Projects />;
    case "stack":
      return <Stack />;
    case "achievements":
      return <Achievements />;
    case "resume":
      return (
        <p>
          <Out href={site.resume}>Open the resume (PDF)</Out>
        </p>
      );
    case "beary":
      return <Beary />;
    case "visitors":
      return <Visitors />;
    case "artifact":
      return (
        <p>
          Taking you to <a href="#keepsake">your keepsake</a>.
        </p>
      );
  }
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

export function nearestCommand(word: string): Command | null {
  const started = word.length >= 2 ? commandNames.find((name) => name.startsWith(word)) : undefined;
  if (started) return started;
  const [best] = commandNames
    .map((name) => ({ name, steps: distance(word, name) }))
    .sort((a, b) => a.steps - b.steps);
  return best.steps <= Math.max(2, Math.floor(best.name.length / 3)) ? best.name : null;
}

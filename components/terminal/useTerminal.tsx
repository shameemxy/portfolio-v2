"use client";

import { useRef, useState, type ReactNode } from "react";
import { checkField, INTENTS, type FieldName, type Intent } from "@/components/contact/fields";
import { deliveryText, sendContact } from "@/components/contact/submit";
import { COMMANDS, commandNames, commandOutput, isCommand, nearestCommand, Run } from "./commands";
import s from "./terminal.module.css";

export type Entry = { id: number; kind: "typed" | "output" | "problem"; node: ReactNode };
type Step = FieldName | "confirm" | "sending" | "failed";
export type Flow = { intent: Intent; step: Step; draft: Record<FieldName, string> };

const FIELDS: FieldName[] = ["name", "contact", "details"];

const QUESTION: Record<FieldName, string> = {
  name: "What's your name?",
  contact: "Where should Shameem reply? An email, or a WhatsApp number with its country code.",
  details: "What do you need? A sentence or two is enough.",
};

const ROLE_QUESTION = "What's the role? Title, team and location, or a link to the listing.";

export const STEP_LABEL: Record<Step, string> = {
  name: "Your name",
  contact: "Email or WhatsApp",
  details: "Brief details",
  confirm: "send, edit or cancel",
  sending: "Sending",
  failed: "retry or cancel",
};

const WELCOME: Entry[] = [
  {
    id: 0,
    kind: "output",
    node: (
      <p>
        Type <Run command="help" /> to see every command, or pick a prompt below to send Shameem a message.
      </p>
    ),
  },
];

export function useTerminal(goToKeepsake: () => void) {
  const [entries, setEntries] = useState<Entry[]>(WELCOME);
  const [value, setValue] = useState("");
  const [flow, setFlow] = useState<Flow | null>(null);
  const [invalid, setInvalid] = useState(false);
  const nextId = useRef(1);
  const history = useRef<string[]>([]);
  const position = useRef(0);

  function print(kind: Entry["kind"], node: ReactNode) {
    const entry = { id: nextId.current++, kind, node };
    setEntries((current) => [...current, entry].slice(-120));
  }
  const say = (text: string) => print("output", <p>{text}</p>);
  const problem = (text: string) => print("problem", <p>{text}</p>);

  function ask(field: FieldName, intent: Intent) {
    say(field === "details" && intent === "role" ? ROLE_QUESTION : QUESTION[field]);
  }

  function begin(intent: Intent, typed: string) {
    print("typed", typed);
    setValue("");
    setInvalid(false);
    setFlow({ intent, step: "name", draft: { name: "", contact: "", details: "" } });
    say("Three short questions. Nothing is sent until you confirm. Type cancel or press Esc to stop.");
    ask("name", intent);
  }

  function cancel() {
    if (!flow || flow.step === "sending") return;
    setFlow(null);
    setValue("");
    setInvalid(false);
    say("Stopped. Nothing was sent.");
  }

  function summarise(intent: Intent, draft: Flow["draft"]) {
    print(
      "output",
      <>
        <p>Check this before it goes:</p>
        <dl className={s.summary}>
          <div>
            <dt>About</dt>
            <dd>{INTENTS[intent]}</dd>
          </div>
          <div>
            <dt>Name</dt>
            <dd>{draft.name}</dd>
          </div>
          <div>
            <dt>Reply to</dt>
            <dd>{draft.contact}</dd>
          </div>
          <div>
            <dt>Details</dt>
            <dd>{draft.details}</dd>
          </div>
        </dl>
        <p>Type send, edit or cancel, or use the buttons.</p>
      </>,
    );
  }

  function edit() {
    if (!flow) return;
    setFlow({ ...flow, step: "name" });
    setValue(flow.draft.name);
    say("Change what you need. Press Enter to keep an answer as it is.");
    ask("name", flow.intent);
  }

  async function send() {
    if (!flow || flow.step === "sending") return;
    const { intent, draft } = flow;
    setValue("");
    setFlow({ ...flow, step: "sending" });
    say("Sending.");
    const result = await sendContact({ ...draft, intent, source: "terminal" });
    if (result.ok) {
      setFlow(null);
      say(deliveryText(result.delivery));
      return;
    }
    const wrong = FIELDS.find((field) => result.fields[field]);
    if (wrong) {
      setFlow({ ...flow, step: wrong });
      setValue(draft[wrong]);
      setInvalid(true);
      problem(result.fields[wrong] ?? result.message);
      return;
    }
    setFlow({ ...flow, step: "failed" });
    print(
      "problem",
      <>
        <p>{result.message}</p>
        <p>
          <a href={result.mailto}>Open it in your email app</a> with your text filled in, or type retry.
        </p>
      </>,
    );
  }

  function answer(raw: string) {
    if (!flow || flow.step === "sending") return;
    const word = raw.trim().toLowerCase();
    if (word === "cancel") {
      print("typed", raw);
      cancel();
      return;
    }

    if (flow.step === "confirm" || flow.step === "failed") {
      if (!word) return;
      print("typed", raw);
      setValue("");
      if (["send", "yes", "y", "retry"].includes(word)) void send();
      else if (["edit", "no", "n"].includes(word)) edit();
      else problem(`Type ${flow.step === "failed" ? "retry" : "send"}, edit or cancel.`);
      return;
    }

    const field = flow.step;
    const checked = checkField[field](raw);
    if (raw.trim()) print("typed", raw);
    if (!checked.ok) {
      setInvalid(true);
      problem(checked.error);
      return;
    }
    const draft = { ...flow.draft, [field]: checked.value };
    const next = FIELDS[FIELDS.indexOf(field) + 1];
    setInvalid(false);
    setFlow({ ...flow, draft, step: next ?? "confirm" });
    setValue(next ? draft[next] : "");
    if (next) ask(next, flow.intent);
    else summarise(flow.intent, draft);
  }

  function run(raw: string) {
    const typed = raw.trim();
    if (!typed) return;
    if (history.current.at(-1) !== typed) history.current.push(typed);
    position.current = history.current.length;
    setValue("");

    const word = typed.toLowerCase().split(/\s+/)[0];
    if (word === "clear") {
      setEntries([]);
      return;
    }
    if (word === "contact") {
      begin("general", typed);
      return;
    }
    print("typed", typed);
    if (isCommand(word) && word !== "clear" && word !== "contact") {
      print("output", commandOutput(word));
      if (word === "artifact") goToKeepsake();
      return;
    }
    const near = nearestCommand(word);
    print(
      "problem",
      <p>
        No command called &ldquo;{word.slice(0, 40)}&rdquo;.{" "}
        {near ? (
          <>
            Did you mean <Run command={near} />?
          </>
        ) : (
          <>
            Try <Run command="help" />.
          </>
        )}
      </p>,
    );
  }

  function recall(direction: -1 | 1) {
    const { current } = history;
    position.current = Math.min(current.length, Math.max(0, position.current + direction));
    setValue(current[position.current] ?? "");
  }

  /** Returns false when there is nothing to complete, so Tab can move focus as usual. */
  function complete(): boolean {
    const start = value.trim().toLowerCase();
    if (!start) return false;
    const matches = commandNames.filter((name) => name.startsWith(start));
    if (matches.length === 0 || matches[0] === start) return false;
    if (matches.length === 1) {
      setValue(matches[0]);
      return true;
    }
    let shared = matches[0] as string;
    while (!matches.every((name) => name.startsWith(shared))) shared = shared.slice(0, -1);
    setValue(shared);
    print(
      "output",
      <dl className={s.pairs}>
        {matches.map((name) => (
          <div key={name}>
            <dt>
              <Run command={name} />
            </dt>
            <dd>{COMMANDS[name]}</dd>
          </div>
        ))}
      </dl>,
    );
    return true;
  }

  return {
    entries,
    value,
    flow,
    invalid,
    type: (next: string) => {
      setValue(next);
      setInvalid(false);
    },
    submit: () => (flow ? answer(value) : run(value)),
    run,
    begin,
    cancel,
    edit,
    send,
    recall,
    complete,
  };
}

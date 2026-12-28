"use client";

import { useId, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { LIMITS } from "@/components/contact/fields";
import { CHIPS, isCommand, PROMPT } from "./commands";
import { STEP_LABEL, useTerminal } from "./useTerminal";
import s from "./terminal.module.css";

type Props = { aside: ReactNode; className?: string; onLeave?: () => void };

export function TerminalPanel({ aside, className = "", onLeave }: Props) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  const terminal = useTerminal(() => {
    onLeave?.();
    requestAnimationFrame(() => {
      const section = document.getElementById("keepsake");
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      section?.scrollIntoView({ behavior: still ? "auto" : "smooth" });
      section?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    });
  });
  const { entries, value, flow, invalid } = terminal;
  const step = flow?.step;

  // Moves only the log, never the page. A long answer starts at the line that asked for it.
  useLayoutEffect(() => {
    const box = log.current;
    if (!box || entries.length < 2) return;
    const typed = box.querySelectorAll<HTMLElement>("[data-typed]");
    const last = typed[typed.length - 1];
    box.scrollTop = last ? last.offsetTop - 16 : box.scrollHeight;
  }, [entries]);

  const focusInput = () => input.current?.focus({ preventScroll: true });

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && flow) {
      event.preventDefault();
      event.stopPropagation();
      terminal.cancel();
    }
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (flow || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      terminal.recall(event.key === "ArrowUp" ? -1 : 1);
    } else if (event.key === "Tab" && !event.shiftKey && terminal.complete()) {
      event.preventDefault();
    }
  }

  function onLogClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    const command = target.closest<HTMLElement>("[data-run]")?.dataset.run;
    if (command && isCommand(command)) {
      if (!flow) terminal.run(command);
      if (command === "contact") focusInput();
    } else if (target.closest('a[href^="#"]')) {
      onLeave?.();
    }
  }

  return (
    <div className={`pixel-corners ${s.frame} ${className}`} data-terminal="" onKeyDown={onKeyDown}>
      <div className={`pixel-corners ${s.panel}`}>
        <div className={s.bar}>
          <span>shameem@xy</span>
          {aside}
        </div>

        <div
          ref={log}
          className={s.log}
          role="log"
          aria-label="Terminal output"
          tabIndex={0}
          data-lenis-prevent=""
          onClick={onLogClick}
        >
          {entries.map((entry) => (
            <div key={entry.id} className={s[entry.kind]} data-typed={entry.kind === "typed" ? "" : undefined}>
              {entry.kind === "typed" ? (
                <p>
                  <span className={s.prompt}>{PROMPT}</span> {entry.node}
                </p>
              ) : (
                entry.node
              )}
            </div>
          ))}
        </div>

        <div className={s.actions}>
          {step === "confirm" || step === "failed" ? (
            <>
              <button type="button" className="btn btn-primary" onClick={() => void terminal.send()}>
                {step === "failed" ? "Try again" : "Send message"}
              </button>
              <button
                type="button"
                className={`${s.chip} ${s.short}`}
                onClick={() => {
                  terminal.edit();
                  focusInput();
                }}
              >
                Edit
              </button>
            </>
          ) : (
            // Once a brief has started, only its own chip stays, so Cancel is always in view.
            CHIPS.filter((chip) => !flow || flow.intent === chip.intent).map((chip) => (
              <button
                key={chip.intent}
                type="button"
                className={s.chip}
                aria-pressed={flow?.intent === chip.intent}
                disabled={step === "sending"}
                onClick={() => {
                  terminal.begin(chip.intent, chip.label);
                  focusInput();
                }}
              >
                {chip.label}
              </button>
            ))
          )}
          {flow && step !== "sending" && (
            <button
              type="button"
              className={`${s.chip} ${s.short}`}
              onClick={() => {
                terminal.cancel();
                focusInput();
              }}
            >
              Cancel
            </button>
          )}
        </div>

        <form
          className={s.line}
          onSubmit={(event) => {
            event.preventDefault();
            terminal.submit();
          }}
        >
          <label htmlFor={inputId} className={s.prompt}>
            {PROMPT}
          </label>
          <input
            ref={input}
            id={inputId}
            value={value}
            onChange={(event) => terminal.type(event.target.value)}
            onKeyDown={onInputKeyDown}
            aria-label={step ? STEP_LABEL[step] : "Terminal command"}
            aria-invalid={invalid || undefined}
            placeholder={step ? STEP_LABEL[step] : "help"}
            readOnly={step === "sending"}
            maxLength={step && step in LIMITS ? LIMITS[step as keyof typeof LIMITS] : 200}
            inputMode={step === "contact" ? "email" : "text"}
            enterKeyHint={flow ? "next" : "go"}
            autoComplete="off"
            autoCapitalize={step === "name" ? "words" : step === "details" ? "sentences" : "none"}
            autoCorrect="off"
            spellCheck={step === "details"}
          />
          <button type="submit" className={s.enter} disabled={step === "sending"}>
            Enter
          </button>
        </form>
      </div>
    </div>
  );
}

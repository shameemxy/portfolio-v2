"use client";

import { useEffect, useRef } from "react";
import { TerminalPanel } from "./TerminalPanel";
import s from "./terminal.module.css";

const EDITABLE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

export function TerminalDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  useEffect(() => {
    const box = dialog.current;
    if (!box) return;
    const root = document.documentElement;
    let lockedHere = false;

    const open = () => {
      if (box.open) return;
      box.showModal();
      lockedHere = !("locked" in root.dataset);
      if (lockedHere) root.dataset.locked = "";
      box.querySelector("input")?.focus({ preventScroll: true });
    };
    const onClose = () => {
      if (lockedHere) delete root.dataset.locked;
      lockedHere = false;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(EDITABLE) && !target.closest("[data-terminal]")) return;
      event.preventDefault();
      if (box.open) box.close();
      else open();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-open-terminal]")) {
        event.preventDefault();
        open();
      }
    };
    // Phones shrink this, not the layout, when the keyboard opens.
    const view = window.visualViewport;
    const fit = () => view && box.style.setProperty("--visible", `${Math.round(view.height)}px`);

    fit();
    view?.addEventListener("resize", fit);
    box.addEventListener("close", onClose);
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      onClose();
      view?.removeEventListener("resize", fit);
      box.removeEventListener("close", onClose);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-label="Terminal"
      data-lenis-prevent=""
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <TerminalPanel
        onLeave={close}
        aside={
          <button type="button" className={s.close} onClick={close}>
            Close
          </button>
        }
      />
    </dialog>
  );
}

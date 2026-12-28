"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

export type Visitor = {
  serial: number;
  total: number;
  city: string | null;
  country: string | null;
  seed: string;
};
export type VisitorState =
  | { status: "loading"; visitor: null }
  | { status: "ready"; visitor: Visitor }
  | { status: "unavailable"; visitor: null };

const LOADING: VisitorState = { status: "loading", visitor: null };
const UNAVAILABLE: VisitorState = { status: "unavailable", visitor: null };

// Module scope: every component on the page shares one request and one answer.
let state: VisitorState = LOADING;
let request: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: VisitorState) {
  state = next;
  listeners.forEach((listener) => listener());
}

async function whenShown() {
  const page = document as Document & { prerendering?: boolean };
  if (!page.prerendering) return;
  await new Promise((resolve) => page.addEventListener("prerenderingchange", resolve, { once: true }));
}

async function fetchVisitor(): Promise<VisitorState> {
  try {
    await whenShown();
    const response = await fetch("/api/visit", { method: "POST", signal: AbortSignal.timeout(12_000) });
    const { status, ...visitor } = await response.json();
    return response.ok && status === "ok" ? { status: "ready", visitor: visitor as Visitor } : UNAVAILABLE;
  } catch {
    return UNAVAILABLE;
  }
}

function load() {
  request ??= fetchVisitor().then(publish);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useVisitor(): VisitorState & { retry: () => void } {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
  useEffect(load, []);
  const retry = useCallback(() => {
    if (state.status !== "unavailable") return;
    request = null;
    publish(LOADING);
    load();
  }, []);
  return { ...current, retry };
}

export const serialLabel = (serial: number) => `#${String(serial).padStart(4, "0")}`;

export const placeLabel = ({ city, country }: Pick<Visitor, "city" | "country">) =>
  [city, country].filter(Boolean).join(", ");

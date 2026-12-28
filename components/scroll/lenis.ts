import type Lenis from "lenis";

let instance: Lenis | null = null;
let locks = 0;

export const setLenis = (lenis: Lenis | null) => {
  instance = lenis;
  if (locks) lenis?.stop();
};
export const getLenis = () => instance;

export function lockScroll() {
  locks += 1;
  document.documentElement.dataset.locked = "";
  instance?.stop();
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks) return;
  delete document.documentElement.dataset.locked;
  instance?.start();
}

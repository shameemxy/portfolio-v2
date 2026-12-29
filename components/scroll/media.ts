/** Runs `setup` while the query matches and its clean-up when it stops. Returns a function that ends both. */
export function whileMatches(query: string, setup: () => void | (() => void)) {
  const list = window.matchMedia(query);
  let stop: void | (() => void);
  const update = () => {
    stop?.();
    stop = list.matches ? setup() : undefined;
  };
  list.addEventListener("change", update);
  update();
  return () => {
    list.removeEventListener("change", update);
    stop?.();
  };
}

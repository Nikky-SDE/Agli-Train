import { useSyncExternalStore } from "react";

// The yard is only drawn while a see-through section is on screen. Sections register themselves with ref={open}.
const seen = new Set<Element>(), listeners = new Set<() => void>();
const tell = () => listeners.forEach(f => f());
const watch = new IntersectionObserver(list => {
  for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
  tell();
});

export function open(el: Element | null) {
  if (!el) return;
  watch.observe(el);
  return () => {
    watch.unobserve(el);
    seen.delete(el);
    tell();
  };
}
export const useAwake = () => useSyncExternalStore(f => {
  listeners.add(f);
  return () => listeners.delete(f);
}, () => seen.size > 0);

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { HI, MONTHS } from "./hi";

export type Lang = "en" | "hi";

const PATTERNS = Object.entries(HI)
  .filter(([en]) => en.includes("{1}"))
  .map(([en, hi]) => ({
    test: RegExp(`^${en.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "(.+?)")}$`),
    hi,
    order: [...en.matchAll(/\{(\d)\}/g)].map(m => m[1]),
  }))
  .sort((a, b) => b.test.source.length - a.test.source.length); // the most specific sentence wins

const units = (text: string) =>
  text.replace(/(\d) h\b/g, "$1 घंटे").replace(/(\d) min\b/g, "$1 मिनट").replace(/(\d) to (\d)/g, "$1 से $2")
    .replace(/[A-Z][a-z]+/g, word => MONTHS[word] ?? word);

function sentence(text: string) {
  if (text in HI) return HI[text];
  for (const { test, hi, order } of PATTERNS) {
    const found = text.match(test);
    if (found) return hi.replace(/\{(\d)\}/g, (_, n) => units(found[order.indexOf(n) + 1]));
  }
  return units(text);
}

/** Works on whole paragraphs, also those the API writes: each sentence is looked up on its own. */
export const hindi = (text: string) => text.split(/(?<=[.?]) (?=[A-Z0-9])/).map(sentence).join(" ");

const Context = createContext({ lang: "en" as Lang, t: (text: string) => text, toggle: () => {} });
export const useText = () => useContext(Context);

export function Language({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem("lang") === "hi" ? "hi" : "en";
    } catch {
      return "en"; // private windows can refuse storage
    }
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("lang", lang);
    } catch {}
  }, [lang]);
  return (
    <Context value={{ lang, t: lang === "hi" ? hindi : text => text, toggle: () => setLang(l => (l === "hi" ? "en" : "hi")) }}>
      {children}
    </Context>
  );
}

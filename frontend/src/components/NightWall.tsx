import { motion } from "motion/react";
import { useMemo, useState } from "react";
import type { Odds } from "../lib/api";
import { useText } from "../lib/i18n";
import { clock, day } from "../lib/time";
import { Key } from "./ui";

/** One train coach per winter, one window per night. */
export function NightWall({ odds: p, cutoff }: { odds: Odds; cutoff: number }) {
  const { t } = useText(), [chosen, setChosen] = useState<number | null>(null);
  const winters = useMemo(() => {
    const out = new Map<number, number[]>();
    p.past.forEach(([date], i) => {
      const year = +date.slice(0, 4) - (date.slice(5, 7) === "12" ? 0 : 1);
      out.set(year, [...(out.get(year) ?? []), i]);
    });
    return [...out];
  }, [p]);
  const night = chosen === null ? null : p.past[chosen];
  const pick = (event: React.SyntheticEvent) => {
    const n = (event.target as HTMLElement).dataset.night;
    if (n) setChosen(+n);
  };
  return (
    <section className="panel">
      <h2>{t("Every window is a real night")}</h2>
      <p>{t(`${p.past.filter(n => n[1] > cutoff).length} of ${p.past.length} winter nights were too late for ${p.second.train}.${p.estimate ? " Delays here are estimated." : ""}`)}</p>
      <Key yours={false} />
      <div className="wall" onPointerOver={pick} onClick={pick}>
        {winters.map(([year, nights]) => (
          <div key={year}><p>{t(`Winter ${year}–${String(year + 1).slice(2)}`)}</p>
            <motion.div className="coach" initial="dark" whileInView="lit" viewport={{ once: true, amount: 0.3 }} variants={{ lit: { transition: { staggerChildren: 0.008 } } }}>
              {nights.map(i => (
                <motion.i key={i} data-night={i} className={`${p.past[i][1] > cutoff ? "late" : "made"}${i === chosen ? " on" : ""}`}
                  variants={{ dark: { opacity: 0.12, scaleY: 0.6 }, lit: { opacity: 1, scaleY: 1 } }} />
              ))}
            </motion.div></div>
        ))}
      </div>
      <p className="readout" aria-hidden="true">{t(night ? `${day(night[0])}: arrived ${clock(night[1])}. ${night[1] > cutoff ? "Too late." : "Enough time."}` : "Point at a window or tap it to see that night.")}</p>
    </section>
  );
}

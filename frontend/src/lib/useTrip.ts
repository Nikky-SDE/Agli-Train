import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, call, type Trip } from "./api";

/** Keeps one watched trip fresh. Every read and change goes through `refresh`, so a slow old answer never replaces a newer one. */
export function useTrip(id: string, initial: Trip | null, onGone: (text?: string) => void) {
  const [trip, setTrip] = useState(initial);
  const [problem, setProblem] = useState("");
  const newest = useRef(0), timer = useRef<number>(undefined), ended = useRef(0), gone = useRef(onGone);
  gone.current = onGone;

  const refresh = useCallback(async (method = "GET", body?: unknown) => {
    clearTimeout(timer.current);
    const mine = ++newest.current;
    let pause = 3000;
    try {
      const next = await call<Trip>(method, `/trips/${id}`, body);
      if (mine !== newest.current) return;
      setProblem("");
      setTrip(next);
      if (next.mode === "live") pause = 20_000;
      if (next.state === "Departed") {
        // The watcher runs once a minute, so its last alert can arrive after the clock stops.
        ended.current ||= Date.now();
        if (Date.now() - ended.current > 120_000) return;
        pause = 10_000;
      }
    } catch (error) {
      if (mine !== newest.current) return;
      if ((error as ApiError).status === 404) return gone.current("This trip has ended. Start a new one.");
      setProblem(`${(error as Error).message} The times below may be old.`);
      pause = 5000;
    }
    timer.current = window.setTimeout(refresh, pause);
  }, [id]);

  useEffect(() => {
    if (initial) timer.current = window.setTimeout(refresh, 3000);
    else refresh();
    return () => {
      clearTimeout(timer.current);
      newest.current++;
    };
  }, [refresh]); // `initial` only matters for the first answer

  const stop = async () => {
    clearTimeout(timer.current);
    newest.current++;
    try {
      await call("DELETE", `/trips/${id}`);
      gone.current();
    } catch (error) {
      if ((error as ApiError).status === 404) return gone.current();
      setProblem((error as Error).message);
      timer.current = window.setTimeout(refresh, 3000);
    }
  };
  return { trip, problem, refresh, stop };
}

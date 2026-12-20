import type { Bin, Night } from "./time";

export type Signal = "go" | "care" | "stop" | "none";
/** What the 3D yard is asked to show. It draws the same columns as the chart on the page. */
export interface YardState {
  bins: Bin[];
  due: number; // timetabled arrival, where every coach would stand "on paper"
  second: string;
  hub: string;
  risk: number;
  signal: Signal;
  gone?: boolean;
}
export type Step = 0 | 1 | 2 | 3 | 4; // 0 is the front page itself, then the story: paper, nights, odds, watch

export type Kind = "made" | "late" | "plain" | "yours";
export interface Coach {
  x: number;
  z: number;
  kind: Kind;
  lead: boolean;
  night?: Night;
}

export const GAP = 2.3, LENGTH = 2.1, YOURS = 8, MOST = 900;

export function plan({ bins, due, gone }: YardState, step: Step) {
  const split = bins.findIndex(b => b.late), tracks = bins.length + 1; // one extra siding for the passenger's next train
  const lane = (i: number) => ((i >= split ? i + 1 : i) - (tracks - 1) / 2) * GAP;
  const paper = step === 1, plain = step === 1 || step === 2;
  const dueLane = lane(Math.max(0, bins.findLastIndex(b => b.from <= due)));
  const squeeze = Math.max(1, bins.reduce((sum, b) => sum + b.nights.length, 0) / MOST);
  const coaches: Coach[] = [];
  bins.forEach((b, i) => {
    const count = Math.ceil(b.nights.length / squeeze);
    for (let k = 0; k < count && coaches.length < MOST; k++) {
      const at = paper ? coaches.length : k;
      coaches.push({ x: paper ? dueLane : lane(i), z: -at * LENGTH, lead: at === 0, kind: plain ? "plain" : b.late ? "late" : "made",
        night: b.nights[Math.floor(k * squeeze)] });
    }
  });
  const gap = (split - (tracks - 1) / 2) * GAP;
  const yours: Coach[] = Array.from({ length: YOURS }, (_, i) => ({ x: gap, z: (gone ? -190 : 0) - i * LENGTH, kind: "yours", lead: i === 0 }));
  return {
    coaches, yours, gap, dueLane, width: tracks * GAP,
    // Times stand at the buffer stops. The yellow train carries its own number instead.
    tracks: Array.from({ length: tracks }, (_, t) => ({ x: (t - (tracks - 1) / 2) * GAP, mark: t === split ? "" : bins[t > split ? t - 1 : t].mark })),
  };
}
export type Plan = ReturnType<typeof plan>;

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

/** Seconds the yard has really been moving. The built-in clock restarts whenever drawing pauses, which makes things jump. */
export function useTime() {
  const time = useRef(0);
  useFrame((_, delta) => { time.current += Math.min(delta, 0.1); });
  return time;
}

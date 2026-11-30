import { useEffect, useRef } from "react";

/** Mirrors wizard steps into browser history so the phone/browser Back button moves one step back without losing entries. */
export function useStepHistory(step: number, setStep: (step: number) => void, key: string) {
  const previous = useRef(step);
  const fromPop = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const state = (window.history.state ?? {}) as Record<string, unknown>;
    if (fromPop.current) { fromPop.current = false; previous.current = step; return; }
    if (step > previous.current && state[key] !== step) window.history.pushState({ ...state, [key]: step }, "");
    else if (state[key] !== step) window.history.replaceState({ ...state, [key]: step }, "");
    previous.current = step;
  }, [step, key]);
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const value = (event.state as Record<string, unknown> | null)?.[key];
      if (typeof value === "number" && value !== previous.current) { fromPop.current = true; setStep(value); }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [key, setStep]);
}

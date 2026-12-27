"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface RequestState<T> {
  data: T | null;
  error: unknown;
  pending: boolean;
  startedAt: number | null;
}

/**
 * One lab request at a time. The previous result stays on screen (dimmed by the caller) while a new
 * request runs; a late response from an older request is ignored.
 */
export function useLabRequest<A extends unknown[], T>(fn: (...args: A) => Promise<T>) {
  const [state, setState] = useState<RequestState<T>>({ data: null, error: null, pending: false, startedAt: null });
  const seq = useRef(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(
    async (...args: A) => {
      const id = ++seq.current;
      setState((s) => ({ ...s, pending: true, error: null, startedAt: Date.now() }));
      try {
        const data = await fn(...args);
        if (alive.current && id === seq.current) setState({ data, error: null, pending: false, startedAt: null });
      } catch (error) {
        if (alive.current && id === seq.current) setState({ data: null, error, pending: false, startedAt: null });
      }
    },
    [fn],
  );

  const reset = useCallback(() => {
    seq.current++;
    setState({ data: null, error: null, pending: false, startedAt: null });
  }, []);

  return { ...state, run, reset };
}

/** Seconds since `startedAt`, ticking while it is set. */
export function useElapsed(startedAt: number | null): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startedAt]);
  if (startedAt === null || now < startedAt) return 0;
  return (now - startedAt) / 1000;
}

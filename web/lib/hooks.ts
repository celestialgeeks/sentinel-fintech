"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { ApiError } from "./api";

/**
 * Whether this render is happening in the browser.
 *
 * Anything derived from the wall clock — a "Good evening" greeting, today's date
 * under the heading — cannot be rendered from `new Date()` during the first pass,
 * because the server's prerender and the browser's hydration will disagree and
 * React will throw away one of them. `useSyncExternalStore` is the documented way
 * to model "the client's value differs from the server's": the server snapshot is
 * `false`, the client snapshot is `true`, and there is no effect and no state
 * update involved.
 */
const subscribeToNothing = () => () => {};

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}

/**
 * One hook for every read in the desk.
 *
 * Three things it has to get right, and none of them are interesting:
 *
 * * **A stale response must not land.** Switching the time window fires a second
 *   fetch; if the first one wins the race afterwards, the screen would show
 *   numbers for a window that is no longer selected. Every run takes a token and
 *   drops its own result once a newer one exists.
 * * **`loading` is per-request, not per-mount.** Without the token check above a
 *   reload would also flash the empty state.
 * * **The error is the merchant's sentence, not an exception.** `ApiError.detail`
 *   is already written for a human; anything else (a dropped connection, a
 *   cancelled fetch) becomes one plain line.
 */

export interface Resource<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  /** Re-run the loader — used by the retry button and by a mutation's caller. */
  reload: () => void;
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof DOMException && error.name === "AbortError") return "request cancelled";
  if (error instanceof TypeError) return "Sentinel could not be reached. Is the API running?";
  if (error instanceof Error) return error.message;
  return "Something went wrong reading this data.";
}

export function useResource<T>(loader: () => Promise<T>, deps: ReadonlyArray<unknown>): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  const run = useRef(0);

  useEffect(() => {
    const id = ++run.current;
    // A fetch *is* synchronising with an external system, which is what effects are
    // for; the one thing the lint rule objects to is setting `loading` here rather
    // than in a callback, and there is no callback to put it in — the request has
    // already started by the time the promise resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    loader()
      .then((result) => {
        if (run.current !== id) return;
        setData(result);
        setError(null);
        setLoading(false);
      })
      .catch((caught: unknown) => {
        if (run.current !== id) return;
        setError(describeError(caught));
        setLoading(false);
      });
    // `deps` is the caller's invalidation contract, so `loader` is intentionally not
    // listed: an inline arrow in the caller would otherwise re-fire this effect on
    // every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { data, error, loading, reload };
}

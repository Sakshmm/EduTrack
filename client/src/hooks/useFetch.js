import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getErrorMessage } from "../lib/api";

/**
 * Load data on mount (and whenever `deps` change) with loading/error state.
 *
 *   const { data, loading, error, reload } = useFetch(
 *     signal => api.get("/assignments", { signal }).then(r => r.data), []);
 *
 * - The request is aborted if the component unmounts or deps change first,
 *   so a slow old response can never overwrite a newer one.
 * - `loading` is derived (has the current request settled?) rather than set
 *   inside the effect, so no extra render cascade is triggered.
 * - Previous data stays visible while a reload is in flight.
 * - `deps` should be primitives (ids, filters, page numbers).
 */
export function useFetch(fetcher, deps = []) {
  const [version, setVersion] = useState(0);
  const [settled, setSettled] = useState({ key: null, data: null, error: "" });

  const key = JSON.stringify([...deps, version]);

  // Always call the latest fetcher without re-running the effect on every
  // render (inline arrow functions are a new object each time).
  const fetcherRef = useRef(fetcher);
  useLayoutEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    const controller = new AbortController();

    fetcherRef.current(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setSettled({ key, data, error: "" });
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setSettled(previous => ({ key, data: previous.data, error: getErrorMessage(error) }));
        }
      });

    return () => controller.abort();
  }, [key]);

  const reload = useCallback(() => setVersion(v => v + 1), []);

  return {
    data: settled.data,
    error: settled.key === key ? settled.error : "",
    loading: settled.key !== key,
    reload
  };
}

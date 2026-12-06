import { useCallback, useState } from "react";
import { getErrorMessage, getFieldErrors } from "../lib/api";

/**
 * Pending/error state for a button or form submit.
 *
 *   const save = useAsyncAction(values => api.post("/x", values));
 *   <Button loading={save.pending} onClick={() => save.run(values)} />
 *   {save.error && <Alert tone="danger">{save.error}</Alert>}
 *
 * run() resolves to the action's result, or to undefined if it failed
 * (the error is then in `error` / `fieldErrors`, never thrown).
 */
export function useAsyncAction(action) {
  const [state, setState] = useState({ pending: false, error: "", fieldErrors: {} });

  const run = useCallback(async (...args) => {
    setState({ pending: true, error: "", fieldErrors: {} });
    try {
      const result = await action(...args);
      setState({ pending: false, error: "", fieldErrors: {} });
      return result ?? true;
    } catch (error) {
      setState({ pending: false, error: getErrorMessage(error), fieldErrors: getFieldErrors(error) });
      return undefined;
    }
  }, [action]);

  const reset = useCallback(() => setState({ pending: false, error: "", fieldErrors: {} }), []);

  return { ...state, run, reset };
}

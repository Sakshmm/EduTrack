import { useCallback, useEffect, useReducer, useRef } from "react";

/**
 * Pomodoro timer as a reducer-driven state machine.
 *
 *   idle ──START──▶ running ──PAUSE──▶ paused ──START──▶ running
 *   running ──(time up)──▶ FINISHED: focus → break, break → focus (idle)
 *
 * Remaining time is computed from an absolute end timestamp, so it stays
 * correct even when the browser throttles timers in a background tab.
 */
export const initialPomodoro = (focusMinutes = 25, breakMinutes = 5) => ({
  phase: "focus",           // "focus" | "break"
  status: "idle",           // "idle" | "running" | "paused"
  focusMinutes,
  breakMinutes,
  remainingMs: focusMinutes * 60_000,
  endsAt: null,
  completedFocus: 0
});

const lengthOf = state => (state.phase === "focus" ? state.focusMinutes : state.breakMinutes) * 60_000;

export function pomodoroReducer(state, action) {
  switch (action.type) {
    case "START":
      if (state.status === "running") return state;
      return { ...state, status: "running", endsAt: action.now + state.remainingMs };
    case "PAUSE":
      if (state.status !== "running") return state;
      return { ...state, status: "paused", remainingMs: Math.max(0, state.endsAt - action.now), endsAt: null };
    case "TICK":
      if (state.status !== "running") return state;
      return { ...state, remainingMs: Math.max(0, state.endsAt - action.now) };
    case "RESET":
      return { ...state, status: "idle", endsAt: null, remainingMs: lengthOf(state) };
    case "SET_FOCUS_MINUTES":
      if (state.status === "running") return state;
      return { ...state, focusMinutes: action.minutes, ...(state.phase === "focus" ? { status: "idle", remainingMs: action.minutes * 60_000 } : {}) };
    case "FINISHED": {
      const nextPhase = state.phase === "focus" ? "break" : "focus";
      const next = { ...state, phase: nextPhase, status: "idle", endsAt: null, completedFocus: state.completedFocus + (state.phase === "focus" ? 1 : 0) };
      return { ...next, remainingMs: lengthOf(next) };
    }
    case "SKIP_BREAK":
      return state.phase === "break" ? { ...state, phase: "focus", status: "idle", endsAt: null, remainingMs: state.focusMinutes * 60_000 } : state;
    default:
      throw new Error(`Unknown pomodoro action: ${action.type}`);
  }
}

/** onFocusComplete(minutes) is called once each time a focus phase finishes. */
export function usePomodoro({ focusMinutes = 25, breakMinutes = 5, onFocusComplete } = {}) {
  const [state, dispatch] = useReducer(pomodoroReducer, initialPomodoro(focusMinutes, breakMinutes));
  const callback = useRef(onFocusComplete);
  useEffect(() => { callback.current = onFocusComplete; });

  useEffect(() => {
    if (state.status !== "running") return undefined;
    const timer = setInterval(() => dispatch({ type: "TICK", now: Date.now() }), 250);
    return () => clearInterval(timer);
  }, [state.status]);

  useEffect(() => {
    if (state.status === "running" && state.remainingMs === 0) {
      if (state.phase === "focus") callback.current?.(state.focusMinutes);
      dispatch({ type: "FINISHED" });
    }
  }, [state.status, state.remainingMs, state.phase, state.focusMinutes]);

  return {
    ...state,
    start: useCallback(() => dispatch({ type: "START", now: Date.now() }), []),
    pause: useCallback(() => dispatch({ type: "PAUSE", now: Date.now() }), []),
    reset: useCallback(() => dispatch({ type: "RESET" }), []),
    skipBreak: useCallback(() => dispatch({ type: "SKIP_BREAK" }), []),
    setFocusMinutes: useCallback(minutes => dispatch({ type: "SET_FOCUS_MINUTES", minutes }), [])
  };
}

export function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

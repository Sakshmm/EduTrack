import { describe, expect, it } from "vitest";
import { formatClock, initialPomodoro, pomodoroReducer } from "./usePomodoro";

const run = (actions, state = initialPomodoro(25, 5)) => actions.reduce(pomodoroReducer, state);

describe("pomodoroReducer", () => {
  it("counts down from an absolute end time, and pauses/resumes exactly", () => {
    let state = run([{ type: "START", now: 0 }, { type: "TICK", now: 60_000 }]);
    expect(state.remainingMs).toBe(24 * 60_000);
    state = run([{ type: "PAUSE", now: 90_000 }], state);
    expect(state.status).toBe("paused");
    expect(state.remainingMs).toBe(23.5 * 60_000);
    state = run([{ type: "START", now: 500_000 }, { type: "TICK", now: 530_000 }], state);
    expect(state.remainingMs).toBe(23 * 60_000);
  });

  it("finishing focus switches to a break and counts the session", () => {
    const state = run([{ type: "START", now: 0 }, { type: "TICK", now: 25 * 60_000 }, { type: "FINISHED" }]);
    expect(state).toMatchObject({ phase: "break", status: "idle", completedFocus: 1, remainingMs: 5 * 60_000 });
    expect(run([{ type: "FINISHED" }], state)).toMatchObject({ phase: "focus", completedFocus: 1 });
  });

  it("changes length only when not running", () => {
    expect(run([{ type: "SET_FOCUS_MINUTES", minutes: 50 }]).remainingMs).toBe(50 * 60_000);
    const running = run([{ type: "START", now: 0 }]);
    expect(pomodoroReducer(running, { type: "SET_FOCUS_MINUTES", minutes: 50 })).toBe(running);
  });

  it("formats the clock", () => {
    expect(formatClock(25 * 60_000)).toBe("25:00");
    expect(formatClock(61_500)).toBe("01:02");
  });
});

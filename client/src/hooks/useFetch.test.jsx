import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useFetch } from "./useFetch";

describe("useFetch", () => {
  it("goes from loading to data", async () => {
    const { result } = renderHook(() => useFetch(async () => ({ value: 42 }), []));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual({ value: 42 });
    expect(result.current.error).toBe("");
  });

  it("exposes a readable error message", async () => {
    const failing = async () => { throw { response: { data: { message: "Access denied." } } }; };
    const { result } = renderHook(() => useFetch(failing, []));
    await waitFor(() => expect(result.current.error).toBe("Access denied."));
    expect(result.current.loading).toBe(false);
  });

  it("refetches on reload and keeps old data while loading", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce("first")
      .mockResolvedValueOnce("second");
    const { result } = renderHook(() => useFetch(fetcher, []));
    await waitFor(() => expect(result.current.data).toBe("first"));

    act(() => result.current.reload());
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBe("first");

    await waitFor(() => expect(result.current.data).toBe("second"));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("passes an AbortSignal that fires on unmount", async () => {
    let signal;
    const { unmount } = renderHook(() => useFetch(s => { signal = s; return new Promise(() => {}); }, []));
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
});

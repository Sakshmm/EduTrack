import { describe, expect, it } from "vitest";
import { initials } from "./format";

describe("initials", () => {
  it("uses letters only and ignores bracketed suffixes", () => {
    expect(initials("Admin (Demo)")).toBe("A");
    expect(initials("Priya Sharma (Demo)")).toBe("PS");
    expect(initials("  ")).toBe("?");
    expect(initials("Élise O'Neil")).toBe("ÉO");
  });
});

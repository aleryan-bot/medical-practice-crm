import { describe, it, expect } from "vitest";
import { generateInvite, isInviteValid } from "./invite";

describe("invite", () => {
  it("generates a token and a future expiry", () => {
    const { token, expiresAt } = generateInvite();
    expect(token).toHaveLength(64);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("validates an unexpired token match", () => {
    const future = new Date(Date.now() + 1000 * 60);
    expect(isInviteValid("abc", "abc", future)).toBe(true);
  });

  it("rejects a mismatched token", () => {
    const future = new Date(Date.now() + 1000 * 60);
    expect(isInviteValid("abc", "xyz", future)).toBe(false);
  });

  it("rejects an expired token", () => {
    const past = new Date(Date.now() - 1000);
    expect(isInviteValid("abc", "abc", past)).toBe(false);
  });

  it("rejects when stored token/expiry are null", () => {
    expect(isInviteValid("abc", null, null)).toBe(false);
  });
});

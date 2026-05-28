import { describe, it, expect } from "vitest";
import { canEditRecord, isAdmin } from "./permissions";

const admin = { id: "u1", role: "admin" as const };
const staff = { id: "u2", role: "staff" as const };

describe("permissions", () => {
  it("admin can edit any record", () => {
    expect(canEditRecord(admin, "someone-else")).toBe(true);
  });

  it("staff can edit own record", () => {
    expect(canEditRecord(staff, "u2")).toBe(true);
  });

  it("staff cannot edit others' records", () => {
    expect(canEditRecord(staff, "u1")).toBe(false);
  });

  it("isAdmin reflects role", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(staff)).toBe(false);
  });
});

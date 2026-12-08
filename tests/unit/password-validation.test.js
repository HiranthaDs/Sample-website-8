import { describe, expect, it } from "vitest";

import { changePasswordSchema } from "@/lib/validation/password";

describe("changePasswordSchema", () => {
  it("accepts a matching strong replacement", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "OldPassword!42",
      newPassword: "DifferentPassword!84",
      confirmPassword: "DifferentPassword!84",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a mismatched confirmation", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "OldPassword!42",
      newPassword: "DifferentPassword!84",
      confirmPassword: "AnotherPassword!84",
    });
    expect(result.success).toBe(false);
  });

  it("rejects reuse of the current password", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "SamePassword!42",
      newPassword: "SamePassword!42",
      confirmPassword: "SamePassword!42",
    });
    expect(result.success).toBe(false);
  });

  it("rejects passwords missing complexity groups", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "OldPassword!42",
      newPassword: "lowercaseonly",
      confirmPassword: "lowercaseonly",
    });
    expect(result.success).toBe(false);
  });
});

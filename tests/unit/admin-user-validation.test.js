import { describe, expect, it } from "vitest";

import { createAdminSchema } from "@/lib/validation/admin-user";

const base = {
  email: "Admin@Example.com",
  displayName: "Example Admin",
  temporaryPassword: "StrongPassword!42",
  roleCode: "business_admin",
  businessCode: "restaurant",
};

describe("createAdminSchema", () => {
  it("normalizes a valid business administrator", () => {
    const result = createAdminSchema.parse(base);
    expect(result.email).toBe("admin@example.com");
    expect(result.businessCode).toBe("restaurant");
  });

  it("requires global scope for a super administrator", () => {
    const result = createAdminSchema.safeParse({
      ...base,
      roleCode: "super_admin",
      businessCode: "villa",
    });
    expect(result.success).toBe(false);
  });

  it("requires one business for a business-scoped role", () => {
    const result = createAdminSchema.safeParse({ ...base, businessCode: null });
    expect(result.success).toBe(false);
  });

  it("rejects weak temporary passwords", () => {
    const result = createAdminSchema.safeParse({ ...base, temporaryPassword: "not-strong" });
    expect(result.success).toBe(false);
  });

  it("rejects role and business identifiers outside the allow-list", () => {
    expect(createAdminSchema.safeParse({ ...base, roleCode: "owner" }).success).toBe(false);
    expect(createAdminSchema.safeParse({ ...base, businessCode: "other" }).success).toBe(false);
  });
});

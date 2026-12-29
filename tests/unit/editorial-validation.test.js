import { describe, expect, it } from "vitest";

import { portalForDestination, safeAdminDestination } from "../../src/lib/auth/admin-destination";
import { getEditorConfig } from "../../src/features/editorial/config";
import { webpDimensions } from "../../src/features/editorial/image-format";
import { colomboInput, validateFields } from "../../src/features/editorial/validation";

function fill(config, overrides) {
  return Object.fromEntries(
    config.fields.map((field) => [
      field.name,
      overrides[field.name] ?? (field.type === "checkbox" ? false : ""),
    ]),
  );
}

describe("portal destinations", () => {
  it("preserves a business-specific admin route and rejects off-site and auth redirects", () => {
    expect(portalForDestination(safeAdminDestination("/admin/restaurant/menu"))).toBe("restaurant");
    for (const path of [
      "/adminx",
      "/admin/../villa",
      "//external.test",
      "/admin/login",
      "/admin/mfa",
      "/admin/profile",
      ["/admin/villa"],
    ]) {
      expect(safeAdminDestination(path)).toBe("/admin");
    }
  });
});

describe("editorial fields", () => {
  it("enforces the workspace sections and image limits", () => {
    expect(getEditorConfig("restaurant", "menu").maxImages).toBe(3);
    for (const section of ["offers", "events", "packages"]) {
      expect(getEditorConfig("restaurant", section).maxImages).toBe(1);
      expect(getEditorConfig("villa", section).maxImages).toBe(6);
    }
    for (const section of ["offers", "packages", "bundles", "products"]) {
      expect(getEditorConfig("cosmetics", section).maxImages).toBe(3);
    }
    for (const business of ["restaurant", "cosmetics", "villa"]) {
      expect(getEditorConfig(business, "hero").maxImages).toBe(3);
      expect(getEditorConfig(business, "gallery").maxImages).toBe(20);
    }
    expect(getEditorConfig("villa", "rooms").maxImages).toBe(6);
    expect(getEditorConfig("restaurant", "bundles")).toBeNull();
    expect(getEditorConfig("cosmetics", "events")).toBeNull();
    expect(getEditorConfig("unknown", "offers")).toBeNull();
  });

  it("validates Sri Lanka scheduling and exact monetary strings", () => {
    const config = getEditorConfig("restaurant", "offers");
    const fields = fill(config, {
      title: "Test offer",
      offer_type: "fixed_price",
      offer_value: "900.50",
      starts_at: "2027-01-02T08:00",
      ends_at: "2027-01-02T16:00",
    });
    const { values } = validateFields(config, fields);
    expect(values.offer_value).toBe("900.50");
    expect(values.starts_at).toBe("2027-01-02T02:30:00.000Z");
    expect(colomboInput(values.ends_at)).toBe("2027-01-02T16:00");
    expect(validateFields(config, { ...fields, starts_at: "2027-02-30T08:00" }).error).toMatch(
      /starts/,
    );
    expect(validateFields(config, { ...fields, ends_at: "2027-01-02T07:00" }).error).toMatch(
      /after/,
    );
    expect(
      validateFields(config, { ...fields, offer_type: "percentage", offer_value: "101" }).error,
    ).toMatch(/100/);
  });

  it("rejects duplicate or invalid package quantities and preserves exact bundle prices", () => {
    const config = getEditorConfig("cosmetics", "bundles");
    const line = { id: crypto.randomUUID(), quantity: 2 };
    const fields = fill(config, {
      title: "Fixture bundle",
      price: "1200.75",
      contents: JSON.stringify([line]),
    });
    expect(validateFields(config, fields).values).toMatchObject({
      price: "1200.75",
      contents: [line],
    });
    for (const contents of [
      [line, line],
      [{ ...line, quantity: 0 }],
      [{ ...line, quantity: 1.5 }],
      [{ ...line, id: "unknown" }],
    ]) {
      expect(
        validateFields(config, { ...fields, contents: JSON.stringify(contents) }).error,
      ).toBeTruthy();
    }
  });

  it("checks room capacity and rejects unsafe external URLs", () => {
    const room = getEditorConfig("villa", "rooms");
    const values = fill(room, {
      name: "Test room",
      regular_nightly_rate: "12000.00",
      max_guests: "2",
      max_adults: "3",
      max_children: "0",
    });
    expect(validateFields(room, values).error).toMatch(/capacity/);
    const location = getEditorConfig("villa", "location");
    const fields = fill(location, {
      name: "Test location",
      country: "Sri Lanka",
      directions_url: "javascript:alert(1)",
    });
    expect(validateFields(location, fields).error).toMatch(/directions/);
  });

  it("reads genuine WebP dimensions and rejects a mismatched RIFF size or arbitrary bytes", () => {
    // A one-pixel static lossy WebP.
    const bytes = Uint8Array.from(
      Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAABQAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64"),
    );
    expect(webpDimensions(bytes.buffer)).toEqual({ width: 1, height: 1 });
    bytes[4] = 0;
    expect(webpDimensions(bytes.buffer)).toBeNull();
    expect(webpDimensions(new Uint8Array(80).buffer)).toBeNull();
  });

  it("allows a canvas WebP color profile while rejecting EXIF metadata", () => {
    const simple = Buffer.from(
      "UklGRiIAAABXRUJQVlA4IBYAAABQAQCdASoBAAEADsD+JaQAA3AAAAAA",
      "base64",
    );
    const extendedHeader = Buffer.from("565038580a00000020000000000000000000", "hex");
    const profileHeader = Buffer.from("4943435080000000", "hex");
    const profile = Buffer.alloc(128);
    profile.writeUInt32BE(128);
    profile.write("acsp", 36);
    const image = Buffer.concat([
      simple.subarray(0, 12),
      extendedHeader,
      profileHeader,
      profile,
      simple.subarray(12),
    ]);
    image.writeUInt32LE(image.length - 8, 4);
    expect(webpDimensions(Uint8Array.from(image).buffer)).toEqual({ width: 1, height: 1 });
    image.write("EXIF", 30);
    expect(webpDimensions(Uint8Array.from(image).buffer)).toBeNull();
  });
});

import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const describeWithEnvironment = url && key ? describe : describe.skip;

describeWithEnvironment("anonymous Supabase data boundaries", () => {
  let supabase;

  beforeAll(() => {
    supabase = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  });

  it.each(["profiles", "business_memberships", "roles", "audit_logs"])(
    "does not expose %s",
    async (table) => {
      const { data, error } = await supabase.from(table).select("*").limit(1);
      expect(data).toBeNull();
      expect(error).toBeTruthy();
    },
  );

  it("exposes only published catalog rows", async () => {
    const { data, error } = await supabase
      .from("catalog_items")
      .select("id, publication_status")
      .limit(100);
    expect(error).toBeNull();
    expect(data.every((row) => row.publication_status === "published")).toBe(true);
  });
});

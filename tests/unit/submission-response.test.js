import { afterEach, describe, expect, it, vi } from "vitest";
import { readSubmissionResponse } from "../../src/lib/http/submission-response";
import { submissionHandler } from "../../src/lib/http/submission-handler";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

describe("Public submission response contract", () => {
  it("keeps an HTML Worker failure out of the checkout error", async () => {
    await expect(
      readSubmissionResponse(
        new Response("<!DOCTYPE html><h1>Worker threw exception</h1>", { status: 500 }),
      ),
    ).rejects.toThrow("Your items and details have been kept");
  });
  it("requires a saved reference even for a successful HTTP response", async () => {
    await expect(readSubmissionResponse(Response.json({}))).rejects.toThrow("couldn't confirm");
    await expect(
      readSubmissionResponse(
        Response.json({ reference: "YG-TEST", whatsappUrl: null }, { status: 201 }),
      ),
    ).resolves.toMatchObject({ reference: "YG-TEST" });
  });
  it("preserves validation errors and handles non-JSON upstream failures", async () => {
    await expect(
      readSubmissionResponse(
        Response.json({ error: "Choose an available product." }, { status: 400 }),
      ),
    ).rejects.toThrow("Choose an available product.");
    const handler = submissionHandler(async () => {
      throw new Error("private credentials");
    });
    const response = await handler(new Request("https://example.com"));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("private credentials");
  });
  it("allows route modules to load before runtime secrets are configured", async () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", undefined);
    const { serverEnv } = await import("../../src/lib/env/server");
    const response = await submissionHandler(async () => {
      void serverEnv.SUPABASE_SECRET_KEY;
      return Response.json({ reference: "unexpected" });
    })(new Request("https://example.com"));
    expect(response.status).toBe(503);
    expect(await response.json()).toHaveProperty("error");
  });
});
it("serves validation JSON and catches missing credentials in the real order route", async () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", undefined);
  const { POST } = await import("../../src/app/api/cosmetics/order/route");
  const request = (body) =>
    new Request("https://example.com/api/cosmetics/order", {
      method: "POST",
      headers: { origin: "https://example.com", "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  expect((await POST(request({}))).status).toBe(400);
  const response = await POST(
    request({
      key: crypto.randomUUID(),
      items: [{ item_id: crypto.randomUUID(), variant_id: "", quantity: 1, instructions: "" }],
      fulfillment: "delivery",
      requested_for: "",
      payment_method: "cod",
      phone2: "",
      name: "Test Customer",
      phone: "+94771234567",
      email: "",
      address: "Test address",
      latitude: null,
      longitude: null,
      maps_url: "",
      instructions: "",
      consent: true,
      turnstile: "",
    }),
  );
  expect(response.status).toBe(503);
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(await response.json()).toHaveProperty("error");
});

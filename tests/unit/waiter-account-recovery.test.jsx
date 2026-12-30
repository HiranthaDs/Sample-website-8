import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AccountsPage from "../../src/app/admin/(protected)/users/page";
import { CreateAdminForm } from "../../src/app/admin/(protected)/users/create-admin-form";
import { POST } from "../../src/app/api/admin/users/route";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getAdminSession: vi.fn(),
  createAdminClient: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-admin", () => ({
  requireAdmin: mocks.requireAdmin,
  getAdminSession: mocks.getAdminSession,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const account = {
  userId: "test-user",
  isSuperAdmin: false,
  claims: { app_metadata: {} },
  memberships: [
    {
      business_id: "food-hut",
      businesses: { code: "restaurant" },
      roles: { code: "business_admin" },
    },
  ],
  supabase: {},
};
beforeEach(() => {
  mocks.requireAdmin.mockResolvedValue(account);
  mocks.getAdminSession.mockResolvedValue(account);
  mocks.createAdminClient.mockImplementation(() => {
    throw new Error("Missing runtime secret");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Waiter account failure recovery", () => {
  it("renders an admin configuration message when the secret is missing", async () => {
    render(await AccountsPage());
    expect(screen.getByRole("heading", { name: "Accounts" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("server secret");
  });
  it("rejects an unauthorized user before initializing a privileged client", async () => {
    mocks.requireAdmin.mockResolvedValue({ ...account, memberships: [] });
    render(await AccountsPage());
    expect(screen.getByText("Account management access required.")).toBeInTheDocument();
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });
  it("returns JSON when creating the privileged client fails", async () => {
    const response = await POST(
      new Request("https://example.com/api/admin/users", {
        method: "POST",
        headers: { origin: "https://example.com", "content-type": "application/json" },
        body: JSON.stringify({
          email: "waiter@example.com",
          displayName: "Test Waiter",
          temporaryPassword: "Valid!Waiter1234",
          roleCode: "restaurant_waiter",
          businessCode: "restaurant",
        }),
      }),
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toHaveProperty("error");
  });
  it("returns JSON if the session provider fails", async () => {
    mocks.getAdminSession.mockRejectedValue(new Error("Connection unavailable"));
    const response = await POST(
      new Request("https://example.com/api/admin/users", {
        method: "POST",
        headers: { origin: "https://example.com", "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toHaveProperty("error");
  });
  it.each(["html", "network"])(
    "retains the form and enables retry after a %s failure",
    async (failure) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          if (failure === "network") throw new TypeError("Failed to fetch");
          return new Response("<!DOCTYPE html><h1>Worker threw exception</h1>", { status: 500 });
        }),
      );
      render(
        <CreateAdminForm
          owner={false}
          businesses={[{ code: "restaurant", name: "Food Hut" }]}
          roles={[{ code: "restaurant_waiter", name: "Waiter" }]}
        />,
      );
      const name = screen.getByLabelText("Full name");
      fireEvent.change(name, { target: { value: "Test Waiter" } });
      const button = screen.getByRole("button", { name: "Create administrator" });
      fireEvent.submit(button.closest("form"));
      await waitFor(() =>
        expect(screen.getByRole("alert")).toHaveTextContent("Your details have been kept"),
      );
      expect(name).toHaveValue("Test Waiter");
      expect(button).toBeEnabled();
    },
  );
});

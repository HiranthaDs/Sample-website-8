import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { OrderInvoiceActions } from "../../src/features/invoices/order-invoice-actions";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("requires an agreed total when converting an estimate to a final invoice", () => {
  render(
    <OrderInvoiceActions
      business="cosmetics"
      order={{ id: "saved-order" }}
      canIssue
      invoice={{ document_type: "proforma" }}
    />,
  );
  expect(screen.getByLabelText("Agreed order total, LKR")).toBeRequired();
});
it("sends the exact agreed decimal amount with the saved order identifier", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "invoice" }) });
  vi.stubGlobal("fetch", fetch);
  render(<OrderInvoiceActions business="restaurant" order={{ id: "saved-order" }} canIssue />);
  fireEvent.change(screen.getByLabelText("Agreed order total, LKR (optional)"), {
    target: { value: "175.25" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Generate saved invoice" }));
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    order: "saved-order",
    total: "175.25",
  });
});
it("does not expose issuance controls to readers or for an issued final invoice", () => {
  const { rerender } = render(
    <OrderInvoiceActions business="cosmetics" order={{ id: "saved-order" }} canIssue={false} />,
  );
  expect(screen.queryByRole("button")).toBeNull();
  rerender(
    <OrderInvoiceActions
      business="cosmetics"
      order={{ id: "saved-order" }}
      canIssue
      invoice={{ document_type: "invoice" }}
    />,
  );
  expect(screen.queryByRole("button")).toBeNull();
});

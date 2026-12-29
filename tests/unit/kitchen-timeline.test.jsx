import { afterEach, it, expect, vi } from "vitest";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import { KitchenTimeline } from "../../src/features/dining/kitchen-timeline";
import { updateKitchenLine } from "../../src/features/dining/actions";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../../src/features/dining/actions", () => ({
  updateKitchenLine: vi.fn().mockResolvedValue({ ok: true }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("groups matching preparations while preserving separate table actions and notes", async () => {
  const item = {
    catalog_item_id: "dish",
    name: "Rice",
    quantity: 2,
    note: null,
    status: "submitted",
  };
  render(
    <KitchenTimeline
      loadedAt="2026-12-28T10:00:00Z"
      tickets={[
        {
          id: "round-a",
          order_number: 12,
          round_number: 1,
          table_number: "4",
          submitted_at: "2026-12-28T10:00:00Z",
          items: [{ ...item, id: "line-a" }],
        },
        {
          id: "round-b",
          order_number: 13,
          round_number: 2,
          table_number: "9",
          submitted_at: "2026-12-28T10:01:00Z",
          items: [
            { ...item, id: "line-b", quantity: 1 },
            { ...item, id: "line-c", note: "No chilli" },
          ],
        },
      ]}
    />,
  );
  expect(screen.getByText("Rice × 3")).toBeVisible();
  const special = screen.getByText(/No chilli/, { selector: "summary small" });
  expect(special).toBeVisible();
  const first = screen.getAllByRole("article")[0];
  fireEvent.click(within(first).getByRole("button", { name: "Mark cooked" }));
  await screen.findByText("Item updated.");
  expect(updateKitchenLine).toHaveBeenCalledExactlyOnceWith("line-a", "ready");
  expect(screen.getByText("FH-000013 / R2")).toBeVisible();
});

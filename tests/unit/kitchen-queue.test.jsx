import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TicketQueue } from "../../src/features/dining/ticket-queue";
import { changeTicket } from "../../src/features/dining/actions";
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../../src/features/dining/actions", () => ({ changeTicket: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const ticket = {
  id: "round1",
  waiter_name: "Fixture waiter",
  submitted_at: "2026-12-27T10:00:00Z",
  dining_sessions: { restaurant_tables: { number: "A1" } },
  dining_order_items: [{ quantity: 2, name_snapshot: "Fixture dish", note: "No chilli" }],
};
it.each([
  [true, "Mark cooked", "ready"],
  [false, "Mark collected", "served"],
])(
  "confirms the exact ticket transition before refreshing, kitchen=%s",
  async (kitchen, label, status) => {
    changeTicket.mockResolvedValueOnce({ error: "Try again" }).mockResolvedValueOnce({ ok: true });
    render(<TicketQueue kitchen={kitchen} tickets={[ticket]} />);
    const button = screen.getByRole("button", { name: label });
    fireEvent.click(button);
    await screen.findByText("Try again");
    expect(router.refresh).toHaveBeenCalledTimes(1);
    fireEvent.click(button);
    await screen.findByText(
      kitchen ? "Cooked. The waiter can collect this order." : "Order collected.",
    );
    expect(changeTicket).toHaveBeenLastCalledWith("round1", status);
  },
);

import { expect, it } from "vitest";
import { monthlySummary, reportMonth } from "../../src/features/dining/monthly-summary";
import { canReadMonthlyReport } from "../../src/features/dining/report-access";

it("uses Colombo midnight and includes leap day", () => {
  expect(reportMonth(undefined, new Date("2024-01-31T18:30:00Z"))).toEqual({
    month: "2024-02",
    start: "2024-01-31T18:30:00.000Z",
    end: "2024-02-29T18:30:00.000Z",
  });
});

it("counts each invoice once, attributes rounds individually and keeps unmatched web orders", () => {
  const period = reportMonth("2024-02");
  const visit = {
    id: "s",
    status: "closed",
    waiter_id: "a",
    waiter_name: "A",
    closed_at: period.start,
    total: "123.45",
    origin_order: "web",
    opened_at: "2024-01-31T12:00:00Z",
  };
  const next = { ...visit, id: "n", closed_at: period.end, origin_order: null };
  const result = monthlySummary({
    ...period,
    visits: [visit, next],
    rounds: [{ waiter_id: "b", waiter_name: "B", dining_sessions: visit }],
    roster: [{ user_id: "c", profiles: { display_name: "C" } }],
    online: [{ id: "web" }, { id: "pending", created_at: period.start }],
  });
  expect(result.ledger).toHaveLength(3);
  expect(result.salesMinor).toBe(12345);
  expect(result.staff.map(({ name, rounds, bills }) => [name, rounds, bills])).toEqual([
    ["A", 0, 1],
    ["B", 1, 0],
    ["C", 0, 0],
  ]);
});
it("restricts reports to managers in the selected business", () => {
  for (const role of [
    "restaurant_waiter",
    "restaurant_kitchen",
    "restaurant_cashier",
    "business_admin",
    "operations_staff",
  ]) {
    const account = { memberships: [{ business_id: "hut", roles: { code: role } }] };
    expect(canReadMonthlyReport(account, "hut")).toBe(
      ["business_admin", "operations_staff"].includes(role),
    );
    expect(canReadMonthlyReport(account, "villa")).toBe(false);
  }
  expect(canReadMonthlyReport({ isSuperAdmin: true }, "hut")).toBe(true);
});

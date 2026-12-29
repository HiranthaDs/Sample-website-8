export function reportMonth(value, today = new Date()) {
  const local = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" })
    .format(today)
    .slice(0, 7);
  const month =
    typeof value === "string" && /^(?:[1-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(value) ? value : local;
  const start = new Date(month + "-01T00:00:00+05:30");
  const [year, number] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return {
    month,
    start: start.toISOString(),
    end: new Date(+start + days * 86400000).toISOString(),
  };
}

export function monthlySummary({ roster, visits, rounds, online, start, end }) {
  const staff = new Map();
  function member(id, name) {
    if (!staff.has(id))
      staff.set(id, { id, name: name || "Unnamed staff", rounds: 0, bills: 0, salesMinor: 0 });
    return staff.get(id);
  }
  for (const person of roster) member(person.user_id, person.profiles?.display_name);
  const sessions = new Map(visits.map((v) => [v.id, v]));
  for (const round of rounds) {
    sessions.set(round.dining_sessions.id, round.dining_sessions);
    member(round.waiter_id, round.waiter_name).rounds++;
  }
  const linked = new Set();
  let bills = 0;
  let salesMinor = 0;
  const ledger = [];
  for (const v of sessions.values()) {
    if (v.origin_order) linked.add(v.origin_order);
    if (
      v.status === "closed" &&
      Date.parse(v.closed_at) >= Date.parse(start) &&
      Date.parse(v.closed_at) < Date.parse(end)
    ) {
      const amount = Math.round(Number(v.total) * 100);
      const person = member(v.waiter_id, v.waiter_name);
      person.bills++;
      person.salesMinor += amount;
      bills++;
      salesMinor += amount;
    }
    ledger.push({ kind: "session", record: v, time: v.opened_at });
  }
  for (const order of online)
    if (!linked.has(order.id)) ledger.push({ kind: "web", record: order, time: order.created_at });
  ledger.sort(
    (a, b) => Date.parse(b.time) - Date.parse(a.time) || a.record.id.localeCompare(b.record.id),
  );
  return {
    staff: [...staff.values()].sort((a, b) => a.name.localeCompare(b.name)),
    bills,
    salesMinor,
    ledger,
  };
}

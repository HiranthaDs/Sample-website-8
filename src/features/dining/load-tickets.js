import "server-only";
export async function loadTickets(db, business, status) {
  const tickets = [];
  for (let offset = 0; ; offset += 200) {
    const query = db
      .from("dining_order_rounds")
      .select(
        "id,status,round_number,waiter_name,submitted_at,cooked_at,collected_at,dining_sessions(order_number,previous_table,restaurant_tables(number)),dining_order_items(id,preparation,name_snapshot,quantity,note)",
      )
      .eq("business_id", business)
      .in("status", status === "ready" ? ["submitted", "ready"] : [status])
      .order("submitted_at")
      .order("id")
      .range(offset, offset + 199);
    if (status === "served")
      query.gte("collected_at", new Date(Date.now() - 86400000).toISOString());
    let { data, error } = await query;
    if (["42703", "PGRST204"].includes(error?.code)) {
      const result = await query.select(
        "id,status,waiter_name,submitted_at,cooked_at,collected_at,dining_sessions(restaurant_tables(number)),dining_order_items(id,name_snapshot,quantity,note)",
      );
      data = result.data;
      error = result.error;
    }
    if (error) return { error: true, tickets: [] };
    tickets.push(
      ...data.filter(
        (t) =>
          status !== "ready" ||
          t.status === "ready" ||
          t.dining_order_items.some((i) => i.preparation === "ready"),
      ),
    );
    if (data.length < 200) return { tickets };
  }
}

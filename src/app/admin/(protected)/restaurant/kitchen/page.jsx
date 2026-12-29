import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { KitchenTimeline } from "@/features/dining/kitchen-timeline";
import { loadTickets } from "@/features/dining/load-tickets";
import { TicketQueue } from "@/features/dining/ticket-queue";
export default async function Kitchen() {
  const a = await requireBusinessAccess("restaurant");
  const { data, error } = await a.supabase.rpc("kitchen_tickets");
  if (error?.code === "PGRST202") {
    const queue = await loadTickets(a.supabase, a.business.id, "submitted");
    return (
      <main className="kitchen-screen">
        <h1>Kitchen</h1>
        <p>The timeline and individual dish controls require the workspace database update.</p>
        {queue.error ? (
          <p role="alert">Could not load the kitchen.</p>
        ) : (
          <TicketQueue tickets={queue.tickets} kitchen />
        )}
      </main>
    );
  }
  return error ? (
    <p role="alert">Kitchen could not load. Check your kitchen access and connection.</p>
  ) : (
    <KitchenTimeline tickets={data} loadedAt={new Date().toISOString()} />
  );
}

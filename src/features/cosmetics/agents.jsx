import { getBusiness } from "@/lib/data/public";
import { createPublicClient } from "@/lib/supabase/public";
import { AgentDirectory } from "./agent-directory";
export async function CosmeticsAgents() {
  const business = await getBusiness("cosmetics");
  if (!business) return null;
  const { data } = await createPublicClient()
    .from("cosmetics_agents")
    .select("id,name,country,whatsapp,phone,description")
    .eq("business_id", business.id)
    .eq("publication_status", "published")
    .order("display_order")
    .limit(100);
  return (
    <section className="business-frame beauty-agents">
      <h2>Contact an agent in your country</h2>
      {data?.length ? (
        <AgentDirectory agents={data} />
      ) : (
        <p>Contact our Cosmetics team for country availability.</p>
      )}
    </section>
  );
}

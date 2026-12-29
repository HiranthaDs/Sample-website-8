import { CosmeticsAgents } from "@/features/cosmetics/agents";
export const metadata = { title: "Cosmetics country agents" };
export default function Page() {
  return (
    <>
      <header className="cosmetics-section business-frame">
        <h1>Country agents</h1>
      </header>
      <CosmeticsAgents />
    </>
  );
}

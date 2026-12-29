import { redirect } from "next/navigation";

export default async function LegacyDiningReports({ searchParams }) {
  const { day } = await searchParams;
  const month =
    typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? "?month=" + day.slice(0, 7) : "";
  redirect("/admin/restaurant/monthly-reports" + month);
}

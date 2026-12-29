import "@/components/admin/studio.css";
import "@/components/admin/settings.css";
import { AdminAppProvider } from "@/components/admin/admin-app";

export const metadata = {
  applicationName: "Yellow Girl Workspace",
  manifest: "/workspace-app/manifest.webmanifest",
  appleWebApp: { capable: true, title: "YG Workspace", statusBarStyle: "default" },
  icons: { icon: "/workspace-app/icon-192.png", apple: "/workspace-app/icon-180.png" },
  robots: { index: false, follow: false },
};
export const viewport = { themeColor: "#123458", viewportFit: "cover" };
export default function AdminLayout({ children }) {
  return <AdminAppProvider>{children}</AdminAppProvider>;
}

import "./globals.css";
import "./business.css";
import "./business-experiences.css";

import { publicEnv } from "@/lib/env/public";

export const metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: "Yellow Girl — Sri Lanka",
    template: "%s | Yellow Girl",
  },
  description:
    "Discover the Yellow Girl story and explore its independent Restaurant, Villa, and Cosmetics experiences.",
  applicationName: "Yellow Girl",
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}

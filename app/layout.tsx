import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { SiteShell } from "./components/site-shell";

export const metadata: Metadata = {
  title: { default: "FLRugby | Florida Rugby Results & Standings", template: "%s | FLRugby" },
  description: "Florida rugby results, upcoming fixtures, and standings from past and current seasons.",
  icons: { icon: "/brand/florida-rugby-stacked.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="antialiased">
      <body>
        <SiteShell>{children}</SiteShell>
        <Analytics />
      </body>
    </html>
  );
}

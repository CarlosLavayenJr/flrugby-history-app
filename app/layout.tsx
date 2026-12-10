import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { SiteShell } from "./components/site-shell";

export const metadata: Metadata = {
  title: "FL Rugby History",
  description: "Florida rugby game results and history",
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

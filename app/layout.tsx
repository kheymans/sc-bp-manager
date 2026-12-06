import type { Metadata } from "next";
import "@fontsource/barlow-condensed/400.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "SC-BP Manager",
  description: "Star Citizen blueprints: what you own, materials and quality effects",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="h-screen overflow-hidden bg-ink text-fog font-body">{children}</body>
    </html>
  );
}

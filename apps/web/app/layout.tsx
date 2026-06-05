import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Launch Radar",
  description:
    "Real-time radar for newly launched autonomous personal AI assistant companies.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

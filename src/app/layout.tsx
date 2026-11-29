import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BlueLoop - Marine Litter Recovery",
  description: "Track and reward marine litter collection at Eleko Beach, Lagos",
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
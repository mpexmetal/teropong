import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Universal M3U Extractor Pro & Manajemen Link",
  description: "Bypass: Token, Session, Web Frameworks, M3U Creator & URL Shortener",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

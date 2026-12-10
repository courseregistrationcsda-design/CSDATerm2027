import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CSDA 2027 Term Classes — Annual Term & Campaign Calendar",
  description:
    "Cordillera School of Digital Arts · CSDA 2027 Term Classes. Three 14-week terms of creative digital arts — Mon/Wed/Fri, Face-to-Face, in Baguio. Terms, fees and enrollment.",
  // Installable app (PWA) — manifest, icons and the home-screen metadata.
  manifest: "/manifest.webmanifest",
  applicationName: "CSDA 2027",
  appleWebApp: {
    capable: true,
    title: "CSDA 2027",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#231F20" },
    { media: "(prefers-color-scheme: dark)", color: "#1C1917" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preload" as="image" href="/art/term%20logo%202027.png" />
        <link rel="preload" as="image" href="/art/term%20bw%20logo%202027.png" />
      </head>
      <body className="min-h-full flex flex-col bg-[#f7f5f0] text-zinc-900">
        {children}
      </body>
    </html>
  );
}

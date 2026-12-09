import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CSDA 2027 Term Classes — Annual Term & Campaign Calendar",
  description:
    "Cordillera School of Digital Arts · CSDA 2027 Term Classes. Three 14-week terms of creative digital arts — Mon/Wed/Fri, Face-to-Face, in Baguio. Terms, fees and enrollment.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#f7f5f0] text-zinc-900">
        {children}
      </body>
    </html>
  );
}

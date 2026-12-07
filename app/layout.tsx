import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CSDA — Creative Digital Arts Program (Bookreative Edition)",
  description:
    "Cordillera School of Digital Arts · Creative Digital Arts Program, Bookreative Edition. Terms, fees and enrollment for the 2027 program in Baguio.",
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

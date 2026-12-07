"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/courses", label: "Courses" },
  { href: "/register", label: "Register" },
  { href: "/info", label: "Info" },
];

/** Deterministic, prerenderable nav shell (no active state). */
function NavShell() {
  return (
    <nav className="flex items-center gap-1">
      {NAV_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

/** Reads the current pathname to highlight the active nav link. */
function NavLinks() {
  return (
    <nav className="flex items-center gap-1">
      {NAV_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
        >
          <ActiveLink href={link.href} label={link.label} />
        </Link>
      ))}
    </nav>
  );
}

function ActiveLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  const pathname = usePathname();
  const active =
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <span
      className={
        active
          ? "bg-zinc-900 text-white"
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      }
    >
      {label}
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          CSDA 2027 Term
        </Link>
        <Suspense fallback={<NavShell />}>
          <NavLinks />
        </Suspense>
      </div>
    </header>
  );
}

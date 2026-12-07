import { announcements, term } from "@/lib/data";
import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <section className="rounded-xl border border-zinc-200 bg-gradient-to-br from-zinc-900 to-zinc-700 p-8 text-white">
        <p className="text-sm font-medium uppercase tracking-wider text-zinc-300">
          {term.name}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Course registration for the 2027 term
        </h1>
        <p className="mt-3 max-w-2xl text-zinc-300">
          Browse the term&apos;s course offerings, check section schedules,
          and plan your registration — all in one place.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/courses"
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-200"
          >
            Browse courses
          </Link>
          <Link
            href="/register"
            className="rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
          >
            Register
          </Link>
        </div>
      </section>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold text-zinc-900">
            Term highlights
          </h2>
          <ul className="mt-3 space-y-2">
            {term.highlights.map((highlight) => (
              <li
                key={highlight}
                className="flex gap-2 text-sm text-zinc-700"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-900" />
                {highlight}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-zinc-500">
            Term runs {term.startDate} to {term.endDate}.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-zinc-900">
            Announcements
          </h2>
          <ul className="mt-3 space-y-3">
            {announcements.map((announcement) => (
              <li
                key={announcement.id}
                className="rounded-lg border border-zinc-200 bg-white p-4"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                  {announcement.date}
                </p>
                <p className="mt-1 font-semibold text-zinc-900">
                  {announcement.title}
                </p>
                <p className="mt-1 text-sm text-zinc-600">
                  {announcement.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

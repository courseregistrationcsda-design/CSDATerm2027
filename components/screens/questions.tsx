"use client";

import { useEffect, useState } from "react";
import { school, faqs, faqCategories, discordUrl } from "@/data/program";
import type { Screen } from "@/components/app-shell";
import { getEnrolled, type EnrolledMarker } from "@/lib/enrolled";
import {
  TERMINAL_APP_SOURCE,
  makeClientReference,
  submitToTerminal,
} from "@/lib/terminal-client";

/**
 * Questions — absence slip (enrolled students only), the common
 * questions, and the contact card. Each registrar keeps their own
 * number.
 */
export function QuestionsScreen({
  onNavigate,
}: {
  onNavigate: (screen: Screen) => void;
}) {
  const [absence, setAbsence] = useState({
    student: "",
    date: "",
    reason: "",
    email: "",
    name: "",
  });
  const [slipState, setSlipState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [slipError, setSlipError] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState<EnrolledMarker | null>(null);

  // Read the enrolled-students marker on mount (localStorage only).
  useEffect(() => {
    const marker = getEnrolled();
    setEnrolled(marker);
    if (marker) {
      setAbsence((prev) => (prev.student ? prev : { ...prev, student: marker.student }));
    }
  }, []);

  async function sendAbsence(e: React.FormEvent) {
    e.preventDefault();
    setSlipState("sending");
    setSlipError(null);
    try {
      const res = await fetch("/api/absence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(absence),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSlipState("error");
        setSlipError(data.error || "Failed to send slip");
        return;
      }
      // Absence slips are inquiries: forward to The Terminal BEFORE the
      // confirmation state renders.
      const terminal = await submitToTerminal({
        reference_id: data.reference || makeClientReference(),
        app_source: TERMINAL_APP_SOURCE,
        submission_type: "inquiry",
        client_name: absence.name || absence.student,
        client_email: absence.email,
        client_phone: "",
        raw_payload: {
          kind: "absence_slip",
          student: absence.student,
          date: absence.date,
          reason: absence.reason,
          name: absence.name,
        },
      });
      if (!terminal.ok) {
        setSlipState("error");
        setSlipError(
          "We couldn't save your absence slip to the registrar's system just now. Please try again.",
        );
        return;
      }
      setSlipState("sent");
      setAbsence({ student: "", date: "", reason: "", email: "", name: "" });
    } catch {
      setSlipState("error");
      setSlipError("Network error — please try again");
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 lg:max-w-4xl lg:px-8 lg:pt-10">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900 md:text-2xl">
        Questions
      </h1>

      {/* Absence slip — enrolled students only */}
      <section className="mt-6">
        <h2 className="text-lg font-bold text-zinc-900">Absence slip</h2>

        {enrolled ? (
          <>
            <p className="mt-1 text-sm text-zinc-600">
              Tell the school when a student will miss a session. A copy goes
              to you and to the school inbox.
            </p>

            <form
              onSubmit={sendAbsence}
              className="mt-3 space-y-3 rounded-2xl border border-zinc-200 bg-white p-5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold text-zinc-900">
                    Student
                  </span>
                  <input
                    type="text"
                    required
                    value={absence.student}
                    onChange={(e) => setAbsence({ ...absence, student: e.target.value })}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
                  />
                </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-zinc-900">
                Date of absence
              </span>
              <input
                type="date"
                required
                value={absence.date}
                onChange={(e) => setAbsence({ ...absence, date: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-zinc-900">
              Reason
            </span>
            <input
              type="text"
              required
              value={absence.reason}
              onChange={(e) => setAbsence({ ...absence, reason: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-zinc-900">
                Your name
              </span>
              <input
                type="text"
                value={absence.name}
                onChange={(e) => setAbsence({ ...absence, name: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-zinc-900">
                Your email
              </span>
              <input
                type="email"
                required
                value={absence.email}
                onChange={(e) => setAbsence({ ...absence, email: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </label>
          </div>

          {slipState === "sent" && (
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              Slip sent — a copy is on its way to your email.
            </p>
          )}
          {slipState === "error" && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {slipError}
            </p>
          )}

          <button
            type="submit"
            disabled={slipState === "sending"}
            className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {slipState === "sending" ? "Sending…" : "Send absence slip"}
          </button>
            </form>
          </>
        ) : (
          <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
            <p className="text-sm text-zinc-700">
              The absence slip is available to enrolled students only. If
              you&apos;ve reserved a seat, the form will unlock here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("enroll")}
              className="mt-3 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-700"
            >
              Enroll to unlock the absence slip
            </button>
          </div>
        )}
      </section>

      {/* FAQ */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-zinc-900">Common questions</h2>
        <div className="mt-3 space-y-6">
          {faqCategories.map((category) => {
            const items = faqs.filter((f) => f.category === category);
            if (items.length === 0) return null;
            return (
              <div key={category}>
                <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-zinc-500">
                  {category}
                </h3>
                <div className="space-y-2">
                  {items.map((faq, i) => (
                    <details key={i} className="rounded-xl border border-zinc-200 bg-white">
                      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-zinc-900">
                        {faq.q}
                      </summary>
                      <div className="px-4 pb-4 text-sm text-zinc-600">
                        {faq.a.split("\n").map((line, j) => {
                          if (line.startsWith("• ")) {
                            return (
                              <p key={j} className="pl-5">
                                <span className="mr-2 text-zinc-400">•</span>
                                <span>{line.slice(2)}</span>
                              </p>
                            );
                          }
                          return <p key={j}>{line}</p>;
                        })}
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact card */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-zinc-900">Contact</h2>
        <div className="mt-3 space-y-3">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-sm font-semibold text-zinc-900">
              Enrollment inbox
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              <a
                href={`mailto:${school.enrollmentInbox}`}
                className="font-medium text-zinc-900 hover:underline"
              >
                {school.enrollmentInbox}
              </a>
            </p>
            <p className="mt-1 text-xs text-zinc-500">{school.address}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {school.contacts.map((contact) => (
              <div
                key={contact.name}
                className="rounded-2xl border border-zinc-200 bg-white p-5"
              >
                <p className="text-sm font-bold text-zinc-900">{contact.name}</p>
                <p className="text-xs text-zinc-500">{contact.role}</p>
                <a
                  href={`tel:${contact.telHref}`}
                  className="mt-2 block font-mono text-sm font-semibold text-zinc-900 hover:underline"
                >
                  {contact.tel}
                </a>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-sm font-semibold text-zinc-900">
              School line &amp; socials
            </p>
            <p className="mt-1 font-mono text-sm text-zinc-900">
              <a href={`tel:${school.phoneHref}`} className="hover:underline">
                {school.phoneDisplay}
              </a>
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-sm">
              <a
                href={school.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-600 hover:text-zinc-900 hover:underline"
              >
                Facebook
              </a>
              <a
                href={school.messenger}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-600 hover:text-zinc-900 hover:underline"
              >
                Messenger
              </a>
              <a
                href="/go/discord"
                className="text-zinc-600 hover:text-zinc-900 hover:underline"
              >
                Class Discord
              </a>
            </div>
            <p className="mt-2 text-xs text-zinc-500">{discordUrl}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

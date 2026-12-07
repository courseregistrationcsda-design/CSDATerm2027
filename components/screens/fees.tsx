"use client";

import { useMemo, useState } from "react";
import { fees, payment, policies, terms } from "@/data/program";
import { php } from "@/lib/quote";
import { useNow } from "@/components/use-now";
import { earlyBirdUntilOf } from "@/lib/phase";
import { CourseFlowCalculator } from "./course-flow-calculator";

/**
 * Fees — the masterclass bundle & discount matrix, individual module rates,
 * the trial option, value-added perks, and policy rules.
 */
export function FeesScreen({
  onNavigate,
}: {
  onNavigate: (screen: "enroll") => void;
}) {
  const now = useNow(60_000);
  const earlyBirdEnd = useMemo(
    () => (now ? earlyBirdUntilOf(terms[0]) : null),
    [now],
  );

  const tiers = [
    {
      id: "single",
      label: "Single Term (Regular Rate)",
      disc: "—",
      f2f: fees.bundles.single.f2f,
      online: fees.bundles.single.online,
      note: "Standard rate for Term 1, 2, or 3 (42 sessions)",
    },
    {
      id: "barkada",
      label: "Barkada / Sibling Bundle",
      disc: "10% OFF",
      f2f: fees.bundles.barkada.f2f,
      online: fees.bundles.barkada.online,
      note: `Per head — save ${php(fees.bundles.barkada.save.f2f)} F2F / ${php(fees.bundles.barkada.save.online)} Online`,
    },
    {
      id: "combo",
      label: "2-Term Combo",
      disc: "12.5% OFF",
      f2f: fees.bundles.combo.f2f,
      online: fees.bundles.combo.online,
      note: `Reg ${php(fees.bundles.combo.reg.f2f)} — save ${php(fees.bundles.combo.save.f2f)} F2F · Reg ${php(fees.bundles.combo.reg.online)} — save ${php(fees.bundles.combo.save.online)} Online`,
    },
    {
      id: "earlyBird",
      label: "Early Bird Term 1",
      disc: "15% OFF",
      f2f: fees.bundles.earlyBird.f2f,
      online: fees.bundles.earlyBird.online,
      note: `Save ${php(fees.bundles.earlyBird.save.f2f)} F2F / ${php(fees.bundles.earlyBird.save.online)} Online · ends ${earlyBirdEnd ?? "—"}`,
    },
    {
      id: "fullYear",
      label: "Full-Year 3-Term Pipeline",
      disc: "18% OFF",
      f2f: fees.bundles.fullYear.f2f,
      online: fees.bundles.fullYear.online,
      note: `Reg ${php(fees.bundles.fullYear.reg.f2f)} — save ${php(fees.bundles.fullYear.save.f2f)} F2F · Reg ${php(fees.bundles.fullYear.reg.online)} — save ${php(fees.bundles.fullYear.save.online)} Online`,
    },
    {
      id: "legacy",
      label: "CSDA Legacy Bundle",
      disc: "20% OFF",
      f2f: fees.bundles.legacyTerm.f2f,
      online: fees.bundles.legacyTerm.online,
      note: `1 Term — save ${php(fees.bundles.legacyTerm.save.f2f)} F2F / ${php(fees.bundles.legacyTerm.save.online)} Online · Full Year ${php(fees.bundles.legacyFullYear.f2f)} F2F / ${php(fees.bundles.legacyFullYear.online)} Online`,
    },
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 lg:max-w-4xl lg:px-8 lg:pt-10">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900 md:text-2xl">
        Fees &amp; payment
      </h1>
      <p className="mt-1 text-sm text-zinc-600">
        All prices in PHP. No payments online — a registrar confirms your
        seat first.
      </p>

      {/* Real-time course-flow calculator */}
      <div className="mt-6">
        <CourseFlowCalculator onNavigate={onNavigate} />
      </div>

      {/* Base rate */}
      <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
          Base rate (42 sessions)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-zinc-50 p-4">
            <p className="text-xs text-zinc-500">Face-to-Face (Regular Blocks)</p>
            <p className="mt-1 text-xl font-bold text-zinc-900">{php(fees.termF2F)}</p>
          </div>
          <div className="rounded-xl bg-sky-50 p-4">
            <p className="text-xs text-sky-600">Online / After-Office (+10%)</p>
            <p className="mt-1 text-xl font-bold text-sky-900">{php(fees.termOnline)}</p>
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {/* Bundle & discount matrix */}
        <Accordion
          title="Masterclass Bundle & Discount Matrix"
          defaultOpen
          body={
            <div className="space-y-3">
              <p className="text-sm text-zinc-600">
                Discounts are non-stackable — pick one tier per enrollee.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-xs uppercase tracking-wide text-zinc-500">
                      <th className="py-2 pr-3">Tier</th>
                      <th className="py-2 pr-3">Discount</th>
                      <th className="py-2 pr-3 text-right">F2F</th>
                      <th className="py-2 text-right">Online</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tiers.map((t) => (
                      <tr key={t.id} className="border-b border-zinc-100">
                        <td className="py-2.5 pr-3">
                          <span className="font-medium text-zinc-900">{t.label}</span>
                          <span className="block text-xs text-zinc-500">{t.note}</span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-emerald-700">{t.disc}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-medium text-zinc-900">
                          {php(t.f2f)}
                        </td>
                        <td className="py-2.5 text-right font-medium text-sky-800">
                          {php(t.online)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          }
        />

        {/* Individual module rates */}
        <Accordion
          title="Individual Module Rates"
          body={
            <div className="space-y-3">
              <p className="text-sm text-zinc-600">
                Identical across all 3 terms. The 10% promo applies when 2+
                modules are taken (or during early bird).
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-xs uppercase tracking-wide text-zinc-500">
                      <th className="py-2 pr-3">Module</th>
                      <th className="py-2 pr-3 text-right">F2F</th>
                      <th className="py-2 pr-3 text-right">F2F 10%</th>
                      <th className="py-2 pr-3 text-right">Online</th>
                      <th className="py-2 text-right">Online 10%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fees.modules.map((m) => (
                      <tr key={m.index} className="border-b border-zinc-100">
                        <td className="py-2.5 pr-3">
                          <span className="font-medium text-zinc-900">{m.label}</span>
                          <span className="block text-xs text-zinc-500">{m.sessions} sessions</span>
                        </td>
                        <td className="py-2.5 pr-3 text-right text-zinc-700">{php(m.f2f)}</td>
                        <td className="py-2.5 pr-3 text-right text-emerald-700">{php(m.f2fPromo)}</td>
                        <td className="py-2.5 pr-3 text-right text-sky-800">{php(m.online)}</td>
                        <td className="py-2.5 text-right text-sky-700">{php(m.onlinePromo)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          }
        />

        {/* Trial option */}
        <Accordion
          title="Week 1 Online Test Drive"
          body={
            <ul className="space-y-1.5 text-sm text-zinc-700">
              <li>
                <span className="font-semibold">{php(fees.testDrive)}</span> reservation — covers the first{" "}
                <span className="font-semibold">{fees.testDriveSessions} online sessions</span> of Module 1.
              </li>
              <li>
                If the student continues into a full term, the entire{" "}
                <span className="font-semibold">{php(fees.testDrive)}</span> is deducted from their tuition balance.
              </li>
              <li>
                If opting out after Session 3, <span className="font-semibold">{php(fees.testDriveAttended)}</span> covers
                attended sessions and <span className="font-semibold">{php(fees.testDriveAdminFee)}</span> is the admin fee.
              </li>
            </ul>
          }
        />

        {/* Value-added perks */}
        <Accordion
          title="Value-added perks"
          body={
            <ul className="space-y-1.5 text-sm text-zinc-700">
              {policies.perks.map((perk) => (
                <li key={perk}>{perk}</li>
              ))}
            </ul>
          }
        />

        {/* Policy rules */}
        <Accordion
          title="Policy rules"
          body={
            <div className="space-y-3 text-sm text-zinc-700">
              <div>
                <p className="font-semibold text-zinc-900">Non-stackable</p>
                <p className="mt-1">{policies.nonStackable}</p>
              </div>
              <div>
                <p className="font-semibold text-zinc-900">Withdrawal &amp; refunds</p>
                <p className="mt-1">{policies.withdrawal}</p>
                <p className="mt-1">{policies.refund}</p>
              </div>
            </div>
          }
        />

        {/* Payment order & bank */}
        <Accordion
          title="Enrollment terms & payment"
          body={
            <div className="space-y-3 text-sm text-zinc-700">
              <div>
                <p className="font-semibold text-zinc-900">The payment order</p>
                <ol className="mt-1 list-decimal space-y-1 pl-5">
                  {payment.order.map((step) => (
                    <li key={step}>{step}.</li>
                  ))}
                </ol>
                <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                  {payment.notice}
                </p>
              </div>
              <div>
                <p className="font-semibold text-zinc-900">Bank details</p>
                <p className="mt-1">
                  {payment.bank} · {payment.accountName} · account{" "}
                  <span className="font-mono">{payment.accountNumber}</span>
                </p>
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}

function Accordion({
  title,
  body,
  defaultOpen = false,
}: {
  title: string;
  body: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold text-zinc-900"
        aria-expanded={open}
      >
        <span>{title}</span>
        <span
          className={`text-zinc-400 transition-transform ${open ? "rotate-45" : ""}`}
          aria-hidden
        >
          +
        </span>
      </button>
      {open && <div className="border-t border-zinc-100 px-5 py-4">{body}</div>}
    </div>
  );
}

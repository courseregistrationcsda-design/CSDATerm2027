"use client";

import { useEffect, useRef, useState } from "react";
import {
  MAX_QUESTION_LENGTH,
  PREFERRED_REPLY_CHANNELS,
  validateInquiry,
} from "@/lib/quick-inquiry";
import { readSocialAttribution } from "@/lib/attribution";

type Status = "idle" | "sending" | "sent" | "error";

function newReference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `CSDA-2027-${suffix}`;
}

const inputClass =
  "w-full min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 sm:text-sm";

const buttonVariants = {
  contact:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2",
  header:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-900 lg:px-6",
  floating:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2",
} as const;

function ChatIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export function QuickInquiryButton({
  variant,
  onClick,
  className = "",
}: {
  variant: keyof typeof buttonVariants;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" onClick={onClick} className={`${buttonVariants[variant]} ${className}`}>
      <ChatIcon />
      <span>Quick Inquiry</span>
    </button>
  );
}

export function QuickInquiryModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return <InquiryDialog onClose={onClose} />;
}

function InquiryDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [preferred, setPreferred] = useState<string>(PREFERRED_REPLY_CHANNELS[0]);
  const [question, setQuestion] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [sentReference, setSentReference] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const attemptRef = useRef<string | null>(null);

  useEffect(() => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    nameRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [onClose]);

  function touch(setter: (value: string) => void) {
    return (value: string) => {
      attemptRef.current = null;
      setter(value);
    };
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (status === "sending") return;

    let source = "App Visitor";
    try {
      source = readSocialAttribution(window.sessionStorage);
    } catch {
      source = "App Visitor";
    }

    const reference = attemptRef.current ?? newReference();
    const checked = validateInquiry({
      name,
      contact,
      preferred_channel: preferred,
      question,
      source_channel: source,
      reference,
    });
    if (!checked.ok) {
      setStatus("error");
      setMessage(checked.error ?? "Please check the form and try again.");
      return;
    }

    attemptRef.current = reference;
    setStatus("sending");
    setMessage(null);

    try {
      const response = await fetch("/api/quick-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contact,
          preferred_channel: preferred,
          question,
          source_channel: source,
          program_name: "CSDA 2027 Term Classes",
          reference,
          website_url: website,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setStatus("error");
        setMessage(data.error || "We couldn't send your inquiry. Please try again.");
        return;
      }
      setSentReference(data.reference || reference);
      setStatus("sent");
      setName("");
      setContact("");
      setPreferred(PREFERRED_REPLY_CHANNELS[0]);
      setQuestion("");
      attemptRef.current = null;
    } catch {
      setStatus("error");
      setMessage("Network error. Your details are kept — please try again.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-900/60 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-inquiry-title"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="quick-inquiry-title" className="text-lg font-bold text-zinc-900">
              Quick inquiry
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Ask a question and a CSDA registrar will reply shortly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-2xl leading-none text-zinc-700 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-900"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {status === "sent" && sentReference ? (
          <div role="status" className="mt-5 space-y-4">
            <p className="text-sm text-zinc-900">
              Thank you — your inquiry was received. Keep this reference:
            </p>
            <p className="rounded-lg bg-zinc-100 px-4 py-3 font-mono text-base font-semibold tracking-wide text-zinc-900">
              {sentReference}
            </p>
            <p className="text-sm text-zinc-600">
              A CSDA registrar will reply shortly through your preferred channel.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white hover:bg-zinc-700"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-zinc-900">
                Parent / student name <span aria-hidden="true">*</span>
              </span>
              <input
                ref={nameRef}
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => touch(setName)(e.target.value)}
                className={inputClass}
                required
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-zinc-900">
                Mobile number or email <span aria-hidden="true">*</span>
              </span>
              <input
                type="text"
                inputMode="email"
                autoComplete="tel"
                placeholder="09XXXXXXXXX or name@email.com"
                value={contact}
                onChange={(e) => touch(setContact)(e.target.value)}
                className={inputClass}
                required
              />
            </label>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-zinc-900">
                Reply me via
              </legend>
              <div role="radiogroup" className="flex flex-wrap gap-2">
                {PREFERRED_REPLY_CHANNELS.map((option) => {
                  const selected = preferred === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        attemptRef.current = null;
                        setPreferred(option);
                      }}
                      className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-zinc-900 ${
                        selected
                          ? "border-zinc-900 bg-zinc-900 text-white"
                          : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label className="block">
              <span className="mb-1 flex items-baseline justify-between text-sm font-semibold text-zinc-900">
                <span>
                  Your question <span aria-hidden="true">*</span>
                </span>
                <span className="text-xs font-normal text-zinc-600">
                  {question.length}/{MAX_QUESTION_LENGTH}
                </span>
              </span>
              <textarea
                value={question}
                maxLength={MAX_QUESTION_LENGTH}
                rows={4}
                onChange={(e) => touch(setQuestion)(e.target.value)}
                className={`${inputClass} min-h-28 py-2.5`}
                required
              />
            </label>

            <div hidden>
              <label>
                Website
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </label>
            </div>

            {message && (
              <p role="alert" className="text-sm font-medium text-red-800">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={status === "sending"}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-700 disabled:opacity-60"
            >
              {status === "sending" ? "Sending…" : "Send inquiry"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

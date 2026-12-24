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

/** Quick Inquiry trigger and modal. Sends to /api/quick-inquiry. */
export function QuickInquiry() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [preferred, setPreferred] = useState<string>(PREFERRED_REPLY_CHANNELS[0]);
  const [question, setQuestion] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [sentReference, setSentReference] = useState<string | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // One reference per submission attempt; retries reuse it so the server can de-duplicate.
  const attemptRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    nameRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function touch(setter: (value: string) => void) {
    return (value: string) => {
      attemptRef.current = null;
      setter(value);
    };
  }

  function resetForm() {
    setName("");
    setContact("");
    setPreferred(PREFERRED_REPLY_CHANNELS[0]);
    setQuestion("");
    attemptRef.current = null;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (status === "sending") return;

    let source = "App Visitor";
    try {
      source = readSocialAttribution(window.sessionStorage);
    } catch {
      // Storage can be unavailable in private browsing; fall back to App Visitor.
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
      resetForm();
    } catch {
      setStatus("error");
      setMessage("Network error. Your details are kept — please try again.");
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setStatus("idle");
          setMessage(null);
          setSentReference(null);
          setOpen(true);
        }}
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2"
      >
        Quick inquiry
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-900/60 sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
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
                onClick={close}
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
                  onClick={close}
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

                {/* Honeypot: hidden from people and assistive tech. */}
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
      )}
    </>
  );
}

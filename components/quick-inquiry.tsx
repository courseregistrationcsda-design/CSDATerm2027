"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  MAX_QUESTION_LENGTH,
  PREFERRED_REPLY_CHANNELS,
  messengerChatUrl,
  validateInquiry,
} from "@/lib/quick-inquiry";
import { readSocialAttribution } from "@/lib/attribution";
import { school } from "@/data/program";

type Channel = (typeof PREFERRED_REPLY_CHANNELS)[number];
type FormStatus = "Editing" | "Submitting" | "Confirmed" | "Error";

const BEST_TIMES = ["Morning 9–12", "Afternoon 1–5", "Evening 6–8"];
const WHATSAPP_TOPICS = ["2027 Schedule & Fees", "Beginner Requirements", "Installment Options"];
const INFO_PACKS = ["Include 2027 Syllabus", "Include Tuition & Payment Plan"];
const MESSENGER_PROMPTS = [
  "Tuition & payment plans?",
  "Do I need prior drawing experience?",
  "How do the 7 online + studio sessions work?",
];

const HELPER: Record<Channel, string> = {
  "Call / SMS": "A registrar will call or text your mobile number with answers.",
  "WhatsApp / Viber": "We'll message your WhatsApp or Viber directly with a clear breakdown.",
  Email: "We'll email a complete written guide straight to your inbox.",
  Messenger: "Chat with a CSDA registrar right here.",
};

const SELECTED_PILL: Record<Channel, string> = {
  "Call / SMS": "border-zinc-900 bg-zinc-900 text-white",
  "WhatsApp / Viber": "border-[#166534] bg-[#166534] text-white",
  Email: "border-zinc-900 bg-zinc-900 text-white",
  Messenger: "border-[#1D4ED8] bg-[#1D4ED8] text-white",
};

const HELPER_BORDER: Record<Channel, string> = {
  "Call / SMS": "border-zinc-900",
  "WhatsApp / Viber": "border-[#166534]",
  Email: "border-zinc-900",
  Messenger: "border-[#1D4ED8]",
};

const PH_MOBILE = /^(09\d{9}|\+639\d{9})$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function newReference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `CSDA-2027-${suffix}`;
}

function MessengerChatCard({ reference }: { reference: string }) {
  return (
    <a
      href={messengerChatUrl(reference)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#1D4ED8] px-5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
    >
      Chat Directly on CSDA Messenger
    </a>
  );
}

function formatPhone(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  const parts = [digits.slice(0, 4), digits.slice(4, 7), digits.slice(7, 11)].filter(Boolean);
  return parts.join(" ");
}

const inputClass =
  "w-full min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-600 focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 sm:text-sm";

const pillBase =
  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-zinc-900";

const buttonVariants = {
  contact:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white transition-colors motion-reduce:transition-none hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2",
  header:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-900 transition-colors motion-reduce:transition-none hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-900 lg:px-6",
  floating:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white shadow-lg transition-colors motion-reduce:transition-none hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2",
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
  const [channel, setChannel] = useState<Channel>(PREFERRED_REPLY_CHANNELS[0]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [question, setQuestion] = useState("");
  const [handle, setHandle] = useState("");
  const [bestTime, setBestTime] = useState<string | null>(null);
  const [topics, setTopics] = useState<string[]>([]);
  const [packs, setPacks] = useState<string[]>([]);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<FormStatus>("Editing");
  const [message, setMessage] = useState<string | null>(null);
  const [sentReference, setSentReference] = useState<string | null>(null);
  const [sessionReference, setSessionReference] = useState(newReference);

  const nameRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const contentLatestRef = useRef("");

  useEffect(() => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    nameRef.current?.focus();

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [onClose]);

  function edited() {
    if (status === "Error") {
      setSessionReference(newReference());
      setStatus("Editing");
      setMessage("Reference updated — reopen the Messenger link so your chat matches this inquiry.");
    }
  }

  function chooseChannel(next: Channel) {
    if (next === channel) return;
    edited();
    setChannel(next);
  }

  function onChannelKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = PREFERRED_REPLY_CHANNELS.indexOf(channel);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      chooseChannel(PREFERRED_REPLY_CHANNELS[(index + 1) % PREFERRED_REPLY_CHANNELS.length]);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      chooseChannel(
        PREFERRED_REPLY_CHANNELS[(index - 1 + PREFERRED_REPLY_CHANNELS.length) % PREFERRED_REPLY_CHANNELS.length],
      );
    }
  }

  function toggle<T extends string>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function appendPrompt(prompt: string) {
    const next = `${question ? `${question} ` : ""}${prompt}`.slice(0, MAX_QUESTION_LENGTH);
    if (next === question) return;
    edited();
    setQuestion(next);
  }

  function channelDetails() {
    if (channel === "Call / SMS") return { best_time: bestTime };
    if (channel === "WhatsApp / Viber") return { topics };
    if (channel === "Email") return { info_packs: packs };
    return { messenger_handle: handle.trim() };
  }

  contentLatestRef.current = JSON.stringify({
    name,
    contact: channel === "Email" ? email.trim() : phone.replace(/[\s-]/g, ""),
    preferred_channel: channel,
    question,
    website_url: website,
    channel_details: channelDetails(),
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "Submitting") return;

    let source = "App Visitor";
    try {
      source = readSocialAttribution(window.sessionStorage);
    } catch {
      source = "App Visitor";
    }

    const isEmail = channel === "Email";
    const contact = isEmail ? email.trim() : phone.replace(/[\s-]/g, "");
    if (isEmail && !EMAIL.test(contact)) {
      setStatus("Error");
      setMessage("Enter a valid email address.");
      return;
    }
    if (!isEmail && !PH_MOBILE.test(contact)) {
      setStatus("Error");
      setMessage("Enter a PH mobile number (09XX XXX XXXX).");
      return;
    }

    const reference = sessionReference;
    const checked = validateInquiry({
      name,
      contact,
      preferred_channel: channel,
      question,
      source_channel: source,
      reference,
    });
    if (!checked.ok) {
      setStatus("Error");
      setMessage(checked.error ?? "Please check the form and try again.");
      return;
    }

    const contentSnapshot = contentLatestRef.current;
    setStatus("Submitting");
    setMessage(null);

    try {
      const response = await fetch("/api/quick-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contact,
          preferred_channel: channel,
          question,
          source_channel: source,
          program_name: "CSDA 2027 Term Classes",
          reference,
          website_url: website,
          channel_details: channelDetails(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        if (contentLatestRef.current !== contentSnapshot) setSessionReference(newReference());
        setStatus("Error");
        setMessage(data?.error || `Request failed (HTTP ${response.status})`);
        return;
      }
      if (data?.pending) {
        setStatus("Editing");
        setMessage("Delivery is still being attempted — send again in a moment to confirm.");
        return;
      }
      if (contentLatestRef.current !== contentSnapshot) {
        setSessionReference(newReference());
        setStatus("Editing");
        setMessage("Your inquiry was sent, but your changes were not included. Send again to include them.");
        return;
      }
      setSentReference(data.reference || reference);
      setStatus("Confirmed");
    } catch (err) {
      if (contentLatestRef.current !== contentSnapshot) setSessionReference(newReference());
      setStatus("Error");
      setMessage(`Network error: ${err instanceof Error ? err.message : "request failed"}`);
    }
  }

  const isMessenger = channel === "Messenger";
  const phoneLabel =
    channel === "WhatsApp / Viber" ? "WhatsApp / Viber mobile number" : "Mobile number";
  const submitLabel = status === "Submitting" ? "Sending…" : isMessenger ? "Send" : "Send inquiry";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-900/60 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{`@keyframes qi-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.qi-panel{animation:none!important}}`}</style>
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
            <p className="mt-1 text-sm text-zinc-700">
              Ask a question and a CSDA registrar will reply shortly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-2xl leading-none text-zinc-900 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-zinc-900"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {status === "Confirmed" && sentReference ? (
          <div role="status" className="mt-5 space-y-4">
            {isMessenger ? (
              <div className="space-y-2">
                <p className="max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-100 px-4 py-2 text-sm text-zinc-900">
                  Thanks! We&apos;ve got your message. Keep this reference:
                </p>
                <p className="max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-100 px-4 py-2 font-mono text-sm font-bold tracking-wide text-zinc-900">
                  {sentReference}
                </p>
                {school.facebook && (
                  <a
                    href={school.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-full border border-[#1D4ED8] bg-white px-4 text-sm font-semibold text-[#1D4ED8] hover:bg-zinc-100"
                  >
                    Open CSDA Facebook Page
                  </a>
                )}
              </div>
            ) : (
              <>
                <p className="text-sm text-zinc-900">
                  Thank you — your inquiry was received. Keep this reference:
                </p>
                <p className="rounded-lg bg-zinc-100 px-4 py-3 font-mono text-base font-semibold tracking-wide text-zinc-900">
                  {sentReference}
                </p>
                <p className="text-sm text-zinc-700">
                  A CSDA registrar will reply shortly through your preferred channel.
                </p>
              </>
            )}
            <MessengerChatCard reference={sentReference} />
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
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-zinc-900">Preferred reply channel</legend>
              <div role="radiogroup" onKeyDown={onChannelKey} className="flex flex-wrap gap-2">
                {PREFERRED_REPLY_CHANNELS.map((option) => {
                  const selected = channel === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => chooseChannel(option)}
                      className={`${pillBase} ${
                        selected ? SELECTED_PILL[option] : "border-zinc-400 bg-white text-zinc-900 hover:bg-zinc-100"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div key={channel} className="qi-panel space-y-4" style={{ animation: "qi-in 220ms ease-out" }}>
              {isMessenger ? (
                <div className="overflow-hidden rounded-2xl border border-zinc-300 bg-zinc-50">
                  <div className="bg-[#1D4ED8] px-4 py-3 text-sm font-bold text-white">
                    CSDA Registrar • Baguio Studio Lab
                  </div>
                  <div className="space-y-3 p-4">
                    <p className="max-w-[85%] rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-sm text-zinc-900 shadow-sm">
                      Hi there! Ask anything about our 2027 Animation &amp; Design terms—what&apos;s on your mind?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {MESSENGER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => appendPrompt(prompt)}
                          className="inline-flex min-h-11 items-center rounded-full border border-[#1D4ED8] bg-white px-3 text-sm font-semibold text-[#1D4ED8] hover:bg-zinc-100"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                    <MessengerChatCard reference={sessionReference} />
                  </div>
                </div>
              ) : (
                <p className={`rounded-lg border-l-4 bg-zinc-100 px-4 py-3 text-sm text-zinc-900 ${HELPER_BORDER[channel]}`}>
                  {HELPER[channel]}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold text-zinc-900">
                    {isMessenger ? "Your name" : "Parent / student name"} <span aria-hidden="true">*</span>
                  </span>
                  <input
                    ref={nameRef}
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      edited();
                      setName(e.target.value);
                    }}
                    className={inputClass}
                    required
                  />
                </label>

                {isMessenger ? (
                  <label className="block">
                    <span className="mb-1 block text-sm font-semibold text-zinc-900">
                      Facebook profile name / Messenger handle
                    </span>
                    <input
                      type="text"
                      autoComplete="off"
                      value={handle}
                      onChange={(e) => {
                        edited();
                        setHandle(e.target.value);
                      }}
                      className={inputClass}
                    />
                  </label>
                ) : channel === "Email" ? (
                  <label className="block">
                    <span className="mb-1 block text-sm font-semibold text-zinc-900">
                      Email address <span aria-hidden="true">*</span>
                    </span>
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="name@email.com"
                      value={email}
                      onChange={(e) => {
                        edited();
                        setEmail(e.target.value);
                      }}
                      className={inputClass}
                      required
                    />
                  </label>
                ) : (
                  <label className="block">
                    <span className="mb-1 block text-sm font-semibold text-zinc-900">
                      {phoneLabel} <span aria-hidden="true">*</span>
                    </span>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="09XX XXX XXXX"
                      value={phone}
                      onChange={(e) => {
                        edited();
                        setPhone(formatPhone(e.target.value));
                      }}
                      className={inputClass}
                      required
                    />
                  </label>
                )}
              </div>

              {isMessenger && (
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold text-zinc-900">
                    Mobile number <span aria-hidden="true">*</span>
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="09XX XXX XXXX"
                    value={phone}
                    onChange={(e) => {
                      edited();
                      setPhone(formatPhone(e.target.value));
                    }}
                    className={inputClass}
                    required
                  />
                </label>
              )}

              {channel === "Call / SMS" && (
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold text-zinc-900">Best time to call/text</legend>
                  <div className="flex flex-wrap gap-2">
                    {BEST_TIMES.map((time) => (
                      <button
                        key={time}
                        type="button"
                        aria-pressed={bestTime === time}
                        onClick={() => {
                          edited();
                          setBestTime(bestTime === time ? null : time);
                        }}
                        className={`${pillBase} ${
                          bestTime === time ? SELECTED_PILL["Call / SMS"] : "border-zinc-400 bg-white text-zinc-900 hover:bg-zinc-100"
                        }`}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}

              {channel === "WhatsApp / Viber" && (
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold text-zinc-900">Quick topics</legend>
                  <div className="flex flex-wrap gap-2">
                    {WHATSAPP_TOPICS.map((topic) => {
                      const on = topics.includes(topic);
                      return (
                        <button
                          key={topic}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            edited();
                            setTopics(toggle(topics, topic));
                          }}
                          className={`${pillBase} ${
                            on ? SELECTED_PILL["WhatsApp / Viber"] : "border-zinc-400 bg-white text-zinc-900 hover:bg-zinc-100"
                          }`}
                        >
                          {topic}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {channel === "Email" && (
                <fieldset className="space-y-2">
                  <legend className="mb-1 text-sm font-semibold text-zinc-900">Optional info pack</legend>
                  {INFO_PACKS.map((pack) => (
                    <label
                      key={pack}
                      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-900"
                    >
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-zinc-900"
                        checked={packs.includes(pack)}
                        onChange={() => {
                          edited();
                          setPacks(toggle(packs, pack));
                        }}
                      />
                      {pack}
                    </label>
                  ))}
                </fieldset>
              )}

              <label className="block">
                <span className="mb-1 flex items-baseline justify-between text-sm font-semibold text-zinc-900">
                  <span>
                    {isMessenger ? "Message" : "Your question"} <span aria-hidden="true">*</span>
                  </span>
                  <span className="text-xs font-normal text-zinc-700">
                    {question.length}/{MAX_QUESTION_LENGTH}
                  </span>
                </span>
                <textarea
                  value={question}
                  maxLength={MAX_QUESTION_LENGTH}
                  rows={isMessenger ? 3 : 4}
                  onChange={(e) => {
                    edited();
                    setQuestion(e.target.value);
                  }}
                  className={`${inputClass} min-h-24 py-2.5 ${isMessenger ? "rounded-2xl" : ""}`}
                  required
                />
              </label>
            </div>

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
              <p role="alert" className="text-sm font-semibold text-red-800">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={status === "Submitting"}
              className={`inline-flex min-h-11 w-full items-center justify-center rounded-full px-5 text-sm font-semibold text-white transition-colors motion-reduce:transition-none disabled:opacity-60 ${
                isMessenger ? "bg-[#1D4ED8] hover:bg-[#1E40AF]" : "bg-zinc-900 hover:bg-zinc-700"
              }`}
            >
              {submitLabel}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

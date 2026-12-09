"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { company, spectrum } from "@/data/site";

/**
 * A quiet card that rises after a visitor has spent real time on a page and
 * turns into three quick questions (type, timing, contact), with a ribbon
 * progress bar that fills one colour per answer. On the team page it asks
 * people to join instead. Dismissed cards stay away for a few days.
 */

const TYPES = ["Commercial", "Industrial", "Office", "Shop", "Villa"] as const;
const WHEN = ["Within a month", "Waiting for possession", "Within the next 3 months", "Sooner"] as const;
const SNOOZE_DAYS = 3;
const KEY = "vd-leadcard";

const NO_CARD = ["/contact-us", "/plan-your-office", "/career", "/lab"];

function snoozed(kind: string) {
  try {
    const t = Number(localStorage.getItem(`${KEY}-${kind}`) || 0);
    return Date.now() - t < SNOOZE_DAYS * 864e5;
  } catch {
    return false;
  }
}
function snooze(kind: string) {
  try { localStorage.setItem(`${KEY}-${kind}`, String(Date.now())); } catch {}
}

function teaserFor(path: string) {
  if (path.startsWith("/project") || path === "/" || path.startsWith("/virtual-tours")) return { title: "Like our designs?", text: "Tell us about your space. Three quick taps and a designer will WhatsApp you." };
  return { title: "Have a space to design?", text: "Answer three quick questions and get a call from a designer, not a salesperson." };
}

export default function LeadCard() {
  const pathname = usePathname() || "/";
  const team = pathname.startsWith("/team");
  const kind = team ? "join" : "lead";
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0); // 0 teaser, 1 type, 2 when, 3 contact, 4 sent
  const [type, setType] = useState<string>("");
  const [when, setWhen] = useState<string>("");
  const [form, setForm] = useState({ name: "", phone: "", email: "" });

  useEffect(() => {
    setShow(false);
    setStep(0);
    if (NO_CARD.some((p) => pathname.startsWith(p)) || snoozed(kind)) return;
    const t = window.setTimeout(() => setShow(true), team ? 30000 : 60000);
    return () => window.clearTimeout(t);
  }, [pathname, team, kind]);

  const close = () => { setShow(false); snooze(kind); };
  const answered = (type ? 1 : 0) + (when ? 1 : 0) + (form.name && form.phone ? 1 : 0);
  const phoneOk = form.phone.replace(/\D/g, "").length >= 10;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !phoneOk) return;
    const msg = [
      "Hello Vibrant Designs, I'd like to discuss a project.",
      `Project: ${type}`,
      `Timeline: ${when}`,
      `Name: ${form.name}`,
      `WhatsApp: ${form.phone}`,
      form.email && `Email: ${form.email}`,
      `(Sent from ${pathname})`,
    ].filter(Boolean).join("\n");
    window.open(`https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    setStep(4);
    snooze(kind);
  };

  const t = teaserFor(pathname);

  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          key={kind}
          className="theme-dark fixed bottom-4 left-4 right-4 z-[80] max-w-[400px] overflow-hidden rounded-[26px] border border-bone/12 bg-ink/92 text-bone shadow-[0_30px_80px_-20px_rgba(10,5,15,.7)] backdrop-blur-2xl sm:bottom-6 sm:left-6 sm:right-auto"
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 240, damping: 26 }}
          aria-live="polite"
          aria-label={team ? "Join the team" : "Tell us about your project"}
        >
          {/* slow spectrum glow behind the card */}
          <span aria-hidden className="pointer-events-none absolute -inset-20 opacity-25 blur-3xl" style={{ background: `conic-gradient(from 0deg, ${spectrum.join(",")}, ${spectrum[0]})`, animation: "spin 18s linear infinite" }} />
          <div className="relative p-6">
            <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-bone/60 transition hover:bg-bone/10 hover:text-bone">✕</button>

            {team ? (
              <div>
                <Ribbon done={7} />
                <p className="mt-5 pr-8 font-display text-2xl leading-snug">Want to be one of the faces on this page?</p>
                <p className="mt-2 text-sm text-bone/70">We&apos;re always looking for designers, architects, site engineers and project managers who care about the last detail.</p>
                <div className="mt-5 flex flex-col gap-2">
                  <Link href="/career/" onClick={close} className="rounded-full bg-bone px-5 py-3 text-center text-xs font-semibold uppercase tracking-[0.18em] text-ink">See open roles</Link>
                  <a href={`https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent("Hello Vibrant Designs, I saw your team page and would like to join. Can I share my CV?")}`} target="_blank" rel="noopener" className="rounded-full border border-bone/25 px-5 py-3 text-center text-xs font-semibold uppercase tracking-[0.18em]">Send my CV on WhatsApp</a>
                </div>
              </div>
            ) : (
              <>
                {step > 0 && step < 4 && <Ribbon done={answered} total={3} />}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={step}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
                  >
                    {step === 0 && (
                      <div>
                        <Ribbon done={7} />
                        <p className="mt-5 pr-8 font-display text-2xl leading-snug">{t.title}</p>
                        <p className="mt-2 text-sm text-bone/70">{t.text}</p>
                        <button type="button" onClick={() => setStep(1)} className="mt-5 w-full rounded-full bg-bone px-5 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink">Yes, let&apos;s talk</button>
                      </div>
                    )}
                    {step === 1 && (
                      <Question n={1} q="What are you looking to design?">
                        <div className="grid grid-cols-2 gap-2">
                          {TYPES.map((o, i) => (
                            <Choice key={o} on={type === o} color={spectrum[i]} onClick={() => { setType(o); setTimeout(() => setStep(2), 260); }} wide={i === TYPES.length - 1}>{o}</Choice>
                          ))}
                        </div>
                      </Question>
                    )}
                    {step === 2 && (
                      <Question n={2} q="When are you planning to start?" back={() => setStep(1)}>
                        <div className="grid gap-2">
                          {WHEN.map((o, i) => (
                            <Choice key={o} on={when === o} color={spectrum[(i + 2) % 7]} onClick={() => { setWhen(o); setTimeout(() => setStep(3), 260); }}>{o}</Choice>
                          ))}
                        </div>
                      </Question>
                    )}
                    {step === 3 && (
                      <Question n={3} q="Where should our designer reach you?" back={() => setStep(2)}>
                        <form onSubmit={send} className="grid gap-2.5">
                          <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} autoComplete="name" required />
                          <Field label="WhatsApp number" type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} autoComplete="tel" inputMode="tel" required invalid={!!form.phone && !phoneOk} />
                          <Field label="Email (optional)" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} autoComplete="email" />
                          <button type="submit" disabled={!form.name || !phoneOk} className="mt-1 rounded-full bg-bone px-5 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink transition disabled:opacity-40">
                            Send to a designer
                          </button>
                          <p className="text-center text-[11px] text-bone/50">Opens WhatsApp with your answers. Nothing is sent until you press send there.</p>
                        </form>
                      </Question>
                    )}
                    {step === 4 && (
                      <div className="py-2 text-center">
                        <motion.div className="mx-auto h-14 w-14" animate={{ scaleX: [1, 0.35, 1, 0.35, 1] }} transition={{ duration: 1.2, ease: "easeInOut" }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/media/brand/butterfly.webp" alt="" className="h-full w-full object-contain" />
                        </motion.div>
                        <p className="mt-4 font-display text-2xl">Thank you, {form.name.split(" ")[0]}.</p>
                        <p className="mt-2 text-sm text-bone/70">Press send in WhatsApp and a designer will reply within one working day.</p>
                        <button type="button" onClick={() => setShow(false)} className="mt-5 rounded-full border border-bone/25 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em]">Close</button>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** Seven-ribbon progress: each answer lights the next colours. */
function Ribbon({ done, total = 7 }: { done: number; total?: number }) {
  const lit = Math.round((done / total) * 7);
  return (
    <div className="flex gap-1 pr-10" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      {spectrum.map((c, i) => (
        <span key={c} className="h-1 flex-1 overflow-hidden rounded-full bg-bone/12">
          <motion.span className="block h-full rounded-full" style={{ background: c }} initial={false} animate={{ width: i < lit ? "100%" : "0%" }} transition={{ duration: 0.45, delay: i < lit ? i * 0.05 : 0 }} />
        </span>
      ))}
    </div>
  );
}

function Question({ n, q, back, children }: { n: number; q: string; back?: () => void; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-bone/55">
        {back && <button type="button" onClick={back} className="text-bone/70 hover:text-bone" aria-label="Back">←</button>}
        <span>Question {n} of 3</span>
      </div>
      <p className="mb-4 mt-2 pr-6 font-display text-[22px] leading-snug">{q}</p>
      {children}
    </div>
  );
}

function Choice({ on, color, onClick, wide, children }: { on: boolean; color: string; onClick: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`group relative overflow-hidden rounded-2xl border px-4 py-3 text-left text-sm transition ${wide ? "col-span-2" : ""} ${on ? "border-transparent text-ink" : "border-bone/15 hover:border-bone/40"}`}
    >
      <span className="absolute inset-0 origin-left transition-transform duration-300 ease-out" style={{ background: color, transform: on ? "scaleX(1)" : "scaleX(0)" }} />
      <span className="absolute left-0 top-0 h-full w-[3px] transition-opacity group-hover:opacity-100" style={{ background: color, opacity: on ? 0 : 0.7 }} />
      <span className="relative font-medium">{children}</span>
    </button>
  );
}

function Field({ label, value, onChange, invalid, ...rest }: { label: string; value: string; onChange: (v: string) => void; invalid?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <input
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        className={`w-full rounded-xl border bg-bone/5 px-4 py-3 text-sm text-bone placeholder:text-bone/45 outline-none transition focus:border-bone/50 ${invalid ? "border-[#E3262C]" : "border-bone/15"}`}
      />
    </label>
  );
}

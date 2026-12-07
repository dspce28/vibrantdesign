"use client";
import { useState } from "react";
import { company } from "@/data/site";
import { services } from "@/data/services";

/**
 * Static-hosting friendly: the enquiry is composed into a WhatsApp message
 * (or email). Phase 2 on Hostinger: post to a small PHP mailer / CRM webhook.
 */
export default function EnquiryForm() {
  const [sent, setSent] = useState(false);
  const field =
    "peer w-full border-b border-line bg-transparent pb-3 pt-6 text-lg text-bone outline-none transition-colors placeholder-transparent focus:border-bone";
  const label = "pointer-events-none absolute left-0 top-6 text-bone/50 transition-all peer-focus:top-0 peer-focus:text-xs peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-xs";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const msg = [
      `Hello Vibrant Designs, I'd like to discuss a project.`,
      `Name: ${f.get("name")}`,
      `Company: ${f.get("company") || "-"}`,
      `Phone: ${f.get("phone")}`,
      `Email: ${f.get("email") || "-"}`,
      `Space: ${f.get("type")}`,
      `Area: ${f.get("area") || "-"} sq ft`,
      `City: ${f.get("city") || "-"}`,
      `Details: ${f.get("message") || "-"}`,
    ].join("\n");
    const via = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    if (via === "email") {
      window.location.href = `mailto:${company.contact.email}?subject=${encodeURIComponent("Project enquiry")}&body=${encodeURIComponent(msg)}`;
    } else {
      window.open(`https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    }
    setSent(true);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-x-10 gap-y-6 sm:grid-cols-2" aria-describedby="form-note">
      {[
        { n: "name", l: "Your name", req: true, ac: "name" },
        { n: "company", l: "Company", ac: "organization" },
        { n: "phone", l: "Phone", req: true, t: "tel", ac: "tel" },
        { n: "email", l: "Email", t: "email", ac: "email" },
        { n: "area", l: "Approx. area (sq ft)", t: "number" },
        { n: "city", l: "City", ac: "address-level2" },
      ].map((x) => (
        <div key={x.n} className="relative">
          <input id={x.n} name={x.n} type={x.t ?? "text"} required={x.req} autoComplete={x.ac} placeholder={x.l} className={field} />
          <label htmlFor={x.n} className={label}>
            {x.l}
            {x.req ? " *" : ""}
          </label>
        </div>
      ))}
      <div className="relative sm:col-span-2">
        <select id="type" name="type" required defaultValue="" className={`${field} appearance-none`}>
          <option value="" disabled className="bg-ink">
            Type of space *
          </option>
          {services.map((s) => (
            <option key={s.slug} value={s.name} className="bg-ink">
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="relative sm:col-span-2">
        <textarea id="message" name="message" rows={3} placeholder="Tell us about the project" className={`${field} resize-none`} />
        <label htmlFor="message" className={label}>
          Tell us about the project
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4 pt-4 sm:col-span-2">
        <button type="submit" value="whatsapp" className="rounded-full bg-bone px-7 py-4 text-[13px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:opacity-90">
          Send on WhatsApp →
        </button>
        <button type="submit" value="email" className="rounded-full border border-line px-7 py-4 text-[13px] font-semibold uppercase tracking-[0.18em] transition hover:border-bone/60">
          Send by email
        </button>
        <p id="form-note" className="text-xs text-stone" role="status">
          {sent ? "Thank you — your message is ready to send. We reply within one working day." : "We reply within one working day."}
        </p>
      </div>
    </form>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Clock, Loader2, Mail, MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/site-parts";
import { SITE, telHref } from "@/lib/site-data";
import { validateContact, type ContactInput, type FieldErrors } from "@/lib/form-rules";
import { submitContactMessage } from "@/lib/site-forms.functions";

export const Route = createFileRoute("/contact")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { subject?: string } => {
    const subject = typeof search["subject"] === "string" ? search["subject"] : undefined;
    return subject ? { subject } : {};
  },
  head: () => ({
    meta: [
      { title: "Contact BNAK — Call 0711422163 or Email Us" },
      {
        name: "description",
        content:
          "Contact the Biashara Ndogo Association of Kenya by phone, WhatsApp or email at partnerships@biasharandogo.com. We reply within two working days.",
      },
      { property: "og:title", content: "Contact BNAK — Call 0711422163 or Email Us" },
      {
        property: "og:description",
        content: "Contact the Biashara Ndogo Association of Kenya by phone, WhatsApp or email at partnerships@biasharandogo.com. We reply within two working days.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Contact,
});

const EMPTY: ContactInput = { name: "", email: "", phone: "", subject: "", message: "", companyWebsite: "" };

const fieldClass =
  "w-full rounded-lg border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/40";
const labelClass = "mb-1.5 block text-sm font-semibold text-foreground";
const errorClass = "mt-1.5 text-xs font-medium text-destructive";

function Contact() {
  const search = Route.useSearch();
  const send = useServerFn(submitContactMessage);

  const [values, setValues] = useState<ContactInput>({
    ...EMPTY,
    subject: search.subject ?? "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  function set<K extends keyof ContactInput>(key: K, value: ContactInput[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    const local = validateContact(values);
    if (!local.ok) {
      setErrors(local.errors);
      toast.error("Check the highlighted fields");
      return;
    }

    setBusy(true);
    const result = await send({ data: values });
    setBusy(false);

    if (result.ok) {
      setSent(true);
      toast.success("Message sent");
    } else {
      setErrors(result.errors);
      toast.error("We could not send your message");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Talk to a person, not a queue."
        intro="Call, WhatsApp, email or send a message, or ask for your county officer by name. We reply within two working days."
      />

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1fr_1.3fr]">
        <aside className="grid content-start gap-4">
          <a
            href={telHref(SITE.phone)}
            className="flex items-start gap-3 rounded-2xl border bg-card p-5 transition-colors hover:bg-secondary"
          >
            <Phone className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <span>
              <span className="block font-semibold text-primary">Call the office</span>
              <span className="block text-sm text-muted-foreground">{SITE.phone}</span>
            </span>
          </a>

          <a
            href={`mailto:${SITE.email}`}
            className="flex items-start gap-3 rounded-2xl border bg-card p-5 transition-colors hover:bg-secondary"
          >
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <span>
              <span className="block font-semibold text-primary">Partnerships email</span>
              <span className="block text-sm text-muted-foreground">{SITE.email}</span>
            </span>
          </a>

          <a
            href={`mailto:${SITE.infoEmail}`}
            className="flex items-start gap-3 rounded-2xl border bg-card p-5 transition-colors hover:bg-secondary"
          >
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <span>
              <span className="block font-semibold text-primary">General enquiries</span>
              <span className="block text-sm text-muted-foreground">{SITE.infoEmail}</span>
            </span>
          </a>

          <a
            href={`https://wa.me/254${SITE.whatsapp.replace(/\D/g, "").replace(/^0/, "")}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-start gap-3 rounded-2xl border bg-card p-5 transition-colors hover:bg-secondary"
          >
            <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <span>
              <span className="block font-semibold text-primary">Chat on WhatsApp</span>
              <span className="block text-sm text-muted-foreground">{SITE.whatsapp}</span>
            </span>
          </a>

          <div className="flex items-start gap-3 rounded-2xl border bg-card p-5">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <span>
              <span className="block font-semibold text-primary">Office hours</span>
              <span className="block text-sm text-muted-foreground">{SITE.hours}</span>
            </span>
          </div>

          <div className="dot-field rounded-2xl border bg-secondary p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-primary">
              <MessageCircle className="h-4 w-4 text-accent" />
              County officers
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Full-time officers in Nairobi, Kisumu, Nakuru, Mombasa, Eldoret, Nyeri, Machakos and Garissa.
              Say which county you trade in and we'll connect you.
            </p>
          </div>
        </aside>

        {sent ? (
          <div className="rounded-2xl border bg-card p-8">
            <h2 className="font-display text-2xl font-extrabold text-primary">Message sent</h2>
            <p className="mt-3 text-muted-foreground">
              Asante{values.name ? `, ${values.name.split(" ")[0]}` : ""}. We have your message and will reply to{" "}
              <span className="font-semibold text-foreground">{values.email}</span> within two working days.
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              If it is urgent, call{" "}
              <a href={telHref(SITE.phone)} className="font-semibold text-primary underline decoration-accent/50 underline-offset-2 hover:decoration-accent">
                {SITE.phone}
              </a>{" "}
              during office hours.
            </p>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setValues({ ...EMPTY, subject: search.subject ?? "" });
              }}
              className="mt-6 rounded-full border border-primary/30 px-5 py-2.5 text-sm font-semibold text-primary hover:bg-secondary"
            >
              Send another message
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="rounded-2xl border bg-card p-6 md:p-8">
            <h2 className="font-display text-2xl font-extrabold text-primary">Send a message</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell us what you need and we'll route it to the right person.
            </p>

            <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
              <label htmlFor="c-companyWebsite">Company website</label>
              <input
                id="c-companyWebsite"
                name="companyWebsite"
                tabIndex={-1}
                autoComplete="off"
                value={values.companyWebsite ?? ""}
                onChange={(e) => set("companyWebsite", e.target.value)}
              />
            </div>

            <div className="mt-6 grid gap-5">
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="c-name" className={labelClass}>
                    Your name *
                  </label>
                  <input
                    id="c-name"
                    name="name"
                    className={fieldClass}
                    value={values.name}
                    onChange={(e) => set("name", e.target.value)}
                    autoComplete="name"
                  />
                  {errors["name"] ? <p className={errorClass}>{errors["name"]}</p> : null}
                </div>
                <div>
                  <label htmlFor="c-email" className={labelClass}>
                    Email *
                  </label>
                  <input
                    id="c-email"
                    name="email"
                    type="email"
                    className={fieldClass}
                    value={values.email}
                    onChange={(e) => set("email", e.target.value)}
                    autoComplete="email"
                  />
                  {errors["email"] ? <p className={errorClass}>{errors["email"]}</p> : null}
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="c-phone" className={labelClass}>
                    Phone (optional)
                  </label>
                  <input
                    id="c-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    className={fieldClass}
                    value={values.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="0712 345 678"
                    autoComplete="tel"
                  />
                  {errors["phone"] ? <p className={errorClass}>{errors["phone"]}</p> : null}
                </div>
                <div>
                  <label htmlFor="c-subject" className={labelClass}>
                    What is this about? *
                  </label>
                  <input
                    id="c-subject"
                    name="subject"
                    className={fieldClass}
                    value={values.subject}
                    onChange={(e) => set("subject", e.target.value)}
                    placeholder="e.g. Training in Machakos"
                  />
                  {errors["subject"] ? <p className={errorClass}>{errors["subject"]}</p> : null}
                </div>
              </div>

              <div>
                <label htmlFor="c-message" className={labelClass}>
                  Message *
                </label>
                <textarea
                  id="c-message"
                  name="message"
                  rows={6}
                  className={fieldClass}
                  value={values.message}
                  onChange={(e) => set("message", e.target.value)}
                  placeholder="Tell us what your business needs."
                />
                <p className="mt-1.5 text-xs text-muted-foreground">{values.message.length}/2000 characters</p>
                {errors["message"] ? <p className={errorClass}>{errors["message"]}</p> : null}
              </div>
            </div>

            {errors["form"] ? (
              <p className="mt-5 rounded-lg bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
                {errors["form"]}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60 sm:w-auto"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? "Sending…" : "Send message"}
            </button>
          </form>
        )}
      </div>

    </>
  );
}

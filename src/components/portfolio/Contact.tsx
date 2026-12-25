import { motion } from "motion/react";
import { useRef, useState } from "react";
import { Send, CheckCircle2, Loader2 } from "lucide-react";
import { submitMessage } from "@/lib/messages-api";
import { itemText, text, useSection } from "@/hooks/use-site-content";
import { socialIcon } from "@/components/portfolio/profile-icons";

export function Contact() {
  const section = useSection("contact");
  const heading = section.heading;
  const links = section.items.length ? section.items : section.definition.items;
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "success">("idle");
  const [error, setError] = useState("");
  // Hidden from people, irresistible to bots: a filled value means spam.
  const honeypot = useRef("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.message) return;

    if (honeypot.current) {
      // Silently accept so the bot doesn't learn it was caught.
      setStatus("success");
      setForm({ name: "", email: "", message: "" });
      return;
    }

    setStatus("sending");
    setError("");

    const result = await submitMessage(form);

    if (!result.ok) {
      setError(result.error);
      setStatus("idle");
      return;
    }

    setStatus("success");
    setForm({ name: "", email: "", message: "" });
    setTimeout(() => setStatus("idle"), 8000);
  };

  return (
    <section id="contact" className="relative py-14">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="relative overflow-hidden rounded-2xl border border-border bg-card/40 backdrop-blur-md p-8 md:p-12"
      >
        <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-lime/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-signal/5 blur-3xl pointer-events-none" />

        <div className="relative grid gap-10 md:grid-cols-12 md:items-start">
          {/* Form and Header Info */}
          <div className="md:col-span-7 space-y-6">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-lime">
                {heading?.num ?? "08"} · {"{% "}
                {heading?.tag ?? "contact"}
                {" %}"}
              </p>
              <h2 className="mt-3 text-4xl font-medium leading-[0.95] tracking-tight md:text-5xl">
                {heading?.title ?? "Let's build"}
                <br />
                <span className="font-display italic text-lime text-glow">
                  {heading?.italic ?? "something that converts."}
                </span>
              </h2>
              <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-muted-foreground">
                {text(section, "description")}
              </p>
            </div>

            {/* Interactive Form */}
            {status === "success" ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center rounded-xl border border-lime/30 bg-lime/5 p-8 text-center"
              >
                <CheckCircle2 className="h-12 w-12 text-lime" />
                <h3 className="mt-3 text-lg font-medium text-foreground">
                  {text(section, "successTitle", "Message sent successfully!")}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{text(section, "successBody")}</p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  onChange={(e) => (honeypot.current = e.target.value)}
                  className="absolute h-0 w-0 opacity-0"
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="form-name"
                      className="mb-1.5 block font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                    >
                      {text(section, "nameLabel", "Name")}
                    </label>
                    <input
                      id="form-name"
                      type="text"
                      required
                      placeholder={text(section, "namePlaceholder", "Your name")}
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background/50 px-4 py-2.5 font-mono text-[12px] text-foreground placeholder-muted-foreground/60 outline-none transition-all focus:border-lime focus:ring-1 focus:ring-lime/30"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="form-email"
                      className="mb-1.5 block font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                    >
                      {text(section, "emailLabel", "Email")}
                    </label>
                    <input
                      id="form-email"
                      type="email"
                      required
                      placeholder={text(section, "emailPlaceholder", "email@example.com")}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background/50 px-4 py-2.5 font-mono text-[12px] text-foreground placeholder-muted-foreground/60 outline-none transition-all focus:border-lime focus:ring-1 focus:ring-lime/30"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="form-message"
                    className="mb-1.5 block font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                  >
                    {text(section, "messageLabel", "Message")}
                  </label>
                  <textarea
                    id="form-message"
                    required
                    rows={4}
                    placeholder={text(section, "messagePlaceholder", "Tell me about your project...")}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background/50 px-4 py-2.5 font-mono text-[12px] text-foreground placeholder-muted-foreground/60 outline-none transition-all focus:border-lime focus:ring-1 focus:ring-lime/30 min-h-[110px] resize-none"
                  />
                </div>
                {error && (
                  <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={status === "sending"}
                  className="group flex w-full items-center justify-center gap-2 rounded-lg bg-lime px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-all hover:opacity-90 active:scale-[0.99] disabled:opacity-50"
                >
                  {status === "sending" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {text(section, "sendingLabel", "Sending...")}
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      {text(section, "submitLabel", "Send Message")}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Social Links on Right */}
          <div className="md:col-span-5 space-y-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {text(section, "linksLabel", "// Direct Contact")}
            </p>
            <div className="flex flex-col gap-2">
              {links.map((item, i) => {
                const label = itemText(item, "label");
                const href = itemText(item, "href") || "#";
                const icon = itemText(item, "icon");
                const primary = itemText(item, "style") === "primary";
                const external = href.startsWith("http");
                const Icon = icon && icon !== "none" ? socialIcon(icon) : null;
                return (
                  <a
                    key={`${label}-${i}`}
                    href={href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noreferrer" : undefined}
                    className={
                      primary
                        ? "group flex items-center justify-between rounded-full bg-lime px-5 py-3 text-sm font-medium text-primary-foreground transition-transform hover:scale-[1.02]"
                        : "group flex items-center justify-between rounded-full border border-border bg-background px-5 py-3 text-sm font-medium transition-colors hover:bg-secondary"
                    }
                  >
                    <span className="flex items-center gap-2">
                      {Icon ? (
                        <Icon
                          className={`h-4 w-4 ${icon === "upwork" ? "text-[#14A800]" : ""}`}
                        />
                      ) : null}
                      {label}
                    </span>
                    <span className="transition-transform group-hover:translate-x-1">
                      {external ? "↗" : "→"}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>

      <footer className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 font-mono text-[11px] uppercase tracking-widest text-muted-foreground md:flex-row">
        <span>
          © {new Date().getFullYear()} {text(section, "footerLeft", "Rafael Susano · Shopify Partner")}
        </span>
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse" />
          {text(section, "footerRight", "Built by Rafael Susano")}
        </span>
      </footer>
    </section>
  );
}

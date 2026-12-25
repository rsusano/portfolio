import type { ReactNode } from "react";
import { motion } from "motion/react";
import { itemText, text, useSection } from "@/hooks/use-site-content";
import { clampPct, factIcon, socialIcon, stackIcon } from "./profile-icons";

function PreviewBlock({
  id,
  children,
  className = "",
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-preview-section={id} className={className}>
      {children}
    </div>
  );
}

function BrandRow({ compact }: { compact?: boolean }) {
  const profile = useSection("profile");
  if (!profile.isVisible) return null;

  return (
    <PreviewBlock
      id="profile"
      className={`flex items-center justify-between font-mono uppercase tracking-widest text-muted-foreground ${
        compact ? "text-[11px]" : "border-b border-border px-5 py-3 text-[12px]"
      }`}
    >
      <span className="flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse" />
        {text(profile, "brand", "rsusano")}
        <span className="text-foreground">{text(profile, "brandAccent", ".dev")}</span>
      </span>
      <span>{text(profile, "versionLabel", "v1 · 2026")}</span>
    </PreviewBlock>
  );
}

function ProfileCard({ compact }: { compact?: boolean }) {
  const profile = useSection("profile");
  if (!profile.isVisible) return null;

  const photo = text(profile, "photoUrl");
  const name = text(profile, "name", "Rafael Susano");
  const showDot = text(profile, "showOnlineDot", "true") !== "false";

  return (
    <PreviewBlock
      id="profile"
      className={`flex flex-col items-center text-center ${compact ? "" : "hero-fadein"}`}
    >
      <div className="relative">
        <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-lime to-signal opacity-60 blur-md" />
        {photo ? (
          <img
            src={photo}
            alt={name}
            className={`relative rounded-full border-2 border-lime object-cover ${
              compact ? "h-20 w-20" : "h-24 w-24"
            }`}
          />
        ) : (
          <div
            className={`relative grid place-items-center rounded-full border-2 border-lime bg-secondary text-lg font-semibold ${
              compact ? "h-20 w-20" : "h-24 w-24"
            }`}
          >
            {name.slice(0, 1)}
          </div>
        )}
        {showDot ? (
          <span
            className={`absolute bottom-1 right-1 rounded-full border-2 border-card bg-lime ${
              compact ? "h-3.5 w-3.5" : "h-4 w-4"
            }`}
          />
        ) : null}
      </div>
      <h2 className={`mt-3 font-semibold ${compact ? "text-lg" : "text-xl"}`}>{name}</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
        {text(profile, "titleLine1")}
        {text(profile, "titleLine2") ? (
          <>
            <br />
            {text(profile, "titleLine2")}
          </>
        ) : null}
      </p>
    </PreviewBlock>
  );
}

function FactsList() {
  const profile = useSection("profile");
  if (!profile.isVisible || profile.items.length === 0) return null;

  return (
    <PreviewBlock id="profile">
      <dl className="space-y-2 rounded-xl border border-border bg-background/50 p-3 text-[13px]">
        {profile.items.map((item, i) => {
          const Icon = factIcon(itemText(item, "icon"));
          return (
            <div key={`${itemText(item, "label")}-${i}`} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <Icon className="h-3.5 w-3.5" />
                {itemText(item, "label")}
              </span>
              <span className="text-foreground">{itemText(item, "value")}</span>
            </div>
          );
        })}
      </dl>
    </PreviewBlock>
  );
}

function LanguagesBlock() {
  const section = useSection("languages");
  if (!section.isVisible || section.items.length === 0) return null;

  return (
    <PreviewBlock id="languages">
      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {text(section, "heading", "// languages")}
      </p>
      <div className="space-y-2">
        {section.items.map((item, i) => (
          <Bar
            key={`${itemText(item, "name")}-${i}`}
            name={itemText(item, "name")}
            pct={clampPct(itemText(item, "pct"))}
          />
        ))}
      </div>
    </PreviewBlock>
  );
}

function ExpertiseBlock() {
  const section = useSection("expertise");
  if (!section.isVisible || section.items.length === 0) return null;

  return (
    <PreviewBlock id="expertise">
      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {text(section, "heading", "// expertise")}
      </p>
      <div className="space-y-2.5 rounded-xl border border-border bg-background/50 p-3">
        {section.items.map((item, i) => {
          const name = itemText(item, "name");
          const pct = clampPct(itemText(item, "pct"));
          const color = itemText(item, "color") || "#A3E635";
          return (
            <div key={`${name}-${i}`}>
              <div className="mb-1 flex items-center justify-between font-mono text-[12px]">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                  <span style={{ color }}>{name}</span>
                </span>
                <span className="text-muted-foreground">{pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-border">
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${pct}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.1, ease: "easeOut" }}
                  className="h-full rounded-full"
                  style={{ background: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </PreviewBlock>
  );
}

function TechStackBlock({ columns }: { columns: string }) {
  const section = useSection("sidebarStack");
  if (!section.isVisible || section.items.length === 0) return null;

  return (
    <PreviewBlock id="sidebarStack">
      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {text(section, "heading", "// tech stack")}
      </p>
      <div className={`grid gap-1.5 ${columns}`}>
        {section.items.map((item, i) => {
          const name = itemText(item, "name");
          const color = itemText(item, "color") || "#A3E635";
          const imageUrl = itemText(item, "imageUrl");
          const Icon = stackIcon(itemText(item, "icon"));
          return (
            <div
              key={`${name}-${i}`}
              title={name}
              className="group relative grid aspect-square place-items-center rounded-md border border-border bg-background transition-all hover:border-lime hover:-translate-y-0.5"
            >
              {imageUrl ? (
                <img src={imageUrl} alt={name} className="h-4 w-4 object-contain" />
              ) : (
                <Icon
                  className="h-4 w-4 transition-transform group-hover:scale-110"
                  style={{ color }}
                />
              )}
              <span className="pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                {name}
              </span>
            </div>
          );
        })}
      </div>
    </PreviewBlock>
  );
}

function SocialsBlock() {
  const section = useSection("socials");
  if (!section.isVisible || section.items.length === 0) return null;

  return (
    <PreviewBlock id="socials">
      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {text(section, "heading", "// find me")}
      </p>
      <div className="grid grid-cols-4 gap-2">
        {section.items.map((item, i) => {
          const label = itemText(item, "label");
          const href = itemText(item, "href") || "#";
          const Icon = socialIcon(itemText(item, "icon"));
          const external = href.startsWith("http");
          return (
            <a
              key={`${label}-${i}`}
              href={href}
              target={external ? "_blank" : undefined}
              rel={external ? "noreferrer" : undefined}
              title={label}
              className="group grid aspect-square place-items-center rounded-lg border border-border bg-background transition-all hover:border-lime hover:bg-lime hover:text-primary-foreground"
            >
              <Icon className="h-4 w-4" />
            </a>
          );
        })}
      </div>
    </PreviewBlock>
  );
}

function CtaButton() {
  const profile = useSection("profile");
  if (!profile.isVisible) return null;
  const label = text(profile, "ctaLabel");
  if (!label) return null;

  return (
    <PreviewBlock id="profile">
      <a
        href={text(profile, "ctaHref", "#contact")}
        className="flex items-center justify-center gap-2 rounded-full bg-lime px-4 py-2.5 text-sm font-medium text-primary-foreground transition-transform hover:scale-[1.02]"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground/70" />
        {label}
      </a>
    </PreviewBlock>
  );
}

function Bar({ name, pct }: { name: string; pct: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between font-mono text-[12px]">
        <span className="truncate text-foreground">{name}</span>
        <span className="shrink-0 text-lime">{pct}%</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-border">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="h-full rounded-full bg-gradient-to-r from-lime-soft to-lime"
        />
      </div>
    </div>
  );
}

export function Sidebar({ forceVisible = false }: { forceVisible?: boolean }) {
  const profile = useSection("profile");

  return (
    <aside
      className={`fixed left-0 top-0 z-30 h-screen w-[340px] flex-col border-r border-border bg-card/40 backdrop-blur-xl ${
        forceVisible ? "flex" : "hidden lg:flex"
      }`}
    >
      <BrandRow />

      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
        <ProfileCard />
        <FactsList />
        <LanguagesBlock />
        <ExpertiseBlock />
        <TechStackBlock columns="grid-cols-6" />
        <SocialsBlock />
        <CtaButton />
      </div>

      {profile.isVisible ? (
        <div className="border-t border-border px-5 py-2 font-mono text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} {text(profile, "footerText", "rsusano · Shopify Partner")}
        </div>
      ) : null}
    </aside>
  );
}

export function MobileSidebar({ forceVisible = false }: { forceVisible?: boolean }) {
  return (
    <div
      className={`space-y-5 border-b border-border bg-card/40 px-5 py-6 backdrop-blur-sm ${
        forceVisible ? "block" : "lg:hidden"
      }`}
    >
      <BrandRow compact />
      <ProfileCard compact />
      <FactsList />
      <LanguagesBlock />
      <ExpertiseBlock />
      <TechStackBlock columns="grid-cols-8" />
      <SocialsBlock />
      <CtaButton />
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { itemText, phrases, text, useSection } from "@/hooks/use-site-content";
import { RichText } from "@/components/ui/rich-text";

export function Hero() {
  const section = useSection("hero");
  const rotator = useMemo(() => phrases(section), [section]);
  const phraseKey = useMemo(
    () => rotator.map((phrase) => `${phrase.accent}\t${phrase.word}`).join("\n"),
    [rotator],
  );
  const [i, setI] = useState(0);
  const [txt, setTxt] = useState("");
  const [del, setDel] = useState(false);
  const current = rotator.length ? rotator[i % rotator.length] : undefined;

  useEffect(() => {
    setI(0);
    setTxt("");
    setDel(false);
  }, [phraseKey]);

  useEffect(() => {
    if (!rotator.length) return;
    const word = rotator[i % rotator.length]?.word ?? "";

    // Hold the finished word, then start deleting. Checked here so a re-render
    // cannot cancel the pause and leave the headline stuck on one phrase.
    if (!del && txt === word) {
      const pause = setTimeout(() => setDel(true), 1400);
      return () => clearTimeout(pause);
    }

    // The line is empty, so the accent can change with the next phrase.
    if (del && txt === "") {
      setDel(false);
      setI((currentIndex) => (currentIndex + 1) % rotator.length);
      return;
    }

    const speed = del ? 45 : 90;
    const t = setTimeout(() => {
      setTxt(del ? txt.slice(0, -1) : word.slice(0, txt.length + 1));
    }, speed);
    return () => clearTimeout(t);
  }, [txt, del, i, rotator, phraseKey]);

  return (
    <section id="top" className="relative overflow-hidden pt-20 pb-14 lg:pt-16">
      <div className="absolute inset-0 grid-bg" />
      <div className="pointer-events-none absolute inset-0 grain" />

      <div className="mx-auto max-w-5xl px-5 lg:px-10">
        <div className="relative grid gap-10 xl:grid-cols-12 xl:gap-8">
          {/* Left column */}
          <div className="xl:col-span-7 2xl:col-span-8">
            {/* Badge */}
            <div
              className="hero-fadein mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground backdrop-blur"
              style={{ animationDelay: "0ms" }}
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-lime" />
              </span>
              {text(section, "badge")}
            </div>

            {/* Headline */}
            <h1
              className="hero-fadein text-4xl font-medium leading-[0.95] tracking-tight md:text-6xl lg:text-7xl"
              style={{ animationDelay: "150ms" }}
            >
              {text(section, "headlineLead")}{" "}
              <span className="font-display italic text-lime text-glow">
                {current?.accent ?? ""}
              </span>
              <br />
              <span className="inline-flex items-baseline whitespace-nowrap">
                <span className="font-mono text-2xl text-muted-foreground md:text-4xl">&gt;_</span>
                <span className="ml-3 text-lime">{txt}</span>
                <span className="ml-1 inline-block h-[0.85em] w-[3px] bg-lime animate-blink" />
              </span>
            </h1>

            {/* Description */}
            <div className="hero-fadein" style={{ animationDelay: "300ms" }}>
              <RichText
                as="p"
                html={text(section, "description")}
                className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground"
              />
            </div>

            {/* CTA Buttons */}
            <div
              className="hero-fadein mt-6 flex flex-wrap items-center gap-3"
              style={{ animationDelay: "400ms" }}
            >
              <a
                href={text(section, "ctaPrimaryHref", "#contact")}
                className="group inline-flex items-center gap-2 rounded-full bg-lime px-5 py-2.5 text-sm font-medium text-primary-foreground transition-transform hover:scale-[1.02]"
              >
                {text(section, "ctaPrimaryLabel")}
                <span className="grid h-5 w-5 place-items-center rounded-full bg-primary-foreground/20 transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </a>
              <a
                href={text(section, "ctaSecondaryHref", "#work")}
                className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                {text(section, "ctaSecondaryLabel")}
              </a>
            </div>

            {/* Stats */}
            <dl
              className="hero-fadein mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-5"
              style={{ animationDelay: "550ms" }}
            >
              {section.items.map((stat, k) => (
                <div key={`${itemText(stat, "label")}-${k}`}>
                  <dt className="font-display text-3xl text-lime">{itemText(stat, "value")}</dt>
                  <dd className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {itemText(stat, "label")}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Code / Terminal card */}
          <div
            className="hero-fadein xl:col-span-5 2xl:col-span-4"
            style={{ animationDelay: "250ms" }}
          >
            <div className="relative">
              <div className="absolute -inset-3 -z-10 rounded-2xl bg-gradient-to-br from-lime/20 via-transparent to-signal/10 blur-2xl" />
              <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl aspect-square flex flex-col min-w-[340px] w-full">
                <div className="flex items-center gap-2 border-b border-border px-3 py-2 shrink-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-signal/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-lime/70" />
                  <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                    developer.liquid
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    UTF-8 · LF
                  </span>
                </div>
                <div className="flex-1 flex font-mono text-[10px] leading-[1.55] min-h-0">
                  <div className="select-none border-r border-border bg-background/50 px-2 py-3 text-right text-muted-foreground/60 shrink-0">
                    {Array.from({ length: 17 }, (_, k) => (
                      <div key={k}>{k + 1}</div>
                    ))}
                  </div>
                  <pre className="flex-1 whitespace-pre-wrap break-words px-3 py-3 overflow-hidden">
                    <span className="text-muted-foreground">{"{% "}</span>
                    <span className="text-signal">assign</span>
                    {" dev = shop.developers.rafael "}
                    <span className="text-muted-foreground">{"%}\n"}</span>

                    <span className="text-muted-foreground">{"{%- "}</span>
                    <span className="text-signal">capture</span>
                    {" role "}
                    <span className="text-muted-foreground">{"-%}\n"}</span>

                    {"  "}
                    <span className="text-lime">"Full Stack Shopify Dev"</span>
                    {"\n"}

                    <span className="text-muted-foreground">{"{%- "}</span>
                    <span className="text-signal">endcapture</span>
                    <span className="text-muted-foreground">{" -%}\n\n"}</span>

                    <span className="text-signal">const</span>
                    {" rafael = {\n"}
                    {"  role:      "}
                    <span className="text-lime">"Shopify Expert"</span>
                    {",\n  stack:     ["}
                    <span className="text-lime">"Liquid"</span>
                    {", "}
                    <span className="text-lime">"JS"</span>
                    {", "}
                    <span className="text-lime">"CSS"</span>
                    {"],\n  builders:  ["}
                    <span className="text-lime">"PageFly"</span>
                    {", "}
                    <span className="text-lime">"GemPages"</span>
                    {",\n              "}
                    <span className="text-lime">"Replo"</span>
                    {", "}
                    <span className="text-lime">"Funnelish"</span>
                    {"],\n  focus:     "}
                    <span className="text-lime">"CRO + UX"</span>
                    {",\n  languages: ["}
                    <span className="text-lime">"EN"</span>
                    {", "}
                    <span className="text-lime">"ES"</span>
                    {"],\n  status:    "}
                    <span className="text-lime">"available"</span>
                    {"\n};\n\n"}

                    <span className="text-muted-foreground">// ship something great{"\n"}</span>
                    {"rafael."}
                    <span className="text-signal">email</span>
                    {"("}
                    <span className="text-lime">"rsusano123s@gmail.com"</span>
                    {");"}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

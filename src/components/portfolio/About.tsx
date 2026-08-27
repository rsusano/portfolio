import { motion } from "motion/react";
import { itemText, text, useSection } from "@/hooks/use-site-content";
import { RichText } from "@/components/ui/rich-text";

export function About() {
  const section = useSection("about");

  return (
    <section id="about" className="relative py-14">
      <SectionHeader {...section.heading!} />
      <div className="mt-8 grid gap-8 md:grid-cols-12">
        <div className="md:col-span-5 space-y-2">
          {section.items.map((item, i) => {
            const k = itemText(item, "label");
            const v = itemText(item, "value");
            return (
              <div
                key={`${k}-${i}`}
                className="flex items-baseline justify-between border-b border-dashed border-border pb-2"
              >
                <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  {k}
                </span>
                <span className="text-right text-base text-foreground">{v}</span>
              </div>
            );
          })}
        </div>

        <div className="space-y-4 text-base leading-relaxed text-muted-foreground md:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <RichText
              as="p"
              html={text(section, "paragraph1")}
              className="[&_strong]:font-semibold [&_strong]:text-foreground"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
          >
            <RichText
              as="p"
              html={text(section, "paragraph2")}
              className="[&_strong]:font-semibold [&_strong]:text-foreground"
            />
          </motion.div>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-foreground border-l-2 border-lime pl-3 italic text-sm md:text-base"
          >
            {text(section, "quote")}
          </motion.p>
        </div>
      </div>
    </section>
  );
}

export function SectionHeader({
  num,
  tag,
  title,
  italic,
}: {
  num: string;
  tag: string;
  title: string;
  italic: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
      <div>
        <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-lime">
          <span className="text-muted-foreground">{num}</span>
          <span className="text-muted-foreground">·</span>
          {"{% " + tag + " %}"}
        </p>
        <h2 className="mt-2 text-4xl font-medium leading-tight tracking-tight md:text-5xl">
          {title} <span className="font-display italic text-muted-foreground">{italic}</span>
        </h2>
      </div>
      <span className="hidden font-mono text-[11px] uppercase tracking-widest text-muted-foreground sm:block">
        // section {num}
      </span>
    </div>
  );
}

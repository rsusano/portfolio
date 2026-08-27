import { motion } from "motion/react";
import { SectionHeader } from "./About";
import { itemList, itemText, useSection } from "@/hooks/use-site-content";

export function Services() {
  const section = useSection("services");

  return (
    <section id="services" className="relative py-14">
      <SectionHeader {...section.heading!} />

      <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-2 lg:grid-cols-3">
        {section.items.map((service, i) => (
          <motion.div
            key={`${itemText(service, "title")}-${i}`}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.04 }}
            className="group relative flex flex-col gap-3 bg-card p-5 transition-colors hover:bg-secondary"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-muted-foreground">
                ./{String(i + 1).padStart(2, "0")}
              </span>
              <span className="text-lime opacity-0 transition-opacity group-hover:opacity-100">
                ↗
              </span>
            </div>
            <h3 className="text-base font-medium leading-tight">{itemText(service, "title")}</h3>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              {itemText(service, "body")}
            </p>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
              {itemList(service, "tags").map((t) => (
                <span
                  key={t}
                  className="rounded-md border border-border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground"
                >
                  {t}
                </span>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

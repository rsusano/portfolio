import { motion } from "motion/react";
import { SectionHeader } from "./About";
import { itemList, itemText, useSection } from "@/hooks/use-site-content";

export function Stack() {
  const section = useSection("stack");

  return (
    <section id="stack" className="relative py-14">
      <SectionHeader {...section.heading!} />

      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {section.items.map((group, i) => (
          <motion.div
            key={`${itemText(group, "label")}-${i}`}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.04 }}
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {itemText(group, "label")}
              </span>
              <span className="font-mono text-[10px] text-lime">
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {itemList(group, "items").map((it) => (
                <span
                  key={it}
                  className="rounded-md border border-border bg-background px-2 py-1 text-[12px] text-foreground transition-colors hover:border-lime hover:text-lime"
                >
                  {it}
                </span>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

import { motion } from "motion/react";
import { useState } from "react";
import { Star, ChevronLeft, ChevronRight, Quote } from "lucide-react";
import { SectionHeader } from "./About";
import { itemText, useSection } from "@/hooks/use-site-content";

export function Reviews() {
  const section = useSection("reviews");
  const reviews = section.items;
  const [i, setI] = useState(0);
  const total = reviews.length;
  const go = (dir: number) => setI((v) => (v + dir + total) % total);
  // Guard against the index pointing past the end after a review is deleted.
  const current = Math.min(i, Math.max(total - 1, 0));

  if (!total) return null;

  return (
    <section id="reviews" className="relative py-14">
      <SectionHeader {...section.heading!} />

      <div className="mt-8 rounded-2xl border border-border bg-card/40 backdrop-blur-md p-6 md:p-8 relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute -right-20 -top-20 h-48 w-48 rounded-full bg-lime/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 h-48 w-48 rounded-full bg-signal/5 blur-3xl pointer-events-none" />

        <div className="relative mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex">
              {[...Array(5)].map((_, k) => (
                <Star key={k} className="h-4 w-4 fill-lime text-lime" />
              ))}
            </div>
            <span className="font-mono text-[12px] uppercase tracking-widest text-muted-foreground">
              5.0 · {total} verified reviews
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => go(-1)}
              aria-label="Previous review"
              className="grid h-9 w-9 place-items-center rounded-full border border-border bg-background transition-colors hover:border-lime hover:text-lime"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => go(1)}
              aria-label="Next review"
              className="grid h-9 w-9 place-items-center rounded-full border border-border bg-background transition-colors hover:border-lime hover:text-lime"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden">
          <motion.div
            className="flex"
            animate={{ x: `-${current * 100}%` }}
            transition={{ type: "spring", stiffness: 90, damping: 20 }}
          >
            {reviews.map((r, k) => (
              <div key={`${itemText(r, "name")}-${k}`} className="w-full shrink-0 px-1">
                <div className="relative rounded-xl border border-border bg-background p-6 md:p-8">
                  <Quote className="absolute right-6 top-6 h-8 w-8 text-lime/20" />
                  <p className="text-lg leading-relaxed text-foreground md:text-xl">
                    "{itemText(r, "body")}"
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                    <div>
                      <p className="text-base font-semibold">{itemText(r, "name")}</p>
                      <p className="text-sm text-muted-foreground">{itemText(r, "role")}</p>
                    </div>
                    <span className="rounded-full border border-border bg-card px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-lime">
                      {itemText(r, "tag")}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-1.5">
          {reviews.map((_, k) => (
            <button
              key={k}
              onClick={() => setI(k)}
              aria-label={`Go to review ${k + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                k === current ? "w-8 bg-lime" : "w-1.5 bg-border hover:bg-muted-foreground"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

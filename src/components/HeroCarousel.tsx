"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const TYPE_LABELS: Record<string, string> = {
  MANGA: "Manga",
  MANHWA: "Manhwa",
  MANHUA: "Manhua",
  NOVEL: "Novel",
};

export type HeroSlide = {
  slug: string;
  name: string;
  description: string;
  coverUrl: string | null;
  type: string;
};

const AUTO_ADVANCE_MS = 6000;

export default function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;

  const slide = slides[index];

  return (
    <section className="relative isolate flex h-72 w-full flex-col justify-end overflow-hidden rounded-xl border border-border bg-surface sm:h-96">
      {slide.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={slide.slug}
          src={slide.coverUrl}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover object-top opacity-60"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />

      <div className="relative flex flex-col gap-2 p-6 sm:p-10">
        <span className="w-fit rounded bg-background/80 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-accent backdrop-blur">
          {TYPE_LABELS[slide.type] ?? slide.type}
        </span>
        <h2 className="max-w-xl text-2xl font-bold text-foreground sm:text-3xl">{slide.name}</h2>
        <p className="line-clamp-2 max-w-xl text-sm text-muted sm:text-base">{slide.description}</p>
        <div className="mt-2">
          <Link
            href={`/titles/${slide.slug}`}
            className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            View Title
          </Link>
        </div>
      </div>

      {slides.length > 1 && (
        <div className="relative flex items-center justify-center gap-2 pb-4">
          {slides.map((s, i) => (
            <button
              key={s.slug}
              type="button"
              aria-label={`Show slide ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-6 bg-primary" : "w-1.5 bg-border hover:bg-muted"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

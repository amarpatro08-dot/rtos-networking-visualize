import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { PRODUCTS } from "../../data/products";

/** Immersive collection browser — a horizontal walk, not a grid. */
export function Collection() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const focus = useExperience((s) => s.focus);
  const goRoom = useExperience((s) => s.goRoom);
  const setCollectionIndex = useExperience((s) => s.setCollectionIndex);
  const collectionIndex = useExperience((s) => s.collectionIndex);
  const reduced = useExperience((s) => s.reducedMotion);
  const scroller = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    setProgress(el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth));
    const idx = Math.round((el.scrollLeft / el.clientWidth) * PRODUCTS.length);
    setCollectionIndex(Math.min(PRODUCTS.length - 1, Math.max(0, idx)));
  };

  const scrollTo = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: (el.clientWidth * i) / PRODUCTS.length, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.6 }}
      className="fixed inset-0 z-40 flex flex-col bg-ink/[0.97]"
      role="dialog"
      aria-modal="true"
      aria-label="The collection"
    >
      <header className="flex items-center justify-between px-6 pt-6 sm:px-10">
        <div>
          <p className="tracking-hi font-body text-[10px] uppercase text-brass">The collection · five objects</p>
          <h2 className="mt-1 font-display text-4xl font-light text-bone sm:text-5xl">
            Objets <em className="italic text-brassl">de désir</em>
          </h2>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 sm:flex">
            <button data-cursor="Prev" onClick={() => scrollTo(Math.max(0, collectionIndex - 1))} className="flex h-10 w-10 items-center justify-center rounded-full border border-umber text-sand transition-colors hover:border-brass hover:text-brassl" aria-label="Previous object">
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M10 2L4 8l6 6" /></svg>
            </button>
            <button data-cursor="Next" onClick={() => scrollTo(Math.min(PRODUCTS.length - 1, collectionIndex + 1))} className="flex h-10 w-10 items-center justify-center rounded-full border border-umber text-sand transition-colors hover:border-brass hover:text-brassl" aria-label="Next object">
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M6 2l6 6-6 6" /></svg>
            </button>
          </div>
          <button
            data-cursor="Close"
            onClick={() => setOverlay(null)}
            className="group flex h-10 w-10 items-center justify-center rounded-full border border-umber text-sand transition-colors hover:border-brass hover:text-brassl"
            aria-label="Close the collection"
          >
            <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
              <path d="M1 1l12 12M13 1L1 13" />
            </svg>
          </button>
        </div>
      </header>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="no-scrollbar mt-8 flex flex-1 snap-x snap-mandatory items-center gap-6 overflow-x-auto overflow-y-hidden px-6 pb-10 sm:gap-12 sm:px-16"
      >
        {PRODUCTS.map((p, i) => (
          <motion.article
            key={p.id}
            initial={{ opacity: 0, y: reduced ? 0 : 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.2 : 0.7, delay: 0.15 + i * 0.08, ease: [0.2, 0.7, 0.2, 1] }}
            className="group w-[82vw] shrink-0 snap-center sm:w-[44vw]"
            aria-label={`${p.name} — ${p.category}, ${p.price}`}
          >
            <button
              data-cursor="Discover"
              onClick={() => { goRoom(p.room); focus(p.id); }}
              className="relative block w-full overflow-hidden text-left"
              aria-label={`Open ${p.name}`}
            >
              <div className="overflow-hidden">
                <img
                  src={p.image}
                  alt={`${p.name} — ${p.category}`}
                  className={`${reduced ? "" : "kenburns"} aspect-[4/5] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]`}
                />
              </div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent opacity-80 transition-opacity duration-500 group-hover:opacity-100" />
              <span className="absolute left-5 top-4 font-display text-5xl font-light italic text-bone/25 transition-colors duration-500 group-hover:text-brassl/60">
                {p.no}
              </span>
              <span className="absolute bottom-4 right-5 flex items-center gap-2 font-body text-[10px] uppercase tracking-[0.28em] text-brassl opacity-0 transition-all duration-500 group-hover:opacity-100">
                Discover
                <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M2 8h11M9 3l5 5-5 5" /></svg>
              </span>
            </button>
            <div className="mt-4 flex items-baseline justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-light text-bone transition-colors duration-300 group-hover:text-brassl sm:text-3xl">{p.name}</h3>
                <p className="mt-0.5 font-body text-[10px] uppercase tracking-[0.22em] text-smoke">{p.category}</p>
              </div>
              <span className="font-display text-lg italic text-sand">{p.price}</span>
            </div>
          </motion.article>
        ))}
      </div>

      <footer className="px-6 pb-6 sm:px-10">
        <div className="h-px w-full bg-umber">
          <div className="h-px bg-brassl transition-[width] duration-300 ease-out" style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="font-body text-[9.5px] uppercase tracking-[0.3em] text-smoke">Scroll — the collection walks with you</p>
          <p className="font-display text-sm italic text-sand">
            {String(collectionIndex + 1).padStart(2, "0")} / {String(PRODUCTS.length).padStart(2, "0")}
          </p>
        </div>
      </footer>
    </motion.div>
  );
}

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useExperience } from "../../store/experience";
import { ASSETS } from "../../lib/assets";

function Chapter({ image, alt, kicker, title, body, quote, flip, container, reduced }: {
  image: string; alt: string; kicker: string; title: string; body: string;
  quote?: string; flip?: boolean; container: React.RefObject<HTMLDivElement>; reduced: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: container as React.RefObject<HTMLElement>, target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [reduced ? 0 : 70, reduced ? 0 : -70]);
  const opacity = useTransform(scrollYProgress, [0, 0.25, 0.75, 1], [0.4, 1, 1, 0.4]);

  return (
    <div ref={ref} className={`flex flex-col gap-10 py-16 lg:flex-row lg:items-center ${flip ? "lg:flex-row-reverse" : ""}`}>
      <motion.div style={{ y, opacity }} className="relative w-full overflow-hidden lg:w-3/5">
        <div className="overflow-hidden">
          <img src={image} alt={alt} className={`${reduced ? "" : "kenburns2"} aspect-[16/10] w-full object-cover`} />
        </div>
        <span className="absolute bottom-3 left-4 font-body text-[9px] uppercase tracking-[0.3em] text-bone/70">{alt}</span>
      </motion.div>
      <div className="w-full lg:w-2/5 lg:px-6">
        <p className="tracking-hi font-body text-[10px] uppercase text-brass">{kicker}</p>
        <h3 className="mt-3 font-display text-4xl font-light leading-tight text-bone sm:text-5xl">{title}</h3>
        <p className="mt-5 font-body text-sm leading-relaxed text-parch/85">{body}</p>
        {quote && (
          <p className="mt-6 border-l border-brass pl-4 font-display text-xl italic leading-snug text-sand">“{quote}”</p>
        )}
      </div>
    </div>
  );
}

/** Editorial campaign essay — scrolls over the darkened house. */
export function Campaign() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const reduced = useExperience((s) => s.reducedMotion);
  const container = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: container as React.RefObject<HTMLElement> });
  const barX = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.6 }}
      className="fixed inset-0 z-40 bg-ink/[0.96]"
      role="dialog"
      aria-modal="true"
      aria-label="The campaign"
    >
      <div ref={container} className="editorial-scroll h-full overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 pb-28 pt-24 sm:px-10">
          <header className="flex items-start justify-between">
            <div>
              <p className="tracking-hi font-body text-[10px] uppercase text-brass">Campaign · MMXXVI</p>
              <h2 className="mt-4 font-display text-6xl font-light leading-[0.95] text-bone sm:text-8xl">
                The shape<br /><em className="italic text-brassl">of wanting</em>
              </h2>
            </div>
            <button
              data-cursor="Close"
              onClick={() => setOverlay(null)}
              className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-umber text-sand transition-colors hover:border-brass hover:text-brassl"
              aria-label="Close the campaign"
            >
              <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </header>

          <p className="mt-10 max-w-2xl font-body text-[15px] leading-relaxed text-parch">
            A campaign is usually a photograph you are shown. This one is a house you are
            handed. Five rooms stand in a row — threshold, salon, dressing room, gallery,
            and the room where everything ends up facing you — and in each one an object
            waits under its own private light.
          </p>

          <Chapter
            container={container} reduced={reduced}
            image={ASSETS.editorial.silhouette}
            alt="Figure in the doorway — chapter I"
            kicker="Chapter I"
            title="A house you walk through"
            body="We stopped photographing desire and started building it. The visitor sets the pace: the hallway is the edit, the doorway is the cut, and the light does the casting. What you feel when an object finally holds your attention — that pause is the campaign."
            quote="The pause is the campaign."
          />

          <div className="hairline my-6" />

          <Chapter
            container={container} reduced={reduced} flip
            image={ASSETS.editorial.stilllife}
            alt="Still life on marble — chapter II"
            kicker="Chapter II"
            title="Objects are the quietest rooms"
            body="A bag carries a house's grammar: its hinges are the door handles, its lining the wallpaper, its weight the weather. Shot in tungsten and long shadow, each piece was lit like a room at dusk — one source, one direction, nothing to hide behind."
            quote="One source, one direction, nothing to hide behind."
          />

          <div className="hairline my-6" />

          <Chapter
            container={container} reduced={reduced}
            image={ASSETS.editorial.curtain}
            alt="Curtain and pedestal — chapter III"
            kicker="Chapter III"
            title="Desire, paced"
            body="Nothing in the house asks to be bought. The objects are numbered I through V like movements of a piece, and the maison suggests — gently, the way good hosts do — that you meet all five before you decide which one you cannot leave behind."
          />

          <footer className="mt-16 flex flex-col items-center gap-6 text-center">
            <span className="hairline w-24" />
            <p className="tracking-mega font-display text-3xl italic text-bone sm:text-4xl">Objects of Desire</p>
            <button
              data-cursor="Collection"
              onClick={() => setOverlay("collection")}
              className="group relative overflow-hidden border border-brass/60 px-10 py-4 font-body text-[11px] uppercase tracking-[0.28em] text-brassl transition-colors hover:text-ink"
            >
              <span className="absolute inset-0 -translate-x-full bg-brassl transition-transform duration-500 ease-out group-hover:translate-x-0" />
              <span className="relative">Discover the collection</span>
            </button>
          </footer>
        </div>
      </div>

      {/* reading progress */}
      <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-umber">
        <motion.div style={{ x: barX }} className="h-px w-full origin-left bg-brass" />
      </div>
    </motion.div>
  );
}

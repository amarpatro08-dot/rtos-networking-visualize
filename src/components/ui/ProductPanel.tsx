import { AnimatePresence, motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { PRODUCTS, productById } from "../../data/products";

/** The product emerges from the environment — panel slides in as the camera settles. */
export function ProductPanel() {
  const focusId = useExperience((s) => s.focusId);
  const unfocus = useExperience((s) => s.unfocus);
  const setOverlay = useExperience((s) => s.setOverlay);
  const setCollectionIndex = useExperience((s) => s.setCollectionIndex);
  const reduced = useExperience((s) => s.reducedMotion);
  const product = focusId ? productById(focusId) : null;
  const idx = product ? PRODUCTS.findIndex((p) => p.id === product.id) : 0;

  return (
    <AnimatePresence>
      {product && (
        <>
          <motion.button
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.15 : 0.6 }}
            onClick={unfocus}
            className="fixed inset-0 z-40 bg-ink/45"
            aria-label="Return to the room"
          />
          <motion.aside
            key="panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} — ${product.category}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: reduced ? 0.2 : 0.85, ease: [0.2, 0.7, 0.2, 1] }}
            className="fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-y-auto border-l border-umber bg-ink/[0.97] sm:w-[440px]"
          >
            <p className="sr-only">
              {product.name}, {product.category}. {product.material}. {product.dimensions}. Priced at {product.price}. {product.story}
            </p>
            <div className="flex items-start justify-between px-7 pt-6">
              <span className="font-display text-6xl font-light italic text-umber">{product.no}</span>
              <button
                data-cursor="Close"
                onClick={unfocus}
                className="group mt-2 flex h-9 w-9 items-center justify-center rounded-full border border-umber text-sand transition-colors hover:border-brass hover:text-brassl"
                aria-label="Close product panel"
              >
                <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                  <path d="M1 1l12 12M13 1L1 13" />
                </svg>
              </button>
            </div>

            <div className="relative mx-7 mt-4 h-60 overflow-hidden sm:h-72">
              <img src={product.image} alt={`${product.name} — campaign still`} className="kenburns h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/50 to-transparent" />
              <span className="absolute bottom-3 left-4 font-body text-[9px] uppercase tracking-[0.3em] text-bone/80">
                Campaign still · 2026
              </span>
            </div>

            <div className="px-7 pb-10">
              <p className="tracking-hi mt-7 font-body text-[10px] uppercase text-brass">{product.category}</p>
              <h2 className="mt-2 font-display text-5xl font-light text-bone">{product.name}</h2>
              <p className="mt-1 font-display text-xl italic text-sand">“{product.tagline}”</p>

              <p className="dropcap mt-6 font-body text-[13.5px] leading-relaxed text-parch/90">{product.story}</p>

              <div className="mt-8 space-y-4 border-t border-umber pt-6">
                {[
                  ["Material", product.material],
                  ["Dimensions", product.dimensions],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-6">
                    <span className="tracking-hi font-body text-[9.5px] uppercase text-smoke">{k}</span>
                    <span className="text-right font-body text-xs text-parch">{v}</span>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-6">
                  <span className="tracking-hi font-body text-[9.5px] uppercase text-smoke">Colours</span>
                  <span className="flex items-center gap-2.5">
                    {product.colors.map((c) => (
                      <span key={c.name} className="flex items-center gap-1.5" title={c.name}>
                        <span className="h-3 w-3 rounded-full border border-bone/20" style={{ background: c.hex }} />
                        <span className="font-body text-[10px] text-sand">{c.name}</span>
                      </span>
                    ))}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-6 border-t border-umber pt-4">
                  <span className="tracking-hi font-body text-[9.5px] uppercase text-smoke">Price</span>
                  <span className="font-display text-2xl text-brassl">{product.price}</span>
                </div>
              </div>

              <div className="mt-9 flex flex-col gap-3">
                <button
                  data-cursor="Collection"
                  onClick={() => { setCollectionIndex(idx); setOverlay("collection"); }}
                  className="group relative overflow-hidden border border-brass/60 py-3.5 font-body text-[11px] uppercase tracking-[0.28em] text-brassl transition-colors hover:text-ink"
                >
                  <span className="absolute inset-0 -translate-x-full bg-brassl transition-transform duration-500 ease-out group-hover:translate-x-0" />
                  <span className="relative">Discover the collection</span>
                </button>
                <button
                  data-cursor="Back"
                  onClick={unfocus}
                  className="font-body text-[10.5px] uppercase tracking-[0.24em] text-smoke transition-colors hover:text-bone"
                >
                  ← Return to {["the entrance", "the salon", "the dressing room", "the gallery", "the final room"][product.room]}
                </button>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

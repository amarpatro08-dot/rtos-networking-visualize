import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience, type Overlay } from "../../store/experience";
import { ROOMS } from "../../data/rooms";
import { ambience } from "../../lib/audio";

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.3">
      <path d="M3 8v4h3l4 3.5v-11L6 8H3z" strokeLinejoin="round" />
      {on ? (
        <>
          <path d="M13 7.5a4 4 0 0 1 0 5" strokeLinecap="round" />
          <path d="M15 5.5a7 7 0 0 1 0 9" strokeLinecap="round" />
        </>
      ) : (
        <path d="M13.5 8.5l4 4m0-4l-4 4" strokeLinecap="round" />
      )}
    </svg>
  );
}

const ease = [0.2, 0.7, 0.2, 1] as const;

export function Navigation() {
  const phase = useExperience((s) => s.phase);
  const currentRoom = useExperience((s) => s.currentRoom);
  const visited = useExperience((s) => s.visited);
  const menuOpen = useExperience((s) => s.menuOpen);
  const setMenu = useExperience((s) => s.setMenu);
  const goRoom = useExperience((s) => s.goRoom);
  const setOverlay = useExperience((s) => s.setOverlay);
  const audioOn = useExperience((s) => s.audioOn);
  const toggleAudio = useExperience((s) => s.toggleAudio);
  const focusId = useExperience((s) => s.focusId);
  const unfocus = useExperience((s) => s.unfocus);
  const [menuView, setMenuView] = useState<null | "about" | "contact">(null);

  useEffect(() => {
    if (audioOn) ambience.start();
    else ambience.stop();
  }, [audioOn]);

  useEffect(() => {
    if (audioOn) ambience.swell();
  }, [currentRoom, audioOn]);

  if (phase !== "explore") return null;
  const room = ROOMS[currentRoom];
  const uiDim = focusId !== null;

  const openOverlay = (o: Overlay) => { setMenuView(null); setOverlay(o); };

  const menuItems: { label: string; act: () => void }[] = [
    { label: "Explore", act: () => { setMenuView(null); setMenu(false); } },
    { label: "Collection", act: () => openOverlay("collection") },
    { label: "Campaign", act: () => openOverlay("campaign") },
    { label: "About", act: () => setMenuView(menuView === "about" ? null : "about") },
    { label: "Contact", act: () => setMenuView(menuView === "contact" ? null : "contact") },
  ];

  return (
    <>
      {/* ---- top bar ---- */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: uiDim ? 0.25 : 1, y: 0 }}
        transition={{ duration: 0.8, ease }}
        className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-6 py-5 sm:px-10"
      >
        <button
          data-cursor="Home"
          onClick={() => goRoom(0)}
          className="pointer-events-auto text-left font-display text-lg tracking-[0.18em] text-bone transition-colors hover:text-brassl"
          aria-label="Maison Élan — return to the entrance"
        >
          MAISON&nbsp;<span className="italic text-brassl">ÉLAN</span>
        </button>
        <div className="pointer-events-auto flex items-center gap-5">
          <button
            data-cursor={audioOn ? "Silence" : "Ambience"}
            onClick={toggleAudio}
            className={`transition-colors hover:text-brassl ${audioOn ? "text-brassl" : "text-smoke"}`}
            aria-pressed={audioOn}
            aria-label={audioOn ? "Turn ambience off" : "Turn ambience on"}
          >
            <SoundIcon on={audioOn} />
          </button>
          <button
            data-cursor="Menu"
            onClick={() => { if (focusId) unfocus(); setMenuView(null); setMenu(!menuOpen); }}
            className="tracking-hi font-body text-[11px] uppercase text-bone transition-colors hover:text-brassl"
            aria-expanded={menuOpen}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </motion.header>

      {/* ---- room rail ---- */}
      <motion.nav
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: uiDim ? 0 : 1, x: 0 }}
        transition={{ duration: 0.8, delay: 0.2, ease }}
        className="fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-4 sm:flex"
        aria-label="Rooms"
      >
        {ROOMS.map((r) => {
          const active = r.id === currentRoom;
          return (
            <button
              key={r.id}
              data-cursor={r.name}
              onClick={() => goRoom(r.id)}
              className="group flex items-center gap-3"
              aria-current={active ? "true" : undefined}
              aria-label={`Room ${r.numeral} — ${r.name}`}
            >
              <span className={`tracking-hi font-body text-[9px] uppercase transition-all duration-300 ${active ? "text-brassl opacity-100" : "text-smoke opacity-0 group-hover:opacity-100"}`}>
                {r.name}
              </span>
              <span className={`font-display text-sm transition-all duration-300 ${active ? "text-brassl" : visited[r.id] ? "text-bone" : "text-smoke/50"}`}>
                {r.numeral}
              </span>
              <span className={`block h-px transition-all duration-300 ${active ? "w-8 bg-brassl" : "w-4 bg-smoke/40 group-hover:w-6"}`} />
            </button>
          );
        })}
      </motion.nav>

      {/* ---- bottom captions ---- */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: uiDim ? 0 : 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.35, ease }}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-6 pb-5 sm:px-10"
      >
        <p className="font-body text-[10.5px] tracking-hi uppercase text-smoke">
          <span className="hidden sm:inline">← → walk the rooms · click a marker to discover</span>
          <span className="sm:hidden">Tap a floating marker to discover</span>
        </p>
        <p className="text-right">
          <span className="font-display text-sm italic text-sand">{room.name}</span>
          <span className="ml-3 font-body text-[10px] tracking-hi uppercase text-smoke">
            {room.numeral} / V · {room.sub}
          </span>
        </p>
      </motion.div>

      {/* ---- full-screen menu ---- */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="fixed inset-0 z-40 flex bg-ink/[0.97]"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="flex flex-1 flex-col justify-center px-8 sm:px-20">
              {menuView === null && (
                <nav aria-label="Main">
                  {menuItems.map((item, i) => (
                    <motion.button
                      key={item.label}
                      data-cursor="Open"
                      initial={{ opacity: 0, y: 28 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.12 + i * 0.07, ease }}
                      onClick={item.act}
                      className="group flex w-full items-baseline gap-6 py-2 text-left"
                    >
                      <span className="font-body text-[10px] tracking-hi text-smoke">0{i + 1}</span>
                      <span className="font-display text-5xl font-light text-bone transition-all duration-300 group-hover:translate-x-3 group-hover:text-brassl sm:text-7xl">
                        {item.label}
                      </span>
                    </motion.button>
                  ))}
                </nav>
              )}
              {menuView === "about" && (
                <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="max-w-xl">
                  <h3 className="font-display text-4xl font-light italic text-brassl sm:text-5xl">About the maison</h3>
                  <p className="mt-6 font-body text-sm leading-relaxed text-sand">
                    Maison Élan is a fictional house founded for a single idea: that a handbag is the smallest
                    architecture we inhabit. Objects of Desire, the 2026 campaign, stages five objects in five
                    rooms and lets the visitor — not the catalogue — decide the order of wanting.
                  </p>
                  <p className="mt-4 font-body text-sm leading-relaxed text-sand">
                    Nothing here is for sale. Everything here is for looking.
                  </p>
                  <button data-cursor="Back" onClick={() => setMenuView(null)} className="tracking-hi mt-8 font-body text-[11px] uppercase text-bone hover:text-brassl">← Menu</button>
                </motion.div>
              )}
              {menuView === "contact" && (
                <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="max-w-xl">
                  <h3 className="font-display text-4xl font-light italic text-brassl sm:text-5xl">Contact</h3>
                  <div className="mt-6 space-y-2 font-body text-sm text-sand">
                    <p>Atelier — 11 rue du Désir, Paris III<sup>e</sup></p>
                    <p>salon@maisonelan.example</p>
                    <p>By appointment, Thursdays.</p>
                  </div>
                  <button data-cursor="Back" onClick={() => setMenuView(null)} className="tracking-hi mt-8 font-body text-[11px] uppercase text-bone hover:text-brassl">← Menu</button>
                </motion.div>
              )}
            </div>
            <div className="hidden w-72 flex-col justify-between border-l border-umber/60 px-10 py-14 lg:flex">
              <p className="tracking-mega font-display text-2xl font-light italic text-bone/70">Objets<br />de désir</p>
              <div className="space-y-4">
                <p className="font-body text-[10px] tracking-hi uppercase text-smoke">Campaign MMXXVI</p>
                <p className="font-body text-xs leading-relaxed text-sand/70">
                  A fictional maison. Sound is off until you invite it. The house respects your
                  <span className="text-sand"> reduced-motion</span> preference.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

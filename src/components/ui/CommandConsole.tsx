import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { useSimulation } from "../../store/simulation";
import { sim } from "../../lib/simEngine";

interface Line { kind: "log" | "cmd" | "out"; text: string; level?: string }

/** Command console — live log viewer above a working prompt.
 *  Commands read the same simulation state as every other panel. */
export function CommandConsole() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const reduced = useExperience((s) => s.reducedMotion);
  const s = useSimulation((x) => x.snap);
  const [input, setInput] = useState("");
  const [out, setOut] = useState<Line[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastLogId = useRef(0);

  /* stream the live log into the buffer */
  useEffect(() => {
    const fresh = s.logs.filter((l) => l.id > lastLogId.current);
    if (!fresh.length) return;
    lastLogId.current = fresh[fresh.length - 1].id;
    setOut((prev) => {
      const next = [
        ...prev,
        ...fresh.map((l) => ({ kind: "log" as const, text: `[${(l.t / 1000).toFixed(3).padStart(7, "0")}] ${l.src.padEnd(5)} ${l.msg}`, level: l.level })),
      ];
      return next.slice(-160);
    });
  }, [s.logs]);

  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [out]);

  const submit = () => {
    const cmd = input.trim();
    if (!cmd) return;
    const result = sim.runConsole(cmd);
    const lines: Line[] = [
      { kind: "cmd" as const, text: `orn-ctl:~$ ${cmd}` },
      ...result.split("\n").map((t): Line => ({ kind: "out", text: t })),
    ];
    setOut((prev) => [...prev, ...lines].slice(-160));
    setInput("");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.45 }}
      className="fixed inset-0 z-40 flex flex-col bg-void/[0.97]"
      role="dialog" aria-modal="true" aria-label="Command console"
    >
      <div className="flex items-center justify-between border-b border-seam px-6 py-4 sm:px-10">
        <div>
          <p className="tracking-data font-mono text-[9.5px] uppercase text-amber">console · log viewer · simulated device</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-phosphor">orn-ctl — uart0 @ 115200</h2>
        </div>
        <button
          data-cursor="Close"
          onClick={() => setOverlay(null)}
          className="group flex h-10 w-10 items-center justify-center rounded-full border border-seam text-steel transition-colors hover:border-amber hover:text-amber"
          aria-label="Close console"
        >
          <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
            <path d="M1 1l12 12M13 1L1 13" />
          </svg>
        </button>
      </div>

      <div ref={boxRef} role="log" aria-live="polite" aria-label="System log"
        className="editorial-scroll flex-1 overflow-y-auto px-6 py-4 font-mono text-[11px] leading-[1.8] sm:px-10">
        {out.map((l, i) => (
          <div key={i} className={
            l.kind === "cmd" ? "mt-1 text-amber" :
            l.kind === "out" ? "text-phosphor" :
            l.level === "ERR" ? "text-alert" :
            l.level === "WRN" ? "text-amber/90" :
            l.level === "RX" ? "text-signal" :
            l.level === "TX" ? "text-linkblue" : "text-steel/90"
          }>
            {l.text}
          </div>
        ))}
      </div>

      <div className="border-t border-seam px-6 py-4 sm:px-10">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <span className="font-mono text-[11px] text-signal">orn-ctl:~$</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            className="flex-1 border-b border-seam bg-transparent pb-1 font-mono text-[12px] text-phosphor outline-none placeholder:text-dim focus:border-amber"
            placeholder="status · telemetry · tasks · network · drivers · fault <name> · reset · help"
            aria-label="Console command input"
            autoFocus
          />
          <button onClick={submit} className="border border-seam px-4 py-1.5 font-mono text-[10px] uppercase tracking-data text-steel transition-colors hover:border-amber hover:text-amber">
            run
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-4xl font-mono text-[8.5px] tracking-data uppercase text-dim">
          commands execute against the same simulation state as the panels — try “fault taskHang” then “status”
        </p>
      </div>
    </motion.div>
  );
}

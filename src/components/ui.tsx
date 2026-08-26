import React, { useEffect, useRef, useState } from "react";

/* ---------------- scroll reveal ---------------- */
export function Reveal({ children, delay = 0, className = "" }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { el.classList.add("is-in"); io.unobserve(el); }
      }),
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/* ---------------- section header ---------------- */
export function SectionHead({ index, kicker, title, lede }: {
  index: string; kicker: string; title: string; lede?: string;
}) {
  return (
    <Reveal className="mb-10">
      <div className="flex items-baseline gap-4">
        <span className="font-mono text-[11px] tracking-[0.3em] text-royal">{index}</span>
        <span className="font-mono text-[11px] uppercase tracking-[0.3em] text-dim">{kicker}</span>
      </div>
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-fog sm:text-5xl">{title}</h2>
      {lede && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-mist">{lede}</p>}
    </Reveal>
  );
}

/* ---------------- panel ---------------- */
export function Panel({ children, className = "", pad = true }: {
  children: React.ReactNode; className?: string; pad?: boolean;
}) {
  return (
    <div className={`rounded-lg border border-line bg-panel/80 ${pad ? "p-5" : ""} ${className}`}>
      {children}
    </div>
  );
}

export function PanelTitle({ children, right }: { children?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-sky">{children}</h3>
      {right}
    </div>
  );
}

/* ---------------- chips ---------------- */
const TONES: Record<string, string> = {
  royal: "border-royal/50 bg-royal/15 text-sky",
  ok: "border-ok/40 bg-ok/10 text-ok",
  warn: "border-warn/40 bg-warn/10 text-warn",
  err: "border-err/40 bg-err/10 text-err",
  dim: "border-line bg-panel2 text-mist",
};

export function Chip({ tone = "dim", children, className = "" }: {
  tone?: keyof typeof TONES; children: React.ReactNode; className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10.5px] tracking-wide ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

/* ---------------- sparkline ---------------- */
export function Sparkline({ data, color = "#4f7dff", min, max, h = 44, fill = true }: {
  data: number[]; color?: string; min?: number; max?: number; h?: number; fill?: boolean;
}) {
  const w = 220;
  if (data.length < 2) {
    return <div className="flex h-11 items-center font-mono text-[10px] text-dim">collecting samples…</div>;
  }
  const lo = min ?? Math.min(...data);
  const hi = max ?? Math.max(...data);
  const span = hi - lo || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - 4 - ((v - lo) / span) * (h - 10);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const gid = `g${color.replace("#", "")}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: h }} preserveAspectRatio="none">
      {fill && (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,${h} ${pts.join(" ")} ${w},${h}`} fill={`url(#${gid})`} />
        </>
      )}
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------------- segmented bar ---------------- */
export function SegBar({ len, cap, hwm, tone = "royal" }: { len: number; cap: number; hwm?: number; tone?: "royal" | "warn" | "err" }) {
  const colors = { royal: "bg-royal", warn: "bg-warn", err: "bg-err" };
  return (
    <div className="relative flex gap-[3px]">
      {Array.from({ length: cap }).map((_, i) => (
        <div
          key={i}
          className={`h-3.5 flex-1 rounded-[2px] border border-line/60 transition-colors duration-300 ${i < len ? colors[tone] : "bg-panel2"}`}
        />
      ))}
      {hwm !== undefined && hwm > 0 && (
        <div
          className="absolute -bottom-1.5 top-[-3px] w-[2px] rounded bg-fog/70"
          style={{ left: `calc(${(hwm / cap) * 100}% - 1px)` }}
          title={`high-water mark: ${hwm}`}
        />
      )}
    </div>
  );
}

/* ---------------- code block ---------------- */
const KW = {
  c: /\b(void|uint8_t|uint16_t|uint32_t|int|size_t|bool|char|const|static|return|if|else|for|while|switch|case|break|continue|struct|typedef|enum|true|false|NULL)\b/,
  py: /\b(def|return|if|elif|else|for|while|import|from|as|with|try|except|raise|class|None|True|False|print|lambda|not|in|is)\b/,
  sh: /\b(if|then|else|fi|for|do|done|echo|exit|export)\b/,
};

function highlightLine(line: string, lang: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let rest = line;
  let key = 0;
  const push = (cls: string | null, text: string) => {
    if (!text) return;
    out.push(cls ? <span key={key++} className={cls}>{text}</span> : <React.Fragment key={key++}>{text}</React.Fragment>);
  };

  while (rest.length) {
    let m: RegExpExecArray | null;
    // comments
    if ((m = /^(\/\/.*|#(?!include|define|ifndef|endif|ifdef).*)$/.exec(rest))) { push("tok-c", m[0]); break; }
    if ((m = /^(\/\*[\s\S]*?\*\/)/.exec(rest))) { push("tok-c", m[0]); break; }
    // preprocessor
    if ((m = /^(#\w+[^\n]*)/.exec(rest)) && (lang === "c" || lang === "cmake" || lang === "mk")) { push("tok-p", m[0]); break; }
    // strings
    if ((m = /^("[^"\n]*"|'[^'\n]*')/.exec(rest))) { push("tok-s", m[0]); break; }
    // numbers / hex
    if ((m = /^(0x[0-9A-Fa-f]+|\d+(?:\.\d+)?)/.exec(rest))) { push("tok-n", m[0]); break; }
    // keywords
    const kw = KW[lang as keyof typeof KW] ?? KW.c;
    if ((m = new RegExp(`^(${kw.source.slice(2, -2)})`).exec(rest))) { push("tok-k", m[0]); break; }
    // identifiers that look like types (CamelCase or _t)
    if ((m = /^([A-Z][A-Za-z0-9_]{2,}|[a-z][a-z0-9_]*_t)\b/.exec(rest))) { push("tok-t", m[0]); break; }
    // yaml keys
    if (lang === "yml" && (m = /^([A-Za-z_.-]+(?=:))/.exec(rest))) { push("tok-k", m[0]); break; }
    push(null, rest[0]);
    rest = rest.slice(1);
  }
  return out;
}

export function CodeBlock({ code, lang = "c", maxH = 460 }: { code: string; lang?: string; maxH?: number }) {
  const lines = code.split("\n");
  return (
    <div className="overflow-auto rounded-md border border-line bg-ink/90" style={{ maxHeight: maxH }}>
      <pre className="min-w-max p-4 font-mono text-[12px] leading-[1.65] text-fog/90">
        {lines.map((ln, i) => (
          <div key={i} className="flex">
            <span className="w-8 shrink-0 select-none pr-3 text-right text-dim/70">{i + 1}</span>
            <span className="whitespace-pre pr-6">{highlightLine(ln, lang)}</span>
          </div>
        ))}
      </pre>
    </div>
  );
}

/* ---------------- accordion ---------------- */
export function Accordion({ title, meta, children, defaultOpen = false }: {
  title: React.ReactNode; meta?: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="overflow-hidden rounded-md border border-line bg-panel/70 transition-colors hover:border-royal/40">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left"
      >
        <span className="text-[14px] font-medium text-fog">{title}</span>
        <span className="flex shrink-0 items-center gap-3">
          {meta}
          <svg
            className={`h-4 w-4 text-dim transition-transform duration-300 ${open ? "rotate-180 text-royal" : ""}`}
            viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"
          >
            <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      <div className={`grid transition-all duration-300 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="border-t border-line/70 px-4 py-4">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- icons (hand-drawn inline SVG) ---------------- */
export function Icon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  const paths: Record<string, React.ReactNode> = {
    zap: <path d="M9 1L3 9h4l-1 6 7-9H8l1-5z" strokeLinejoin="round" />,
    layers: <><path d="M8 1.5L14.5 5 8 8.5 1.5 5 8 1.5z" strokeLinejoin="round" /><path d="M1.5 8.5L8 12l6.5-3.5" /><path d="M1.5 11.5L8 15l6.5-3.5" /></>,
    "git-branch": <><circle cx="4.5" cy="3.5" r="1.8" /><circle cx="4.5" cy="12.5" r="1.8" /><circle cx="11.5" cy="5.5" r="1.8" /><path d="M4.5 5.3v5.4M11.5 7.3c0 2.5-3 2.7-5 4" /></>,
    lock: <><rect x="3" y="7" width="10" height="7" rx="1.2" /><path d="M5 7V5a3 3 0 016 0v2" /></>,
    cpu: <><rect x="4" y="4" width="8" height="8" rx="1" /><rect x="6.5" y="6.5" width="3" height="3" /><path d="M6 1.5V4M10 1.5V4M6 12v2.5M10 12v2.5M1.5 6H4M1.5 10H4M12 6h2.5M12 10h2.5" /></>,
    shield: <><path d="M8 1.5l5.5 2v4.2c0 3.4-2.3 5.8-5.5 6.8-3.2-1-5.5-3.4-5.5-6.8V3.5l5.5-2z" strokeLinejoin="round" /><path d="M5.5 8l1.8 1.8L10.8 6.2" /></>,
    settings: <><circle cx="8" cy="8" r="2.2" /><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M12.4 3.6L11 5M5 11l-1.4 1.4" /></>,
    radio: <><circle cx="8" cy="8" r="1.4" /><path d="M4.8 11.2a4.5 4.5 0 010-6.4M11.2 4.8a4.5 4.5 0 010 6.4M2.7 13.3a7.4 7.4 0 010-10.6M13.3 2.7a7.4 7.4 0 010 10.6" /></>,
    terminal: <><rect x="1.5" y="2.5" width="13" height="11" rx="1.2" /><path d="M4 6l2.5 2L4 10M7.5 10.5H12" strokeLinecap="round" /></>,
    search: <><circle cx="6.8" cy="6.8" r="4.3" /><path d="M10 10l4 4" strokeLinecap="round" /></>,
    chip: <><rect x="3.5" y="3.5" width="9" height="9" rx="1.4" /><path d="M6 7.2h4M6 9.2h2.5" strokeLinecap="round" /><path d="M5.5 1v2.5M8 1v2.5M10.5 1v2.5M5.5 13v2.5M8 13v2.5M10.5 13v2.5M1 5.5h2.5M1 8h2.5M1 10.5h2.5M13 5.5h2.5M13 8h2.5M13 10.5h2.5" /></>,
    arrow: <path d="M2 8h11M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />,
    doc: <><path d="M4 1.5h5.5L13 5v9.5H4V1.5z" strokeLinejoin="round" /><path d="M9 1.5V5.5H13" /><path d="M6 8.5h5M6 11h5" strokeLinecap="round" /></>,
    flask: <><path d="M6 1.5h4M7 1.5v4.2L2.8 13a1.5 1.5 0 001.4 2.2h7.6a1.5 1.5 0 001.4-2.2L9 5.7V1.5" strokeLinejoin="round" /><path d="M4.6 10.5h6.8" strokeLinecap="round" /></>,
    gauge: <><path d="M2 12.5a6.5 6.5 0 1112 0" /><path d="M8 12.5L11 7" strokeLinecap="round" /><circle cx="8" cy="12.5" r="1" /></>,
    heart: <path d="M1.5 8.5h3l1.2-3 2 6 1.6-4.2 1 1.2h4.2" strokeLinecap="round" strokeLinejoin="round" />,
  };
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" className={className}>
      {paths[name] ?? paths.chip}
    </svg>
  );
}

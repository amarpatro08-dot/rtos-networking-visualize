import { IMPROVEMENTS, MISSING_TESTS, QUESTIONS, RISKS, UNNECESSARY, WEAKNESSES } from "../data/content";
import { Accordion, Chip, Icon, Panel, PanelTitle, Reveal, SectionHead } from "./ui";

const sevTone = (s: string): "err" | "warn" | "royal" | "dim" =>
  s === "accepted" ? "royal" : s === "documented" ? "warn" : "dim";

export default function Interview() {
  return (
    <section id="interview" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="09" kicker="interview mode" title="The questions a real panel will ask"
        lede="Grouped by the scars they probe. Each one carries what a strong answer looks like and the red flag that ends the conversation — without inventing experience this project can't back."
      />
      <div className="grid gap-3 lg:grid-cols-2">
        {QUESTIONS.map((g, gi) => (
          <Reveal key={g.topic} delay={(gi % 2) * 80}>
            <Panel className="h-full">
              <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded border border-royal/40 bg-royal/10 text-sky">
                  <Icon name={g.icon} className="h-4 w-4" />
                </span>
                <h3 className="font-display text-lg font-bold text-fog">{g.topic}</h3>
              </div>
              <div className="space-y-2.5">
                {g.questions.map((q) => (
                  <Accordion key={q.q} title={<span className="leading-snug">{q.q}</span>}>
                    <div className="space-y-3">
                      <div>
                        <div className="mb-1 font-mono text-[9.5px] uppercase tracking-widest text-ok">a strong answer shows</div>
                        <p className="text-[12.5px] leading-relaxed text-mist">{q.strong}</p>
                      </div>
                      <div>
                        <div className="mb-1 font-mono text-[9.5px] uppercase tracking-widest text-err">red flag</div>
                        <p className="text-[12.5px] leading-relaxed text-mist">{q.red}</p>
                      </div>
                    </div>
                  </Accordion>
                ))}
              </div>
            </Panel>
          </Reveal>
        ))}
      </div>

      {/* -------- hostile review -------- */}
      <div className="mt-24">
        <SectionHead
          index="10" kicker="final review" title="Hostile engineering review, on the record"
          lede="Ten weaknesses, ten missing tests, five vanities, five risks — and what was done about each. A portfolio that audits itself is harder to ambush."
        />
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          <Reveal>
            <Panel className="h-full">
              <PanelTitle right={<Chip tone="err">10</Chip>}>architectural weaknesses</PanelTitle>
              <ul className="space-y-2">
                {WEAKNESSES.map((w, i) => (
                  <li key={i} className="rounded border border-line bg-ink/50 p-2.5">
                    <p className="text-[11.5px] leading-snug text-mist">{w.w}</p>
                    <div className="mt-1.5 flex items-start gap-2">
                      <Chip tone={sevTone(w.sev)}>{w.sev}</Chip>
                      <span className="text-[10px] leading-snug text-dim">{w.note}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          </Reveal>
          <Reveal delay={80}>
            <Panel className="h-full">
              <PanelTitle right={<Chip tone="warn">10</Chip>}>missing tests — published, not hidden</PanelTitle>
              <ul className="space-y-1.5">
                {MISSING_TESTS.map((t, i) => (
                  <li key={i} className="flex items-start gap-2.5 rounded border border-line bg-ink/50 p-2.5">
                    <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${t.pri === "high" ? "bg-err" : t.pri === "med" ? "bg-warn" : "bg-dim"}`} />
                    <div>
                      <p className="text-[11.5px] leading-snug text-mist">{t.t}</p>
                      <span className="font-mono text-[9.5px] uppercase tracking-wider text-dim">priority: {t.pri}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          </Reveal>
          <Reveal delay={160}>
            <div className="flex h-full flex-col gap-4">
              <Panel>
                <PanelTitle right={<Chip tone="dim">5</Chip>}>unnecessary features, kept for a reason</PanelTitle>
                <ul className="space-y-2">
                  {UNNECESSARY.map((u, i) => (
                    <li key={i}>
                      <p className="text-[11.5px] font-medium leading-snug text-fog">{u.u}</p>
                      <p className="text-[10.5px] leading-snug text-dim">{u.why}</p>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel className="flex-1">
                <PanelTitle right={<Chip tone="err">5</Chip>}>interview risks + counter</PanelTitle>
                <ul className="space-y-2">
                  {RISKS.map((r, i) => (
                    <li key={i}>
                      <p className="text-[11.5px] font-medium leading-snug text-warn">{r.r}</p>
                      <p className="text-[10.5px] leading-snug text-dim">{r.m}</p>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </Reveal>
          <Reveal delay={240}>
            <Panel className="h-full">
              <PanelTitle right={<Chip tone="ok">5</Chip>}>what would make it significantly stronger</PanelTitle>
              <ul className="space-y-2">
                {IMPROVEMENTS.map((im, i) => (
                  <li key={i} className="rounded border border-line bg-ink/50 p-2.5">
                    <p className="text-[11.5px] leading-snug text-mist">{im.i}</p>
                    <div className="mt-1.5 flex items-start gap-2">
                      <Chip tone={im.status === "done" ? "ok" : "royal"}>{im.status}</Chip>
                      <span className="text-[10px] leading-snug text-dim">{im.gain}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-[11px] leading-relaxed text-dim">
                  The two <span className="text-ok">done</span> items shipped during the review pass itself:
                  the fuzz corpus caught two parser resync bugs, and last-gasp diagnostics became machine-readable.
                </p>
              </div>
            </Panel>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

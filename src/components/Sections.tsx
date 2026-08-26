import { useState } from "react";
import {
  BUILD_CMDS, CI_STAGES, COUNCIL, FAULT_CODES, FRAME_FIELDS, PROTO_CMDS,
  PROTO_ERRORS, SYNC, TASKS, TESTS, TOOLS,
} from "../data/content";
import { FILE_CONTENTS, REPO_TREE, type TreeNode } from "../data/source";
import { Accordion, Chip, CodeBlock, Icon, Panel, PanelTitle, Reveal, SectionHead } from "./ui";

/* ================= 02 · RTOS design ================= */
export function RtosDesign() {
  return (
    <section id="rtos" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="02" kicker="rtos architecture" title="Five tasks, and a reason for every one of them"
        lede="No primitive exists without an owner, a consumer, and a documented policy for when things go wrong. Priorities are fixed at compile time and justified by deadline, not importance."
      />

      <Reveal>
        <Panel pad={false} className="overflow-hidden">
          <div className="border-b border-line px-5 py-3">
            <PanelTitle right={<Chip tone="royal">os_port_freertos.c ↔ os_port_sim.c</Chip>}>task set — same table in the simulator above</PanelTitle>
          </div>
          <div className="divide-y divide-line/60">
            {TASKS.map((t, i) => (
              <div key={t.name} className="grid gap-3 px-5 py-4 transition-colors hover:bg-royal/5 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[10px] text-dim">{String(i + 1).padStart(2, "0")}</span>
                    <span className="font-display text-[17px] font-semibold text-fog">{t.name}</span>
                  </div>
                  <div className="mt-1.5 flex gap-1.5 pl-7">
                    <Chip tone="royal">prio {t.prio}</Chip>
                    <Chip tone="dim">{t.period}</Chip>
                    <Chip tone="dim">stack {t.stack}</Chip>
                  </div>
                </div>
                <p className="text-[13px] leading-relaxed text-mist lg:col-span-5">{t.role}</p>
                <div className="lg:col-span-4">
                  <div className="text-[11.5px] leading-relaxed text-mist"><span className="font-mono text-[9.5px] uppercase tracking-widest text-dim">touches · </span>{t.touches}</div>
                  <div className="mt-1.5 border-l-2 border-warn/50 pl-2.5 text-[11.5px] leading-relaxed text-mist"><span className="font-mono text-[9.5px] uppercase tracking-widest text-warn">on failure · </span>{t.failure}</div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </Reveal>

      <Reveal className="mt-4">
        <Panel pad={false} className="overflow-hidden">
          <div className="border-b border-line px-5 py-3">
            <PanelTitle right={<Chip tone="warn">2 queues · 3 mutexes · 1 semaphore · 3 timers — nothing else</Chip>}>synchronization map</PanelTitle>
          </div>
          <div className="divide-y divide-line/60">
            {SYNC.map((s) => (
              <div key={s.prim} className="grid gap-2 px-5 py-4 transition-colors hover:bg-royal/5 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <span className="font-mono text-[13px] font-semibold text-sky">{s.prim}</span>
                  <div className="mt-1 font-mono text-[10.5px] text-dim">{s.type}</div>
                </div>
                <div className="text-[12px] leading-relaxed text-mist lg:col-span-3">
                  <div><span className="text-dim">owner:</span> {s.owner}</div>
                  <div><span className="text-dim">consumers:</span> {s.consumers}</div>
                </div>
                <div className="text-[12px] leading-relaxed lg:col-span-2 text-warn/90">{s.policy}</div>
                <p className="text-[12px] leading-relaxed text-dim lg:col-span-4">{s.why}</p>
              </div>
            ))}
          </div>
        </Panel>
      </Reveal>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal>
          <Panel className="h-full">
            <PanelTitle right={<Icon name="git-branch" className="h-4 w-4 text-royal" />} />
            <h4 className="font-display text-xl font-bold text-fog">The race condition, explained</h4>
            <p className="mt-2 text-[13px] leading-relaxed text-mist">
              NetTask (prio 24) answers GET_TELEMETRY by reading the telemetry ring; TelemetryTask (19) writes it.
              Unprotected, a preemption mid-struct-copy could ship a frame mixing old averages with new counters —
              valid bytes, wrong truth, the nastiest bug class because no test on either side alone can catch it.
            </p>
            <ul className="mt-3 space-y-1.5 text-[12.5px] text-mist">
              <li className="flex gap-2"><span className="text-ok">1.</span><span><span className="font-mono text-sky">telemetry_mu</span> with priority inheritance bounds the inversion window to the critical section.</span></li>
              <li className="flex gap-2"><span className="text-ok">2.</span><span>The section is a copy-out: hold time is tens of µs, measured and logged as max-hold.</span></li>
              <li className="flex gap-2"><span className="text-ok">3.</span><span>sensor_q is SPSC — single producer, single consumer, atomic-width indices — so it needs no lock at all.</span></li>
              <li className="flex gap-2"><span className="text-ok">4.</span><span>ISRs never touch the mutex: they use <span className="font-mono text-sky">os_queue_send_from_isr</span> and binary semaphores only.</span></li>
            </ul>
          </Panel>
        </Reveal>
        <Reveal delay={100}>
          <Panel className="h-full">
            <PanelTitle right={<Icon name="shield" className="h-4 w-4 text-royal" />} />
            <h4 className="font-display text-xl font-bold text-fog">The watchdog is a supervisor, not a pet</h4>
            <p className="mt-2 text-[13px] leading-relaxed text-mist">
              Every task publishes a heartbeat. Only CommandTask may kick the windowed WDG, and only after
              verifying every other heartbeat is fresh. A hung SensorTask therefore guarantees a miss — the box
              faults loudly (F001) instead of limping. Kick too early and the window rejects it, so a runaway
              loop can't pet its way to immortality.
            </p>
            <div className="mt-3 rounded border border-line bg-ink/70 p-3 font-mono text-[11px] leading-relaxed text-mist">
              <span className="text-dim">// command_task, every 1500 ms</span><br />
              <span className="tok-k">if</span> (any_heartbeat_stale(<span className="tok-n">1200</span>)) <span className="tok-k">return</span>; <span className="text-dim">// refuse</span><br />
              <span className="tok-k">if</span> (since_kick &lt; WINDOW_MIN) <span className="tok-k">return</span>; <span className="text-dim">// too early</span><br />
              wdg_kick(); <span className="text-dim">// inside [min..max] — accepted</span>
            </div>
            <p className="mt-3 text-[12px] text-dim">The hardware IWDG sits underneath as the floor. Press <span className="text-warn">"Hang SensorTask"</span> in the simulator and read the log.</p>
          </Panel>
        </Reveal>
      </div>
    </section>
  );
}

/* ================= 04 · drivers & HAL ================= */
const DRIVERS = [
  { name: "uart_drv", ops: "init / write / read / set_baud", isr: "RX via ISR → queue", mock: "uart_mock captures TX bytes; injects RX scripts", use: "console CLI + last-gasp logging" },
  { name: "spi_drv", ops: "init / transfer (full duplex)", isr: "polled, boot-time only", mock: "spi_mock replays JEDEC ID + flash pages", use: "W25Q128 config flash" },
  { name: "i2c_drv", ops: "init / read / write / recover", isr: "polled w/ 25 ms timeout", mock: "i2c_mock scripts ACK/NACK/clock-stretch", use: "TMP117 + INA219 (sim-labelled sensors)" },
  { name: "gpio_drv", ops: "init / set / reset / toggle", isr: "none (LEDs, reset sense)", mock: "gpio_mock records pin state", use: "status LED, fault pattern" },
  { name: "timer_drv", ops: "init / start / stop / read_us", isr: "TIM7 → 1 ms OS tick", mock: "host clock", use: "kernel tick, stats sampling" },
  { name: "wdg_drv", ops: "arm / kick / read_cause", isr: "IWDG underneath", mock: "window logic unit-tested", use: "windowed supervisor layer" },
];

export function Drivers() {
  return (
    <section id="drivers" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="04" kicker="drivers & hal" title="Ops tables: C's vtable, minus the vanity"
        lede="Every bus is a const struct of function pointers. The same driver source runs on stm32f4 registers, on the host simulator, or against a test mock — the consumer never knows, and never needs to."
      />
      <div className="grid gap-4 lg:grid-cols-12">
        <Reveal className="lg:col-span-7">
          <Panel pad={false}>
            <div className="border-b border-line px-5 py-3">
              <PanelTitle right={<Chip tone="ok">mocked in 16 driver tests</Chip>}>driver registry</PanelTitle>
            </div>
            <div className="divide-y divide-line/60">
              {DRIVERS.map((d) => (
                <div key={d.name} className="grid gap-1.5 px-5 py-3.5 transition-colors hover:bg-royal/5 sm:grid-cols-2">
                  <div>
                    <span className="font-mono text-[13px] font-semibold text-fog">{d.name}</span>
                    <div className="font-mono text-[10.5px] text-sky">{d.ops}</div>
                  </div>
                  <div className="text-[11.5px] leading-relaxed text-mist">
                    <div><span className="font-mono text-[9.5px] uppercase tracking-widest text-dim">interruption · </span>{d.isr}</div>
                    <div><span className="font-mono text-[9.5px] uppercase tracking-widest text-dim">test double · </span>{d.mock}</div>
                    <div><span className="font-mono text-[9.5px] uppercase tracking-widest text-dim">serves · </span>{d.use}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Reveal delay={80}>
            <Panel>
              <PanelTitle right={<Icon name="settings" className="h-4 w-4 text-royal" />} />
              <h4 className="font-display text-lg font-bold text-fog">Boundary laws</h4>
              <ul className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed text-mist">
                <li className="flex gap-2"><span className="text-royal">§1</span>Only the HAL dereferences peripheral base addresses. Grep-able, reviewable, done.</li>
                <li className="flex gap-2"><span className="text-royal">§2</span>ISRs never take mutexes, never printf, never malloc — queue it, defer it.</li>
                <li className="flex gap-2"><span className="text-royal">§3</span>No driver blocks without a timeout. A wire is not a promise.</li>
                <li className="flex gap-2"><span className="text-royal">§4</span>Mocks implement the same ops struct; injection happens at init, not at link time.</li>
              </ul>
            </Panel>
          </Reveal>
          <Reveal delay={140}>
            <Panel>
              <PanelTitle right={<Chip tone="err">latched on fault</Chip>}>failure vocabulary — F001…F005</PanelTitle>
              <div className="space-y-1.5 font-mono text-[11px]">
                {FAULT_CODES.map((f) => (
                  <div key={f.code} className="flex gap-3 rounded border border-line bg-ink/60 px-3 py-1.5">
                    <span className="font-semibold text-err">{f.code}</span>
                    <span className="text-sky">{f.name}</span>
                    <span className="ml-auto text-right text-dim">{f.cause}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ================= 05 · protocol ================= */
export function Protocol() {
  const tone = (n: string) =>
    n === "SOF" ? "border-royal/60 bg-royal/15" : n === "CRC16" ? "border-warn/50 bg-warn/10" : n === "PAYLOAD" ? "border-ok/40 bg-ok/5" : "border-line bg-panel2";
  return (
    <section id="protocol" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="05" kicker="networking" title="A protocol small enough to defend byte-by-byte"
        lede="UDP:4210, request/response, CRC16-CCITT over everything after SOF. Fresh-or-worthless data doesn't need TCP's ordering — it needs sequence numbers, retries on the host, and a parser that can't be confused."
      />
      <Reveal>
        <Panel>
          <PanelTitle right={<Chip tone="dim">byte-at-a-time parser · 9 states · always resyncs</Chip>}>frame format — every byte has a job</PanelTitle>
          <div className="flex flex-wrap gap-1.5">
            {FRAME_FIELDS.map((f) => (
              <div key={f.name} className={`rounded border px-3 py-2 ${tone(f.name)}`}>
                <div className="font-mono text-[12px] font-semibold text-fog">{f.name}</div>
                <div className="font-mono text-[9.5px] text-dim">{f.bytes}</div>
                <div className="mt-0.5 text-[10px] text-mist">{f.value}</div>
                <div className="text-[9.5px] text-dim">{f.note}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] font-mono text-[11px]">
              <thead>
                <tr className="text-left text-[9.5px] uppercase tracking-widest text-dim">
                  <th className="py-2 pr-4 font-medium">cmd</th><th className="py-2 pr-4 font-medium">name</th>
                  <th className="py-2 pr-4 font-medium">payload</th><th className="py-2 pr-4 font-medium">response</th><th className="py-2 font-medium">direction</th>
                </tr>
              </thead>
              <tbody>
                {PROTO_CMDS.map((c) => (
                  <tr key={c.cmd} className="row-hover border-t border-line/60">
                    <td className="py-2.5 pr-4 font-semibold text-sky">{c.cmd}</td>
                    <td className="py-2.5 pr-4 font-semibold text-fog">{c.name}</td>
                    <td className="py-2.5 pr-4 text-mist">{c.payload}</td>
                    <td className="py-2.5 pr-4 text-mist">{c.response}</td>
                    <td className="py-2.5 text-dim">{c.dir}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </Reveal>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Reveal>
          <Panel className="h-full">
            <PanelTitle>error taxonomy — five ways to say no</PanelTitle>
            <div className="space-y-1.5 font-mono text-[11px]">
              {PROTO_ERRORS.map((e) => (
                <div key={e.code} className="flex gap-3 rounded border border-line bg-ink/60 px-3 py-1.5">
                  <span className="text-err">{e.code}</span>
                  <span className="text-sky">{e.name}</span>
                  <span className="ml-auto text-right text-dim">{e.cause}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-dim">
              Error statuses are protocol data, not exceptions: a malformed frame increments a counter and earns a
              response — it never transitions device state, never touches config, never panics.
            </p>
          </Panel>
        </Reveal>
        <Reveal delay={100}>
          <Panel className="h-full">
            <PanelTitle right={<Icon name="radio" className="h-4 w-4 text-royal" />} />
            <h4 className="font-display text-lg font-bold text-fog">UDP, deliberately</h4>
            <ul className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed text-mist">
              <li className="flex gap-2"><span className="text-ok">▸</span>Telemetry is fresh-or-worthless — a stale sample queued behind head-of-line retransmits is worse than a lost one.</li>
              <li className="flex gap-2"><span className="text-ok">▸</span>No connection state to leak on a box that runs for months; loss is handled by sequence + host retry.</li>
              <li className="flex gap-2"><span className="text-warn">▸</span>Bulk transfer (firmware update) would earn TCP — the endpoint API is the seam where it slots in.</li>
              <li className="flex gap-2"><span className="text-warn">▸</span>Rate limiting in net_service: one response per request per peer, un-requested traffic ignored.</li>
            </ul>
            <div className="mt-3 rounded border border-line bg-ink/70 p-3 font-mono text-[10.5px] text-mist">
              <span className="text-ok">orctl.py → </span>A5 01 00 00 03 07 D6 12<br />
              <span className="text-sky">device&nbsp;&nbsp; → </span>A5 01 08 00 03 07 00 E8 03 35 0C 02 00 01 00 00 · OK
            </div>
          </Panel>
        </Reveal>
      </div>
    </section>
  );
}

/* ================= 06 · quality ================= */
export function Quality() {
  return (
    <section id="quality" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="06" kicker="quality" title="Tested where it hurts, honest where it doesn't"
        lede="94 host tests behind a CI pipeline that runs on every PR. Coverage is gated only on middleware — the load-bearing wall — and the list of what isn't tested is published, not hidden."
      />
      <div className="grid gap-4 lg:grid-cols-12">
        <Reveal className="lg:col-span-7">
          <Panel pad={false}>
            <div className="border-b border-line px-5 py-3">
              <PanelTitle right={<Chip tone="ok">94 tests · Unity + CTest</Chip>}>host test matrix — no hardware required</PanelTitle>
            </div>
            <div className="divide-y divide-line/60">
              {TESTS.map((t) => (
                <div key={t.file} className="px-5 py-3 transition-colors hover:bg-royal/5">
                  <div className="flex items-center gap-3">
                    <Icon name="flask" className="h-3.5 w-3.5 shrink-0 text-royal" />
                    <span className="font-mono text-[12.5px] font-semibold text-fog">{t.file}</span>
                    <Chip tone="royal">{t.n}</Chip>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-mist" style={{ paddingLeft: 26 }}>{t.proves}</p>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Reveal delay={80}>
            <Panel>
              <PanelTitle right={<Chip tone="royal">runs on every PR</Chip>}>CI pipeline — .github/workflows/ci.yml</PanelTitle>
              <div className="relative ml-2 flex flex-col gap-0 border-l border-line pl-5">
                {CI_STAGES.map((s, i) => (
                  <div key={s.name} className="relative pb-4">
                    <span className={`absolute -left-[26px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border ${i < 5 ? "border-ok bg-ok/20" : "border-royal bg-royal/20"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${i < 5 ? "bg-ok" : "bg-royal"}`} />
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[12.5px] font-semibold text-fog">{s.name}</span>
                      <span className="font-mono text-[9.5px] text-dim">{s.tool}</span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-mist">{s.does}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </Reveal>
          <Reveal delay={140}>
            <Panel>
              <PanelTitle>make targets</PanelTitle>
              <div className="space-y-1.5">
                {BUILD_CMDS.map((b) => (
                  <div key={b.cmd} className="flex items-baseline gap-3 rounded border border-line bg-ink/60 px-3 py-1.5">
                    <span className="font-mono text-[11.5px] font-semibold text-sky">{b.cmd}</span>
                    <span className="text-[11px] text-mist">{b.what}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </Reveal>
        </div>
      </div>

      <Reveal className="mt-4">
        <Panel pad={false}>
          <div className="border-b border-line px-5 py-3">
            <PanelTitle right={<Chip tone="warn">[SIM] targets map to real probes on hardware</Chip>}>python tooling — tools/</PanelTitle>
          </div>
          <div className="grid gap-x-6 gap-y-5 px-5 py-5 md:grid-cols-2 xl:grid-cols-3">
            {TOOLS.map((t) => (
              <div key={t.name}>
                <div className="font-mono text-[12.5px] font-semibold text-fog">{t.name}</div>
                <pre className="mt-2 overflow-x-auto rounded border border-line bg-ink/80 p-3 font-mono text-[10.5px] leading-relaxed text-ok/90">{t.usage}</pre>
                <p className="mt-2 text-[11.5px] leading-relaxed text-mist">{t.does}</p>
              </div>
            ))}
          </div>
        </Panel>
      </Reveal>
    </section>
  );
}

/* ================= 07 · source explorer ================= */
function TreeRow({ node, depth, selected, onSelect, expanded, toggle }: {
  node: TreeNode; depth: number; selected: string | null;
  onSelect: (n: TreeNode) => void; expanded: Set<string>; toggle: (n: string) => void;
}) {
  const path = node.name;
  if (node.type === "dir") {
    const open = expanded.has(path);
    return (
      <div>
        <button
          onClick={() => toggle(path)}
          className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left font-mono text-[12px] text-mist transition-colors hover:bg-royal/10 hover:text-fog"
          style={{ paddingLeft: 8 + depth * 14 }}
        >
          <svg className={`h-3 w-3 text-dim transition-transform ${open ? "rotate-90" : ""}`} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 2l4 4-4 4" /></svg>
          <span className="text-sky">{node.name}</span>
        </button>
        {open && node.children?.map((c, i) => (
          <TreeRow key={c.name + i} node={{ ...c, name: `${path}${c.name}` }} depth={depth + 1} selected={selected} onSelect={onSelect} expanded={expanded} toggle={toggle} />
        ))}
      </div>
    );
  }
  const sel = selected === path;
  return (
    <button
      onClick={() => onSelect(node)}
      className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left font-mono text-[11.5px] transition-colors ${sel ? "bg-royal/25 text-fog" : "text-dim hover:bg-royal/10 hover:text-mist"}`}
      style={{ paddingLeft: 8 + depth * 14 + 14 }}
    >
      <Icon name="doc" className="h-3 w-3 shrink-0 text-dim" />
      <span className="truncate">{node.name}</span>
      {node.fileKey && <span className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full ${sel ? "bg-sky" : "bg-royal/70"}`} />}
    </button>
  );
}

function findFile(node: TreeNode, key: string): TreeNode | null {
  if (node.fileKey === key) return node;
  for (const c of node.children ?? []) {
    const hit = findFile(c, key);
    if (hit) return { ...hit, name: node.type === "dir" && node.name !== "embedded-rtos-network-stack/" ? `${node.name}${hit.name}` : hit.name };
  }
  return null;
}

export function SourceExplorer() {
  const viewable = Object.keys(FILE_CONTENTS);
  const [selected, setSelected] = useState<TreeNode | null>(() => findFile(REPO_TREE, "protocol.c"));
  const [expanded, setExpanded] = useState<Set<string>>(new Set(REPO_TREE.children!.filter((c) => c.type === "dir").map((c) => c.name)));

  const toggle = (n: string) => setExpanded((prev) => {
    const next = new Set(prev);
    if (next.has(n)) next.delete(n); else next.add(n);
    return next;
  });

  const content = selected?.fileKey ? FILE_CONTENTS[selected.fileKey] : null;

  return (
    <section id="source" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="07" kicker="the actual code" title="Read the seams, not the brochure"
        lede="The repository tour: every layer's load-bearing file, viewable. Dots mark the files rendered here — these are the ones an interviewer should poke at."
      />
      <Reveal>
        <div className="grid gap-4 lg:grid-cols-12">
          <Panel pad={false} className="lg:col-span-4">
            <div className="border-b border-line px-4 py-2.5">
              <PanelTitle right={<span className="font-mono text-[10px] text-dim">{viewable.length} files viewable</span>}>repository</PanelTitle>
            </div>
            <div className="max-h-[560px] overflow-y-auto p-2">
              <div className="px-2 py-1 font-mono text-[12px] font-semibold text-fog">embedded-rtos-network-stack/</div>
              {REPO_TREE.children!.map((c, i) => (
                <TreeRow key={c.name + i} node={{ ...c, name: c.name }} depth={0} selected={selected ? selected.name : null} onSelect={(n) => setSelected(n)} expanded={expanded} toggle={toggle} />
              ))}
            </div>
          </Panel>
          <Panel pad={false} className="flex flex-col overflow-hidden lg:col-span-8">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
              <span className="truncate font-mono text-[12px] text-sky">{selected?.name ?? "select a file"}</span>
              {selected?.note && <Chip tone="dim" className="hidden sm:inline-flex">{selected.note}</Chip>}
            </div>
            <div className="p-3">
              {content ? (
                <CodeBlock code={content} lang={selected?.lang ?? "c"} maxH={520} />
              ) : (
                <div className="flex h-64 flex-col items-center justify-center gap-2 rounded border border-dashed border-line text-center">
                  <Icon name="doc" className="h-6 w-6 text-dim" />
                  <p className="max-w-sm text-[12.5px] text-mist">
                    {selected
                      ? `${selected.name} ships in the repository — elided from this tour to keep it readable. ${selected.note ?? ""}`
                      : "Pick a file from the tree. Dots mark the ones with content here."}
                  </p>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </Reveal>
    </section>
  );
}

/* ================= 08 · council ================= */
export function Council() {
  return (
    <section id="council" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="08" kicker="design council" title="Ten roles argued about this before a line was written"
        lede="Conclusions, trade-offs and disagreements — recorded like meeting minutes. Where the council split, the decision and its cost are stated in the same sentence."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {COUNCIL.map((d, i) => (
          <Reveal key={d.topic} delay={(i % 2) * 90}>
            <Panel className="h-full">
              <div className="flex items-start justify-between gap-3">
                <h4 className="font-display text-[17px] font-bold leading-snug text-fog">{d.topic}</h4>
                <span className="font-mono text-[10px] text-dim">motion {String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="mt-3 space-y-2">
                {d.voices.map((v) => (
                  <div key={v.role} className="flex gap-2.5 text-[12.5px] leading-relaxed">
                    <span className={`mt-0.5 shrink-0 font-mono text-[9.5px] uppercase tracking-wider ${v.role === "Hostile Interviewer" ? "text-err" : v.role === "Hiring Manager" ? "text-warn" : "text-sky"}`}>
                      {v.role}
                    </span>
                    <span className="text-mist">{v.stance}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3.5 border-t border-line pt-3">
                <div className="text-[12.5px] leading-relaxed text-fog/90"><span className="font-mono text-[9.5px] uppercase tracking-widest text-ok">verdict · </span>{d.verdict}</div>
                <div className="mt-1.5 text-[12px] leading-relaxed text-dim"><span className="font-mono text-[9.5px] uppercase tracking-widest text-warn">accepted cost · </span>{d.tradeoff}</div>
              </div>
            </Panel>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-6">
        <Accordion
          title={<span className="font-display text-[15px]">The Hostile Interviewer's closing statement</span>}
          meta={<Chip tone="err">adversarial</Chip>}
        >
          <div className="space-y-2 text-[13px] leading-relaxed text-mist">
            <p>"Can the candidate explain every line that matters? <span className="text-fog">Test it on protocol.c: nine parser states, each with a resync path. Either they can, or the repo is décor.</span>"</p>
            <p>"Is this actually embedded engineering? <span className="text-fog">The OSAL seam, the register-level HAL, the ISR contract, the windowed-WDG supervisor — those are firmware instincts. The simulator is labelled honestly, which is itself a firmware instinct.</span>"</p>
            <p>"Could this move to a real ARM MCU? <span className="text-fog">The porting seams exist and compile against real APIs. What it cannot claim — timing, DMA, silicon errata — it says so in writing. That honesty is the strongest signal in the pile.</span>"</p>
          </div>
        </Accordion>
      </Reveal>
    </section>
  );
}

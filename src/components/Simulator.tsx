import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { engine, CMD, CMD_NAMES, type Level, type Snapshot, type DevState } from "../sim/engine";
import { Chip, Panel, PanelTitle, SegBar, Sparkline } from "./ui";

const useSnap = () => useSyncExternalStore(engine.subscribe, engine.getSnapshot);

const STATE_TONE: Record<DevState, "dim" | "warn" | "royal" | "ok" | "err"> = {
  BOOT: "dim", SELF_TEST: "warn", INITIALIZING: "royal", READY: "royal", ACTIVE: "ok", FAULT: "err", RECOVERY: "warn",
};

const LEVEL_CLS: Record<Level, string> = {
  DBG: "text-dim",
  INF: "text-fog/85",
  WRN: "text-warn",
  ERR: "text-err",
  RX: "text-ok",
  TX: "text-sky",
};

const fmtUp = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
};

/* ---------------- serial console ---------------- */
function Console({ snap }: { snap: Snapshot }) {
  const [filter, setFilter] = useState<"ALL" | "INF" | "WRN" | "ERR">("ALL");
  const [stick, setStick] = useState(true);
  const boxRef = useRef<HTMLDivElement>(null);

  const rank: Record<string, number> = { DBG: 0, INF: 1, WRN: 2, ERR: 3, RX: 1, TX: 1 };
  const min = { ALL: 0, INF: 1, WRN: 2, ERR: 3 }[filter];
  const lines = snap.logs.filter((l) => rank[l.level] >= min);

  useEffect(() => {
    const el = boxRef.current;
    if (el && stick) el.scrollTop = el.scrollHeight;
  }, [lines.length, stick]);

  const onScroll = () => {
    const el = boxRef.current;
    if (!el) return;
    setStick(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
  };

  return (
    <Panel pad={false} className="relative flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full bg-err/70" /><i className="h-2.5 w-2.5 rounded-full bg-warn/70" /><i className="h-2.5 w-2.5 rounded-full bg-ok/70" />
          </span>
          <span className="ml-2 font-mono text-[11px] text-mist">ttyACM0 — 115200 8N1 · firmware console</span>
        </div>
        <div className="flex items-center gap-1.5">
          {(["ALL", "INF", "WRN", "ERR"] as const).map((f) => (
            <button
              key={f} onClick={() => setFilter(f)}
              className={`rounded px-2 py-0.5 font-mono text-[10px] tracking-wider transition-colors ${filter === f ? "bg-royal text-fog" : "bg-panel2 text-dim hover:text-mist"}`}
            >
              {f}{f !== "ALL" ? "+" : ""}
            </button>
          ))}
          <button
            onClick={() => engine.clearLogs()}
            className="ml-1 rounded bg-panel2 px-2 py-0.5 font-mono text-[10px] tracking-wider text-dim transition-colors hover:text-err"
          >
            CLEAR
          </button>
        </div>
      </div>
      <div ref={boxRef} onScroll={onScroll} className="h-[340px] overflow-y-auto px-4 py-3 font-mono text-[11.5px] leading-[1.75] sm:h-[400px]">
        {lines.map((l) => (
          <div key={l.id} className="flex gap-2 whitespace-pre-wrap break-all">
            <span className="shrink-0 text-dim/80">[{(l.t / 1000).toFixed(3).padStart(7, "0")}]</span>
            <span className={`w-11 shrink-0 font-semibold ${LEVEL_CLS[l.level]}`}>{l.src}</span>
            <span className={LEVEL_CLS[l.level]}>{l.msg}</span>
          </div>
        ))}
        <div className="flex items-center gap-1 text-ok">
          <span className="text-dim">orn-ctl-01:~$</span>
          <span className="cursor-blink inline-block h-3.5 w-[7px] bg-ok/80" />
        </div>
      </div>
      {!stick && (
        <button
          onClick={() => { const el = boxRef.current; if (el) el.scrollTop = el.scrollHeight; }}
          className="absolute bottom-3 right-4 rounded border border-royal/50 bg-panel px-2.5 py-1 font-mono text-[10px] text-sky hover:bg-royal hover:text-fog"
        >
          ↓ tail
        </button>
      )}
    </Panel>
  );
}

/* ---------------- HUD ---------------- */
function WdgBar({ snap }: { snap: Snapshot }) {
  const { sinceKickMs, minMs, maxMs, violations } = snap.wdg;
  const pct = Math.min(100, (sinceKickMs / maxMs) * 100);
  const zone = Math.min(100, (minMs / maxMs) * 100);
  const danger = sinceKickMs > maxMs * 0.8;
  return (
    <div>
      <PanelTitle
        right={
          <span className={`flex items-center gap-1.5 font-mono text-[10px] ${snap.wdg.healthy ? "text-ok" : "text-err"}`}>
            <Icon16 pulse={snap.wdg.healthy} /> {violations} miss{violations === 1 ? "" : "es"}
          </span>
        }
      >
        Windowed watchdog · [ {minMs} … {maxMs} ms ]
      </PanelTitle>
      <div className="relative h-4 overflow-hidden rounded border border-line bg-panel2">
        <div className="absolute inset-y-0 left-0 bg-ok/10" style={{ width: `${zone}%` }} title="early-kick rejection zone" />
        <div
          className={`bar-fill absolute inset-y-0 left-0 ${danger ? "bg-err" : pct > 60 ? "bg-warn" : "bg-ok"}`}
          style={{ width: `${pct}%`, opacity: 0.75 }}
        />
        <div className="absolute inset-y-0 w-[2px] bg-sky/70" style={{ left: `${zone}%` }} title={`window opens at ${minMs} ms`} />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-dim">
        <span>since kick: <span className={danger ? "text-err" : "text-mist"}>{sinceKickMs} ms</span></span>
        <span>kick by {maxMs} ms or FAULT</span>
      </div>
    </div>
  );
}

function Icon16({ pulse }: { pulse: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 ${pulse ? "pulse-dot" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M1.5 8.5h3l1.2-3 2 6 1.6-4.2 1 1.2h4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Hud({ snap }: { snap: Snapshot }) {
  const fault = snap.state === "FAULT";
  return (
    <div className="flex h-full flex-col gap-4">
      <Panel className={fault ? "fault-flash border-err/50" : ""}>
        <div className="flex items-center justify-between">
          <PanelTitle>Device state</PanelTitle>
          <span className={`h-2.5 w-2.5 rounded-full ${snap.ledOn ? "bg-ok shadow-[0_0_10px_2px_rgba(61,220,151,0.5)]" : "bg-panel2 border border-line"}`} title="status LED (led_timer, 500 ms)" />
        </div>
        <div className="flex items-baseline gap-3">
          <span className="font-display text-4xl font-bold tracking-tight" style={{ color: { dim: "#96a0d5", warn: "#ffb454", royal: "#4f7dff", ok: "#3ddc97", err: "#ff6b6b" }[STATE_TONE[snap.state]] }}>
            {snap.state}
          </span>
          {snap.faultCode && <Chip tone="err">{snap.faultCode}</Chip>}
          {snap.latched && <Chip tone="err">LATCHED</Chip>}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
          <div className="rounded border border-line bg-panel2 px-2 py-1.5">
            <div className="text-dim">uptime</div>
            <div className="text-fog">{fmtUp(snap.uptimeMs)}</div>
          </div>
          <div className="rounded border border-line bg-panel2 px-2 py-1.5">
            <div className="text-dim">resets</div>
            <div className="text-fog">{snap.resets}</div>
          </div>
          <div className="rounded border border-line bg-panel2 px-2 py-1.5">
            <div className="text-dim">recovery</div>
            <div className={snap.recoveryAttempts > 0 ? "text-warn" : "text-fog"}>{snap.recoveryAttempts}/3</div>
          </div>
        </div>
        <div className="mt-3">
          <WdgBar snap={snap} />
        </div>
      </Panel>

      <Panel>
        <PanelTitle right={<Chip tone="warn">SIM sensors</Chip>}>Telemetry</PanelTitle>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10px] text-dim">temp</span>
              <span className={`font-mono text-sm ${snap.temp.degraded ? "text-warn" : "text-fog"}`}>{snap.temp.cur.toFixed(2)} °C</span>
            </div>
            <Sparkline data={snap.temp.hist} color={snap.temp.degraded ? "#ffb454" : "#4f7dff"} min={22} max={34} />
            {snap.temp.degraded && <div className="font-mono text-[9.5px] text-warn">DEGRADED — holding last good sample</div>}
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10px] text-dim">vcc 3V3</span>
              <span className="font-mono text-sm text-fog">{snap.volt.cur} mV</span>
            </div>
            <Sparkline data={snap.volt.hist} color="#3ddc97" min={3240} max={3330} />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center font-mono text-[10.5px]">
          {[
            ["rx", snap.net.rx, "text-ok"], ["tx", snap.net.tx, "text-sky"],
            ["crc err", snap.net.crcErr, snap.net.crcErr ? "text-err" : "text-mist"],
            ["drops", snap.queues[0].drops + snap.net.dropped, (snap.queues[0].drops + snap.net.dropped) ? "text-warn" : "text-mist"],
          ].map(([k, v, c]) => (
            <div key={k as string} className="rounded border border-line bg-panel2 py-1.5">
              <div className="text-dim">{k}</div>
              <div className={`text-[13px] font-semibold ${c}`}>{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-dim">
          <span>pps rx/tx: {snap.net.ppsRx}/{snap.net.ppsTx}</span>
          <span>udp:{snap.net.port} · link {snap.net.linkUp ? <span className="text-ok">UP</span> : <span className="text-err">DOWN</span>}</span>
        </div>
      </Panel>

      <Panel>
        <PanelTitle>Fault injection</PanelTitle>
        <div className="flex flex-col gap-2">
          <FaultBtn label="Hang SensorTask" hint="blocks in i2c_wait() forever → supervisor stops kicking → windowed WDG miss → FAULT → RECOVERY" armed={snap.faults.sensorHang} onFire={() => engine.injectSensorHang()} />
          <FaultBtn label="I2C bus stuck" hint="TMP117-sim NACKs → 3 retries w/ backoff → 9-clock bus recovery → DEGRADED flag" armed={snap.faults.i2cFault} onFire={() => engine.injectI2cFault()} />
          <FaultBtn label="Corrupt next frame CRC" hint="link flips a payload bit → parser rejects w/ ERR_CRC, counter increments, host retries" armed={snap.faults.crcNext} onFire={() => engine.injectCrc()} />
          <FaultBtn label="Flood sensor_q" hint="burst of 24 samples into a 16-deep queue → drop-newest policy, counted + logged" armed={false} onFire={() => engine.injectQueueFlood()} />
        </div>
      </Panel>
    </div>
  );
}

function FaultBtn({ label, hint, armed, onFire }: { label: string; hint: string; armed: boolean; onFire: () => void }) {
  return (
    <div className="group">
      <button
        onClick={onFire}
        disabled={armed}
        className={`w-full rounded border px-3 py-2 text-left font-mono text-[11.5px] transition-all ${
          armed
            ? "cursor-not-allowed border-warn/50 bg-warn/10 text-warn"
            : "border-line bg-panel2 text-mist hover:border-err/60 hover:bg-err/10 hover:text-err"
        }`}
      >
        {armed ? "● " : "▸ "}{label}{armed ? " — active" : ""}
      </button>
      <p className="mt-1 hidden text-[10.5px] leading-snug text-dim group-hover:block">{hint}</p>
    </div>
  );
}

/* ---------------- tasks / queues / mutexes ---------------- */
function KernelPanel({ snap }: { snap: Snapshot }) {
  return (
    <Panel pad={false}>
      <div className="border-b border-line px-4 py-2.5">
        <PanelTitle right={<span className="font-mono text-[10px] text-dim">fixed priorities · drop-newest queues · PI mutex</span>}>
          RTOS kernel objects
        </PanelTitle>
      </div>
      <div className="overflow-x-auto px-4 pb-2">
        <table className="w-full min-w-[560px] font-mono text-[11px]">
          <thead>
            <tr className="text-left text-[9.5px] uppercase tracking-widest text-dim">
              <th className="py-2 pr-3 font-medium">task</th>
              <th className="py-2 pr-3 font-medium">prio</th>
              <th className="py-2 pr-3 font-medium">state</th>
              <th className="py-2 pr-3 font-medium">stack hwm</th>
              <th className="py-2 pr-3 font-medium">cpu</th>
              <th className="py-2 font-medium">heartbeat</th>
            </tr>
          </thead>
          <tbody>
            {snap.tasks.map((t) => {
              const hwmPct = Math.round((t.stackHwm / t.stackAlloc) * 100);
              const stale = t.hbAge > 1200 && t.hbAge >= 0;
              return (
                <tr key={t.name} className="row-hover border-t border-line/60">
                  <td className="py-2 pr-3 font-semibold text-fog">{t.name}</td>
                  <td className="py-2 pr-3 text-sky">{t.prio}</td>
                  <td className="py-2 pr-3">
                    <span className={t.state === "RUN" ? "text-ok" : t.state === "BLK" ? "text-err" : "text-dim"}>
                      {t.state === "BLK" ? "BLOCKED" : t.state}
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded bg-panel2">
                        <div className={`bar-fill h-full ${hwmPct > 80 ? "bg-err" : hwmPct > 60 ? "bg-warn" : "bg-royal"}`} style={{ width: `${hwmPct}%` }} />
                      </div>
                      <span className="text-dim">{hwmPct}% · {t.stackAlloc} B</span>
                    </div>
                  </td>
                  <td className="py-2 pr-3 text-mist">{t.cpuPct}%</td>
                  <td className={`py-2 ${stale ? "text-err" : "text-dim"}`}>{t.hbAge < 0 ? "—" : stale ? `STALE ${t.hbAge} ms` : `${t.hbAge} ms`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 border-t border-line px-4 py-4 sm:grid-cols-2">
        <div>
          <div className="mb-2 font-mono text-[9.5px] uppercase tracking-widest text-dim">queues</div>
          {snap.queues.map((q) => (
            <div key={q.name} className="mb-3">
              <div className="mb-1 flex justify-between font-mono text-[10.5px]">
                <span className="text-mist">{q.name} <span className="text-dim">· {q.policy}</span></span>
                <span className={q.drops ? "text-warn" : "text-dim"}>{q.len}/{q.cap}{q.drops ? ` · drops ${q.drops}` : ""}</span>
              </div>
              <SegBar len={q.len} cap={q.cap} hwm={q.hwm} tone={q.drops ? "warn" : "royal"} />
            </div>
          ))}
        </div>
        <div>
          <div className="mb-2 font-mono text-[9.5px] uppercase tracking-widest text-dim">mutexes</div>
          {snap.mutexes.map((m) => (
            <div key={m.name} className="mb-2.5 flex items-center justify-between font-mono text-[10.5px]">
              <span className="text-mist">{m.name}</span>
              <span className="text-dim">
                owner <span className={m.owner ? "text-sky" : "text-dim"}>{m.owner ?? "—"}</span>
                · max hold {m.maxHoldMs} ms · contentions {m.contentions}
              </span>
            </div>
          ))}
          <p className="mt-2 text-[10.5px] leading-snug text-dim">
            Holds stay in the tens of µs by design (copy-out pattern); <span className="text-mist">telemetry_mu</span> carries priority inheritance because NetTask(24) waits on TelemetryTask(19).
          </p>
        </div>
      </div>
    </Panel>
  );
}

/* ---------------- protocol console ---------------- */
function ProtocolConsole({ snap }: { snap: Snapshot }) {
  const [raw, setRaw] = useState("");
  const [period, setPeriod] = useState(snap.cfg.telemetryPeriodMs);
  const [wdg, setWdg] = useState(snap.cfg.wdgWindowMs);

  const btn = (label: string, fn: () => void, tone = "") => (
    <button
      onClick={fn}
      className={`rounded border px-3 py-2 font-mono text-[11px] tracking-wide transition-all hover:-translate-y-0.5 active:translate-y-0 ${
        tone || "border-line bg-panel2 text-mist hover:border-royal hover:bg-royal/15 hover:text-sky"
      }`}
    >
      {label}
    </button>
  );

  return (
    <Panel>
      <PanelTitle
        right={
          <label className="flex cursor-pointer items-center gap-2 font-mono text-[10px] text-dim">
            <button
              onClick={() => engine.setAutoPoll(!snap.autoPoll)}
              className={`relative h-4 w-8 rounded-full transition-colors ${snap.autoPoll ? "bg-royal" : "bg-panel2 border border-line"}`}
            >
              <span className="absolute top-0.5 h-3 w-3 rounded-full bg-fog transition-all" style={{ left: snap.autoPoll ? 18 : 2 }} />
            </button>
            auto-poll (orctl.py --watch)
          </label>
        }
      >
        Network console · UDP:4210 · protocol v1
      </PanelTitle>
      <div className="flex flex-wrap gap-2">
        {btn("GET_STATUS", () => engine.injectHostCommand(CMD.GET_STATUS, []))}
        {btn("GET_TELEMETRY", () => engine.injectHostCommand(CMD.GET_TELEMETRY, []))}
        {btn("GET_VERSION", () => engine.injectHostCommand(CMD.GET_VERSION, []))}
        {btn("RESET (soft)", () => engine.injectHostCommand(CMD.RESET, [0]))}
        {btn("RESET (cold)", () => engine.injectHostCommand(CMD.RESET, [1]), "border-warn/40 bg-warn/10 text-warn hover:border-warn hover:bg-warn/20")}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-2 font-mono text-[9.5px] uppercase tracking-widest text-dim">SET_CONFIG — TLV, validated device-side</div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="font-mono text-[11px] text-mist">
              telemetry_period
              <input
                type="range" min={50} max={5000} step={50} value={period}
                onChange={(e) => setPeriod(+e.target.value)}
                className="mt-1 block w-44 accent-[#265adf]"
              />
              <span className="text-[10px] text-dim">{period} ms · valid [50..5000]</span>
            </label>
            <label className="font-mono text-[11px] text-mist">
              wdg_window
              <input
                type="range" min={1000} max={10000} step={250} value={wdg}
                onChange={(e) => setWdg(+e.target.value)}
                className="mt-1 block w-44 accent-[#265adf]"
              />
              <span className="text-[10px] text-dim">{wdg} ms · valid [1000..10000]</span>
            </label>
            <button
              onClick={() => engine.setConfigLocal({ telemetryPeriodMs: period, wdgWindowMs: wdg })}
              className="rounded border border-royal bg-royal/20 px-4 py-2 font-mono text-[11px] text-sky transition-all hover:-translate-y-0.5 hover:bg-royal hover:text-fog active:translate-y-0"
            >
              send SET_CONFIG
            </button>
          </div>
          <p className="mt-2 text-[10.5px] text-dim">
            Out-of-range values are rejected with ERR_RANGE and the config struct is never touched — try dragging period past the rails in the raw injector, or sending tag 0x99.
          </p>
        </div>
        <div>
          <div className="mb-2 font-mono text-[9.5px] uppercase tracking-widest text-dim">raw frame injector</div>
          <div className="flex gap-2">
            <input
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && raw.trim()) { engine.sendRawHex(raw); setRaw(""); } }}
              placeholder="A5 01 00 00 05 01 96 3C"
              className="min-w-0 flex-1 rounded border border-line bg-ink px-2.5 py-2 font-mono text-[11px] text-fog placeholder:text-dim/60 focus:border-royal focus:outline-none"
            />
            <button
              onClick={() => { if (raw.trim()) { engine.sendRawHex(raw); setRaw(""); } }}
              className="rounded border border-line bg-panel2 px-3 font-mono text-[11px] text-mist transition-colors hover:border-royal hover:text-sky"
            >
              TX
            </button>
          </div>
          <p className="mt-1.5 font-mono text-[9.5px] leading-snug text-dim">bytes hit proto_parse_byte() one at a time — bad SOF resyncs, bad CRC raises ERR_CRC</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 border-t border-line pt-4 font-mono text-[10.5px] lg:grid-cols-2">
        <div>
          <div className="mb-1 text-dim">last RX frame</div>
          <div className="break-all rounded border border-line bg-ink px-3 py-2 text-ok/90">{snap.lastRx ?? "—"}</div>
        </div>
        <div>
          <div className="mb-1 text-dim">last TX frame</div>
          <div className="break-all rounded border border-line bg-ink px-3 py-2 text-sky/90">{snap.lastTx ?? "—"}</div>
        </div>
        {snap.lastSummary && (
          <div className="lg:col-span-2">
            <span className="text-dim">decoded: </span>
            <span className="text-fog/90">{snap.lastSummary}</span>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ---------------- section ---------------- */
export default function Simulator() {
  const snap = useSnap();

  return (
    <section id="device" className="relative mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Chip tone="warn">HOST SIMULATOR</Chip>
            <Chip tone="dim">no physical hardware claimed</Chip>
            <Chip tone="royal">sim-cortex-m4</Chip>
          </div>
          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.02] tracking-tight text-fog sm:text-6xl lg:text-7xl">
            The firmware,<br />
            <span className="text-bright">running</span> right now.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-mist">
            This is the project's behavioural model: five RTOS tasks, drop-newest queues, a windowed watchdog,
            a table-driven state machine and the UDP protocol — the same contracts the C code implements.
            Break it with the fault injectors and watch the recovery path earn its keep.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => engine.setRunning(!snap.running)}
              className={`rounded border px-4 py-2 font-mono text-[11px] tracking-wider transition-all hover:-translate-y-0.5 ${
                snap.running ? "border-warn/50 bg-warn/10 text-warn" : "border-ok/50 bg-ok/10 text-ok"
              }`}
            >
              {snap.running ? "❚❚ HALT" : "▶ RUN"}
            </button>
            {[0.5, 1, 2, 4].map((s) => (
              <button
                key={s}
                onClick={() => engine.setSpeed(s)}
                className={`rounded border px-2.5 py-2 font-mono text-[11px] transition-all ${snap.speed === s ? "border-royal bg-royal/25 text-sky" : "border-line bg-panel2 text-dim hover:text-mist"}`}
              >
                {s}×
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => engine.hardReset(false)} className="rounded border border-line bg-panel2 px-3 py-1.5 font-mono text-[10.5px] text-mist transition-colors hover:border-royal hover:text-sky">
              soft reset
            </button>
            <button onClick={() => engine.hardReset(true)} className="rounded border border-line bg-panel2 px-3 py-1.5 font-mono text-[10.5px] text-mist transition-colors hover:border-err hover:text-err">
              hard reset + NVS wipe
            </button>
          </div>
          <span className="font-mono text-[10px] text-dim">
            v{snap.version.fw} · {snap.version.hash} · tick-driven, dt clamped ≤ 500 ms
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7"><Console snap={snap} /></div>
        <div className="lg:col-span-5"><Hud snap={snap} /></div>
        <div className="lg:col-span-12"><KernelPanel snap={snap} /></div>
        <div className="lg:col-span-12"><ProtocolConsole snap={snap} /></div>
      </div>
    </section>
  );
}

export { useSnap };
export { CMD_NAMES };

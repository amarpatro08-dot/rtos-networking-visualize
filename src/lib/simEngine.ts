/* ------------------------------------------------------------------ */
/*  Deterministic simulation engine for the digital twin.              */
/*  Seeded PRNG + fixed schedules: same seed → same timeline, so any   */
/*  event shown here is reproducible in an interview.                  */
/*  This is a SIMULATION of the firmware's behaviour — labelled as     */
/*  such throughout the UI. It is not the firmware.                    */
/* ------------------------------------------------------------------ */

export type Level = "DBG" | "INF" | "WRN" | "ERR" | "RX" | "TX";
export type DevState = "BOOT" | "SELF_TEST" | "INITIALIZING" | "READY" | "ACTIVE" | "FAULT" | "RECOVERY";
export type TaskState = "RUNNING" | "READY" | "BLOCKED" | "WAITING" | "SUSPENDED";
export type FaultKey = "taskHang" | "queueFlood" | "sensorFail" | "netTimeout" | "invalidCmd" | "allocFail";

export interface LogLine { id: number; t: number; level: Level; src: string; msg: string }
export interface TaskSnap { name: string; prio: number; periodMs: number; stackWords: number; hwmPct: number; state: TaskState; cpuPct: number; beatAge: number }
export interface QueueSnap { name: string; cap: number; len: number; hwm: number; drops: number; producer: string; consumer: string }
export interface MutexSnap { name: string; owner: string | null; maxHoldUs: number; contentions: number }

export interface Snapshot {
  t: number;
  running: boolean;
  speed: number;
  state: DevState;
  faultCode: string | null;
  resets: number;
  recoveryAttempts: number;
  latched: boolean;
  bootDone: boolean;
  logs: LogLine[];
  tasks: TaskSnap[];
  queues: QueueSnap[];
  mutexes: MutexSnap[];
  wdg: { sinceKickMs: number; minMs: number; maxMs: number; kicks: number; misses: number; healthy: boolean };
  temp: { cur: number; hist: number[]; degraded: boolean };
  volt: { cur: number; hist: number[] };
  cpuLoad: number;
  memPct: number;
  net: { rx: number; tx: number; crcErr: number; drops: number; ppsRx: number; ppsTx: number; latencyMs: number; lossPct: number; linkUp: boolean; proto: string; hist: number[] };
  cfg: { telemetryPeriodMs: number; wdgWindowMs: number };
  version: { fw: string; hash: string; target: string };
  lastReq: string | null;
  lastResp: string | null;
  lastSummary: string | null;
  activeFault: FaultKey | null;
  faultSeq: { stage: number; lines: string[] } | null;
  scope: number[];
}

export const CMD = { GET_STATUS: 0x01, SET_CONFIG: 0x02, GET_TELEMETRY: 0x03, RESET: 0x04, GET_VERSION: 0x05 } as const;
export const CMD_NAMES: Record<number, string> = { 1: "GET_STATUS", 2: "SET_CONFIG", 3: "GET_TELEMETRY", 4: "RESET", 5: "GET_VERSION" };

const STATE_ORDER: DevState[] = ["BOOT", "SELF_TEST", "INITIALIZING", "READY", "ACTIVE", "FAULT", "RECOVERY"];
const ST_OK = 0x00, ST_BADCMD = 0x01, ST_BADLEN = 0x02, ST_CRC = 0x03, ST_RANGE = 0x04, ST_STATE = 0x05, ST_ALLOC = 0x06;

export function crc16Ccitt(bytes: number[]): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}
const hb = (b: number) => b.toString(16).padStart(2, "0").toUpperCase();
const toHex = (bs: number[]) => bs.map(hb).join(" ");

export function buildFrame(cmd: number, seq: number, payload: number[]): number[] {
  const body = [0xa5, 0x01, payload.length & 0xff, (payload.length >> 8) & 0xff, cmd, seq, ...payload];
  const crc = crc16Ccitt(body);
  return [...body, crc & 0xff, (crc >> 8) & 0xff];
}

/* deterministic PRNG — mulberry32 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface TaskRt { name: string; prio: number; periodMs: number; stackWords: number; hwmPct: number; cpuPct: number; lastRun: number; running: boolean }

export class SimEngine {
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastWall = 0;
  private logId = 0;
  private rng = mulberry32(0x0dd5eed);

  t = 0;
  running = false;
  speed = 1;

  private state: DevState = "BOOT";
  private faultCode: string | null = null;
  private resets = 0;
  private recoveryAttempts = 0;
  private latched = false;
  private stateTimer = 0;
  private bootDone = false;

  private logs: LogLine[] = [];
  private tasks: TaskRt[] = [];
  private taskAcc: number[] = [];

  private sensorQ = { len: 0, cap: 16, hwm: 0, drops: 0 };
  private rxQ: { bytes: number[]; corrupt: boolean }[] = [];
  private rxQCap = 8;
  private rxDrops = 0;

  private telemMu = { owner: null as string | null, maxHold: 0, cont: 0 };
  private cfgMu = { owner: null as string | null, maxHold: 0, cont: 0 };
  private logMu = { owner: null as string | null, maxHold: 0, cont: 0 };

  private wdgSinceKick = 0;
  private wdgKicks = 0;
  private wdgMisses = 0;
  private wdgWindowMs = 3000;

  private tempC = 24.8;
  private tempHist: number[] = [];
  private tempDegraded = false;
  private voltMv = 3301;
  private voltHist: number[] = [];
  private cpuLoad = 12;
  private memPct = 41;
  private scope: number[] = [];

  private rxCount = 0; private txCount = 0; private crcErr = 0;
  private ppsTx = 0; private ppsRx = 0; private accTx = 0; private accRx = 0;
  private netHist: number[] = [];
  private seq = 0;
  private lastReq: string | null = null;
  private lastResp: string | null = null;
  private lastSummary: string | null = null;
  private autoAcc = 0; private autoN = 0;

  private cfg = { telemetryPeriodMs: 1000, wdgWindowMs: 3000 };

  private activeFault: FaultKey | null = null;
  private faultSeq: { stage: number; lines: string[] } | null = null;
  private faultTimers: { at: number; fn: () => void }[] = [];
  private warnedStale = false;
  private i2cRetries = 0;
  private statsAcc = 0;
  private noiseAcc = 0;

  private snap: Snapshot;
  readonly version = { fw: "1.4.2", hash: "9f3c2ab", target: "sim-cortex-m4 (host)" };

  constructor() {
    this.buildTasks();
    this.snap = this.takeSnapshot();
  }

  /* ---------------- lifecycle ---------------- */
  start() {
    if (this.timer) return;
    this.running = true;
    this.lastWall = Date.now();
    this.timer = setInterval(() => this.tickWall(), 100);
    this.log("BOOT", "INF", "power-on reset — beginning boot sequence");
    this.emit();
  }

  subscribe = (cb: () => void) => { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; };
  getSnapshot = (): Snapshot => this.snap;

  setSpeed(s: number) { this.speed = s; this.emit(); }

  private emit() { this.snap = this.takeSnapshot(); this.listeners.forEach((cb) => cb()); }

  private tickWall() {
    if (!this.running) return;
    const now = Date.now();
    const dt = clamp(now - this.lastWall, 0, 500) * this.speed;
    this.lastWall = now;
    this.tick(dt);
    this.emit();
  }

  private log(src: string, level: Level, msg: string) {
    if (this.logMu.owner && this.logMu.owner !== src) this.logMu.cont++;
    this.logMu.owner = src;
    this.logId++;
    this.logs.push({ id: this.logId, t: Math.floor(this.t), level, src, msg });
    if (this.logs.length > 240) this.logs.splice(0, this.logs.length - 240);
    this.logMu.owner = null;
  }

  clearLogs() { this.logs = []; this.emit(); }

  private setState(s: DevState, note?: string) {
    if (this.state === s) return;
    this.state = s;
    this.stateTimer = 0;
    if (note) this.log("SM", s === "FAULT" ? "ERR" : "INF", note);
  }

  /* ---------------- tasks ---------------- */
  private buildTasks() {
    const mk = (name: string, prio: number, periodMs: number, stackWords: number): TaskRt =>
      ({ name, prio, periodMs, stackWords, hwmPct: 22 + Math.round(this.rng() * 12), cpuPct: 1, lastRun: -1e9, running: false });
    this.tasks = [
      mk("WatchdogTask", 31, 200, 128),
      mk("NetTask", 24, 100, 512),
      mk("SensorTask", 20, 250, 256),
      mk("TelemetryTask", 19, 250, 384),
      mk("CommandTask", 16, 1500, 256),
    ];
    this.taskAcc = this.tasks.map(() => 0);
  }

  private beatAge(task: TaskRt): number { return task.lastRun < 0 ? -1 : Math.max(0, Math.round(this.t - task.lastRun)); }

  /* ---------------- protocol (mirrors network/protocol.c) ---------------- */
  hostCommand(cmd: number, payload: number[], who = "orctl.py") {
    const corrupt = this.activeFault === "invalidCmd";
    this.seq = (this.seq + 1) & 0xff;
    const frame = buildFrame(cmd, this.seq, payload);
    if (this.rxQ.length >= this.rxQCap) {
      this.rxDrops++;
      this.log("NET", "WRN", `rx_frame_q full (${this.rxQCap}) — newest dropped (drop-newest policy)`);
      return;
    }
    this.rxQ.push({ bytes: frame, corrupt });
    this.rxCount++; this.accRx++;
    this.lastReq = toHex(frame);
    this.log("RX", "RX", `${who} → ${CMD_NAMES[cmd] ?? "0x" + hb(cmd)} · seq ${this.seq} · ${frame.length} B`);
  }

  sendRawHex(hex: string): boolean {
    const bytes = hex.trim().split(/[\s,]+/).map((s) => parseInt(s, 16));
    if (bytes.some((b) => Number.isNaN(b) || b < 0 || b > 255)) { this.log("CMD", "ERR", "raw inject: invalid hex bytes"); this.emit(); return false; }
    this.rxCount++; this.accRx++;
    this.lastReq = toHex(bytes);
    this.log("RX", "RX", `raw → ${bytes.length} B · ${toHex(bytes)}`);
    this.rxQ.push({ bytes, corrupt: false });
    this.emit();
    return true;
  }

  private respond(status: number, cmd: number, seq: number, payload: number[]) {
    const frame = buildFrame(cmd, seq, [status, ...payload]);
    this.txCount++; this.accTx++;
    this.lastResp = toHex(frame);
  }

  private handleFrame(bytes: number[], corrupt: boolean) {
    const fail = (st: number, why: string) => {
      if (st === ST_CRC) { this.crcErr++; this.log("NET", "ERR", `parser: CRC mismatch — ${why}; frame discarded`); }
      else this.log("NET", "WRN", `parser: resync — ${why}`);
      this.respond(st, 0, 0, []);
    };
    if (corrupt) { fail(ST_CRC, "link noise flipped a payload bit"); return; }
    if (bytes.length < 9) { fail(ST_BADLEN, `truncated (${bytes.length} B < 9)`); return; }
    if (bytes[0] !== 0xa5) { fail(ST_BADCMD, `bad SOF 0x${hb(bytes[0])}`); return; }
    const len = bytes[2] | (bytes[3] << 8);
    if (bytes.length !== 6 + len + 2) { fail(ST_BADLEN, `LEN=${len} but ${bytes.length} B on wire`); return; }
    const got = bytes[bytes.length - 2] | (bytes[bytes.length - 1] << 8);
    const calc = crc16Ccitt(bytes.slice(0, bytes.length - 2));
    if (got !== calc) { fail(ST_CRC, `calc 0x${calc.toString(16).toUpperCase()} ≠ recv 0x${got.toString(16).toUpperCase()}`); return; }
    this.dispatch(bytes[4], bytes[5], bytes.slice(6, 6 + len));
  }

  private dispatch(cmd: number, seq: number, payload: number[]) {
    if (this.state === "FAULT" && cmd !== CMD.RESET) {
      this.log("NET", "WRN", "command rejected — device latched in FAULT (only RESET honoured)");
      this.respond(ST_STATE, cmd, seq, []);
      this.lastSummary = `${CMD_NAMES[cmd] ?? cmd} → ERR_STATE (device in FAULT)`;
      return;
    }
    switch (cmd) {
      case CMD.GET_STATUS: {
        this.respond(ST_OK, cmd, seq, [STATE_ORDER.indexOf(this.state), this.resets & 0xff, this.netLink() ? 1 : 0]);
        this.lastSummary = `GET_STATUS → OK · state=${this.state} · resets=${this.resets} · link=${this.netLink() ? "UP" : "DOWN"} · uptime=${Math.floor(this.t / 1000)} s`;
        this.log("TX", "TX", `GET_STATUS → OK · state=${this.state}`);
        break;
      }
      case CMD.GET_TELEMETRY: {
        const tt = Math.round(this.tempC * 100);
        this.respond(ST_OK, cmd, seq, [tt & 0xff, (tt >> 8) & 0xff, this.voltMv & 0xff, (this.voltMv >> 8) & 0xff, this.ppsTx & 0xff, this.ppsRx & 0xff, this.sensorQ.drops & 0xff, this.tempDegraded ? 1 : 0]);
        this.lastSummary = `GET_TELEMETRY → OK · ${this.tempC.toFixed(2)} °C [SIM] · ${this.voltMv} mV [SIM] · drops=${this.sensorQ.drops}${this.tempDegraded ? " · TEMP DEGRADED" : ""}`;
        this.log("TX", "TX", `GET_TELEMETRY → OK · ${this.tempC.toFixed(2)} °C · qdrops=${this.sensorQ.drops}`);
        break;
      }
      case CMD.SET_CONFIG: {
        if (this.cfgMu.owner) this.cfgMu.cont++;
        this.cfgMu.owner = "NetTask";
        let err: number | null = null, why = "";
        let i = 0;
        while (i < payload.length && !err) {
          const tag = payload[i], tlen = payload[i + 1];
          const val = payload.slice(i + 2, i + 2 + tlen);
          if (tag === 0x01) {
            const v = val[0] | (val[1] << 8);
            if (v < 50 || v > 5000) { err = ST_RANGE; why = `telemetry_period ${v} outside [50..5000]`; }
            else this.cfg.telemetryPeriodMs = v;
          } else if (tag === 0x02) {
            const v = val[0] | (val[1] << 8);
            if (v < 1000 || v > 10000) { err = ST_RANGE; why = `wdg_window ${v} outside [1000..10000]`; }
            else { this.cfg.wdgWindowMs = v; this.wdgWindowMs = v; }
          } else { err = ST_RANGE; why = `unknown TLV tag 0x${hb(tag)}`; }
          i += 2 + tlen;
        }
        this.cfgMu.owner = null;
        if (err) { this.respond(err, cmd, seq, []); this.lastSummary = `SET_CONFIG → ERR_RANGE — ${why}`; this.log("CFG", "ERR", `SET_CONFIG rejected: ${why}`); }
        else { this.respond(ST_OK, cmd, seq, []); this.lastSummary = `SET_CONFIG → OK · telemetry=${this.cfg.telemetryPeriodMs} ms · wdg=${this.cfg.wdgWindowMs} ms`; this.log("CFG", "INF", `config committed: telemetry=${this.cfg.telemetryPeriodMs} ms · wdg=${this.cfg.wdgWindowMs} ms`); }
        break;
      }
      case CMD.RESET: {
        this.respond(ST_OK, cmd, seq, []);
        this.lastSummary = "RESET → OK · rebooting…";
        this.log("CMD", "INF", "RESET accepted — rebooting");
        window.setTimeout(() => this.softReset(), 400);
        break;
      }
      case CMD.GET_VERSION: {
        this.respond(ST_OK, cmd, seq, [...Array.from(this.version.fw).map((c) => c.charCodeAt(0)), 0, 1]);
        this.lastSummary = `GET_VERSION → OK · fw=${this.version.fw} · build=${this.version.hash} · ${this.version.target}`;
        this.log("TX", "TX", `GET_VERSION → OK · v${this.version.fw}`);
        break;
      }
      default:
        this.respond(ST_BADCMD, cmd, seq, []);
        this.lastSummary = `cmd 0x${hb(cmd)} → ERR_BAD_CMD`;
        this.log("NET", "WRN", `unknown command 0x${hb(cmd)} — rejected`);
    }
  }

  /* ---------------- faults (scripted, deterministic arcs) ---------------- */
  injectFault(key: FaultKey) {
    if (this.activeFault && key !== "invalidCmd") return;
    const stage = (line: string, delay: number, fn?: () => void) => this.faultTimers.push({ at: this.t + delay, fn: () => { if (this.faultSeq) { this.faultSeq.stage++; this.faultSeq.lines.push(line); } this.log("FLT", "WRN", line); fn?.(); } });

    switch (key) {
      case "taskHang":
        this.activeFault = key;
        this.faultSeq = { stage: 0, lines: ["FAULT DETECTED — SensorTask not beating"] };
        this.log("FLT", "ERR", "inject: SensorTask now blocks in i2c_wait() forever");
        stage("ERROR HANDLER — supervisor refuses watchdog kick", 1600);
        stage("F001 WDG_WINDOW_MISS — no kick inside window", this.wdgWindowMs + 600, () => { this.faultCode = "F001"; this.wdgMisses++; this.setState("FAULT", "ACTIVE → FAULT (F001 · WDG_WINDOW_MISS)"); this.recoveryAttempts++; });
        stage("RECOVERY — safe state: TX off, diag latched", this.wdgWindowMs + 2200, () => this.setState("RECOVERY", "FAULT → RECOVERY (attempt 1/3)"));
        stage("warm re-init — drivers re-probed, queues flushed", this.wdgWindowMs + 3600, () => this.setState("INITIALIZING", "RECOVERY → INITIALIZING"));
        stage("SYSTEM READY — SensorTask beating again", this.wdgWindowMs + 4600, () => { this.activeFault = null; this.setState("READY", "INITIALIZING → READY"); });
        break;
      case "queueFlood":
        this.faultSeq = { stage: 0, lines: ["FAULT DETECTED — burst of 24 samples into sensor_q (cap 16)"] };
        for (let i = 0; i < 24; i++) {
          if (this.sensorQ.len < this.sensorQ.cap) { this.sensorQ.len++; this.sensorQ.hwm = Math.max(this.sensorQ.hwm, this.sensorQ.len); }
          else this.sensorQ.drops++;
        }
        this.log("FLT", "WRN", "inject: queue flood — 8 frames dropped by drop-newest policy");
        stage("ERROR HANDLER — drop-newest, counter + WRN log", 500);
        stage("RECOVERY — TelemetryTask drains at 4× rate", 1100, () => { this.sensorQ.len = Math.max(0, this.sensorQ.len - 12); });
        stage("STATE — nominal, drops visible in GET_TELEMETRY", 1700, () => { this.activeFault = null; });
        break;
      case "sensorFail":
        this.activeFault = key;
        this.faultSeq = { stage: 0, lines: ["FAULT DETECTED — TMP117-sim NACK on I2C1"] };
        this.log("DRV", "WRN", "inject: TMP117-sim stops ACKing");
        stage("ERROR HANDLER — retry 1/3, backoff 50 ms", 500);
        stage("ERROR HANDLER — retry 2/3, backoff 100 ms", 1100);
        stage("ERROR HANDLER — retry 3/3, backoff 150 ms", 1700);
        stage("RECOVERY — bus recovery: 9 clocks + STOP", 2400, () => { this.i2cRetries = 0; });
        stage("STATE — sensor DEGRADED, holding last-good sample", 3100, () => { this.tempDegraded = true; this.activeFault = null; });
        break;
      case "netTimeout":
        this.faultSeq = { stage: 0, lines: ["FAULT DETECTED — PHY link dropped mid-session"] };
        this.log("NET", "ERR", "inject: PHY link down");
        stage("ERROR HANDLER — link flag raised, endpoint → ERR_STATE", 600);
        stage("RECOVERY — PHY renegotiating 100BASE-TX", 1400);
        stage("STATE — link UP, host retries succeed", 2400);
        break;
      case "invalidCmd":
        this.faultSeq = { stage: 0, lines: ["FAULT DETECTED — next inbound frame will carry a bad CRC"] };
        this.activeFault = key;
        this.log("FLT", "WRN", "inject: corrupting next frame CRC");
        stage("ERROR HANDLER — parser CRC mismatch, ERR_CRC response", 1400, () => { this.crcErr++; });
        stage("STATE — counters updated, device state untouched", 2000, () => { this.activeFault = null; });
        break;
      case "allocFail":
        this.faultSeq = { stage: 0, lines: ["FAULT DETECTED — response pbuf allocation failed"] };
        this.log("NET", "ERR", "inject: pbuf_alloc returned NULL");
        stage("ERROR HANDLER — ERR_ALLOC, frame dropped, no crash", 600, () => { this.respond(ST_ALLOC, 0, 0, []); });
        stage("RECOVERY — heap defrag on idle tick", 1300);
        stage("STATE — TX path nominal", 1900);
        break;
    }
    this.emit();
  }

  private netLink(): boolean { return (this.state === "ACTIVE" || this.state === "READY") && this.activeFault !== "netTimeout"; }

  softReset() {
    this.resets++;
    this.latched = false;
    this.recoveryAttempts = 0;
    this.state = "BOOT"; this.stateTimer = 0; this.bootDone = false;
    this.faultCode = null; this.activeFault = null; this.faultSeq = null; this.faultTimers = [];
    this.tempHist = []; this.voltHist = []; this.netHist = []; this.scope = [];
    this.sensorQ.len = 0; this.rxQ = []; this.tempDegraded = false; this.warnedStale = false;
    this.wdgSinceKick = 0;
    for (const tsk of this.tasks) { tsk.lastRun = -1e9; tsk.cpuPct = 1; }
    this.taskAcc = this.tasks.map(() => 0);
    this.log("BOOT", "INF", "— soft reset —");
    this.emit();
  }

  /* ---------------- tick ---------------- */
  private tick(dt: number) {
    this.t += dt;
    this.stateTimer += dt;

    /* fault sequencer */
    for (let i = this.faultTimers.length - 1; i >= 0; i--) {
      if (this.faultTimers[i].at <= this.t) { const f = this.faultTimers[i]; this.faultTimers.splice(i, 1); f.fn(); }
    }

    /* boot script — fixed timeline (deterministic) */
    if (!this.bootDone) {
      if (this.stateTimer > 300 && this.state === "BOOT") this.setState("SELF_TEST", "BOOT → SELF_TEST");
      else if (this.stateTimer > 900 && this.state === "SELF_TEST") { this.setState("INITIALIZING", "SELF_TEST pass → INITIALIZING"); this.log("TEST", "INF", "RAM walk OK · I2C probe OK · SPI flash OK [SIM]"); }
      else if (this.stateTimer > 1500 && this.state === "INITIALIZING") { this.setState("READY", "INITIALIZING → READY"); this.log("OS", "INF", "kernel: 5 tasks · 2 queues · 3 mutexes started"); this.bootDone = true; }
      return;
    }

    /* state machine */
    if (this.state === "READY" && this.stateTimer > 1200 && this.activeFault !== "netTimeout") {
      this.setState("ACTIVE", "READY → ACTIVE (link up + supervisor beat)");
      this.log("NET", "INF", "PHY link UP — 100BASE-TX full duplex [SIM]");
    }

    const schedulable = this.state === "READY" || this.state === "ACTIVE";
    if (schedulable) {
      const ordered = this.tasks.map((tsk, i) => ({ tsk, i })).sort((a, b) => b.tsk.prio - a.tsk.prio);
      const staleMs = Math.max(1200, this.cfg.telemetryPeriodMs * 0.6);

      for (const { tsk, i } of ordered) {
        const period = tsk.name === "SensorTask" ? Math.max(50, this.cfg.telemetryPeriodMs / 4)
          : tsk.name === "CommandTask" ? clamp(this.cfg.wdgWindowMs / 2, 400, 1500)
          : tsk.periodMs;
        this.taskAcc[i] += dt;
        if (this.taskAcc[i] >= period) {
          this.taskAcc[i] = 0;
          const hung = this.activeFault === "taskHang" && tsk.name === "SensorTask";
          tsk.running = !hung;
          if (!hung) {
            tsk.lastRun = this.t;
            tsk.hwmPct = Math.min(88, tsk.hwmPct + this.rng() * 0.35);
            this.runTask(tsk, period);
          } else tsk.cpuPct = clamp(tsk.cpuPct + 1.4, 0, 96);
        }
      }
      this.wdgSinceKick += dt;
      if (this.wdgSinceKick > this.wdgWindowMs && this.state === "ACTIVE" && this.activeFault !== "taskHang") {
        /* only reachable if supervisor itself stalls — scripted elsewhere */
        this.wdgMisses++;
        this.faultCode = "F001";
        this.setState("FAULT", `${this.state} → FAULT (F001)`);
      }
      void staleMs;
    }

    /* deterministic telemetry walks */
    const load = this.netHist.length ? this.netHist[this.netHist.length - 1] / 8 : 0;
    const target = 26 + load * 1.4 + (this.state === "ACTIVE" ? 4 : 1.5);
    this.tempC += (target - this.tempC) * 0.045 + (this.rng() - 0.5) * 0.1;
    this.voltMv = 3301 - load * 5 + (this.rng() - 0.5) * 4;
    this.cpuLoad = clamp(this.cpuLoad + ((schedulable ? 24 + load * 6 : 4) - this.cpuLoad) * 0.05 + (this.rng() - 0.5) * 0.8, 2, 92);
    this.memPct = clamp(this.memPct + (this.rng() - 0.5) * 0.25, 38, 66);
    this.pushHist(this.tempHist, this.tempC, 64);
    this.pushHist(this.voltHist, this.voltMv, 64);
    this.pushHist(this.scope, Math.sin(this.t / 320) * 0.6 + (this.rng() - 0.5) * 0.25 + this.cpuLoad / 120, 90);

    /* stats timer 1 s */
    this.statsAcc += dt;
    if (this.statsAcc >= 1000) {
      this.statsAcc = 0;
      this.ppsTx = this.accTx; this.ppsRx = this.accRx;
      this.accTx = 0; this.accRx = 0;
      this.pushHist(this.netHist, this.ppsTx + this.ppsRx, 60);
    }

    /* ambient link noise — rare, deterministic-ish */
    this.noiseAcc += dt;
    if (this.noiseAcc > 30000 && this.state === "ACTIVE" && this.rng() < 0.3) {
      this.noiseAcc = 0;
      this.crcErr++;
      this.log("NET", "WRN", "link noise: inbound CRC mismatch — discarded (host will retry)");
    }
  }

  private runTask(tsk: TaskRt, period: number) {
    switch (tsk.name) {
      case "WatchdogTask":
        if (this.wdgSinceKick > this.wdgWindowMs) { /* audit only */ }
        tsk.cpuPct = 1.5 + this.rng() * 0.8;
        break;
      case "NetTask": {
        while (this.rxQ.length) { const f = this.rxQ.shift()!; this.handleFrame(f.bytes, f.corrupt); }
        if (this.state === "ACTIVE" && !this.activeFault) {
          this.autoAcc += period;
          if (this.autoAcc >= 2600) {
            this.autoAcc = 0; this.autoN++;
            this.hostCommand(this.autoN % 4 === 0 ? CMD.GET_STATUS : CMD.GET_TELEMETRY, [], "orctl.py --watch");
          }
        }
        tsk.cpuPct = 7 + this.rng() * 3;
        break;
      }
      case "SensorTask": {
        if (this.tempDegraded && this.rng() < 0.2) { this.tempDegraded = false; this.log("SENS", "INF", "temp sensor recovered — ACK restored"); }
        if (this.sensorQ.len < this.sensorQ.cap) { this.sensorQ.len++; this.sensorQ.hwm = Math.max(this.sensorQ.hwm, this.sensorQ.len); }
        else { this.sensorQ.drops++; this.log("SENS", "WRN", `sensor_q full (${this.sensorQ.cap}) — drop-newest`); }
        tsk.cpuPct = 4 + this.rng() * 2;
        break;
      }
      case "TelemetryTask": {
        const n = Math.min(this.sensorQ.len, 6);
        this.sensorQ.len -= n;
        if (this.telemMu.owner && this.telemMu.owner !== "TelemetryTask") this.telemMu.cont++;
        this.telemMu.owner = "TelemetryTask";
        this.telemMu.maxHold = Math.max(this.telemMu.maxHold, 12 + Math.round(this.rng() * 9));
        this.telemMu.owner = null;
        tsk.cpuPct = 3 + this.rng() * 2;
        break;
      }
      case "CommandTask": {
        const stale = this.tasks.find((o) => o.name !== "WatchdogTask" && o.name !== "CommandTask" && this.beatAge(o) > 1200);
        if (stale) {
          if (!this.warnedStale) { this.warnedStale = true; this.log("WDG", "WRN", `supervisor: ${stale.name} heartbeat stale — refusing to kick`); }
          tsk.cpuPct = 2;
          break;
        }
        this.warnedStale = false;
        if (this.wdgSinceKick < this.wdgWindowMs / 3) { tsk.cpuPct = 2; break; } /* early kick refused */
        this.wdgSinceKick = 0;
        this.wdgKicks++;
        tsk.cpuPct = 2 + this.rng();
        break;
      }
    }
  }

  private pushHist(arr: number[], v: number, cap: number) { arr.push(v); if (arr.length > cap) arr.shift(); }

  /* ---------------- console commands ---------------- */
  runConsole(cmdline: string): string {
    const [cmd, ...rest] = cmdline.trim().split(/\s+/);
    switch ((cmd ?? "").toLowerCase()) {
      case "status":
        return `state=${this.state}  uptime=${Math.floor(this.t / 1000)}s  resets=${this.resets}  fault=${this.faultCode ?? "-"}  link=${this.netLink() ? "UP" : "DOWN"}`;
      case "telemetry":
        return `temp=${this.tempC.toFixed(2)}C[SIM]  vcc=${Math.round(this.voltMv)}mV[SIM]  cpu=${Math.round(this.cpuLoad)}%  mem=${Math.round(this.memPct)}%  rx=${this.rxCount}  tx=${this.txCount}  crc_err=${this.crcErr}`;
      case "tasks":
        return this.tasks.map((tsk) => `${tsk.name.padEnd(14)} prio=${tsk.prio}  ${this.taskStateOf(tsk).padEnd(9)} cpu=${tsk.cpuPct.toFixed(1)}%  beat=${this.beatAge(tsk) < 0 ? "-" : this.beatAge(tsk) + "ms"}`).join("\n");
      case "network":
        return `proto=v1/udp:4210  rx=${this.rxCount}  tx=${this.txCount}  pps=${this.ppsRx}/${this.ppsTx}  crc_err=${this.crcErr}  drops=${this.rxDrops}  link=${this.netLink() ? "UP" : "DOWN"}  [SIM]`;
      case "drivers":
        return "uart   ok  115200 8N1\nspi    ok  W25Q128 [SIM]\ni2c    " + (this.tempDegraded ? "DEGRADED  TMP117 NACK" : "ok  0x48,0x40 [SIM]") + "\nwdg    " + (this.wdgSinceKick < this.wdgWindowMs ? "armed  window [" + Math.round(this.wdgWindowMs / 3) + ".." + this.wdgWindowMs + "ms]" : "WINDOW MISS");
      case "fault":
        if (!rest[0]) return "usage: fault <taskHang|queueFlood|sensorFail|netTimeout|invalidCmd|allocFail>";
        if (rest[0] in { taskHang: 1, queueFlood: 1, sensorFail: 1, netTimeout: 1, invalidCmd: 1, allocFail: 1 }) { this.injectFault(rest[0] as FaultKey); return `injecting ${rest[0]}…`; }
        return `unknown fault '${rest[0]}'`;
      case "reset":
        this.hostCommand(CMD.RESET, [0], "console");
        return "reset requested";
      case "help":
      default:
        return "commands: status · telemetry · tasks · network · drivers · fault <name> · reset · help";
    }
  }

  private taskStateOf(tsk: TaskRt): TaskState {
    if (!this.bootDone) return "SUSPENDED";
    if (this.activeFault === "taskHang" && tsk.name === "SensorTask") return "BLOCKED";
    if (tsk.running) return "RUNNING";
    const age = this.beatAge(tsk);
    return age >= 0 && age < 400 ? "READY" : "WAITING";
  }

  /* ---------------- snapshot ---------------- */
  private takeSnapshot(): Snapshot {
    return {
      t: Math.floor(this.t),
      running: this.running,
      speed: this.speed,
      state: this.state,
      faultCode: this.faultCode,
      resets: this.resets,
      recoveryAttempts: this.recoveryAttempts,
      latched: this.latched,
      bootDone: this.bootDone,
      logs: [...this.logs],
      tasks: this.tasks.map((tsk) => ({ name: tsk.name, prio: tsk.prio, periodMs: tsk.periodMs, stackWords: tsk.stackWords, hwmPct: Math.round(tsk.hwmPct), state: this.taskStateOf(tsk), cpuPct: Math.round(tsk.cpuPct * 10) / 10, beatAge: this.beatAge(tsk) })),
      queues: [
        { name: "sensor_q", cap: this.sensorQ.cap, len: this.sensorQ.len, hwm: this.sensorQ.hwm, drops: this.sensorQ.drops, producer: "SensorTask", consumer: "TelemetryTask" },
        { name: "rx_frame_q", cap: this.rxQCap, len: this.rxQ.length, hwm: Math.min(this.rxQCap, this.rxQ.length), drops: this.rxDrops, producer: "ETH ISR", consumer: "NetTask" },
      ],
      mutexes: [
        { name: "telemetry_mu", owner: this.telemMu.owner, maxHoldUs: this.telemMu.maxHold, contentions: this.telemMu.cont },
        { name: "config_mu", owner: this.cfgMu.owner, maxHoldUs: this.cfgMu.maxHold, contentions: this.cfgMu.cont },
        { name: "log_mu", owner: this.logMu.owner, maxHoldUs: this.logMu.maxHold, contentions: this.logMu.cont },
      ],
      wdg: { sinceKickMs: Math.round(this.wdgSinceKick), minMs: Math.round(this.wdgWindowMs / 3), maxMs: this.wdgWindowMs, kicks: this.wdgKicks, misses: this.wdgMisses, healthy: this.wdgSinceKick < this.wdgWindowMs && this.state !== "FAULT" },
      temp: { cur: Math.round(this.tempC * 100) / 100, hist: [...this.tempHist], degraded: this.tempDegraded },
      volt: { cur: Math.round(this.voltMv), hist: [...this.voltHist] },
      cpuLoad: Math.round(this.cpuLoad),
      memPct: Math.round(this.memPct),
      net: {
        rx: this.rxCount, tx: this.txCount, crcErr: this.crcErr, drops: this.rxDrops,
        ppsRx: this.ppsRx, ppsTx: this.ppsTx, latencyMs: 4 + Math.round(this.rng() * 3), lossPct: this.rxCount ? Math.round((this.crcErr / Math.max(1, this.rxCount)) * 1000) / 10 : 0,
        linkUp: this.netLink(), proto: "UDP:4210", hist: [...this.netHist],
      },
      cfg: { ...this.cfg },
      version: { ...this.version },
      lastReq: this.lastReq,
      lastResp: this.lastResp,
      lastSummary: this.lastSummary,
      activeFault: this.activeFault,
      faultSeq: this.faultSeq ? { ...this.faultSeq, lines: [...this.faultSeq.lines] } : null,
      scope: [...this.scope],
    };
  }
}

export const sim = new SimEngine();

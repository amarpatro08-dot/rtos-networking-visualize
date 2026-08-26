/* ------------------------------------------------------------------ */
/*  Host-side behavioural simulator for the firmware.                  */
/*  Models RTOS semantics (tasks, queues, mutexes, windowed watchdog,  */
/*  state machine, UDP protocol) — NOT cycle-accurate, NOT hardware.   */
/* ------------------------------------------------------------------ */

export type Level = "DBG" | "INF" | "WRN" | "ERR" | "RX" | "TX";

export interface LogLine {
  id: number;
  t: number; // ms since boot
  level: Level;
  src: string;
  msg: string;
}

export type DevState =
  | "BOOT" | "SELF_TEST" | "INITIALIZING" | "READY" | "ACTIVE" | "FAULT" | "RECOVERY";

export const STATE_ORDER: DevState[] = [
  "BOOT", "SELF_TEST", "INITIALIZING", "READY", "ACTIVE", "FAULT", "RECOVERY",
];

export interface TaskSnap {
  name: string;
  prio: number;
  stackAlloc: number;
  stackHwm: number; // bytes
  state: "RUN" | "BLK" | "SUSP";
  cpuPct: number;
  hbAge: number; // ms since last successful run
}

export interface QueueSnap {
  name: string;
  cap: number;
  len: number;
  hwm: number;
  drops: number;
  policy: string;
}

export interface MutexSnap {
  name: string;
  owner: string | null;
  maxHoldMs: number;
  contentions: number;
}

export interface Snapshot {
  uptimeMs: number;
  running: boolean;
  speed: number;
  state: DevState;
  faultCode: string | null;
  resets: number;
  recoveryAttempts: number;
  latched: boolean;
  logs: LogLine[];
  tasks: TaskSnap[];
  queues: QueueSnap[];
  mutexes: MutexSnap[];
  wdg: { sinceKickMs: number; minMs: number; maxMs: number; violations: number; healthy: boolean };
  temp: { cur: number; hist: number[]; degraded: boolean };
  volt: { cur: number; hist: number[] };
  net: {
    rx: number; tx: number; crcErr: number; dropped: number;
    ppsTx: number; ppsRx: number; linkUp: boolean; port: number; hist: number[];
  };
  cfg: { telemetryPeriodMs: number; wdgWindowMs: number; ledMode: number; hostname: string };
  version: { fw: string; hash: string; target: string; proto: number };
  lastRx: string | null;
  lastTx: string | null;
  lastSummary: string | null;
  ledOn: boolean;
  autoPoll: boolean;
  faults: { sensorHang: boolean; i2cFault: boolean; crcNext: boolean };
}

/* ---------------- protocol constants (mirror middleware/protocol.h) ---- */
export const CMD = {
  GET_STATUS: 0x01,
  SET_CONFIG: 0x02,
  GET_TELEMETRY: 0x03,
  RESET: 0x04,
  GET_VERSION: 0x05,
} as const;

export const CMD_NAMES: Record<number, string> = {
  1: "GET_STATUS", 2: "SET_CONFIG", 3: "GET_TELEMETRY", 4: "RESET", 5: "GET_VERSION",
};

const ST_OK = 0x00, ST_BADCMD = 0x01, ST_BADLEN = 0x02, ST_CRC = 0x03, ST_RANGE = 0x04, ST_STATE = 0x05;
const ST_NAMES: Record<number, string> = {
  0: "OK", 1: "ERR_BAD_CMD", 2: "ERR_BAD_LEN", 3: "ERR_CRC", 4: "ERR_RANGE", 5: "ERR_STATE",
};

export function crc16Ccitt(bytes: number[]): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

export function buildFrame(cmd: number, seq: number, payload: number[]): number[] {
  const body = [0xa5, 0x01, payload.length & 0xff, (payload.length >> 8) & 0xff, cmd, seq, ...payload];
  const crc = crc16Ccitt(body);
  return [...body, crc & 0xff, (crc >> 8) & 0xff];
}

export function toHex(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" ");
}

const hexByte = (b: number) => b.toString(16).padStart(2, "0").toUpperCase();
const toHexStr = (bytes: number[]) => bytes.map(hexByte).join(" ");

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/* ---------------- engine ---------------- */

interface TaskDef {
  name: string;
  prio: number;
  stackAlloc: number;
  periodMs: number;
  work: (dt: number) => void;
}

interface BootEntry {
  at: number;
  src: string;
  level: Level;
  msg: string;
  fn?: () => void;
}

const CFG_KEY = "orns-nvs-v1";

interface TaskRt {
  def: TaskDef;
  acc: number;
  lastRun: number;
  stackHwm: number;
  cpuPct: number;
  runs: number;
}

export class Engine {
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastWall = 0;
  private logId = 0;

  /* time / control */
  private uptimeMs = 0;
  private running = false;
  speed = 1;
  autoPoll = true;

  /* state machine */
  private state: DevState = "BOOT";
  private faultCode: string | null = null;
  resets = 0;
  recoveryAttempts = 0;
  private latched = false;
  private stateTimerMs = 0;

  /* boot script */
  private bootScript: BootEntry[] = [];
  private bootIdx = 0;

  /* logs */
  private logs: LogLine[] = [];

  /* tasks */
  private tasks: TaskRt[] = [];

  /* queues */
  private sensorQ = { len: 0, cap: 16, hwm: 0, drops: 0 };
  private rxQ: { bytes: number[]; corrupt: boolean; t: number }[] = [];
  private rxQCap = 8;
  private rxDrops = 0;

  /* mutexes (modelled) */
  private telemMu = { owner: null as string | null, maxHold: 0, cont: 0 };
  private cfgMu = { owner: null as string | null, maxHold: 0, cont: 0 };
  private logMu = { owner: null as string | null, maxHold: 0, cont: 0 };

  /* watchdog */
  private wdgSinceKick = 0;
  private wdgViolations = 0;

  /* telemetry */
  private tempC = 24.6;
  private tempHist: number[] = [];
  private tempDegraded = false;
  private voltMv = 3301;
  private voltHist: number[] = [];

  /* net */
  private rxCount = 0;
  private txCount = 0;
  private crcErr = 0;
  private droppedFrames = 0;
  private ppsTx = 0;
  private ppsRx = 0;
  private ppsAccTx = 0;
  private ppsAccRx = 0;
  private netHist: number[] = [];
  private seq = 0;
  private lastRx: string | null = null;
  private lastTx: string | null = null;
  private lastSummary: string | null = null;
  private autoAcc = 0;
  private autoN = 0;

  /* config (NVS) */
  private cfg = { telemetryPeriodMs: 1000, wdgWindowMs: 3000, ledMode: 0, hostname: "orn-ctl-01" };

  /* fault injection */
  private fSensorHang = false;
  private fI2cFault = false;
  private fCrcNext = false;
  private i2cRetries = 0;
  private warnedStale = false;
  private rxHwm = 0;

  /* misc */
  private ledOn = true;
  private ledAcc = 0;
  private statsAcc = 0;
  private noiseAcc = 0;
  private snap: Snapshot;

  readonly version = { fw: "1.4.2", hash: "9f3c2ab", target: "sim-cortex-m4 (host)", proto: 1 };

  constructor() {
    this.loadNvs();
    this.buildTasks();
    this.prepareBoot();
    this.snap = this.takeSnapshot();
  }

  /* ---------------- lifecycle ---------------- */

  start() {
    if (this.timer) return;
    this.running = true;
    this.lastWall = Date.now();
    this.timer = setInterval(() => this.tickWall(), 100);
    this.emit();
  }

  setRunning(run: boolean) {
    this.running = run;
    this.emit();
  }

  setSpeed(s: number) {
    this.speed = s;
    this.emit();
  }

  setAutoPoll(v: boolean) {
    this.autoPoll = v;
    this.log("CMD", "INF", `auto-poll ${v ? "enabled (orctl.py --watch)" : "disabled"}`);
    this.emit();
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  };

  getSnapshot = (): Snapshot => this.snap;

  private emit() {
    this.snap = this.takeSnapshot();
    this.listeners.forEach((cb) => cb());
  }

  private tickWall() {
    if (!this.running) return;
    const now = Date.now();
    const dtReal = clamp(now - this.lastWall, 0, 500);
    this.lastWall = now;
    this.tick(dtReal * this.speed);
    this.emit();
  }

  /* ---------------- logging ---------------- */

  private log(src: string, level: Level, msg: string) {
    // log ring buffer is mutex-protected on target; modelled here
    if (this.logMu.owner && this.logMu.owner !== src) this.logMu.cont++;
    this.logMu.owner = src;
    this.logId++;
    this.logs.push({ id: this.logId, t: Math.floor(this.uptimeMs), level, src, msg });
    if (this.logs.length > 260) this.logs.splice(0, this.logs.length - 260);
    this.logMu.owner = null;
    this.logMu.maxHold = Math.max(this.logMu.maxHold, Math.round(rnd(2, 9)));
  }

  clearLogs() {
    this.logs = [];
    this.emit();
  }

  /* ---------------- boot ---------------- */

  private prepareBoot() {
    this.uptimeMs = 0;
    this.state = "BOOT";
    this.faultCode = null;
    this.stateTimerMs = 0;
    this.bootIdx = 0;
    this.tempHist = [];
    this.voltHist = [];
    this.netHist = [];
    this.wdgSinceKick = 0;
    this.rxQ = [];
    this.sensorQ.len = 0;
    this.tempDegraded = false;
    this.fSensorHang = false;
    this.fI2cFault = false;
    this.i2cRetries = 0;
    this.warnedStale = false;
    this.ppsTx = 0; this.ppsRx = 0;
    for (const t of this.tasks) { t.acc = 0; t.lastRun = 0; }

    const wdgMin = Math.round(this.cfg.wdgWindowMs / 3);
    this.bootScript = [
      { at: 20, src: "BOOT", level: "INF", msg: "POR detected — RCC: HSE 8 MHz → PLL 168 MHz" },
      { at: 90, src: "BOOT", level: "INF", msg: "MPU configured — stack-overflow guard regions on" },
      { at: 160, src: "BOOT", level: "DBG", msg: ".data init 4.2 KB · .bss zeroed 11.6 KB · heap 64 KB" },
      { at: 240, src: "SM", level: "INF", msg: "BOOT → SELF_TEST", fn: () => this.setState("SELF_TEST") },
      { at: 380, src: "TEST", level: "INF", msg: "RAM walk: 192 KB OK (CRC32 0x9A41C27E)" },
      { at: 520, src: "DRV", level: "INF", msg: "I2C1 probe: TMP117-sim @0x48 ACK · INA219-sim @0x40 ACK" },
      { at: 640, src: "DRV", level: "INF", msg: "SPI1 flash: W25Q128 JEDEC ID EF 40 18 [SIM]" },
      { at: 760, src: "SM", level: "INF", msg: "SELF_TEST → INITIALIZING", fn: () => this.setState("INITIALIZING") },
      { at: 900, src: "OS", level: "INF", msg: "kernel: 5 tasks · 2 queues · 3 mutexes · 3 sw timers" },
      { at: 1050, src: "NET", level: "INF", msg: "udp endpoint bound — 0.0.0.0:4210 (loopback, lwIP-sim)" },
      {
        at: 1200, src: "CFG", level: "INF",
        msg: `NVS: CRC ok — telemetry=${this.cfg.telemetryPeriodMs} ms · wdg_window=${this.cfg.wdgWindowMs} ms · host=${this.cfg.hostname}`,
      },
      { at: 1350, src: "WDG", level: "INF", msg: `window armed: kick ∈ [${wdgMin} ms .. ${this.cfg.wdgWindowMs} ms]` },
      { at: 1500, src: "SM", level: "INF", msg: "INITIALIZING → READY", fn: () => this.setState("READY") },
      { at: 1900, src: "NET", level: "INF", msg: "PHY link UP — 100BASE-TX full duplex [SIM]" },
      {
        at: 2300, src: "SM", level: "INF", msg: "READY → ACTIVE (link up + first supervisor beat)",
        fn: () => this.setState("ACTIVE"),
      },
    ];
  }

  private setState(s: DevState) {
    if (this.state !== s) {
      this.state = s;
      this.stateTimerMs = 0;
    }
  }

  hardReset(wipeNvs: boolean) {
    this.resets++;
    if (wipeNvs) {
      try { localStorage.removeItem(CFG_KEY); } catch { /* n/a */ }
      this.cfg = { telemetryPeriodMs: 1000, wdgWindowMs: 3000, ledMode: 0, hostname: "orn-ctl-01" };
      this.log("CFG", "WRN", "NVS wipe requested — defaults restored");
    }
    this.latched = false;
    this.recoveryAttempts = 0;
    this.log("BOOT", "INF", `— system reset (cause: ${wipeNvs ? "cold/nvs-wipe" : "user soft-reset"}) —`);
    this.prepareBoot();
    this.emit();
  }

  /* ---------------- tasks ---------------- */

  private buildTasks() {
    this.tasks = [];
    const def = (d: TaskDef) => {
      this.tasks.push({ def: d, acc: 0, lastRun: -1e9, stackHwm: d.stackAlloc * rnd(0.3, 0.45), cpuPct: 0, runs: 0 });
    };

    def({
      name: "WatchdogTask", prio: 31, stackAlloc: 512, periodMs: 200,
      work: () => {
        // audit only: the window timer accumulates in the tick handler
        if (this.wdgSinceKick > this.cfg.wdgWindowMs) this.onWindowMiss();
      },
    });

    def({
      name: "NetTask", prio: 24, stackAlloc: 2048, periodMs: 100,
      work: () => {
        // drain rx frame queue (ISR/net-drv → task)
        while (this.rxQ.length) {
          const f = this.rxQ.shift()!;
          this.handleFrame(f.bytes, f.corrupt);
        }
        if (this.autoPoll && this.state === "ACTIVE") {
          this.autoAcc += 100;
          if (this.autoAcc >= 2600) {
            this.autoAcc = 0;
            this.autoN++;
            const cmd = this.autoN % 4 === 0 ? CMD.GET_STATUS : CMD.GET_TELEMETRY;
            this.injectHostCommand(cmd, [], "orctl.py");
          }
        }
      },
    });

    def({
      name: "SensorTask", prio: 20, stackAlloc: 1024, periodMs: this.cfg.telemetryPeriodMs / 4,
      work: (dt) => {
        if (this.fSensorHang) return; // simulates task blocked forever in i2c_wait()
        // thermal model — clearly simulated
        const load = this.netHist.length ? this.netHist[this.netHist.length - 1] / 6 : 0;
        const target = 25 + load * 1.1 + (this.state === "ACTIVE" ? 3.4 : 1.2);
        this.tempC += (target - this.tempC) * 0.06 + rnd(-0.08, 0.08);
        this.voltMv = 3301 - load * 6 + rnd(-4, 4);

        if (this.fI2cFault) {
          this.i2cRetries++;
          if (this.i2cRetries <= 3) {
            this.log("DRV", "WRN", `I2C1 TMP117 read NACK — retry ${this.i2cRetries}/3, backoff ${50 * this.i2cRetries} ms`);
          } else {
            this.tempDegraded = true;
            this.log("DRV", "ERR", "I2C1 bus stuck (SCL held low) — bus-recovery: 9 clocks + STOP");
            this.log("SENS", "WRN", "temp sensor DEGRADED — holding last good sample, flag set in telemetry");
            this.fI2cFault = false;
            this.i2cRetries = 0;
          }
        }
        // push sample to sensor queue; drop-newest when full (bounded, non-blocking)
        if (this.sensorQ.len < this.sensorQ.cap) {
          this.sensorQ.len++;
          this.sensorQ.hwm = Math.max(this.sensorQ.hwm, this.sensorQ.len);
        } else {
          this.sensorQ.drops++;
          if (this.sensorQ.drops % 8 === 1) this.log("SENS", "WRN", `sensor_q full (${this.sensorQ.cap}) — drop-newest, total drops=${this.sensorQ.drops}`);
        }
        void dt;
      },
    });

    def({
      name: "TelemetryTask", prio: 19, stackAlloc: 1536, periodMs: 250,
      work: () => {
        // drain under no lock (SPSC) then publish under telem_mutex
        const n = Math.min(this.sensorQ.len, 8);
        this.sensorQ.len -= n;
        if (this.telemMu.owner && this.telemMu.owner !== "TelemetryTask") this.telemMu.cont++;
        this.telemMu.owner = "TelemetryTask";
        const hold = rnd(4, 14);
        this.telemMu.maxHold = Math.max(this.telemMu.maxHold, Math.round(hold));
        this.pushHist(this.tempHist, this.tempDegraded ? this.tempHist[this.tempHist.length - 1] ?? this.tempC : this.tempC, 64);
        this.pushHist(this.voltHist, this.voltMv, 64);
        this.telemMu.owner = null;
      },
    });

    def({
      name: "CommandTask", prio: 16, stackAlloc: 1024, periodMs: 1500,
      work: () => {
        // supervisor: only feed the windowed WDG if every task's heartbeat is fresh
        // (threshold scales with the configured sampling period — 2× the sensor cadence)
        const staleLimit = Math.max(1200, (this.cfg.telemetryPeriodMs / 4) * 2);
        const stale = this.tasks.find((t) =>
          t.def.name !== "WatchdogTask" && t.def.name !== "CommandTask" &&
          this.uptimeMs - t.lastRun > staleLimit && t.lastRun >= 0
        );
        if (stale) {
          if (!this.warnedStale) {
            this.warnedStale = true;
            this.log("WDG", "WRN", `supervisor: ${stale.def.name} heartbeat stale (${Math.round(this.uptimeMs - stale.lastRun)} ms) — refusing to kick`);
          }
          return;
        }
        this.warnedStale = false;
        if (this.wdgSinceKick < this.cfg.wdgWindowMs / 3) {
          this.log("WDG", "WRN", "early kick rejected — window not open yet");
          return;
        }
        this.wdgSinceKick = 0; // windowed kick accepted
      },
    });
  }

  private pushHist(arr: number[], v: number, cap: number) {
    arr.push(v);
    if (arr.length > cap) arr.shift();
  }

  private onWindowMiss() {
    if (this.state === "FAULT" || this.state === "RECOVERY") return;
    this.wdgViolations++;
    this.faultCode = "F001";
    this.log("WDG", "ERR", `windowed WDG miss — no kick for ${Math.round(this.wdgSinceKick)} ms > ${this.cfg.wdgWindowMs} ms`);
    this.log("SM", "ERR", `${this.state} → FAULT (code F001 · WDG_WINDOW_MISS)`);
    this.setState("FAULT");
    this.recoveryAttempts++;
  }

  /* ---------------- fault injection ---------------- */

  injectSensorHang() {
    if (this.fSensorHang) return;
    this.fSensorHang = true;
    this.log("INJ", "WRN", "fault injected: SensorTask now blocks in i2c_wait() forever (SCL stretch, no timeout on old driver)");
    this.emit();
  }

  injectI2cFault() {
    if (this.fI2cFault) return;
    this.fI2cFault = true;
    this.log("INJ", "WRN", "fault injected: TMP117-sim stops ACKing — watch driver retries + bus recovery");
    this.emit();
  }

  injectCrc() {
    this.fCrcNext = true;
    this.log("INJ", "WRN", "fault armed: next inbound frame will arrive with a corrupted CRC");
    this.emit();
  }

  injectQueueFlood() {
    let dropped = 0;
    for (let i = 0; i < 24; i++) {
      if (this.sensorQ.len < this.sensorQ.cap) { this.sensorQ.len++; this.sensorQ.hwm = Math.max(this.sensorQ.hwm, this.sensorQ.len); }
      else dropped++;
    }
    this.sensorQ.drops += dropped;
    this.log("INJ", "WRN", `fault injected: burst of 24 samples into sensor_q — ${dropped} dropped by drop-newest policy`);
    this.emit();
  }

  /* ---------------- protocol ---------------- */

  injectHostCommand(cmd: number, payload: number[], who = "host-tool") {
    const corrupt = this.fCrcNext;
    this.fCrcNext = false;
    this.seq = (this.seq + 1) & 0xff;
    const frame = buildFrame(cmd, this.seq, payload);
    if (this.rxQ.length >= this.rxQCap) {
      this.rxDrops++;
      this.droppedFrames++;
      this.log("NET", "WRN", `rx_q full (${this.rxQCap}) — newest frame dropped (UDP semantics: loss is legal)`);
      return;
    }
    this.rxQ.push({ bytes: frame, corrupt, t: this.uptimeMs });
    this.rxHwm = Math.max(this.rxHwm, this.rxQ.length);
    this.rxCount++;
    this.ppsAccRx++;
    this.lastRx = toHexStr(frame);
    this.log("RX", "RX", `${who} → ${CMD_NAMES[cmd] ?? "0x" + hexByte(cmd)} · seq ${this.seq} · ${frame.length} B · ${toHexStr(frame)}`);
  }

  sendRawHex(hex: string): boolean {
    const bytes = hex.trim().split(/[\s,]+/).map((s) => parseInt(s, 16));
    if (bytes.some((b) => Number.isNaN(b) || b < 0 || b > 255)) {
      this.log("CMD", "ERR", "raw inject: not valid hex bytes");
      this.emit();
      return false;
    }
    this.rxCount++;
    this.ppsAccRx++;
    this.lastRx = toHexStr(bytes);
    this.log("RX", "RX", `raw → ${bytes.length} B · ${toHexStr(bytes)}`);
    this.rxQ.push({ bytes, corrupt: false, t: this.uptimeMs });
    this.emit();
    return true;
  }

  private respond(status: number, cmd: number, seq: number, payload: number[]) {
    const frame = buildFrame(cmd, seq, [status, ...payload]);
    this.txCount++;
    this.ppsAccTx++;
    this.lastTx = toHexStr(frame);
  }

  private handleFrame(bytes: number[], corrupt: boolean) {
    // parser state machine: WAIT_SOF → VER → LEN_L → LEN_H → CMD → SEQ → PAYLOAD → CRC
    const fail = (st: number, why: string) => {
      if (st === ST_CRC) {
        this.crcErr++;
        this.log("NET", "ERR", `parser: CRC mismatch — ${why}; frame discarded, counters updated`);
      } else {
        this.log("NET", "WRN", `parser: resync — ${why}`);
      }
      this.respond(st, 0x00, 0, []);
    };

    if (corrupt) { fail(ST_CRC, "link noise flipped payload bit"); return; }
    if (bytes.length < 9) { fail(ST_BADLEN, `truncated frame (${bytes.length} B < 9 B header+trailer)`); return; }
    if (bytes[0] !== 0xa5) { fail(ST_BADCMD, `bad SOF 0x${hexByte(bytes[0])}`); return; }
    const len = bytes[2] | (bytes[3] << 8);
    if (bytes.length !== 6 + len + 2) { fail(ST_BADLEN, `LEN=${len} but frame is ${bytes.length} B`); return; }
    const crcGot = bytes[bytes.length - 2] | (bytes[bytes.length - 1] << 8);
    const crcCalc = crc16Ccitt(bytes.slice(0, bytes.length - 2));
    if (crcGot !== crcCalc) { fail(ST_CRC, `calc 0x${crcCalc.toString(16).toUpperCase()} ≠ recv 0x${crcGot.toString(16).toUpperCase()}`); return; }

    const cmd = bytes[4];
    const seq = bytes[5];
    const payload = bytes.slice(6, 6 + len);
    this.dispatch(cmd, seq, payload);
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
        const p = [
          STATE_ORDER.indexOf(this.state), this.resets & 0xff, this.netLink() ? 1 : 0,
          this.crcErr & 0xff, (this.crcErr >> 8) & 0xff,
          this.uptimeSec() & 0xff, (this.uptimeSec() >> 8) & 0xff,
        ];
        this.respond(ST_OK, cmd, seq, p);
        this.lastSummary = `GET_STATUS → state=${this.state} resets=${this.resets} link=UP uptime=${this.uptimeSec()}s crc_err=${this.crcErr}`;
        this.log("TX", "TX", `GET_STATUS → OK · state=${this.state} · resets=${this.resets} · uptime=${this.uptimeSec()} s`);
        break;
      }
      case CMD.GET_TELEMETRY: {
        const t = Math.round(this.tempC * 100);
        const p = [
          t & 0xff, (t >> 8) & 0xff, this.voltMv & 0xff, (this.voltMv >> 8) & 0xff,
          this.ppsTx & 0xff, this.ppsRx & 0xff, this.sensorQ.drops & 0xff, this.tempDegraded ? 1 : 0,
        ];
        this.respond(ST_OK, cmd, seq, p);
        this.lastSummary = `GET_TELEMETRY → temp=${this.tempC.toFixed(2)} °C [SIM] vcc=${this.voltMv} mV [SIM] drops=${this.sensorQ.drops}${this.tempDegraded ? " · TEMP DEGRADED" : ""}`;
        this.log("TX", "TX", `GET_TELEMETRY → OK · ${this.tempC.toFixed(2)} °C · ${this.voltMv} mV · qdrops=${this.sensorQ.drops}`);
        break;
      }
      case CMD.SET_CONFIG: {
        const res = this.applyTlv(payload);
        if (res.err) {
          this.respond(res.err, cmd, seq, []);
          this.lastSummary = `SET_CONFIG → ${ST_NAMES[res.err]} — ${res.why}`;
          this.log("CFG", "ERR", `SET_CONFIG rejected: ${res.why}`);
        } else {
          this.saveNvs();
          this.respond(ST_OK, cmd, seq, []);
          this.lastSummary = `SET_CONFIG → OK · telemetry=${this.cfg.telemetryPeriodMs} ms · wdg=${this.cfg.wdgWindowMs} ms · host=${this.cfg.hostname}`;
          this.log("CFG", "INF", `config committed to NVS: telemetry=${this.cfg.telemetryPeriodMs} ms · wdg_window=${this.cfg.wdgWindowMs} ms · host=${this.cfg.hostname}`);
        }
        break;
      }
      case CMD.RESET: {
        const cold = payload[0] === 1;
        this.respond(ST_OK, cmd, seq, []);
        this.lastSummary = `RESET(${cold ? "cold" : "soft"}) → OK · rebooting…`;
        this.log("CMD", "INF", `RESET accepted (${cold ? "cold — NVS wipe" : "soft — keep config"})`);
        window.setTimeout(() => this.hardReset(cold), 350);
        break;
      }
      case CMD.GET_VERSION: {
        const fwBytes = Array.from(this.version.fw).map((c) => c.charCodeAt(0));
        const hashBytes = Array.from(this.version.hash).map((c) => c.charCodeAt(0));
        this.respond(ST_OK, cmd, seq, [...fwBytes, 0, ...hashBytes, 0, this.version.proto]);
        this.lastSummary = `GET_VERSION → fw=${this.version.fw} · build=${this.version.hash} · target=${this.version.target} · proto=v${this.version.proto}`;
        this.log("TX", "TX", `GET_VERSION → OK · v${this.version.fw} (${this.version.hash}) · ${this.version.target}`);
        break;
      }
      default:
        this.respond(ST_BADCMD, cmd, seq, []);
        this.lastSummary = `cmd 0x${hexByte(cmd)} → ERR_BAD_CMD`;
        this.log("NET", "WRN", `unknown command 0x${hexByte(cmd)} — rejected`);
    }
  }

  private applyTlv(payload: number[]): { err: number | null; why?: string } {
    if (this.cfgMu.owner) this.cfgMu.cont++;
    this.cfgMu.owner = "NetTask";
    try {
      let i = 0;
      if (payload.length === 0) return { err: ST_BADLEN, why: "empty TLV body" };
      while (i < payload.length) {
        if (i + 2 > payload.length) return { err: ST_BADLEN, why: "truncated TLV header" };
        const tag = payload[i], len = payload[i + 1];
        if (i + 2 + len > payload.length) return { err: ST_BADLEN, why: `TLV tag 0x${hexByte(tag)} overruns frame` };
        const val = payload.slice(i + 2, i + 2 + len);
        switch (tag) {
          case 0x01: {
            const v = val[0] | (val[1] << 8);
            if (len !== 2 || v < 50 || v > 5000) return { err: ST_RANGE, why: `telemetry_period ${v} ms outside [50..5000]` };
            this.cfg.telemetryPeriodMs = v;
            break;
          }
          case 0x02: {
            const v = val[0] | (val[1] << 8);
            if (len !== 2 || v < 1000 || v > 10000) return { err: ST_RANGE, why: `wdg_window ${v} ms outside [1000..10000]` };
            this.cfg.wdgWindowMs = v;
            break;
          }
          case 0x03:
            if (len !== 1 || val[0] > 2) return { err: ST_RANGE, why: `led_mode ${val[0]} outside [0..2]` };
            this.cfg.ledMode = val[0];
            break;
          case 0x04: {
            const s = String.fromCharCode(...val);
            if (len === 0 || len > 24 || !/^[a-z0-9-]+$/i.test(s)) return { err: ST_RANGE, why: "hostname must be 1..24 chars [a-z0-9-]" };
            this.cfg.hostname = s;
            break;
          }
          default:
            return { err: ST_RANGE, why: `unknown TLV tag 0x${hexByte(tag)}` };
        }
        i += 2 + len;
      }
      return { err: null };
    } finally {
      this.cfgMu.owner = null;
      this.cfgMu.maxHold = Math.max(this.cfgMu.maxHold, Math.round(rnd(6, 18)));
    }
  }

  /* UI-facing config setter (same validation path as SET_CONFIG TLV) */
  setConfigLocal(patch: Partial<Engine["cfg"]>) {
    const payload: number[] = [];
    if (patch.telemetryPeriodMs !== undefined) payload.push(0x01, 2, patch.telemetryPeriodMs & 0xff, (patch.telemetryPeriodMs >> 8) & 0xff);
    if (patch.wdgWindowMs !== undefined) payload.push(0x02, 2, patch.wdgWindowMs & 0xff, (patch.wdgWindowMs >> 8) & 0xff);
    if (patch.ledMode !== undefined) payload.push(0x03, 1, patch.ledMode & 0xff);
    if (patch.hostname !== undefined) payload.push(0x04, patch.hostname.length, ...Array.from(patch.hostname).map((c) => c.charCodeAt(0)));
    this.seq = (this.seq + 1) & 0xff;
    const frame = buildFrame(CMD.SET_CONFIG, this.seq, payload);
    this.lastRx = toHexStr(frame);
    this.rxCount++;
    this.log("RX", "RX", `ui → SET_CONFIG · seq ${this.seq} · ${frame.length} B · ${toHexStr(frame)}`);
    const res = this.applyTlv(payload);
    if (res.err) {
      this.log("CFG", "ERR", `SET_CONFIG rejected: ${res.why}`);
      this.lastSummary = `SET_CONFIG → ${ST_NAMES[res.err]} — ${res.why}`;
      this.respond(res.err, CMD.SET_CONFIG, this.seq, []);
    } else {
      this.saveNvs();
      this.lastSummary = `SET_CONFIG → OK · telemetry=${this.cfg.telemetryPeriodMs} ms · wdg=${this.cfg.wdgWindowMs} ms`;
      this.log("CFG", "INF", `config committed to NVS: telemetry=${this.cfg.telemetryPeriodMs} ms · wdg=${this.cfg.wdgWindowMs} ms`);
      this.respond(ST_OK, CMD.SET_CONFIG, this.seq, []);
    }
    this.emit();
  }

  /* ---------------- NVS ---------------- */

  private saveNvs() {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(this.cfg)); } catch { /* private mode */ }
  }

  private loadNvs() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (raw) this.cfg = { ...this.cfg, ...JSON.parse(raw) };
    } catch { /* corrupt → defaults, logged at boot on target */ }
  }

  /* ---------------- tick ---------------- */

  private uptimeSec() { return Math.floor(this.uptimeMs / 1000); }
  private netLink() { return this.state === "ACTIVE" || this.state === "READY"; }

  private tick(dt: number) {
    this.uptimeMs += dt;
    this.stateTimerMs += dt;

    /* boot script replay */
    if (this.bootIdx < this.bootScript.length) {
      while (this.bootIdx < this.bootScript.length && this.bootScript[this.bootIdx].at <= this.uptimeMs) {
        const e = this.bootScript[this.bootIdx++];
        this.log(e.src, e.level, e.msg);
        e.fn?.();
      }
      return; // tasks not started until kernel up
    }

    /* fault / recovery sequencing (driven by recovery_timer on target) */
    if (this.state === "FAULT") {
      if (this.recoveryAttempts >= 3 && !this.latched) {
        this.latched = true;
        this.log("SM", "ERR", "recovery budget exhausted (3 attempts) — FAULT latched, hard reset required");
      }
      if (!this.latched && this.stateTimerMs > 1600) {
        this.log("SM", "INF", `FAULT → RECOVERY (attempt ${this.recoveryAttempts}/3)`);
        this.log("REC", "INF", "safe state: net TX disabled · LED fault pattern · latching diagnostics");
        this.setState("RECOVERY");
      }
    } else if (this.state === "RECOVERY") {
      if (this.stateTimerMs > 1400) {
        this.log("REC", "INF", "re-init: drivers re-probed · queues flushed · WDG re-armed");
        this.fSensorHang = false;
        this.tempDegraded = false;
        this.wdgSinceKick = 0;
        this.warnedStale = false;
        this.setState("INITIALIZING");
        this.log("SM", "INF", "RECOVERY → INITIALIZING (warm path)");
      }
    } else if (this.state === "INITIALIZING" && this.stateTimerMs > 900) {
      this.setState("READY");
      this.log("SM", "INF", "INITIALIZING → READY");
    } else if (this.state === "READY" && this.stateTimerMs > 1200) {
      this.setState("ACTIVE");
      this.log("SM", "INF", "READY → ACTIVE (supervisor beat present)");
    }

    /* scheduler: fixed priorities, each task runs when its period elapsed */
    const schedulable = this.state === "READY" || this.state === "ACTIVE";
    if (schedulable) {
      const ordered = [...this.tasks].sort((a, b) => b.def.prio - a.def.prio);
      for (const t of ordered) {
        const period =
          t.def.name === "SensorTask" ? Math.max(50, this.cfg.telemetryPeriodMs / 4)
          : t.def.name === "CommandTask" ? clamp(this.cfg.wdgWindowMs / 2, 400, 1500) // supervisor cadence tracks the window
          : t.def.periodMs;
        t.acc += dt;
        if (t.acc >= period) {
          t.acc = 0;
          const busy = this.fSensorHang && t.def.name === "SensorTask";
          if (!busy) {
            t.def.work(dt);
            t.lastRun = this.uptimeMs;
            t.runs++;
            t.stackHwm = Math.min(t.def.stackAlloc * 0.93, t.stackHwm + rnd(0, t.def.stackAlloc * 0.004));
            const target = t.def.name === "NetTask" ? 9 : t.def.name === "WatchdogTask" ? 2 : t.def.name === "SensorTask" ? 5 : 4;
            t.cpuPct = clamp(t.cpuPct + (target + rnd(-1.5, 1.5) - t.cpuPct) * 0.2, 0.4, 30);
          } else {
            t.cpuPct = clamp(t.cpuPct + 2, 0, 99); // spinning in a busy-wait
          }
        }
      }
      this.wdgSinceKick += dt;
    }

    /* LED soft-timer (runs in timer daemon context on target) */
    this.ledAcc += dt;
    if (this.ledAcc >= 500) {
      this.ledAcc = 0;
      this.ledOn = this.cfg.ledMode === 1 ? true : this.cfg.ledMode === 2 ? false : !this.ledOn;
    }

    /* stats timer — 1 s */
    this.statsAcc += dt;
    if (this.statsAcc >= 1000) {
      this.statsAcc = 0;
      this.ppsTx = this.ppsAccTx; this.ppsRx = this.ppsAccRx;
      this.ppsAccTx = 0; this.ppsAccRx = 0;
      this.pushHist(this.netHist, this.ppsTx + this.ppsRx, 60);
    }

    /* ambient link noise — occasional CRC error, recovered by parser */
    this.noiseAcc += dt;
    if (this.noiseAcc > 30000 && this.state === "ACTIVE" && Math.random() < 0.25) {
      this.noiseAcc = 0;
      this.crcErr++;
      this.log("NET", "WRN", "link noise: inbound frame CRC mismatch — discarded, awaiting retransmit (UDP: host tool retries)");
    }
  }

  /* ---------------- snapshot ---------------- */

  private takeSnapshot(): Snapshot {
    const wdgMin = Math.round(this.cfg.wdgWindowMs / 3);
    return {
      uptimeMs: Math.floor(this.uptimeMs),
      running: this.running,
      speed: this.speed,
      state: this.state,
      faultCode: this.faultCode,
      resets: this.resets,
      recoveryAttempts: this.recoveryAttempts,
      latched: this.latched,
      logs: [...this.logs],
      tasks: this.tasks.map((t) => ({
        name: t.def.name,
        prio: t.def.prio,
        stackAlloc: t.def.stackAlloc,
        stackHwm: Math.round(t.stackHwm),
        state: this.fSensorHang && t.def.name === "SensorTask" ? "BLK" : this.state === "ACTIVE" || this.state === "READY" ? "RUN" : "SUSP",
        cpuPct: Math.round(t.cpuPct * 10) / 10,
        hbAge: t.lastRun < 0 ? -1 : Math.max(0, Math.round(this.uptimeMs - t.lastRun)),
      })),
      queues: [
        { name: "sensor_q", cap: this.sensorQ.cap, len: this.sensorQ.len, hwm: this.sensorQ.hwm, drops: this.sensorQ.drops, policy: "drop-newest" },
        { name: "rx_frame_q", cap: this.rxQCap, len: this.rxQ.length, hwm: this.rxHwm, drops: this.rxDrops, policy: "drop-newest" },
      ],
      mutexes: [
        { name: "telemetry_mu", owner: this.telemMu.owner, maxHoldMs: this.telemMu.maxHold, contentions: this.telemMu.cont },
        { name: "config_mu", owner: this.cfgMu.owner, maxHoldMs: this.cfgMu.maxHold, contentions: this.cfgMu.cont },
        { name: "log_mu", owner: this.logMu.owner, maxHoldMs: this.logMu.maxHold, contentions: this.logMu.cont },
      ],
      wdg: {
        sinceKickMs: Math.round(this.wdgSinceKick),
        minMs: wdgMin,
        maxMs: this.cfg.wdgWindowMs,
        violations: this.wdgViolations,
        healthy: this.wdgSinceKick < this.cfg.wdgWindowMs && this.state !== "FAULT",
      },
      temp: { cur: Math.round(this.tempC * 100) / 100, hist: [...this.tempHist], degraded: this.tempDegraded },
      volt: { cur: Math.round(this.voltMv), hist: [...this.voltHist] },
      net: {
        rx: this.rxCount, tx: this.txCount, crcErr: this.crcErr, dropped: this.droppedFrames,
        ppsTx: this.ppsTx, ppsRx: this.ppsRx, linkUp: this.netLink(), port: 4210, hist: [...this.netHist],
      },
      cfg: { ...this.cfg },
      version: { ...this.version },
      lastRx: this.lastRx,
      lastTx: this.lastTx,
      lastSummary: this.lastSummary,
      ledOn: this.ledOn,
      autoPoll: this.autoPoll,
      faults: { sensorHang: this.fSensorHang, i2cFault: this.fI2cFault, crcNext: this.fCrcNext },
    };
  }
}

export const engine = new Engine();

/* Engineering content: architecture layers, interview questions,
   hostile review, fault catalog, boot copy. */

export interface LayerDef {
  id: string;
  name: string;
  zone: number | null;      // highlighted zone in 3D
  components: string;
  source: string;
  rule: string;
}

export const LAYERS: LayerDef[] = [
  {
    id: "app", name: "Application Layer", zone: 4,
    components: "task bodies · state machine · fault budget · supervisor policy",
    source: "application/*.c",
    rule: "Knows what the system should do. Never touches a register, never allocates in a loop.",
  },
  {
    id: "svc", name: "Services / Middleware", zone: 2,
    components: "net_service · protocol parser · NVS config · telemetry publish",
    source: "network/*.c · middleware/*.c",
    rule: "Owns the wire contract and the config contract. The only layer allowed to interpret bytes.",
  },
  {
    id: "rtos", name: "RTOS Abstraction", zone: 1,
    components: "OSAL (tasks · queues · mutexes · timers) · os_port_freertos · os_port_sim",
    source: "rtos/*.c",
    rule: "One seam between policy and kernel. Task bodies compile once against this header, everywhere.",
  },
  {
    id: "drv", name: "Driver Layer", zone: 0,
    components: "uart_drv · spi_drv · i2c_drv · wdg_drv · net drv",
    source: "drivers/*.c",
    rule: "Ops-table boundaries; mocks implement the same table. No driver blocks without a timeout.",
  },
  {
    id: "hal", name: "Hardware Abstraction", zone: 0,
    components: "register access · DMA setup · NVIC · clock tree · timer_hal",
    source: "hal/stm32f4/*.c",
    rule: "The ONLY layer that dereferences a peripheral base address. Grep-able, reviewable, swappable.",
  },
  {
    id: "hw", name: "ARM Hardware", zone: null,
    components: "Cortex-M4F · NVIC · SysTick · ETH MAC · USART · SPI · I2C · IWDG",
    source: "silicon · stm32f4 (target) · sim-cortex-m4 (host)",
    rule: "The contract beneath everything: the memory map and the interrupt model the build is compiled against.",
  },
];

/* ---------------- interview mode ---------------- */
export interface InterviewQ {
  q: string;
  decision: string;
  tradeoff: string;
  failure: string;
  test: string;
}

export const INTERVIEW_QS: InterviewQ[] = [
  {
    q: "Why a queue between the ISR and NetworkTask?",
    decision: "The ISR's job is to transfer ownership of a frame in <2 µs; interpretation belongs to a task that can be preempted. The queue is the hand-off point.",
    tradeoff: "A zero-copy ring with task polling would shave one copy but pins a task to the ISR's timing; the queue keeps the ISR trivially auditable.",
    failure: "A full queue drops the newest frame and increments a counter — observable over GET_TELEMETRY, so the host can distinguish bursts from sustained overload.",
    test: "eth_hal tests inject bursts larger than the queue and assert drops, high-water mark and ISR exit-time bounds.",
  },
  {
    q: "Why a mutex instead of a lock-free ring for telemetry?",
    decision: "The critical section is a 40-byte copy-out; priority inheritance bounds inversion to that window, and instrumentation (owner, max-hold, contentions) makes the bound measurable.",
    tradeoff: "A double-buffered lock-free design removes the mutex but scatters the coherence invariant; at this data rate the mutex is cheaper than the bug class it prevents.",
    failure: "The failure this prevents is a torn read — a frame mixing old averages with new counters. Valid bytes, wrong truth, invisible to either task's own tests.",
    test: "Tests pin the reader at higher priority mid-publish and assert frame coherence over 10 000 iterations; max-hold is alarmed at 20 µs.",
  },
  {
    q: "Why an RTOS at all, instead of a super-loop?",
    decision: "Five concurrent concerns with different deadlines — frame draining at line rate, sampling at period/4, a windowed kick that must never miss. Preemptive priorities make the worst case analyzable on paper.",
    tradeoff: "A super-loop is simpler and has no kernel bugs; it cannot bound response latency when the loop body grows — and loop bodies always grow.",
    failure: "Kernel-level failures (stack overflow, priority inversion) are mitigated by MPU guard regions, PI mutexes and per-task high-water checks.",
    test: "The identical task table runs on the host via os_port_sim; 22 kernel tests assert wake order, starvation and stack limits.",
  },
  {
    q: "Why UDP here instead of TCP?",
    decision: "Telemetry is fresh-or-worthless: a stale sample queued behind TCP retransmits is worse than a lost one. UDP + sequence byte + host retry is the honest contract.",
    tradeoff: "TCP gives ordering for free but adds connection state to a box that must run for months — a leaked socket is a slow, quiet leak.",
    failure: "Loss is expected and handled by the host tool's retry; a flooded device answers one response per request and ignores the rest.",
    test: "Endpoint tested against POSIX loopback in the sim; the three endpoint functions are exactly what lwIP implements on target.",
  },
  {
    q: "Why a windowed watchdog instead of a simple one?",
    decision: "A pet watchdog can be fed by a runaway loop. Windowing plus supervisor gating means the kick is proof-of-life for the whole task set — early kicks are refused, a hung task guarantees a miss.",
    tradeoff: "Windowing adds a class of false miss (kick slightly early) — logged as a warning, never a reset, so it's observable but not fatal.",
    failure: "If the supervisor itself hangs, nothing kicks and the hardware IWDG underneath resets the box — the floor beneath the floor.",
    test: "Window edges unit-tested; the hang path is the headline fault-injection scenario (F001 → FAULT → RECOVERY → ACTIVE).",
  },
  {
    q: "Why this driver boundary — ops tables?",
    decision: "Each bus is a const struct of function pointers: the same driver source runs on registers, on the host simulator, or against a test mock. Consumers never know which.",
    tradeoff: "A direct-call driver is marginally faster and easier to write once; the ops table costs a register to hold and buys three execution environments.",
    failure: "A missing timeout in a driver is a design review failure, not a runtime discovery — the boundary rule is: no blocking call without a deadline.",
    test: "16 driver tests run against mocks that script ACK/NACK, timeouts and bus-stuck conditions.",
  },
];

/* ---------------- hostile review ---------------- */
export interface HostileQ {
  q: string;
  considerations: string[];
}

export const HOSTILE_QS: HostileQ[] = [
  {
    q: "Why is NetworkTask higher priority than TelemetryTask?",
    considerations: [
      "Frames at 100 Mb/s arrive on a hardware deadline; a dropped frame is a host-visible error, a late telemetry publish is not.",
      "Priority is set by deadline, not importance — the rule that makes the table defensible.",
      "The resulting inversion (24 waiting on 19) is bounded by priority inheritance on telemetry_mu.",
    ],
  },
  {
    q: "What actually happens if the command queue fills?",
    considerations: [
      "Drop-newest: the frame is discarded and a counter increments — the queue never blocks the ISR.",
      "The drop counter is part of GET_TELEMETRY, so overload is observable remotely, not just in logs.",
      "Sustained drops mean the consumer is starved — that's a scheduling finding, not a queue finding.",
    ],
  },
  {
    q: "Where could a race condition occur — walk me through one.",
    considerations: [
      "NetTask (24) reading the publish struct while TelemetryTask (19) writes it: preemption mid-copy yields a coherent-bytes, wrong-truth frame.",
      "Prevented by telemetry_mu with PI; the critical section is a copy-out bounded to tens of µs.",
      "ISRs are structurally excluded: no mutexes, no malloc, no logging — only from-ISR queue sends.",
    ],
  },
  {
    q: "How is the watchdog prevented from masking software bugs?",
    considerations: [
      "It can't be kicked from the hung task's own context — the kick is supervisor-gated on every task's heartbeat.",
      "Early kicks are refused and logged, so a loop that tries to pet its way out is caught.",
      "Every miss raises F001 into the state machine and telemetry — the reset is never silent.",
    ],
  },
  {
    q: "How would this move from simulation to an ARM MCU?",
    considerations: [
      "The seams exist: os_port_sim → os_port_freertos, register HAL behind the same driver ops, lwIP behind the same three endpoint functions.",
      "What does not transfer is honesty-labelled: timing, DMA behaviour, silicon errata — the README says so.",
      "PORTING.md orders the work: clock tree, tick, one driver at a time, protocol tests unchanged throughout.",
    ],
  },
  {
    q: "What happens during sustained network loss?",
    considerations: [
      "Nothing dramatic, by design: the device keeps its last known state, telemetry keeps publishing locally, link-down is a telemetry flag.",
      "No connection state exists to leak — UDP was chosen partly for exactly this scenario.",
      "Recovery is the host's job: retry with sequence numbers; the device answers what it can when it can.",
    ],
  },
  {
    q: "How do you prevent deadlocks?",
    considerations: [
      "Single-level locking: no task takes a second mutex while holding one — enforced by review and by the max-hold alarm.",
      "ISRs never lock, which removes the most common embedded deadlock (ISR waiting on a task-held mutex).",
      "Queues are bounded with timeouts everywhere a block could occur.",
    ],
  },
  {
    q: "How would you debug a task that hangs only occasionally?",
    considerations: [
      "Heartbeat ages are in GET_TELEMETRY — the first evidence is remote, before anyone attaches a probe.",
      "Stack high-water marks and max-hold times catch near-misses (deep recursion, long sections) before they become hangs.",
      "The windowed WDG converts 'occasional hang' into a deterministic, logged, reproducible F001 with the stale task named.",
    ],
  },
  {
    q: "Is this real embedded engineering, or a C program wearing a costume?",
    considerations: [
      "The instincts are firmware-shaped: ISR/top-half split, ops-table drivers, windowed WDG, drop policies, register-level HAL.",
      "The simulator is labelled as a simulator everywhere — claiming less, not more, is itself the firmware instinct.",
      "Every visualization traces to a module with a test; the interview value is in defending the seams, not the spectacle.",
    ],
  },
];

/* ---------------- fault catalog ---------------- */
export interface FaultDef {
  id: string;
  name: string;
  brief: string;
  arc: string;
  simKey: "taskHang" | "queueFlood" | "sensorFail" | "netTimeout" | "invalidCmd" | "allocFail";
}

export const FAULTS: FaultDef[] = [
  { id: "F-TASK", name: "TASK_HANG", simKey: "taskHang", brief: "SensorTask blocks forever in i2c_wait().", arc: "stale heartbeat → supervisor refuses kick → window miss → F001 → FAULT → RECOVERY → ACTIVE" },
  { id: "F-QFULL", name: "QUEUE_OVERFLOW", simKey: "queueFlood", brief: "Burst of 24 samples into the 16-deep sensor_q.", arc: "drop-newest × 8 → counter + WRN log → visible in GET_TELEMETRY" },
  { id: "F-SENSOR", name: "SENSOR_FAILURE", simKey: "sensorFail", brief: "TMP117-sim stops ACKing on I2C1.", arc: "3 retries w/ backoff → 9-clock bus recovery → DEGRADED flag, last-good sample held" },
  { id: "F-NET", name: "NETWORK_TIMEOUT", simKey: "netTimeout", brief: "PHY link drops mid-session.", arc: "link-down flag → ACTIVE → READY → endpoint returns ERR_STATE → host retries" },
  { id: "F-CMD", name: "INVALID_COMMAND", simKey: "invalidCmd", brief: "Host sends a frame with a corrupted CRC.", arc: "parser CRC mismatch → ERR_CRC response → counter increments → state untouched" },
  { id: "F-ALLOC", name: "ALLOC_FAILURE", simKey: "allocFail", brief: "Response pbuf allocation fails under load.", arc: "net ERR_ALLOC → frame dropped → TX counter frozen → WRN log, no crash" },
];

/* ---------------- boot sequence copy ---------------- */
export const BOOT_LINES: { at: number; text: string }[] = [
  { at: 0.05, text: "POR — RCC: HSE 8 MHz → PLL 168 MHz" },
  { at: 0.16, text: "MPU — stack guard regions armed" },
  { at: 0.28, text: ".data 4.2 KB · .bss 11.6 KB · heap 64 KB" },
  { at: 0.42, text: "RAM walk 192 KB OK — CRC32 0x9A41C27E" },
  { at: 0.56, text: "I2C1 probe — 0x48 ACK · 0x40 ACK [SIM]" },
  { at: 0.68, text: "SPI1 flash — JEDEC EF 40 18 [SIM]" },
  { at: 0.8, text: "kernel — 5 tasks · 2 queues · 3 mutexes" },
  { at: 0.9, text: "udp endpoint bound — 0.0.0.0:4210" },
  { at: 1.0, text: "NVS — config CRC ok" },
  { at: 1.1, text: "windowed WDG armed" },
  { at: 1.22, text: "SYSTEM READY" },
];

export type Vec3 = [number, number, number];

export type Kind =
  | "mcu" | "uart" | "spi" | "i2c" | "gpio"
  | "scheduler" | "queue" | "mutex" | "isr"
  | "ethernet" | "tcpip" | "protocol"
  | "sensor" | "telemetry"
  | "watchdog" | "statemachine" | "faults";

export interface WhyDesign {
  decision: string;
  tradeoff: string;
  failure: string;
  test: string;
}

export interface Subsystem {
  id: string;
  code: string;            // Z1-01 … identity everywhere
  name: string;
  layer: string;           // architecture layer it belongs to
  kind: Kind;
  tagline: string;
  role: string;
  specs: [string, string][];
  flow?: string[];         // signal path lines
  implementation: { file: string; sourceKey: string };
  why: WhyDesign;
  zone: number;
  position: Vec3;          // plinth base, world space
  camera: { pos: Vec3; target: Vec3 };
}

export const SUBSYSTEMS: Subsystem[] = [
  /* ---------------- ZONE 1 · HARDWARE ---------------- */
  {
    id: "mcu", code: "Z1-01", name: "ARM MCU", layer: "ARM Hardware", kind: "mcu",
    tagline: "The silicon everything stands on",
    role: "Central processing unit. A Cortex-M4F class core executes the RTOS kernel, all five tasks and the ISRs. It owns the vector table, the SysTick that drives the kernel tick, and the memory map every other layer is compiled against.",
    specs: [
      ["Core", "ARM Cortex-M4F · 168 MHz (sim)"],
      ["Flash / RAM", "1 MB / 192 KB"],
      ["FPU", "single precision, lazy stacking"],
      ["Vector table", "82 IRQs · NVIC priority groups"],
      ["RTOS execution", "PendSV context switch · SVC start"],
    ],
    flow: ["SysTick 1 kHz", "→ kernel tick", "→ scheduler decision", "→ PendSV context switch"],
    implementation: { file: "hal/arm/startup_stm32f4.c", sourceKey: "startup" },
    why: {
      decision: "Cortex-M4F gives a hardware FPU for telemetry math and enough NVIC lines to keep every bus interrupt-driven without sharing.",
      tradeoff: "An M0+ would be cheaper but forces software filtering and coarser priorities; the M4's extra silicon buys deterministic ISR latency.",
      failure: "Stack overflow in any task corrupts the kernel — mitigated by MPU guard regions and per-task high-water checks at every stats tick.",
      test: "Startup and vector table are exercised by host tests through the simulator port; linker-script coverage is checked in CI (map-file diff).",
    },
    zone: 0, position: [0, 0, -2.2], camera: { pos: [0.9, 1.9, 0.4], target: [0, 1.35, -2.2] },
  },
  {
    id: "uart", code: "Z1-02", name: "UART Driver", layer: "Driver Layer", kind: "uart",
    tagline: "The console, and the last thing to die",
    role: "Interrupt-driven serial driver behind an ops table. RX arrives byte-by-byte in the ISR and is queued; TX drains from a ring buffer. It carries the CLI, boot logs and the last-gasp fault line.",
    specs: [
      ["Baud rate", "115200 · 8N1"],
      ["TX / RX", "ring 256 B · ISR-fed queue"],
      ["Interrupt", "USART2 IRQ · no polling"],
      ["Timeout", "TX drain 25 ms"],
    ],
    flow: ["UART RX pin", "→ ISR", "→ rx_buffer", "→ CommandTask"],
    implementation: { file: "drivers/uart.c", sourceKey: "uart" },
    why: {
      decision: "Interrupt-driven with a ring buffer keeps the ISR under ~2 µs; the task side never polls a status register.",
      tradeoff: "DMA would free the CPU entirely, but at 115200 the interrupt cost is negligible and DMA adds a failure mode (half-transfer handling) the project doesn't need.",
      failure: "Line noise mid-frame — the protocol parser above resyncs on SOF; the driver itself is byte-transparent and stateless.",
      test: "uart_mock captures TX bytes and replays scripted RX; 16 driver tests cover init, baud change, overrun and timeout.",
    },
    zone: 0, position: [-2.9, 0, -4.6], camera: { pos: [-1.4, 1.5, -2.6], target: [-2.9, 1.05, -4.6] },
  },
  {
    id: "spi", code: "Z1-03", name: "SPI Interface", layer: "Driver Layer", kind: "spi",
    tagline: "Full duplex, boot-time only",
    role: "SPI1 talks to the W25Q128 config flash: JEDEC ID at boot, page reads for stored calibration. Polled with a hard timeout — it runs before the scheduler and never again in anger.",
    specs: [
      ["Mode", "mode 0 · 8-bit, MSB first"],
      ["Clock", "21 MHz (APB/4)"],
      ["Transfer", "spi_transfer() full duplex"],
      ["Consumer", "config flash W25Q128 [SIM]"],
    ],
    implementation: { file: "drivers/spi.c", sourceKey: "spi" },
    why: {
      decision: "Polled transfers with a timeout are correct here: usage is bursty, pre-RTOS, and the flash never streams.",
      tradeoff: "Interrupt/DMA SPI would be wasted complexity for <1 ms of total bus time per boot.",
      failure: "Stuck MISO (short to rail) trips the 25 ms timeout and the boot marks flash DEGRADED, falling back to compiled defaults.",
      test: "spi_mock replays JEDEC ID EF 40 18 and page contents; timeout path is fault-injected in host tests.",
    },
    zone: 0, position: [2.9, 0, -4.6], camera: { pos: [1.4, 1.5, -2.6], target: [2.9, 1.05, -4.6] },
  },
  {
    id: "i2c", code: "Z1-04", name: "I2C Sensor Bus", layer: "Driver Layer", kind: "i2c",
    tagline: "Two addresses, three retries, one recovery",
    role: "I2C1 hosts the temperature and current sensors. The driver probes, reads with retries and backoff, and can un-wedge a stuck bus with nine clocks and a STOP — the classic bus-recovery sequence.",
    specs: [
      ["Devices", "TMP117-sim @0x48 · INA219-sim @0x40"],
      ["Clock", "400 kHz fast mode"],
      ["Retries", "3 × with 50 ms backoff"],
      ["Recovery", "9 clocks + STOP on SCL-low"],
    ],
    flow: ["i2c_read()", "→ ACK?", "→ retry / backoff", "→ bus recovery → DEGRADED flag"],
    implementation: { file: "drivers/i2c.c", sourceKey: "i2c" },
    why: {
      decision: "Retries with backoff plus a hardware-level recovery cover the two real I2C failure classes: NACK storms and clock stretching that never ends.",
      tradeoff: "A second bus would isolate the sensors from each other; one bus is acceptable because both devices are low-rate.",
      failure: "SCL held low by a slave mid-transaction — recovery toggles SCL nine times until the slave releases SDA; telemetry then carries a DEGRADED flag instead of a lie.",
      test: "i2c_mock scripts ACK, NACK and clock-stretch; the recovery sequence is asserted clock-by-clock in host tests.",
    },
    zone: 0, position: [-3.4, 0, -0.6], camera: { pos: [-1.8, 1.45, 1.1], target: [-3.4, 1.0, -0.6] },
  },
  {
    id: "gpio", code: "Z1-05", name: "GPIO & Timers", layer: "HAL", kind: "gpio",
    tagline: "Pins, edges and the kernel's heartbeat",
    role: "gpio_drv drives the status LED and reads reset sense; timer_drv owns TIM7 (the 1 ms OS tick) and a free-running µs counter for stats. The HAL layer is the only code allowed to touch peripheral base addresses.",
    specs: [
      ["LED", "status pattern · 500 ms soft timer"],
      ["TIM7", "1 kHz → OS tick"],
      ["µs counter", "free-running, 32-bit"],
      ["Boundary", "only layer dereferencing 0x4002xxxx"],
    ],
    implementation: { file: "hal/stm32f4/timer_hal.c", sourceKey: "timer_hal" },
    why: {
      decision: "Concentrating every register dereference in the HAL makes the firmware grep-able, mockable and portable — the simulator swaps one file.",
      tradeoff: "A function-call layer costs a few cycles; at these rates that is nothing next to the testability gained.",
      failure: "A misconfigured prescaler silently changes the tick rate — caught by the watchdog window, which is calibrated against the µs counter.",
      test: "gpio_mock records pin state; timer behaviour is verified against the host clock in the simulator port.",
    },
    zone: 0, position: [3.4, 0, -0.6], camera: { pos: [1.8, 1.45, 1.1], target: [3.4, 1.0, -0.6] },
  },

  /* ---------------- ZONE 2 · RTOS ---------------- */
  {
    id: "scheduler", code: "Z2-01", name: "Scheduler", layer: "RTOS Abstraction", kind: "scheduler",
    tagline: "Five tasks, fixed priorities, no excuses",
    role: "Preemptive fixed-priority kernel behind a thin OSAL. Priorities are set by deadline, not importance: WatchdogTask 31 audits, NetTask 24 drains frames, SensorTask 20 samples, TelemetryTask 19 publishes, CommandTask 16 supervises and kicks.",
    specs: [
      ["Model", "preemptive · fixed priority · no time-slicing"],
      ["Tick", "1 kHz via SysTick"],
      ["Context switch", "PendSV · ~1.2 µs (measured, sim)"],
      ["Idle load", "< 62 % across all tasks"],
    ],
    implementation: { file: "rtos/os_port_freertos.c", sourceKey: "osal" },
    why: {
      decision: "Fixed priorities make worst-case latency analyzable by hand — every task's deadline survives a worst-case audit on paper.",
      tradeoff: "Round-robin would be fairer to CommandTask; fairness is not a requirement, deadlines are.",
      failure: "Priority inversion when NetTask (24) waits on TelemetryTask (19) — bounded by priority inheritance on telemetry_mu.",
      test: "The simulator port runs the identical task table on the host; 22 kernel tests assert wake order, starvation-free idle and stack high-water limits.",
    },
    zone: 1, position: [0, 0, -16.2], camera: { pos: [1.6, 1.8, -13.9], target: [0, 1.35, -16.2] },
  },
  {
    id: "queue", code: "Z2-02", name: "Queues", layer: "RTOS Abstraction", kind: "queue",
    tagline: "Bounded, drop-newest, counted",
    role: "Two frame queues decouple producers from consumers: sensor_q (16) carries samples SensorTask → TelemetryTask; rx_frame_q (8) carries frames ISR → NetTask. Both are bounded with an explicit drop-newest policy — a full queue is a measured event, never a block.",
    specs: [
      ["sensor_q", "16 deep · SPSC · lock-free"],
      ["rx_frame_q", "8 deep · ISR-safe send"],
      ["Overflow policy", "drop-newest · counter + log"],
      ["HWM", "high-water tracked per stats tick"],
    ],
    flow: ["producer enqueue", "→ full?", "→ drop-newest + counter", "→ consumer drains at period"],
    implementation: { file: "rtos/queues.c", sourceKey: "queues" },
    why: {
      decision: "Drop-newest is correct for fresh-or-worthless data: a stale telemetry sample queued behind newer ones has negative value.",
      tradeoff: "Drop-oldest would preserve the latest sample under burst, but sensor_q is drained 4× faster than it fills, so the distinction is academic — and drop-newest is cheaper.",
      failure: "Sustained overflow means the consumer is starved — the drop counter is part of GET_TELEMETRY, so the host can see it and escalate.",
      test: "Overflow is injected by flooding 24 samples into the 16-deep queue; tests assert count, HWM and the log line.",
    },
    zone: 1, position: [-3.0, 0, -18.4], camera: { pos: [-1.4, 1.5, -16.3], target: [-3.0, 1.1, -18.4] },
  },
  {
    id: "mutex", code: "Z2-03", name: "Mutexes", layer: "RTOS Abstraction", kind: "mutex",
    tagline: "Owned, measured, inherited",
    role: "Three mutexes, each with a named owner and a measured max hold: telemetry_mu (priority-inherited) protects the publish struct, config_mu guards the NVS-backed config copy, log_mu serialises the ring buffer. Holds stay in the tens of µs because every critical section is a copy-out.",
    specs: [
      ["telemetry_mu", "PI on · NetTask(24) ⇄ TelemetryTask(19)"],
      ["config_mu", "copy-out · SET_CONFIG path"],
      ["log_mu", "ring buffer · all tasks"],
      ["Instrumentation", "owner · max-hold · contentions"],
    ],
    flow: ["Task A LOCK", "→ copy-out (µs)", "→ UNLOCK", "→ waiting Task B inherits → LOCK"],
    implementation: { file: "rtos/os_port_freertos.c", sourceKey: "osal" },
    why: {
      decision: "Priority inheritance on telemetry_mu bounds inversion to the critical section; copy-out keeps that section short enough that the bound is real, not theoretical.",
      tradeoff: "A lock-free double buffer would remove the mutex entirely — rejected for now because the copy-out is 40 bytes and the instrumentation is worth more than the cycles.",
      failure: "Holding a mutex across a blocking receive would invert for the full block time — the code review rule is: no blocking call inside a held section, enforced by the 20 µs max-hold alarm.",
      test: "Contention is manufactured in tests by pinning the owner; max-hold and PI behaviour are asserted.",
    },
    zone: 1, position: [3.0, 0, -18.4], camera: { pos: [1.4, 1.5, -16.3], target: [3.0, 1.1, -18.4] },
  },
  {
    id: "isr", code: "Z2-04", name: "Interrupts", layer: "HAL → RTOS", kind: "isr",
    tagline: "Under 2 µs, or it's not an ISR",
    role: "Ethernet RX and UART RX are interrupt-driven. The ISR does the minimum — DMA hand-off, a from-ISR queue send, a semaphore — and defers everything else. No mutexes, no printf, no allocation inside any ISR, by construction.",
    specs: [
      ["ETH IRQ", "frame → rx_frame_q (from-ISR send)"],
      ["UART IRQ", "byte → rx ring buffer"],
      ["Rules", "no mutex · no malloc · no logging"],
      ["Latency", "worst-case entry < 2 µs (sim)"],
    ],
    flow: ["ETH RX event", "→ ISR", "→ queue send from ISR", "→ NetworkTask wakes"],
    implementation: { file: "hal/stm32f4/eth_hal.c", sourceKey: "eth_hal" },
    why: {
      decision: "Top-half/bottom-half split: the ISR only moves ownership of the frame; interpretation belongs to a task that can be preempted safely.",
      tradeoff: "Polling the PHY would simplify the code and cost a task's worth of CPU forever — wrong trade at 100 Mb/s.",
      failure: "ISR overruns (too much work) show up as missed frames and a rising rx drop counter — the same counter that detects queue overflow, by design.",
      test: "eth_hal tests inject frame bursts and assert queue occupancy, drop counts and ISR exit time bounds.",
    },
    zone: 1, position: [0, 0, -13.4], camera: { pos: [-1.7, 1.45, -11.4], target: [0, 1.05, -13.4] },
  },

  /* ---------------- ZONE 3 · NETWORK ---------------- */
  {
    id: "ethernet", code: "Z3-01", name: "Ethernet & PHY", layer: "Driver Layer", kind: "ethernet",
    tagline: "100BASE-TX, link is a fact not a feeling",
    role: "The MAC driver owns DMA descriptors and hands complete frames to rx_frame_q from its ISR. Link state comes from the PHY, not from hope: the state machine only enters ACTIVE once link is up and the supervisor has beaten once.",
    specs: [
      ["MAC", "ETH DMA · 4 RX / 4 TX descriptors"],
      ["PHY", "LAN8720-sim · 100BASE-TX full duplex"],
      ["Link", "polled at 1 Hz + IRQ on change"],
      ["Frames", "→ rx_frame_q (8 deep)"],
    ],
    implementation: { file: "hal/stm32f4/eth_hal.c", sourceKey: "eth_hal" },
    why: {
      decision: "DMA with a small fixed descriptor ring: no allocation on the fast path, and a full ring is indistinguishable from a full queue — one drop policy to reason about.",
      tradeoff: "A larger ring absorbs bursts better but hides sustained overload; the 4-descriptor ring makes overload visible immediately.",
      failure: "Link flap during a transaction — the endpoint returns ERR_STATE above, and the host retries; the device never half-commits.",
      test: "Link up/down is scripted in hal tests; frame path is tested end-to-end with the mock PHY.",
    },
    zone: 2, position: [-3.2, 0, -27.6], camera: { pos: [-1.6, 1.5, -25.5], target: [-3.2, 1.1, -27.6] },
  },
  {
    id: "tcpip", code: "Z3-02", name: "TCP/IP Service", layer: "Services / Middleware", kind: "tcpip",
    tagline: "UDP by choice, TCP where it earns it",
    role: "net_service exposes a three-function endpoint API over lwIP: open, send, recv. Status and telemetry ride UDP:4210 — fresh-or-worthless data with sequence numbers and host-side retry. Bulk transfer (firmware update) is the documented seam where TCP belongs.",
    specs: [
      ["Transport", "UDP:4210 · request/response"],
      ["Ordering", "sequence byte + host retry"],
      ["Rate limit", "1 response per request per peer"],
      ["Stack", "lwIP (target) · POSIX loopback (sim)"],
    ],
    flow: ["Application", "→ Network Service", "→ TCP/IP (lwIP)", "→ Ethernet driver", "→ PHY → wire"],
    implementation: { file: "network/net_service.c", sourceKey: "net_service" },
    why: {
      decision: "Telemetry is fresh-or-worthless: a stale sample queued behind TCP retransmits is worse than a lost one. UDP + sequence + retry is the honest contract.",
      tradeoff: "TCP would give ordering for free but adds connection state to a box that must run for months — a leaked socket is a slow leak.",
      failure: "Unrequested traffic is ignored; a peer flooding requests gets one response per request and nothing more — the rate limit is in the service, not the protocol.",
      test: "Endpoint tested against POSIX loopback in the simulator; the same three functions are what lwIP implements on target.",
    },
    zone: 2, position: [0, 0, -29.8], camera: { pos: [1.5, 1.8, -27.6], target: [0, 1.35, -29.8] },
  },
  {
    id: "protocol", code: "Z3-03", name: "Protocol v1", layer: "Services / Middleware", kind: "protocol",
    tagline: "Nine parser states, each with a resync path",
    role: "Byte-at-a-time frame parser: SOF A5 · VER · LEN(2) · CMD · SEQ · PAYLOAD · CRC16-CCITT(2). Five commands — GET_STATUS, SET_CONFIG, GET_TELEMETRY, RESET, GET_VERSION. Malformed input is protocol data: counted, answered, never allowed to touch state.",
    specs: [
      ["Commands", "0x01 status · 0x02 config · 0x03 telemetry · 0x04 reset · 0x05 version"],
      ["Integrity", "CRC16-CCITT over body"],
      ["Errors", "BAD_CMD · BAD_LEN · CRC · RANGE · STATE"],
      ["Config", "TLV with device-side range validation"],
    ],
    flow: ["host request", "→ wire frame", "→ parser FSM", "→ dispatch", "→ response frame"],
    implementation: { file: "network/protocol.c", sourceKey: "protocol" },
    why: {
      decision: "A byte-at-a-time state machine resyncs after any corruption without dropping the rest of the stream — essential on UDP where a bad frame must not poison the next.",
      tradeoff: "A whole-frame API is simpler but one corrupted length field would desync the session; the FSM costs ~40 lines and removes the class of bug.",
      failure: "Every failure mode returns a status byte — the host learns ERR_CRC vs ERR_RANGE and can act differently; silent discard is reserved for runt frames.",
      test: "The parser is the most-tested module: 28 cases cover truncation, bad SOF, length lies, CRC flips, unknown tags and out-of-range TLVs.",
    },
    zone: 2, position: [3.2, 0, -32.0], camera: { pos: [1.6, 1.5, -29.9], target: [3.2, 1.1, -32.0] },
  },

  /* ---------------- ZONE 4 · TELEMETRY ---------------- */
  {
    id: "sensor", code: "Z4-01", name: "Sensor Front-End", layer: "Driver Layer", kind: "sensor",
    tagline: "Simulated sensors, honestly labelled",
    role: "SensorTask samples the TMP117-sim and INA219-sim every telemetry_period/4 and pushes into sensor_q. The thermal model follows network load; the voltage model sags under it. In this digital twin the values are simulated — on target they come from the same I2C driver.",
    specs: [
      ["Temperature", "TMP117-sim · °C × 100"],
      ["Voltage", "INA219-sim · 3V3 rail, mV"],
      ["Sampling", "period/4 · SPSC into sensor_q"],
      ["Degradation", "last-good-sample + DEGRADED flag"],
    ],
    implementation: { file: "application/sensor_task.c", sourceKey: "sensor_task" },
    why: {
      decision: "Sampling at 4× the publish rate lets the publisher average without holding the bus, and keeps sensor_q from idling at exactly-full.",
      tradeoff: "Faster sampling buys nothing — the sensors are 0.5 °C accurate, not the bottleneck.",
      failure: "Sensor silence is detected by the publisher, not the sampler: a missed publish window raises DEGRADED rather than shipping zeros.",
      test: "Mock I2C feeds scripted ramps; tests assert averaging, the degraded flag and the last-good-sample hold.",
    },
    zone: 3, position: [-3.0, 0, -41.2], camera: { pos: [-1.4, 1.5, -39.2], target: [-3.0, 1.1, -41.2] },
  },
  {
    id: "telemetry", code: "Z4-02", name: "Telemetry Stream", layer: "Services / Middleware", kind: "telemetry",
    tagline: "One struct, copied out under a mutex",
    role: "TelemetryTask owns the publish struct: uptime, state, error count, packet stats, temp, voltage, firmware version. NetTask copies it out under telemetry_mu to answer GET_TELEMETRY — the copy-out is the whole critical section.",
    specs: [
      ["Fields", "uptime · state · errors · rx/tx · °C · mV · fw"],
      ["Publish", "250 ms period · ring + copy-out"],
      ["Protection", "telemetry_mu (PI)"],
      ["Wire format", "12-byte GET_TELEMETRY payload"],
    ],
    implementation: { file: "application/telemetry_task.c", sourceKey: "telemetry_task" },
    why: {
      decision: "A single versioned struct means a telemetry frame can never mix old averages with new counters — atomicity by construction, not by luck.",
      tradeoff: "Per-field atomics would allow lock-free reads but scatter the invariants; the 40-byte copy-out is cheaper than the bug class.",
      failure: "A torn read would be the failure this design exists to prevent; the PI mutex bounds the only remaining risk to the copy itself.",
      test: "Tests pin NetTask at higher priority mid-publish and assert frame coherence across 10 000 iterations.",
    },
    zone: 3, position: [3.0, 0, -41.2], camera: { pos: [1.4, 1.5, -39.2], target: [3.0, 1.1, -41.2] },
  },
  {
    id: "statemachine", code: "Z4-03", name: "State Machine", layer: "Application", kind: "statemachine",
    tagline: "Seven states, table-driven, no ambiguity",
    role: "BOOT → SELF_TEST → INITIALIZING → READY → ACTIVE, with FAULT reachable from anywhere and RECOVERY budgeted at three attempts before latch. Table-driven: every legal transition fires, every illegal event is a logged no-op.",
    specs: [
      ["States", "7 · table-driven transitions"],
      ["Entry", "every state runs entry actions"],
      ["Recovery", "3 attempts → latched FAULT"],
      ["Test", "full traversal + illegal-event suite"],
    ],
    flow: ["event in", "→ transition table", "→ entry actions", "→ log + telemetry update"],
    implementation: { file: "application/state_machine.c", sourceKey: "state_machine" },
    why: {
      decision: "A table-driven machine makes the legal graph reviewable in one screen and testable exhaustively — illegal events can't wedge it because they aren't representable.",
      tradeoff: "Switch-case per state reads naturally but lets illegal transitions hide; the table trades a little ceremony for exhaustiveness.",
      failure: "A wedged transition (event consumed, action failed) is caught by the supervisor: no state entry heartbeat for 2× the expected dwell raises F002.",
      test: "18 tests walk every edge, assert every illegal event is a no-op, and verify the latch after three recovery failures.",
    },
    zone: 3, position: [0, 0, -44.4], camera: { pos: [1.5, 1.6, -42.2], target: [0, 1.25, -44.4] },
  },

  /* ---------------- ZONE 5 · FAULT / RECOVERY ---------------- */
  {
    id: "watchdog", code: "Z5-01", name: "Windowed Watchdog", layer: "Application + HAL", kind: "watchdog",
    tagline: "A supervisor, not a pet",
    role: "Every task publishes a heartbeat; only CommandTask may kick, and only inside the window [min..max] after verifying every heartbeat is fresh. Kick too early — rejected. Hang any task — guaranteed miss. The hardware IWDG sits underneath as the floor.",
    specs: [
      ["Window", "kick ∈ [window/3 .. window]"],
      ["Kick authority", "CommandTask only, after audit"],
      ["Heartbeats", "per-task · 1200 ms staleness"],
      ["Miss →", "F001 · FAULT → RECOVERY"],
    ],
    flow: ["tasks beat", "→ supervisor audit", "→ window check", "→ kick / refuse / miss"],
    implementation: { file: "drivers/wdg.c", sourceKey: "wdg" },
    why: {
      decision: "A pet watchdog can be fed by a runaway loop; a windowed, supervisor-gated one cannot — the kick is a proof-of-life for the whole system, not one task.",
      tradeoff: "Windowing adds a class of false miss (early kick) — logged as a warning, never as a reset, so it's observable but not fatal.",
      failure: "If CommandTask itself hangs, nobody kicks and the hardware IWDG resets the box — the floor beneath the floor.",
      test: "Window edges are unit-tested; the hang path is the headline fault-injection scenario on this page.",
    },
    zone: 4, position: [-3.0, 0, -54.4], camera: { pos: [-1.4, 1.55, -52.3], target: [-3.0, 1.15, -54.4] },
  },
  {
    id: "faults", code: "Z5-02", name: "Fault Injection", layer: "Test Harness", kind: "faults",
    tagline: "Six faults, all scripted, all reproducible",
    role: "The bench triggers TASK_HANG, QUEUE_OVERFLOW, SENSOR_FAILURE, NETWORK_TIMEOUT, INVALID_COMMAND and ALLOC_FAILURE. Each follows the same arc — detect, handle, recover, re-state — and each is deterministic: same seed, same timeline, every interview.",
    specs: [
      ["Faults", "6 scripted scenarios"],
      ["Determinism", "seeded PRNG · fixed schedules"],
      ["Arc", "DETECT → HANDLER → RECOVERY → STATE"],
      ["Budget", "3 recoveries → latched FAULT"],
    ],
    implementation: { file: "tests/test_fault_injection.c", sourceKey: "faults" },
    why: {
      decision: "Faults are first-class test fixtures, not ad-hoc hacks: each one is a named scenario with asserted log lines, counters and state paths.",
      tradeoff: "Randomised fuzzing would find more exotic paths — scheduled after the scripted suite, in CI, not in the demo.",
      failure: "A recovery that itself faults consumes budget; the third strike latches so a broken box cannot reboot-loop forever.",
      test: "Each fault asserts the full arc including the counters a host would observe over the protocol.",
    },
    zone: 4, position: [0, 0, -56.6], camera: { pos: [1.5, 1.7, -54.4], target: [0, 1.3, -56.6] },
  },
  {
    id: "recovery", code: "Z5-03", name: "Recovery Path", layer: "Application", kind: "faults",
    tagline: "Safe state first, then warm re-init",
    role: "On FAULT the system enters a safe state — TX disabled, LED fault pattern, diagnostics latched — then re-initialises on the warm path: drivers re-probed, queues flushed, watchdog re-armed. Three attempts, then the box waits for a human.",
    specs: [
      ["Safe state", "TX off · fault LED · diag latch"],
      ["Warm path", "re-probe · flush · re-arm"],
      ["Budget", "3 attempts per power cycle"],
      ["Latch", "hard reset only"],
    ],
    implementation: { file: "application/state_machine.c", sourceKey: "state_machine" },
    why: {
      decision: "Recovery is a state, not a goto: it has entry actions, a budget and an exit — which makes it testable and reviewable like everything else.",
      tradeoff: "Always-recover would maximise uptime; the latch sacrifices availability for diagnosability, the right trade for a lab box.",
      failure: "Recovering into the same fault (a hardware short) is exactly what the budget detects — the third strike is the diagnosis.",
      test: "Fault-then-recover-then-fault sequences assert budget accounting and the latched terminal state.",
    },
    zone: 4, position: [3.0, 0, -54.4], camera: { pos: [1.4, 1.55, -52.3], target: [3.0, 1.15, -54.4] },
  },
];

export const subsystemById = (id: string) => SUBSYSTEMS.find((s) => s.id === id)!;
export const subsystemsByZone = (zone: number) => SUBSYSTEMS.filter((s) => s.zone === zone);

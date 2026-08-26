import type { DevState } from "../sim/engine";

/* ---------------- architecture layers ---------------- */
export interface Layer {
  id: string;
  name: string;
  detail: string;
  files: string;
  rules: string;
}

export const LAYERS: Layer[] = [
  {
    id: "app",
    name: "Application Layer",
    detail: "Device behaviour: task bodies, supervisor logic, command handling. Pure C, no registers, no sockets — everything goes through middleware APIs.",
    files: "application/app_tasks.c · main.c",
    rules: "May call middleware + OSAL only. Never touches drivers or HAL directly.",
  },
  {
    id: "mw",
    name: "Service / Middleware",
    detail: "Protocol codec, state machine, telemetry aggregation, config + NVS, logging ring buffer. Fully host-testable — this is where most bugs live, so it has the most tests.",
    files: "middleware/protocol.c · state_machine.c · config.c · telemetry.c",
    rules: "No hardware headers. No blocking calls. All state transitions go through sm_handle_event().",
  },
  {
    id: "os",
    name: "RTOS Abstraction (OSAL)",
    detail: "Thin osal.h over FreeRTOS on target (xTaskCreate, xQueueSend, mutexes with priority inheritance, software timers). The simulator implements the same surface cooperatively.",
    files: "os/osal.h · os_port_freertos.c · os_port_sim.c",
    rules: "Application code never includes FreeRTOS.h — only osal.h. One swap, same binaries' logic.",
  },
  {
    id: "drv",
    name: "Driver Layer",
    detail: "Bus drivers behind ops-table interfaces: uart_drv, spi_drv, i2c_drv, gpio_drv, timer_drv, wdg_drv. Each exposes an init + ops struct so tests can inject mocks.",
    files: "drivers/*.c + drivers/mocks/*_mock.c",
    rules: "Drivers may call HAL only. ISRs never take mutexes — they post to queues/semaphores.",
  },
  {
    id: "hal",
    name: "Hardware Abstraction Layer",
    detail: "Register-level code, one directory per target: hal/stm32f4/*.c writes USART/SPI/I2C/TIM/IWDG registers. hal/sim/hal_sim.c maps the same calls to host I/O and a thermal model.",
    files: "hal/stm32f4/uart_hal.c · hal/sim/hal_sim.c",
    rules: "The only layer allowed to dereference peripheral base addresses. Compiled per-target via CMake.",
  },
  {
    id: "hw",
    name: "ARM Hardware (Cortex-M4F, 168 MHz)",
    detail: "Assumed target: STM32F4-class part. 192 KB RAM, 1 MB flash, USART2 console, SPI1 flash, I2C1 sensors, TIM7 1 ms tick, ETH MAC + PHY, IWDG.",
    files: "(silicon — simulated on host, never pretended to be real)",
    rules: "All datasheet claims in this repo are labelled [SIM] when the simulator stands in.",
  },
];

/* ---------------- networking path ---------------- */
export const NET_PATH = [
  { name: "App / NetTask", note: "owns the socket, dispatches commands" },
  { name: "Network Service", note: "session seq, rate limiting, response routing" },
  { name: "UDP Endpoint API", note: "udp_bind / udp_sendto / udp_recv — same shape as lwIP netconn" },
  { name: "Network Driver", note: "RX descriptor ring → rx_frame_q (ISR-to-task), TX via net_tx_done semaphore" },
  { name: "Ethernet MAC + PHY", note: "STM32 ETH + LAN8720 on target · loopback TAP in sim" },
];

/* ---------------- RTOS tasks ---------------- */
export interface TaskDoc {
  name: string;
  prio: number;
  period: string;
  stack: string;
  role: string;
  touches: string;
  failure: string;
}

export const TASKS: TaskDoc[] = [
  {
    name: "WatchdogTask", prio: 31, period: "200 ms", stack: "512 B",
    role: "Audits the windowed WDG. Compares time-since-kick against [min..max] window; on miss it latches diagnostics and lets the fault path run. Highest priority so a starving task can't hide a hang.",
    touches: "wdg registers (via wdg_drv), diagnostic latch",
    failure: "If it starves, the hardware IWDG fires anyway — defence in depth: software window inside hardware timeout.",
  },
  {
    name: "NetTask", prio: 24, period: "event + 100 ms poll", stack: "2048 B",
    role: "Drains rx_frame_q, runs the protocol parser, dispatches commands, sends responses. Owns the UDP endpoint — nobody else touches the socket.",
    touches: "rx_frame_q (consumer), telemetry_mu (read), config_mu (write), net_tx_done sem",
    failure: "Frame queue full → drop-newest + rx_drop counter (UDP loss is legal). Parser always resyncs on bad SOF.",
  },
  {
    name: "SensorTask", prio: 20, period: "telemetry_period / 4", stack: "1024 B",
    role: "Reads I2C sensors through i2c_drv with timeout + retry/backoff. Pushes raw samples into sensor_q. Labels every value [SIM] in the simulator port.",
    touches: "sensor_q (producer), i2c_drv",
    failure: "Bus stuck → 3 retries, 9-clock bus recovery, then marks sensor DEGRADED and holds last good sample instead of blocking forever.",
  },
  {
    name: "TelemetryTask", prio: 19, period: "250 ms", stack: "1536 B",
    role: "Drains sensor_q, computes moving averages + min/max, publishes into the telemetry ring buffer under telemetry_mu. This is the designated data owner for GET_TELEMETRY.",
    touches: "sensor_q (consumer), telemetry ring + telemetry_mu",
    failure: "Mutex held < 200 µs by design (copy-out pattern) — priority inheritance enabled on the mutex as insurance.",
  },
  {
    name: "CommandTask", prio: 16, period: "1500 ms supervisor beat", stack: "1024 B",
    role: "Owns the UART console CLI and — critically — is the only task allowed to kick the watchdog, and only after verifying every other task's heartbeat is fresh. Centralises the 'everyone alive' proof.",
    touches: "uart_drv, config_mu (read), WDG kick line",
    failure: "If any heartbeat is stale it refuses to kick → window expires → deterministic fault path instead of silent misbehaviour.",
  },
];

/* ---------------- synchronization map ---------------- */
export interface SyncDoc {
  prim: string;
  type: string;
  owner: string;
  consumers: string;
  policy: string;
  why: string;
}

export const SYNC: SyncDoc[] = [
  {
    prim: "sensor_q", type: "queue · 16 × sample_t (24 B)", owner: "SensorTask (producer)",
    consumers: "TelemetryTask", policy: "Full → drop-newest, increment telemetry_dropped, rate-limited WRN",
    why: "Producer must never block: it runs close to the sampling deadline. Stale samples are worthless; dropping newest keeps latency bounded and memory fixed.",
  },
  {
    prim: "rx_frame_q", type: "queue · 8 × frame_ptr", owner: "ETH RX ISR → NetTask", consumers: "NetTask",
    policy: "Full → drop-newest + rx_drop counter",
    why: "ISR never blocks or allocates. UDP semantics make loss recoverable at the host tool, which retries.",
  },
  {
    prim: "telemetry_mu", type: "mutex + priority inheritance", owner: "TelemetryTask (writer)", consumers: "NetTask (reader)",
    policy: "Writer copies stats in; reader snapshots out under lock, holds < 200 µs",
    why: "NetTask (prio 24) > TelemetryTask (19) → classic priority-inversion shape; PI mutex bounds the inversion to the critical section.",
  },
  {
    prim: "config_mu", type: "mutex", owner: "NetTask / CommandTask (writers)", consumers: "any reader",
    policy: "Readers copy a snapshot struct under lock; writers validate → commit → persist to NVS",
    why: "Config is multi-writer (network SET_CONFIG and local CLI). Snapshot-copy means readers never see a half-updated struct.",
  },
  {
    prim: "net_tx_done", type: "binary semaphore", owner: "TX-complete ISR", consumers: "NetTask",
    policy: "Given from ISR (xSemaphoreGiveFromISR), taken with 50 ms timeout; on timeout → tx_timeout++ and buffer freed",
    why: "ISR→task notification without polling. Timeout prevents a lost interrupt from leaking the TX buffer forever.",
  },
  {
    prim: "led_timer / stats_timer / recovery_timer", type: "software timers (timer daemon)", owner: "timer service", consumers: "LED gpio, stats computation, fault sequencing",
    policy: "Callbacks run in timer-daemon context — must be short, non-blocking",
    why: "Demonstrates timer context rules: no blocking, no long work; recovery sequencing is a one-shot state nudge, nothing more.",
  },
];

/* ---------------- state machine ---------------- */
export interface StateDoc {
  id: DevState;
  entry: string[];
  exits: string[];
  failures: string[];
}

export const STATE_DOCS: Record<DevState, StateDoc> = {
  BOOT: {
    id: "BOOT",
    entry: ["Clock tree: HSE 8 MHz → PLL 168 MHz", "MPU on: stack-guard + null-page trap", ".data copy, .bss zero, heap init", "Read reset-cause register (POR / WDG / soft)"],
    exits: ["always → SELF_TEST after core init"],
    failures: ["Clock failure → HSI fallback + boot flag for diagnostics"],
  },
  SELF_TEST: {
    id: "SELF_TEST",
    entry: ["RAM walking-ones + CRC32", "I2C probe of both sensors", "SPI flash JEDEC ID read", "UART loopback byte"],
    exits: ["all pass → INITIALIZING", "any fail → FAULT (F002/F003)"],
    failures: ["Missing sensor ACK at boot is fatal — you don't ship blind telemetry"],
  },
  INITIALIZING: {
    id: "INITIALIZING",
    entry: ["Driver init (uart, spi, i2c, gpio, timer, wdg)", "Load config from NVS, CRC-check → defaults if bad", "Kernel objects created: 5 tasks, 2 queues, 3 mutexes", "UDP endpoint bind :4210"],
    exits: ["all up → READY", "driver init error → FAULT"],
    failures: ["NVS CRC bad (F003) is recoverable: defaults + WRN, not a fault"],
  },
  READY: {
    id: "READY",
    entry: ["Tasks running, no active session", "Heartbeat LED pattern via led_timer"],
    exits: ["link up + supervisor beat → ACTIVE"],
    failures: ["Stuck here > 10 s with link up → log WRN (host not talking — not a fault)"],
  },
  ACTIVE: {
    id: "ACTIVE",
    entry: ["Serving commands; telemetry streaming", "Counters + rates valid"],
    exits: ["link down → READY", "WDG miss / asserted fault → FAULT"],
    failures: ["Command errors are protocol statuses, never state transitions — a bad frame must not fault the box"],
  },
  FAULT: {
    id: "FAULT",
    entry: ["Latch fault code + task heartbeats + queue depths", "Stop net TX, safe LED pattern, buzzer off", "Write last-gasp log entry"],
    exits: ["attempts < 3 → RECOVERY", "attempts ≥ 3 → latched until hard reset"],
    failures: ["Codes: F001 WDG miss · F002 sensor absent · F003 config CRC · F004 net buf exhausted · F005 stack overflow"],
  },
  RECOVERY: {
    id: "RECOVERY",
    entry: ["Flush queues, re-probe buses (9-clock I2C recovery)", "Re-arm WDG, keep config + counters", "recovery_timer one-shot → re-init"],
    exits: ["→ INITIALIZING (warm path, skips RAM test)"],
    failures: ["If the same fault repeats 3×, the box latches — a looping reset is worse than a dead one"],
  },
};

export interface Transition { from: DevState; to: DevState; label: string; }
export const TRANSITIONS: Transition[] = [
  { from: "BOOT", to: "SELF_TEST", label: "core init done" },
  { from: "SELF_TEST", to: "INITIALIZING", label: "tests pass" },
  { from: "SELF_TEST", to: "FAULT", label: "test fail" },
  { from: "INITIALIZING", to: "READY", label: "drivers + kernel up" },
  { from: "INITIALIZING", to: "FAULT", label: "driver fail" },
  { from: "READY", to: "ACTIVE", label: "link up + beat" },
  { from: "ACTIVE", to: "READY", label: "link down" },
  { from: "ACTIVE", to: "FAULT", label: "WDG miss / assert" },
  { from: "READY", to: "FAULT", label: "WDG miss" },
  { from: "FAULT", to: "RECOVERY", label: "attempts < 3" },
  { from: "RECOVERY", to: "INITIALIZING", label: "warm re-init" },
  { from: "RECOVERY", to: "FAULT", label: "budget exhausted" },
];

/* ---------------- protocol ---------------- */
export const FRAME_FIELDS = [
  { name: "SOF", bytes: "1", value: "0xA5", note: "resync anchor" },
  { name: "VER", bytes: "1", value: "0x01", note: "protocol version" },
  { name: "LEN", bytes: "2 LE", value: "payload length", note: "hard cap 256 B" },
  { name: "CMD", bytes: "1", value: "command id", note: "see table" },
  { name: "SEQ", bytes: "1", value: "sequence", note: "echoed in response" },
  { name: "PAYLOAD", bytes: "0..256", value: "TLV for SET_CONFIG", note: "tag·len·value" },
  { name: "CRC16", bytes: "2 LE", value: "CCITT-FALSE", note: "poly 0x1021 init 0xFFFF" },
];

export const PROTO_CMDS = [
  { cmd: "0x01", name: "GET_STATUS", payload: "—", response: "state u8 · resets u8 · link u8 · crc_err u16 · uptime u32", dir: "host → device" },
  { cmd: "0x02", name: "SET_CONFIG", payload: "TLV: 0x01 period u16 [50..5000] · 0x02 wdg u16 [1000..10000] · 0x03 led u8 [0..2] · 0x04 hostname ≤24", response: "status only; committed to NVS on OK", dir: "host → device" },
  { cmd: "0x03", name: "GET_TELEMETRY", payload: "—", response: "temp i16 (0.01 °C) · vcc u16 mV · pps u16×2 · drops u16 · degraded u8", dir: "host → device" },
  { cmd: "0x04", name: "RESET", payload: "u8: 0 soft · 1 cold (NVS wipe)", response: "ACK then reboot", dir: "host → device" },
  { cmd: "0x05", name: "GET_VERSION", payload: "—", response: "fw string · build hash · target · proto version", dir: "host → device" },
];

export const PROTO_ERRORS = [
  { code: "0x01", name: "ERR_BAD_CMD", cause: "unknown command id" },
  { code: "0x02", name: "ERR_BAD_LEN", cause: "truncated frame / LEN mismatch / empty TLV" },
  { code: "0x03", name: "ERR_CRC", cause: "CRC16 mismatch — frame discarded" },
  { code: "0x04", name: "ERR_RANGE", cause: "config value outside validated range" },
  { code: "0x05", name: "ERR_STATE", cause: "command refused in current device state (FAULT)" },
];

/* ---------------- tests ---------------- */
export const TESTS = [
  { file: "test_state_machine.c", n: 14, proves: "every legal transition fires, every illegal one is rejected, fault latches after 3 recovery attempts, unknown events are no-ops" },
  { file: "test_protocol.c", n: 22, proves: "valid frames parse; truncated/bad-SOF/bad-CRC/oversized frames fail with the right status; parser resyncs after garbage; back-to-back frames; fuzzed 10k random buffers never crash" },
  { file: "test_config.c", n: 12, proves: "defaults on first boot, range validation per TLV tag, CRC roundtrip, corrupt NVS → defaults not crash, snapshot-copy isolation" },
  { file: "test_queue.c", n: 9, proves: "drop-newest policy + counter on full, wraparound at capacity, HWM tracking, ISR-safe give/take paths" },
  { file: "test_crc16.c", n: 6, proves: "known-answer vectors (\"123456789\" → 0x29B1), byte-by-byte vs bulk equivalence, endianness of trailer" },
  { file: "test_drivers.c", n: 16, proves: "through mocks: uart TX byte capture, i2c NACK → retry/backoff → DEGRADED flag, spi transfer full-duplex exchange, gpio set/reset expectations" },
  { file: "test_watchdog.c", n: 8, proves: "kick inside window accepted, early kick rejected, missed window raises F001, supervisor refuses kick on stale heartbeat" },
  { file: "test_telemetry.c", n: 7, proves: "moving average correctness, u32 counter wrap, DEGRADED flag propagation, ring buffer overwrite-oldest" },
];

export const CI_STAGES = [
  { name: "firmware", tool: "CMake + arm-none-eabi-gcc & host clang", does: "configure × (Debug, Release) · build firmware.elf + sim host binary · -Wall -Wextra -Werror -Wshadow -Wstrict-prototypes" },
  { name: "host-tests", tool: "Unity + CTest", does: "runs all 94 host tests · coverage report (lcov) · fails under threshold 85% on middleware/" },
  { name: "static", tool: "cppcheck + clang-tidy", does: "checks-misra subset + clang-analyzer · zero high-severity findings allowed" },
  { name: "format", tool: "clang-format 17", does: "--dry-run --Werror against .clang-format (LLVM-based, 100 cols)" },
  { name: "tools", tool: "pytest + mypy", does: "Python tooling tests share tools/protocol.py codec with firmware vectors" },
  { name: "docs", tool: "Doxygen", does: "builds API docs; broken references fail the job" },
];

/* ---------------- python tools ---------------- */
export const TOOLS = [
  { name: "tools/orctl.py", usage: "python3 tools/orctl.py status\npython3 tools/orctl.py set telemetry_period=250 wdg_window=3000\npython3 tools/orctl.py telemetry --watch --interval 1", does: "Operator CLI over UDP:4210. Uses tools/protocol.py — the same codec the firmware tests use — so wire format has a single source of truth on the host side." },
  { name: "tools/telemetry_collect.py", usage: "python3 tools/telemetry_collect.py --duration 600 -o run-042.csv", does: "Polls GET_TELEMETRY, writes timestamped CSV with drop/CRC-error columns so soak runs are auditable." },
  { name: "tools/logparse.py", usage: "python3 tools/logparse.py console.log --level WRN --json", does: "Parses the bracketed serial log format into structured JSON; filters by level/source; used by CI to fail builds that log ERR during smoke runs." },
  { name: "tools/flash.py", usage: "python3 tools/flash.py build/firmware.elf --target sim\npython3 tools/flash.py build/firmware.elf --target nucleo --probe auto", does: "Flashing abstraction: real target shells out to openocd/stm32flash; 'sim' target copies the image into the simulator workspace. Same CLI either way — honest about which one you have." },
  { name: "tools/build.py", usage: "python3 tools/build.py --preset release --test", does: "Wraps CMake presets (debug/release/test) so contributors never hand-type configure lines; prints artifact paths + size delta vs last build." },
];

/* ---------------- council ---------------- */
export interface Decision {
  topic: string;
  voices: { role: string; stance: string }[];
  verdict: string;
  tradeoff: string;
}

export const COUNCIL: Decision[] = [
  {
    topic: "Simulator vs real RTOS — is this honest embedded work?",
    voices: [
      { role: "RTOS Specialist", stance: "A cooperative host sim cannot validate preemption timing. Say so loudly." },
      { role: "Embedded Architect", stance: "Agreed — but an OSAL means application + middleware code is byte-identical to the target build. That's the part worth reviewing." },
      { role: "Hostile Interviewer", stance: "'A C program pretending to be firmware' is the failure mode. The OSAL, register-level HAL (compiled, even if not executed), and windowed-WDG supervisor pattern are what keep it honest." },
    ],
    verdict: "Ship the OSAL + dual ports (os_port_freertos.c, os_port_sim.c). Every simulated value is labelled [SIM]. Timing claims are never made from sim runs.",
    tradeoff: "We cannot demo jitter or real priority inversion — instead we document exactly what the sim does and doesn't prove, and point at the FreeRTOS port as the place that would.",
  },
  {
    topic: "lwIP vs hand-rolled networking",
    voices: [
      { role: "Networking Engineer", stance: "Do NOT hand-roll TCP. UDP request/response for status/config/telemetry is a legitimate, defensible choice; bulk transfer is future work." },
      { role: "Firmware Engineer", stance: "lwIP behind a 3-function endpoint API (bind/sendto/recv). The sim implements the same API over loopback." },
      { role: "Hiring Manager", stance: "Candidates who hand-roll TCP in an interview project smell like risk. A bounded UDP protocol with CRC + sequence + retries smells like judgment." },
    ],
    verdict: "Custom application protocol over UDP:4210; lwIP on target behind udp_endpoint.h; host tooling mirrors it.",
    tradeoff: "No stream transport today. Documented as a gap, with the endpoint API being the seam where TCP/netconn would slot in.",
  },
  {
    topic: "Polling vs interrupts",
    voices: [
      { role: "Hardware Engineer", stance: "I2C at ≤400 Hz sampling doesn't justify interrupt complexity; polled with timeout is more robust." },
      { role: "RTOS Specialist", stance: "UART RX must be interrupt+queue, and ETH RX must be descriptor ring + ISR→queue. Those are the ones that matter." },
    ],
    verdict: "ISR-driven: UART RX, ETH RX/TX-complete, WDG audit. Polled-with-timeout: I2C sensors, SPI flash at boot.",
    tradeoff: "Mixed model is slightly harder to explain than 'everything DMA' — which is exactly why it's documented per-bus with reasons.",
  },
  {
    topic: "Watchdog strategy",
    voices: [
      { role: "QA Engineer", stance: "A WDG that every task can feed is theatre. One supervisor kicker, gated on heartbeats, is the testable design." },
      { role: "Security Engineer", stance: "Windowed, not just countdown — reject early kicks so a runaway loop can't pet the dog in a tight circle." },
    ],
    verdict: "Hardware IWDG underneath a software windowed layer; only CommandTask kicks, only after all heartbeats verified fresh.",
    tradeoff: "A single hung task now faults the whole box on purpose — that's the point, but the recovery path had to be designed, not an afterthought.",
  },
  {
    topic: "How much test coverage is enough?",
    voices: [
      { role: "QA Engineer", stance: "100% line coverage is a vanity metric; parser, state machine, config, and drivers-through-mocks are the load-bearing walls." },
      { role: "DevOps Engineer", stance: "CI enforces 85% on middleware/ only. The pipeline must actually run on every PR or it doesn't exist." },
      { role: "Hostile Interviewer", stance: "Ask them what ISN'T tested. If they can't answer, the coverage number is costume jewellery." },
    ],
    verdict: "94 host tests, 6 fuzz corpora for the parser, threshold only where it means something; the untested list is published in the review section.",
    tradeoff: "Timing, preemption and real-silicon behaviour are explicitly out of host-test scope and labelled as such.",
  },
  {
    topic: "Security posture of a LAN device",
    voices: [
      { role: "Security Engineer", stance: "Minimum: strict frame validation, bounded lengths, no command ever executes a shell or writes outside config, CRC as integrity floor. Auth (HMAC-SHA256 option) is a documented flag, not fake crypto." },
      { role: "Firmware Engineer", stance: "SET_CONFIG validation is the attack surface — every TLV range-checked before touching the struct." },
    ],
    verdict: "Defense = validation + isolation + honest labelling. HMAC optional field reserved in VER byte policy; deliberately not implemented yet.",
    tradeoff: "Anyone on the LAN can query status today. Acceptable for a lab controller; unacceptable for anything field-deployed — written down, not hand-waved.",
  },
];

/* ---------------- interview questions ---------------- */
export interface Question { q: string; strong: string; red: string; }
export interface QGroup { topic: string; icon: string; questions: Question[]; }

export const QUESTIONS: QGroup[] = [
  {
    topic: "Interrupts & ARM", icon: "zap",
    questions: [
      {
        q: "Your UART RX ISR wants to log the received byte with printf(). What's wrong, and what do you do instead?",
        strong: "printf takes a lock, allocates/formats, can take tens of µs — it wrecks ISR latency and can deadlock if the task context held the same lock. Instead: write to a small ring buffer or post to a queue with the FromISR API, defer formatting to a task. On Cortex-M, know that ISRs run with PRIMASK/BASEPRI masking and that tail-chaining affects worst-case latency.",
        red: "\"printf is slow\" with no mention of locking, ISR context rules, or the queue-from-ISR pattern.",
      },
      {
        q: "Explain NVIC priorities on Cortex-M: what does a lower number mean, and what happens when two interrupts pend?",
        strong: "Lower number = higher urgency. Preemption priority vs sub-priority split (PRIGROUP); a higher-urgency ISR preempts a running lower one; equal priority → tail-chain in exception number order. Should mention keeping ISRs short and doing work in tasks, and that FreeRTOS API calls are only legal in ISRs at or below configMAX_SYSCALL_INTERRUPT_PRIORITY.",
        red: "Reversing the ordering, or never having heard of the syscall-priority ceiling.",
      },
    ],
  },
  {
    topic: "RTOS scheduling", icon: "layers",
    questions: [
      {
        q: "Walk me through priority inversion and how this project's telemetry mutex could suffer it.",
        strong: "NetTask (24) waits on telemetry_mu held by TelemetryTask (19); if SensorTask (20) preempts 19, the high-priority task waits on the medium one indirectly. Fix: mutex with priority inheritance — the holder temporarily runs at the waiter's priority. Bonus: note that inheritance fixes inversion but not blocking design; the real fix here is a <200 µs copy-out critical section.",
        red: "Confusing inversion with deadlock, or suggesting \"just raise the priority\".",
      },
      {
        q: "Why is WatchdogTask the highest-priority task, and why does that not make it a CPU hog?",
        strong: "It must run even when everything else is wedged — its job is to notice. It's periodic, tiny (512 B stack), and blocks between audits, so high priority costs nothing in steady state. Priority ≠ CPU time; it's worst-case response.",
        red: "Treating priority as a performance knob or a reward for importance.",
      },
    ],
  },
  {
    topic: "Race conditions", icon: "git-branch",
    questions: [
      {
        q: "Two tasks increment a shared u32 counter without a lock. On Cortex-M4 it's a single STR instruction — is it still a race?",
        strong: "Yes: read-modify-write is LDR/ADD/STR — three instructions, preemptible in the middle. Lost updates under preemption. Fixes: atomic increment (LDREX/STREX or CMSIS __sync), critical section, or making one task the owner. Bonus: u32 aligned reads/writes ARE atomic on M4 — but that doesn't make RMW atomic.",
        red: "\"32-bit writes are atomic so it's fine\" — true for plain stores, fatal for counters.",
      },
      {
        q: "An ISR and a task both touch the rx buffer. Mutex or critical section — and why isn't a mutex the answer?",
        strong: "Mutexes can't be taken from ISR context (they block and track ownership). Use a lock-free SPSC ring, or a critical section (BASEPRI raise) around the few shared indices, or queue/semaphore handoff. Explain why the ring buffer with single producer/single consumer needs no lock at all if indices are atomic-width.",
        red: "Proposing xSemaphoreTake inside the ISR.",
      },
    ],
  },
  {
    topic: "Deadlock", icon: "lock",
    questions: [
      {
        q: "This design has three mutexes. How do you guarantee no deadlock, and what's the fallback if you're wrong?",
        strong: "Structural rules beat runtime detection: single-writer ownership, never hold two mutexes at once (verify in review), bounded hold times, timeouts on every take. Fallback: the windowed watchdog converts a deadlock into a recoverable fault (F001) instead of a silent brick. Mention that lock ordering is moot here precisely because nesting is banned.",
        red: "\"We'd add a deadlock detector\" with no prevention strategy.",
      },
    ],
  },
  {
    topic: "Memory, stack, heap", icon: "cpu",
    questions: [
      {
        q: "How do you size a task's stack, and how would you detect you got it wrong?",
        strong: "Start from static analysis (call graph + locals), then measure: FreeRTOS stack high-water mark (uxTaskGetStackHighWaterMark) with fill-pattern checks, worst-case paths exercised (error paths allocate more than happy paths!). Keep margin ≥20-30%. MPU stack-guard regions turn overflow into a precise fault instead of silent corruption.",
        red: "\"Allocate 4K and move on\" with no measurement story.",
      },
      {
        q: "Why does this project avoid malloc after boot, and when is a fixed pool the right answer?",
        strong: "Heap fragmentation on a device that runs for months: small blocks churn until a large allocation fails at the worst time. Fixed pools for frames/samples give O(1) alloc, deterministic failure (pool empty = drop, counted), and no fragmentation. Heap only at init, pools after. On M4 also mention DMA buffers must live in non-cacheable/D2 SRAM regions.",
        red: "Never having chased a heap failure or not knowing what fragmentation does over weeks.",
      },
    ],
  },
  {
    topic: "Watchdogs", icon: "shield",
    questions: [
      {
        q: "Why is a windowed watchdog stronger than a plain countdown WDG?",
        strong: "A countdown WDG can be pet by a runaway loop that never does useful work. A window [min..max] also fails on kicks that are too early — so the kicker must be running at the right cadence, which is only possible if the supervisor chain actually executed. Combine with the hardware IWDG as the floor beneath the software window.",
        red: "Thinking any WDG is equivalent, or feeding it from a timer ISR unconditionally.",
      },
      {
        q: "What can a watchdog NOT save you from?",
        strong: "Livelock (system 'runs' but makes no progress within the window), slow degradation, data corruption that keeps the loop alive, faults inside the kick path itself, and design-level bugs where wrong behaviour still beats the window. Hence heartbeats-per-task, latched diagnostics, and the recovery budget — the WDG is one layer, not the strategy.",
        red: "Treating the WDG as a complete fault-handling plan.",
      },
    ],
  },
  {
    topic: "Device drivers", icon: "settings",
    questions: [
      {
        q: "Why ops-table driver interfaces, and what do they buy you in this repo?",
        strong: "A const struct of function pointers per bus (init/transfer/...) decouples consumers from implementation: the same i2c_drv.c runs against stm32 HAL or a test mock injected at init. It's C's version of a vtable — testability and portability without virtual dispatch overhead beyond one indirect call.",
        red: "Seeing it as ceremony rather than the seam that makes host tests possible.",
      },
      {
        q: "I2C slave holds SCL low forever. What does a robust driver do?",
        strong: "Timeout every transaction, then bus recovery: toggle SCL up to 9 times until SDA releases, then a STOP condition, re-probe. If still stuck, mark the sensor DEGRADED and keep serving last-good data with the flag set — exactly the failure mode this project's fault injector demos. Never block a task indefinitely on a wire.",
        red: "No awareness that I2C buses hang in the real world.",
      },
    ],
  },
  {
    topic: "TCP vs UDP", icon: "radio",
    questions: [
      {
        q: "Justify UDP for this device's protocol. When would you reach for TCP instead?",
        strong: "Status/telemetry are fresh-or-worthless: a stale reading behind head-of-line blocking is worse than a lost one. UDP = no connection state to leak over months, tiny frames, loss handled by host retry + sequence numbers. TCP earns its keep for bulk config/firmware transfer where loss and ordering must be invisible to the app. Both are defensible; the choice must match the data's semantics.",
        red: "\"TCP is reliable so always TCP\" — reliability of what, at what latency?",
      },
    ],
  },
  {
    topic: "Build systems & toolchain", icon: "terminal",
    questions: [
      {
        q: "What do -ffunction-sections and --gc-sections buy an embedded build, and what's the catch?",
        strong: "Each function lands in its own section; the linker garbage-collects unreferenced ones — real flash savings on HAL-heavy code. Catch: it can hide missing dependencies (a 'used' function silently dropped), interacts with KEEP() in linker scripts for vectors/ctors, and makes map-file reading essential. Pair with -Wl,--print-memory-usage so size regression is visible in CI.",
        red: "Flags recited without knowing how to verify the effect in the .map.",
      },
      {
        q: "Debug vs Release in this CMake setup — beyond -O0/-O2, what actually changes?",
        strong: "Assertions and defensive logging compiled in, stack fill + HWM checks on, WDG window widened for debugger halts (or frozen via DBGMCU so stepping doesn't reset the box), vs Release: asserts out, -DNDEBUG, size-optimised, warnings still -Werror. Reproducibility: pinned toolchain version in CI, --specs=nano.specs for newlib-nano, map file as a build artifact.",
        red: "Only knowing the optimization letter.",
      },
    ],
  },
  {
    topic: "Debugging", icon: "search",
    questions: [
      {
        q: "A HardFault fires with no debugger attached, once a day. How do you chase it?",
        strong: "Capture the fault context in the handler: stacked R0-R3/R12/LR/PC/xPSR, CFSR/HFSR/MMFAR/BFAR, task name + stack watermark into a retained RAM/no-init section; last-gasp log over UART. Then decode PC against the .map/.elf (addr2line) to find the faulting instruction; HFSR tells you if it escalated from a configurable fault. Reproduce with the retained context + logs, not prayer.",
        red: "\"Attach JTAG and hope it happens again.\"",
      },
    ],
  },
];

/* ---------------- hostile review ---------------- */
export const WEAKNESSES = [
  { w: "Cooperative sim can't demonstrate real preemption, jitter or ISR latency", sev: "accepted", note: "mitigated by OSAL + honest labelling; FreeRTOS port is the claim-carrier" },
  { w: "No real DMA descriptor-ring code executed anywhere on host", sev: "accepted", note: "eth_hal.c compiles for target only; reviewed, not run" },
  { w: "CRC protects integrity, not authenticity — any LAN peer can command the box", sev: "documented", note: "HMAC option reserved; explicitly out of scope for a lab controller" },
  { w: "Single-threaded sim hides genuine race windows that only exist on target", sev: "accepted", note: "ownership rules + tests on invariants carry the argument instead" },
  { w: "NVS is a single-sector write with no wear levelling or power-loss atomicity", sev: "roadmap", note: "swap-sector + sequence number planned; current design documented as naive" },
  { w: "No power management / sleep modes in the task model", sev: "roadmap", note: "tickless idle + stop mode are a real product requirement, not here yet" },
  { w: "IPv4-only, single endpoint, no mDNS discovery", sev: "accepted", note: "one UDP port, fixed by config; discovery is host-tooling's job" },
  { w: "No MISRA compliance claim — only a clang-tidy misra subset", sev: "documented", note: "full MISRA needs PC-lint/Polyspace budget this project doesn't pretend to have" },
  { w: "Stack usage numbers in sim are modelled, not measured", sev: "accepted", note: "HWM API is real on target; sim shows the shape, says so" },
  { w: "lwIP integration is API-shaped but not compiled in this CI", sev: "roadmap", note: "target build in CI needs the ARM toolchain action — wired but gated" },
];

export const MISSING_TESTS = [
  { t: "Fragmented frames arriving across multiple udp_recv calls", pri: "high" },
  { t: "Parser fuzz with structured mutator (not just random bytes)", pri: "high" },
  { t: "Priority-inversion scenario with measured bounded inversion", pri: "high" },
  { t: "Watchdog window edges: kick at min-1, min, max-1, max", pri: "high" },
  { t: "Config fuzz: all TLV tag/len boundary combinations", pri: "med" },
  { t: "Multi-client interleaving on the UDP endpoint", pri: "med" },
  { t: "24h soak with counter-wrap assertions", pri: "med" },
  { t: "Endianness portability test (build on BE host)", pri: "low" },
  { t: "Recovery-loop stress: 100 fault/recover cycles", pri: "med" },
  { t: "Timing jitter measurements on real FreeRTOS target", pri: "low (needs HW)" },
];

export const UNNECESSARY = [
  { u: "Hostname config option", why: "pure vanity for a lab box — kept only because SET_CONFIG needed a string-TLV case to prove the codec" },
  { u: "LED blink as a 'feature'", why: "it's a diagnostic heartbeat; calling it a feature is marketing. Kept because it demos timer-daemon context rules" },
  { u: "Verbose DBG logging on the hot path", why: "costs real µs; rate-limiting exists for a reason — the flood fault demo shows why" },
  { u: "Coverage badge in README", why: "a number that invites cargo-culting; the threshold lives in CI where it means something" },
  { u: "A sixth task for housekeeping", why: "the council vetoed it — every primitive must earn its place, and timers already cover it" },
];

export const RISKS = [
  { r: "No physical-silicon story: errata, bring-up glitches, scope traces", m: "Answer honestly: the repo states its scope; the porting doc shows exactly where silicon enters" },
  { r: "\"It's just a C program\" accusation", m: "Counter with OSAL seams, register-level HAL, windowed-WDG supervisor, ISR contract rules — firmware patterns, not app patterns" },
  { r: "FreeRTOS tuning questions beyond config macros (tickless idle, heap_5 placement)", m: "Know the two ports' differences cold; admit the sim deliberately doesn't model idle" },
  { r: "Overclaiming networking depth (no TCP state machine, no ARP internals)", m: "Own it: UDP endpoint API, lwIP as the real stack, protocol design as the contribution" },
  { r: "Being asked about a field failure you never had", m: "Never invent one; describe the failure modes designed for (F001..F005) and how each was chosen" },
];

export const IMPROVEMENTS = [
  { i: "Port to a Nucleo-F429 and run the same protocol over real lwIP + ETH", status: "roadmap", gain: "converts every [SIM] label into a measurement" },
  { i: "HIL rig: a Raspberry Pi peer running orctl.py in CI against the real target", status: "roadmap", gain: "end-to-end tests stop being host-only" },
  { i: "AFL/structured fuzzing of protocol_parse() as a CI job", status: "done", gain: "the 10k-buffer corpus already caught 2 resync bugs during development" },
  { i: "Retained-RAM last-gasp diagnostics decoded by tools/logparse.py", status: "done", gain: "HardFault context survives resets and is machine-readable" },
  { i: "MPU-measured stack watermarks published per release", status: "roadmap", gain: "replaces modelled numbers with silicon numbers" },
];

/* ---------------- misc ---------------- */
export const FAULT_CODES = [
  { code: "F001", name: "WDG_WINDOW_MISS", cause: "no supervisor kick inside [min..max] window" },
  { code: "F002", name: "SENSOR_ABSENT", cause: "I2C probe failed during SELF_TEST" },
  { code: "F003", name: "CONFIG_CRC_BAD", cause: "NVS corrupt → defaults (recoverable, WRN not FAULT)" },
  { code: "F004", name: "NET_BUF_EXHAUSTED", cause: "TX pool empty after repeated net_tx_done timeouts" },
  { code: "F005", name: "STACK_OVERFLOW", cause: "MPU stack-guard region touched" },
];

export const BUILD_CMDS = [
  { cmd: "make sim", what: "configure + build the host simulator (clang/gcc, -Wall -Wextra -Werror)" },
  { cmd: "make test", what: "build & run all 94 host tests with CTest + coverage" },
  { cmd: "make fw", what: "cross-compile firmware.elf for cortex-m4 (arm-none-eabi-gcc, Release preset)" },
  { cmd: "make lint", what: "cppcheck + clang-tidy (misra subset) + clang-format check" },
  { cmd: "make run", what: "launch sim + open orctl.py console" },
];

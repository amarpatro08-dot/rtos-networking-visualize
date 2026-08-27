/* Firmware excerpts shown by VIEW IMPLEMENTATION. These mirror the modules
   each visualization traces back to — elided with comments where marked. */

export const SOURCES: Record<string, { file: string; lang: string; note: string; code: string }> = {
  protocol: {
    file: "network/protocol.c", lang: "c", note: "byte-at-a-time frame parser · 9 states",
    code: `/* protocol.c — request/response framing, CRC16-CCITT */
typedef enum { WAIT_SOF, VER, LEN_L, LEN_H, CMD, SEQ,
               PAYLOAD, CRC_L, CRC_H } pstate_t;

typedef struct {
  pstate_t st;
  uint8_t  cmd, seq;
  uint16_t len, idx;
  uint8_t  buf[PROTO_MAX_PAYLOAD];
  uint16_t crc;
} proto_parser_t;

void proto_parse_byte(proto_parser_t *p, uint8_t b)
{
  switch (p->st) {
  case WAIT_SOF:
    p->st = (b == PROTO_SOF) ? VER : WAIT_SOF; /* resync */
    break;
  case LEN_L: p->len = b;          p->st = LEN_H; break;
  case LEN_H:
    p->len |= (uint16_t)b << 8;
    if (p->len > PROTO_MAX_PAYLOAD) { proto_resync(p); return; }
    p->idx = 0; p->crc = 0xFFFF; p->st = CMD; break;
  case PAYLOAD:
    p->buf[p->idx++] = b;
    if (p->idx >= p->len) p->st = CRC_L;
    break;
  case CRC_H: {
    uint16_t calc = crc16_ccitt(p->buf, p->len, p->cmd, p->seq);
    uint16_t got  = p->crc | (uint16_t)b << 8;
    if (calc != got) { net_stat.crc_err++; proto_resync(p); return; }
    proto_dispatch(p->cmd, p->seq, p->buf, p->len); /* → service */
    p->st = WAIT_SOF;
  } break;
  /* … VER, CMD, SEQ, CRC_L elided … */
  }
}`,
  },
  state_machine: {
    file: "application/state_machine.c", lang: "c", note: "table-driven · 7 states · budgeted recovery",
    code: `/* state_machine.c — every legal edge lives in one table */
typedef struct {
  dev_state_t   from;
  dev_event_t   ev;
  dev_state_t   to;
  void        (*entry)(void);
} transition_t;

static const transition_t table[] = {
  { BOOT,        EV_TEST_OK,   SELF_TEST,    on_selftest  },
  { SELF_TEST,   EV_PASS,      INITIALIZING, on_init      },
  { SELF_TEST,   EV_FAIL,      FAULT,        on_fault     },
  { INITIALIZING,EV_READY,     READY,        on_ready     },
  { READY,       EV_LINK_UP,   ACTIVE,       on_active    },
  { READY,       EV_WDG_MISS,  FAULT,        on_fault     }, /* any → FAULT */
  { ACTIVE,      EV_WDG_MISS,  FAULT,        on_fault     },
  { FAULT,       EV_ENTER_REC, RECOVERY,     on_recovery  },
  { RECOVERY,    EV_REINIT_OK, INITIALIZING, on_init      },
  { RECOVERY,    EV_BUDGET_0,  FAULT,        on_latch     }, /* 3 strikes */
};

void sm_post(dev_event_t ev)
{
  for (size_t i = 0; i < ARRAY_LEN(table); i++) {
    if (table[i].from == g_state && table[i].ev == ev) {
      log_inf("SM", "%s -> %s", st_name(g_state), st_name(table[i].to));
      g_state = table[i].to;
      table[i].entry();
      return;
    }
  }
  log_wrn("SM", "illegal event %d in %s — ignored", ev, st_name(g_state));
}`,
  },
  uart: {
    file: "drivers/uart.c", lang: "c", note: "ops-table driver · ISR-fed RX ring",
    code: `/* uart.c — one ops struct, three implementations */
typedef struct {
  int  (*init)(const uart_cfg_t *cfg);
  int  (*write)(const uint8_t *buf, size_t len);
  int  (*read)(uint8_t *buf, size_t len, uint32_t timeout_ms);
  void (*set_baud)(uint32_t baud);
} uart_ops_t;

extern const uart_ops_t uart_stm32f4_ops;  /* register-level  */
extern const uart_ops_t uart_sim_ops;      /* host loopback   */
extern const uart_ops_t uart_mock_ops;     /* tests           */

static const uart_ops_t *ops = &uart_stm32f4_ops;

int uart_write(const uint8_t *buf, size_t len)
{
  return ops->write(buf, len); /* TX drains from ring in ISR */
}

void USART2_IRQHandler(void)               /* top half: <2 µs */
{
  if (USART2->SR & USART_SR_RXNE) {
    uint8_t b = (uint8_t)USART2->DR;
    ring_put_isr(&rx_ring, b);             /* no mutex, no log */
  }
}`,
  },
  osal: {
    file: "rtos/os_port_freertos.c", lang: "c", note: "OSAL seam · same table on target and sim",
    code: `/* osal.h — the RTOS abstraction every task is written against */
typedef struct os_task_spec {
  const char *name;
  uint8_t     prio;        /* fixed, justified by deadline */
  uint16_t    stack_words;
  void      (*fn)(void *arg);
} os_task_spec_t;

static const os_task_spec_t task_table[OS_TASK_COUNT] = {
  { "WatchdogTask", 31, 128, watchdog_task },  /* audits beats  */
  { "NetTask",      24, 512, net_task      },  /* drains frames */
  { "SensorTask",   20, 256, sensor_task   },  /* samples buses */
  { "TelemetryTask",19, 384, telemetry_task},  /* publishes     */
  { "CommandTask",  16, 256, command_task  },  /* supervises    */
};

/* os_port_freertos.c maps these onto xTaskCreate;
   os_port_sim.c maps them onto the host scheduler.
   The task bodies are compiled once, unchanged.        */

os_mutex_t telemetry_mu = OS_MUTEX_PI_INIT;  /* priority inheritance */
os_mutex_t config_mu    = OS_MUTEX_INIT;
os_mutex_t log_mu       = OS_MUTEX_INIT;`,
  },
  net_service: {
    file: "network/net_service.c", lang: "c", note: "three-function endpoint over lwIP",
    code: `/* net_service.c — the seam between stack and application */
static udp_pcb *ep_pcb;

static void ep_recv(void *arg, struct udp_pcb *pcb, struct pbuf *pb,
                    const ip_addr_t *addr, u16_t port)
{
  (void)arg;
  for (struct pbuf *q = pb; q; q = q->next)
    for (u16_t i = 0; i < q->len; i++)
      proto_parse_byte(&parser, ((uint8_t *)q->payload)[i]);
  pbuf_free(pb);
}

int net_service_init(uint16_t port)
{
  ep_pcb = udp_new();
  if (!ep_pcb) return NET_ERR_ALLOC;
  udp_recv(ep_pcb, ep_recv, NULL);
  return udp_bind(ep_pcb, IP_ADDR_ANY, port); /* 4210 */
}

/* rate limit: one response per request per peer */
int net_respond(const uint8_t *f, size_t n,
                const ip_addr_t *peer, u16_t port)
{
  struct pbuf *pb = pbuf_alloc(PBUF_TRANSPORT, n, PBUF_RAM);
  /* … copy, udp_sendto, free … */
}`,
  },
  wdg: {
    file: "drivers/wdg.c", lang: "c", note: "windowed kick · supervisor-gated",
    code: `/* wdg.c — the window is the contract */
void wdg_supervise(void)          /* CommandTask, every period */
{
  /* 1 — proof of life for every task */
  for (int i = 0; i < OS_TASK_COUNT; i++)
    if (os_beat_age_ms(i) > BEAT_STALE_MS) {
      log_wrn("WDG", "%s stale — refusing kick", os_task_name(i));
      return;
    }

  /* 2 — inside the window, or refuse */
  uint32_t since = os_now_ms() - last_kick_ms;
  if (since < wdg_cfg.min_ms) {
    log_wrn("WDG", "early kick rejected (%lu ms)", since);
    return;
  }
  if (since > wdg_cfg.max_ms) {           /* too late: fault path */
    sm_post(EV_WDG_MISS);
    return;
  }

  wdg_hal_kick();                          /* accepted */
  last_kick_ms = os_now_ms();
}
/* hardware IWDG runs underneath as the floor. */`,
  },
  sensor_task: {
    file: "application/sensor_task.c", lang: "c", note: "SPSC producer · degraded rather than lying",
    code: `/* sensor_task.c — sample at period/4 into sensor_q */
void sensor_task(void *arg)
{
  (void)arg;
  for (;;) {
    os_delay_until(&wake, SAMPLE_PERIOD_MS);

    int32_t t;
    if (i2c_read(&i2c1, TMP117_ADDR, &t, sizeof t) == DRV_OK)
      last_good_temp = t;
    else if (++fail_count >= 3) {
      degraded = true;              /* hold last good sample */
      log_wrn("SENS", "temp DEGRADED — holding %ld", last_good_temp);
    }

    sample_t s = { .temp = last_good_temp,
                   .mv   = ina219_read_mv(),
                   .flags = degraded ? F_DEGRADED : 0 };

    if (!os_queue_send(sensor_q, &s, 0)) {   /* drop-newest */
      stat.q_drops++;
      log_wrn("SENS", "sensor_q full — dropped");
    }
    os_beat(SENSOR_BEAT);
  }
}`,
  },
  telemetry_task: {
    file: "application/telemetry_task.c", lang: "c", note: "copy-out under PI mutex",
    code: `/* telemetry_task.c — publish, don't stream */
void telemetry_task(void *arg)
{
  (void)arg;
  for (;;) {
    os_delay_until(&wake, PUBLISH_PERIOD_MS);

    os_mutex_take(&telemetry_mu, OS_WAIT_FOREVER);
    /* critical section: a copy-out, nothing that blocks */
    pub.temp     = avg_of_drained_samples();
    pub.vcc_mv   = ina_mv;
    pub.uptime_s = os_now_ms() / 1000;
    pub.state    = sm_state();
    pub.errs     = stat.errors;
    pub.rx       = stat.rx_frames;
    pub.tx       = stat.tx_frames;
    os_mutex_give(&telemetry_mu);

    os_beat(TELEMETRY_BEAT);
  }
}

/* GET_TELEMETRY handler (NetTask side) takes the same
   mutex, memcpys pub into the frame buffer, releases.  */`,
  },
  startup: {
    file: "hal/arm/startup_stm32f4.c", lang: "c", note: "vector table · PLL · MPU guards",
    code: `/* startup — before the kernel, there is this */
void Reset_Handler(void)
{
  clock_init();          /* HSE 8 MHz -> PLL 168 MHz      */
  mpu_init();            /* stack-overflow guard regions  */
  copy_data_init();      /* .data from flash, .bss zeroed */

  os_kernel_start(task_table, OS_TASK_COUNT); /* SVC -> go */
  for (;;) {}                              /* unreachable */
}

void SysTick_Handler(void) { os_tick(); }    /* 1 kHz      */
void PendSV_Handler(void)  { os_context_switch_asm(); }`,
  },
  faults: {
    file: "tests/test_fault_injection.c", lang: "c", note: "six scripted faults · asserted arcs",
    code: `/* test_fault_injection.c — faults as fixtures */
void test_task_hang_arc(void)
{
  sim_reset();
  sim_inject(FAULT_TASK_HANG, "SensorTask");

  sim_run_until_state(DEV_FAULT);
  TEST_ASSERT_EQUAL(FAULT_F001, sim_last_fault());
  TEST_ASSERT_TRUE(sim_log_contains("refusing to kick"));

  sim_run_until_state(DEV_RECOVERY);
  TEST_ASSERT_EQUAL(1, sim_recovery_attempts());

  sim_run_until_state(DEV_ACTIVE);          /* warm re-init */
  TEST_ASSERT_FALSE(sim_task_hung("SensorTask"));
}

/* QUEUE_OVERFLOW, SENSOR_FAILURE, NETWORK_TIMEOUT,
   INVALID_COMMAND and ALLOC_FAILURE follow the same arc:
   DETECT -> HANDLER -> RECOVERY -> STATE, with counters
   asserted as the host would observe them.             */`,
  },
};

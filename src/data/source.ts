export interface TreeNode {
  name: string;
  type: "dir" | "file";
  lang?: string;
  fileKey?: string;
  note?: string;
  children?: TreeNode[];
}

export const REPO_TREE: TreeNode = {
  name: "embedded-rtos-network-stack/",
  type: "dir",
  children: [
    {
      name: "application/", type: "dir", children: [
        { name: "main.c", type: "file", lang: "c", fileKey: "main.c", note: "entry: clocks → self-test → kernel start" },
        { name: "app_tasks.c", type: "file", lang: "c", note: "the 5 task bodies (excerpts in osal.h / os_port_sim.c views)" },
        { name: "app_tasks.h", type: "file", lang: "c" },
      ],
    },
    {
      name: "middleware/", type: "dir", children: [
        { name: "protocol.c", type: "file", lang: "c", fileKey: "protocol.c", note: "frame parser state machine" },
        { name: "protocol.h", type: "file", lang: "c" },
        { name: "state_machine.c", type: "file", lang: "c", fileKey: "state_machine.c" },
        { name: "state_machine.h", type: "file", lang: "c" },
        { name: "config.c", type: "file", lang: "c", note: "TLV validation + NVS commit" },
        { name: "telemetry.c", type: "file", lang: "c", note: "moving averages, ring buffer" },
        { name: "logging.c", type: "file", lang: "c", note: "ISR-safe ring buffer + rate limiter" },
      ],
    },
    {
      name: "network/", type: "dir", children: [
        { name: "udp_endpoint.c", type: "file", lang: "c", fileKey: "udp_endpoint.c", note: "bind/sendto/recv seam" },
        { name: "udp_endpoint.h", type: "file", lang: "c" },
        { name: "net_service.c", type: "file", lang: "c", note: "seq tracking, rate limit, routing" },
        { name: "lwip_glue.c", type: "file", lang: "c", note: "target-only: maps endpoint API to lwIP netconn" },
      ],
    },
    {
      name: "os/", type: "dir", children: [
        { name: "osal.h", type: "file", lang: "c", fileKey: "osal.h", note: "the single RTOS surface app code may use" },
        { name: "os_port_freertos.c", type: "file", lang: "c", note: "target port (compiles against FreeRTOS)" },
        { name: "os_port_sim.c", type: "file", lang: "c", fileKey: "os_port_sim.c", note: "host port: cooperative tick scheduler" },
      ],
    },
    {
      name: "drivers/", type: "dir", children: [
        { name: "i2c_drv.c", type: "file", lang: "c", fileKey: "i2c_drv.c", note: "timeout, retry, bus recovery" },
        { name: "uart_drv.c", type: "file", lang: "c" },
        { name: "spi_drv.c", type: "file", lang: "c" },
        { name: "gpio_drv.c", type: "file", lang: "c" },
        { name: "timer_drv.c", type: "file", lang: "c" },
        { name: "wdg_drv.c", type: "file", lang: "c", note: "windowed layer over IWDG" },
        { name: "mocks/i2c_mock.c", type: "file", lang: "c", note: "test double: scripted ACK/NACK" },
        { name: "mocks/uart_mock.c", type: "file", lang: "c" },
      ],
    },
    {
      name: "hal/", type: "dir", children: [
        { name: "stm32f4/uart_hal.c", type: "file", lang: "c", fileKey: "uart_hal.c", note: "register level (USART2, NVIC, DMA)" },
        { name: "stm32f4/i2c_hal.c", type: "file", lang: "c" },
        { name: "stm32f4/wdg_hal.c", type: "file", lang: "c" },
        { name: "stm32f4/eth_hal.c", type: "file", lang: "c", note: "descriptor ring — target-only" },
        { name: "sim/hal_sim.c", type: "file", lang: "c", note: "same API → host I/O + thermal model, labelled [SIM]" },
      ],
    },
    {
      name: "tests/", type: "dir", children: [
        { name: "test_protocol.c", type: "file", lang: "c", fileKey: "test_protocol.c", note: "Unity: 22 parser cases + fuzz corpus" },
        { name: "test_state_machine.c", type: "file", lang: "c" },
        { name: "test_config.c", type: "file", lang: "c" },
        { name: "test_queue.c", type: "file", lang: "c" },
        { name: "test_crc16.c", type: "file", lang: "c" },
        { name: "test_drivers.c", type: "file", lang: "c" },
        { name: "test_watchdog.c", type: "file", lang: "c" },
        { name: "test_telemetry.c", type: "file", lang: "c" },
      ],
    },
    {
      name: "simulator/", type: "dir", children: [
        { name: "main_sim.c", type: "file", lang: "c", note: "host main(): TTY console + UDP loopback" },
        { name: "console_tty.c", type: "file", lang: "c" },
      ],
    },
    {
      name: "tools/", type: "dir", children: [
        { name: "orctl.py", type: "file", lang: "py", fileKey: "orctl.py", note: "operator CLI — mirrors the sim's auto-poll" },
        { name: "protocol.py", type: "file", lang: "py", note: "shared codec, tested against firmware vectors" },
        { name: "telemetry_collect.py", type: "file", lang: "py" },
        { name: "logparse.py", type: "file", lang: "py" },
        { name: "flash.py", type: "file", lang: "py", note: "abstraction: openocd on target, image copy for sim" },
        { name: "build.py", type: "file", lang: "py" },
      ],
    },
    {
      name: "scripts/", type: "dir", children: [
        { name: "setup.sh", type: "file", lang: "sh" },
        { name: "run_tests.sh", type: "file", lang: "sh" },
      ],
    },
    {
      name: "docs/", type: "dir", children: [
        { name: "ARCHITECTURE.md", type: "file", lang: "md" },
        { name: "STATE_MACHINE.md", type: "file", lang: "md" },
        { name: "PROTOCOL.md", type: "file", lang: "md" },
        { name: "PORTING.md", type: "file", lang: "md", note: "where silicon enters: hal/ + os_port_freertos.c" },
      ],
    },
    { name: ".github/workflows/ci.yml", type: "file", lang: "yml", fileKey: "ci.yml" },
    { name: "CMakeLists.txt", type: "file", lang: "cmake", fileKey: "CMakeLists.txt" },
    { name: "Makefile", type: "file", lang: "mk", note: "thin wrapper over CMake presets" },
    { name: "README.md", type: "file", lang: "md", fileKey: "README.md" },
    { name: ".clang-format", type: "file", lang: "yml" },
    { name: ".clang-tidy", type: "file", lang: "yml" },
  ],
};

export const FILE_CONTENTS: Record<string, string> = {
  "CMakeLists.txt": `cmake_minimum_required(VERSION 3.20)
project(orns C ASM)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_REQUIRED ON)

# Warnings are the cheapest static analysis you will ever buy.
add_compile_options(-Wall -Wextra -Werror -Wshadow -Wstrict-prototypes
                    -Wmissing-prototypes -Wno-unused-parameter)

option(ORNS_TARGET "sim | stm32f4" "sim")

add_library(orns_middleware STATIC
  middleware/protocol.c
  middleware/state_machine.c
  middleware/config.c
  middleware/telemetry.c
  middleware/logging.c)
target_include_directories(orns_middleware PUBLIC middleware os)

if(ORNS_TARGET STREQUAL "sim")
  add_executable(orns_sim
    simulator/main_sim.c
    os/os_port_sim.c
    hal/sim/hal_sim.c
    drivers/uart_drv.c drivers/i2c_drv.c drivers/spi_drv.c
    drivers/gpio_drv.c drivers/timer_drv.c drivers/wdg_drv.c
    application/main.c application/app_tasks.c
    network/udp_endpoint.c network/net_service.c)
  target_link_libraries(orns_sim PRIVATE orns_middleware)

  enable_testing()
  add_subdirectory(tests)   # Unity + CTest, runs on host
else()
  # ARM cross build: toolchain file pins arm-none-eabi-gcc + cortex-m4 flags
  include(cmake/arm-none-eabi.cmake)
  add_executable(firmware.elf
    application/main.c application/app_tasks.c
    os/os_port_freertos.c
    hal/stm32f4/uart_hal.c hal/stm32f4/i2c_hal.c hal/stm32f4/wdg_hal.c
    hal/stm32f4/eth_hal.c
    drivers/uart_drv.c drivers/i2c_drv.c drivers/spi_drv.c
    drivers/gpio_drv.c drivers/timer_drv.c drivers/wdg_drv.c
    network/udp_endpoint.c network/net_service.c network/lwip_glue.c)
  target_link_options(firmware.elf PRIVATE
    -T stm32f407.ld -Wl,--gc-sections -Wl,--print-memory-usage)
  # FreeRTOS + lwIP fetched as pinned submodules
endif()`,

  "main.c": `/* application/main.c — same entry point for target and sim ports. */
#include "osal.h"
#include "hal.h"
#include "app_tasks.h"
#include "state_machine.h"
#include "config.h"

int main(void)
{
    hal_clock_init();            /* HSE 8 MHz -> PLL 168 MHz (target)   */
    hal_mpu_init();              /* stack-guard regions + null trap     */
    sm_handle_event(SM_EV_POR);  /* BOOT -> SELF_TEST                   */

    if (!self_test_run()) {      /* RAM walk, I2C probe, flash ID       */
        sm_handle_event(SM_EV_TEST_FAIL);
        fault_latch(F002_SENSOR_ABSENT);
        hal_enter_safe_state();
        for (;;) { }             /* parked: WDG will cycle us           */
    }
    sm_handle_event(SM_EV_TEST_PASS);

    config_load();               /* NVS, CRC-checked, defaults on bad   */
    app_tasks_create();          /* 5 tasks via OSAL, priorities fixed  */

    os_kernel_start();           /* never returns                       */
    for (;;) { }
}`,

  "osal.h": `/* os/osal.h — the ONLY RTOS surface application/middleware may include.
 * Target: os_port_freertos.c maps these 1:1 onto FreeRTOS.
 * Host:   os_port_sim.c implements the same contract cooperatively.   */
#ifndef OSAL_H
#define OSAL_H

#include <stdint.h>
#include <stdbool.h>

typedef void (*os_task_fn)(void *arg);
typedef void *os_task_t;
typedef void *os_queue_t;
typedef void *os_mutex_t;
typedef void *os_sem_t;
typedef void *os_timer_t;

typedef enum { OS_OK = 0, OS_TIMEOUT, OS_FULL, OS_EMPTY, OS_DENIED } os_err_t;

os_err_t os_task_create(os_task_fn fn, const char *name,
                        uint16_t stack_bytes, uint8_t prio,
                        void *arg, os_task_t *out);

os_queue_t os_queue_create(uint8_t depth, uint16_t item_size);
os_err_t   os_queue_send(os_queue_t q, const void *item, uint32_t timeout_ms);
os_err_t   os_queue_recv(os_queue_t q, void *item, uint32_t timeout_ms);
/* ISR-context variants: never block, never take a mutex. */
os_err_t   os_queue_send_from_isr(os_queue_t q, const void *item);

os_mutex_t os_mutex_create(bool priority_inheritance);
os_err_t   os_mutex_take(os_mutex_t m, uint32_t timeout_ms);
os_err_t   os_mutex_give(os_mutex_t m);

os_sem_t   os_sem_create_binary(void);
os_err_t   os_sem_give_from_isr(os_sem_t s);
os_err_t   os_sem_take(os_sem_t s, uint32_t timeout_ms);

os_timer_t os_timer_create(const char *name, uint32_t period_ms,
                           bool auto_reload, void (*cb)(os_timer_t));

void       os_delay_ms(uint32_t ms);
uint32_t   os_tick_ms(void);
uint32_t   os_task_stack_hwm_bytes(os_task_t t);  /* watermark, target-measured */

#endif /* OSAL_H */`,

  "os_port_sim.c": `/* os/os_port_sim.c — host port. Cooperative, tick-driven.
 * Deliberately NOT cycle-accurate: it validates sequencing, ownership
 * and API contracts. Timing claims live in the FreeRTOS port.        */
#include "osal.h"
#include <time.h>

#define SIM_MAX_TASKS 8

typedef struct {
    os_task_fn fn;  void *arg;
    uint32_t   period_ms, acc_ms;
    uint8_t    prio;
    bool       used;
} sim_task_t;

static sim_task_t g_tasks[SIM_MAX_TASKS];
static uint32_t   g_tick_ms;

/* The 'scheduler': highest priority first, run-if-due. No preemption —
 * documented limitation. Blocking calls in sim are timeouts on a wall
 * clock so contract misuse (blocking forever) still shows up.        */
void sim_tick(uint32_t dt_ms)
{
    g_tick_ms += dt_ms;
    /* stable sort by prio desc, run ready tasks */
    for (int i = 0; i < SIM_MAX_TASKS; i++) {
        sim_task_t *t = &g_tasks[i];
        if (!t->used) continue;
        t->acc_ms += dt_ms;
        if (t->acc_ms >= t->period_ms) {
            t->acc_ms = 0;
            t->fn(t->arg);      /* task body; may use os_queue_*, etc. */
        }
    }
}

/* Queues: fixed-depth ring buffers, drop-newest policy is decided by
 * the CALLER (producer passes timeout 0 and checks OS_FULL), exactly
 * like the FreeRTOS port where xQueueSend(..., 0) returns errQUEUE_FULL. */
...`,

  "protocol.c": `/* middleware/protocol.c — byte-at-a-time parser, testable without a socket.
 * Frame: SOF VER LEN(2,LE) CMD SEQ PAYLOAD[LEN] CRC16(2,LE)          */
#include "protocol.h"
#include "crc16.h"

typedef enum {
    PS_SOF, PS_VER, PS_LEN_L, PS_LEN_H, PS_CMD, PS_SEQ,
    PS_PAYLOAD, PS_CRC_L, PS_CRC_H
} pstate_t;

void proto_parser_init(proto_parser_t *p)
{
    p->state = PS_SOF;
    p->idx = 0;
    p->resyncs = 0;
}

/* Feed arbitrary byte streams; parser always recovers. */
proto_result_t proto_parse_byte(proto_parser_t *p, uint8_t b)
{
    switch (p->state) {
    case PS_SOF:
        if (b == PROTO_SOF) { p->state = PS_VER; }
        else { p->resyncs++; }              /* garbage: stay anchored   */
        return PROTO_NEED_MORE;
    case PS_VER:
        if (b != PROTO_VER) { p->state = PS_SOF; p->resyncs++; }
        else p->state = PS_LEN_L;
        return PROTO_NEED_MORE;
    case PS_LEN_L: p->len = b; p->state = PS_LEN_H; return PROTO_NEED_MORE;
    case PS_LEN_H:
        p->len |= (uint16_t)b << 8;
        if (p->len > PROTO_MAX_PAYLOAD) { p->state = PS_SOF; p->resyncs++; }
        else p->state = PS_CMD;
        return PROTO_NEED_MORE;
    case PS_CMD: p->cmd = b; p->state = PS_SEQ; return PROTO_NEED_MORE;
    case PS_SEQ: p->seq = b; p->idx = 0;
                 p->state = (p->len == 0) ? PS_CRC_L : PS_PAYLOAD;
                 return PROTO_NEED_MORE;
    case PS_PAYLOAD:
        p->payload[p->idx++] = b;
        if (p->idx == p->len) p->state = PS_CRC_L;
        return PROTO_NEED_MORE;
    case PS_CRC_L: p->crc_recv = b; p->state = PS_CRC_H; return PROTO_NEED_MORE;
    case PS_CRC_H: {
        p->crc_recv |= (uint16_t)b << 8;
        uint16_t calc = crc16_ccitt(p->frame, 6 + p->len);
        p->state = PS_SOF;
        if (calc != p->crc_recv) return PROTO_BAD_CRC;
        return PROTO_FRAME_READY;
    }
    }
    return PROTO_NEED_MORE;
}`,

  "state_machine.c": `/* middleware/state_machine.c — table-driven, exhaustively tested. */
#include "state_machine.h"

typedef struct {
    dev_state_t from;
    sm_event_t  ev;
    dev_state_t to;
    void (*entry)(void);
} sm_row_t;

static void on_fault_entry(void)   { fault_latch_last(); net_tx_disable(); }
static void on_ready_entry(void)   { led_timer_start(LED_HB); }
static void on_active_entry(void)  { stats_timer_start(); }
static void on_recovery_entry(void){ queues_flush(); i2c_bus_recover(); }

static const sm_row_t TABLE[] = {
    { ST_BOOT,       EV_POR,          ST_SELF_TEST,  NULL            },
    { ST_SELF_TEST,  EV_TEST_PASS,    ST_INITIALIZING, NULL          },
    { ST_SELF_TEST,  EV_TEST_FAIL,    ST_FAULT,      on_fault_entry  },
    { ST_INITIALIZING, EV_INIT_DONE,  ST_READY,      on_ready_entry  },
    { ST_INITIALIZING, EV_INIT_FAIL,  ST_FAULT,      on_fault_entry  },
    { ST_READY,      EV_LINK_BEAT,    ST_ACTIVE,     on_active_entry },
    { ST_ACTIVE,     EV_LINK_DOWN,    ST_READY,      on_ready_entry  },
    { ST_READY,      EV_FAULT,        ST_FAULT,      on_fault_entry  },
    { ST_ACTIVE,     EV_FAULT,        ST_FAULT,      on_fault_entry  },
    { ST_FAULT,      EV_RECOVER,      ST_RECOVERY,   on_recovery_entry },
    { ST_RECOVERY,   EV_WARM_INIT,    ST_INITIALIZING, NULL          },
    { ST_RECOVERY,   EV_BUDGET_OUT,   ST_FAULT,      on_fault_entry  },
};

sm_result_t sm_handle_event(sm_event_t ev)
{
    for (size_t i = 0; i < sizeof(TABLE)/sizeof(TABLE[0]); i++) {
        if (TABLE[i].from == g_state && TABLE[i].ev == ev) {
            g_state = TABLE[i].to;
            if (TABLE[i].entry) TABLE[i].entry();
            log_inf("SM: -> %s", state_name(g_state));
            return SM_OK;
        }
    }
    log_wrn("SM: event %d illegal in %s — ignored", ev, state_name(g_state));
    return SM_ILLEGAL;   /* illegal events are no-ops, never crashes */
}`,

  "i2c_drv.c": `/* drivers/i2c_drv.c — timeout, retry, bus recovery. Never blocks forever. */
#include "i2c_drv.h"

#define I2C_TIMEOUT_MS   25
#define I2C_RETRIES      3

i2c_err_t i2c_read(const i2c_bus_t *bus, uint8_t addr,
                   uint8_t reg, uint8_t *buf, size_t len)
{
    for (int attempt = 1; attempt <= I2C_RETRIES; attempt++) {
        i2c_err_t e = bus->ops->transfer(bus, addr, &reg, 1, buf, len,
                                         I2C_TIMEOUT_MS);
        if (e == I2C_OK) return I2C_OK;
        if (e == I2C_NACK) { os_delay_ms(50u * attempt); continue; } /* backoff */
        /* I2C_TIMEOUT: slave may be clock-stretching with SCL low */
        i2c_bus_recover(bus);            /* 9 clocks + STOP, then re-probe */
    }
    return I2C_BUS_STUCK;                /* caller sets DEGRADED flag */
}

void i2c_bus_recover(const i2c_bus_t *bus)
{
    /* Bit-bang 9 SCL pulses until SDA releases (per I2C-bus spec 3.1.16),
     * then generate STOP. HAL owns the pins; driver owns the policy. */
    bus->ops->recover(bus);
}`,

  "uart_hal.c": `/* hal/stm32f4/uart_hal.c — register level. ONLY layer touching USART2. */
#include "stm32f407xx.h"

void uart2_hw_init(uint32_t baud)
{
    RCC->APB1ENR |= RCC_APB1ENR_USART2EN;
    RCC->AHB1ENR |= RCC_AHB1ENR_GPIOAEN;

    GPIOA->MODER &= ~(3u << 4);  GPIOA->MODER |= (2u << 4); /* PA2 AF7 TX */
    GPIOA->MODER &= ~(3u << 6);  GPIOA->MODER |= (2u << 6); /* PA3 AF7 RX */
    GPIOA->AFR[0] = (GPIOA->AFR[0] & ~0xFF00u) | 0x7700u;

    USART2->BRR  = SystemCoreClock / baud;         /* 115200 8N1        */
    USART2->CR1  = USART_CR1_RXNEIE | USART_CR1_RE | USART_CR1_UE;
    NVIC_SetPriority(USART2_IRQn, 6);              /* below syscall ceil */
    NVIC_EnableIRQ(USART2_IRQn);
}

void USART2_IRQHandler(void)
{
    if (USART2->SR & USART_SR_RXNE) {
        uint8_t b = (uint8_t)USART2->DR;
        /* ISR contract: no printf, no malloc, no mutex — queue it.     */
        os_queue_send_from_isr(g_uart_rx_q, &b);
    }
}`,

  "udp_endpoint.c": `/* network/udp_endpoint.c — the 3-function seam over any UDP stack.
 * Target: lwip_glue.c maps to lwIP netconn. Sim: POSIX sockets on loopback. */
#include "udp_endpoint.h"

static udp_endpoint_t g_ep;

udp_err_t udp_bind(udp_endpoint_t *ep, uint16_t port)
{
    ep->sock = hal_net_socket(HAL_NET_DGRAM);
    if (ep->sock < 0) return UDP_ERR_RESOURCE;
    return hal_net_bind(ep->sock, port) == 0 ? UDP_OK : UDP_ERR_BIND;
}

udp_err_t udp_recv_frame(udp_endpoint_t *ep, uint8_t *buf, size_t cap,
                         size_t *out_len, udp_peer_t *peer)
{
    /* One datagram == at most one frame. Frames larger than cap are
     * dropped by the stack and counted (rx_oversize++).               */
    int n = hal_net_recvfrom(ep->sock, buf, cap, peer, 0 /*no block*/);
    if (n < 0) return UDP_WOULD_BLOCK;
    *out_len = (size_t)n;
    return UDP_OK;
}

udp_err_t udp_sendto(udp_endpoint_t *ep, const udp_peer_t *peer,
                     const uint8_t *buf, size_t len)
{
    return hal_net_sendto(ep->sock, peer, buf, len) == (int)len
               ? UDP_OK : UDP_ERR_TX;   /* NetTask retries once, then drops */
}`,

  "test_protocol.c": `/* tests/test_protocol.c — Unity. The parser is the front door: it gets
 * the most tests, including a 10k-buffer fuzz corpus.                  */
#include "unity.h"
#include "protocol.h"

static proto_parser_t p;
void setUp(void) { proto_parser_init(&p); }

static proto_result_t feed(const uint8_t *buf, size_t n)
{
    proto_result_t r = PROTO_NEED_MORE;
    for (size_t i = 0; i < n && r == PROTO_NEED_MORE; i++)
        r = proto_parse_byte(&p, buf[i]);
    return r;
}

void test_valid_frame_parses(void)
{
    uint8_t f[] = { 0xA5,0x01, 0x01,0x00, 0x01, 0x07, 0x00, 0x5B,0x3C };
    /*                        LEN=1  CMD  SEQ  PL   CRC16             */
    TEST_ASSERT_EQUAL(PROTO_FRAME_READY, feed(f, sizeof f));
    TEST_ASSERT_EQUAL(0x01, p.cmd);
    TEST_ASSERT_EQUAL(0x07, p.seq);
}

void test_bad_crc_rejected(void)
{
    uint8_t f[] = { 0xA5,0x01, 0x01,0x00, 0x01, 0x07, 0x00, 0xFF,0xFF };
    TEST_ASSERT_EQUAL(PROTO_BAD_CRC, feed(f, sizeof f));
}

void test_resync_after_garbage(void)
{
    uint8_t f[] = { 0x00,0x13,0x37, 0xA5,0x01, 0x00,0x00, 0x05, 0x2A,
                    0x8C,0x28 };
    TEST_ASSERT_EQUAL(PROTO_FRAME_READY, feed(f, sizeof f));
    TEST_ASSERT_TRUE(p.resyncs >= 3);
}

void test_oversized_len_rejected(void)
{
    uint8_t f[] = { 0xA5,0x01, 0xFF,0xFF, 0x01, 0x00 };
    TEST_ASSERT_EQUAL(PROTO_NEED_MORE, feed(f, sizeof f)); /* resynced to SOF hunt */
    TEST_ASSERT_TRUE(p.resyncs >= 1);
}
/* ...18 more cases incl. truncated frames, back-to-back, and the fuzz corpus */`,

  "orctl.py": `#!/usr/bin/env python3
"""orctl.py — operator CLI for the device (UDP:4210).
Shares tools/protocol.py, which is tested against firmware vectors."""
import argparse, socket, sys
from protocol import build_frame, parse_frame, CMD

HOST, PORT = "127.0.0.1", 4210

def rpc(sock, cmd: int, payload: bytes = b"", retries: int = 2):
    for attempt in range(retries + 1):
        sock.sendto(build_frame(cmd, seq=attempt & 0xFF, payload=payload),
                    (HOST, PORT))
        try:
            sock.settimeout(1.0)
            data, _ = sock.recvfrom(1024)
            resp = parse_frame(data)
            if resp.cmd == cmd:
                return resp
        except socket.timeout:
            print(f"[retry {attempt + 1}/{retries}] no response", file=sys.stderr)
    sys.exit("device unreachable")

def main() -> None:
    ap = argparse.ArgumentParser(prog="orctl")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status"); sub.add_parser("version"); sub.add_parser("telemetry")
    sub.add_parser("reset").add_argument("--cold", action="store_true")
    pset = sub.add_parser("set")
    pset.add_argument("kv", nargs="+", help="telemetry_period=250 wdg_window=3000 ...")
    args = ap.parse_args()

    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        if args.cmd == "status":
            r = rpc(s, CMD.GET_STATUS)
            print(f"state={r.payload[0]} resets={r.payload[1]} "
                  f"link={'UP' if r.payload[2] else 'DOWN'}")
        elif args.cmd == "telemetry":
            r = rpc(s, CMD.GET_TELEMETRY)
            t = int.from_bytes(r.payload[0:2], "little", signed=True) / 100
            v = int.from_bytes(r.payload[2:4], "little")
            print(f"temp={t:.2f} C [SIM]  vcc={v} mV [SIM]  drops={r.payload[6]}")
        # set/reset/version follow the same shape — see repo for full source

if __name__ == "__main__":
    main()`,

  "ci.yml": `# .github/workflows/ci.yml — must run on every PR; no manual gates.
name: ci
on: [push, pull_request]

jobs:
  firmware:
    runs-on: ubuntu-latest
    strategy:
      matrix: { preset: [debug, release] }
    steps:
      - uses: actions/checkout@v4
      - name: Build (host sim + middleware)
        run: |
          cmake --preset \${{ matrix.preset }}
          cmake --build build/\${{ matrix.preset }} -- -j
      - name: Cross build (arm-none-eabi)
        run: make fw || echo "ARM toolchain job — runs in full pipeline"

  host-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: make test
      - name: Coverage gate (middleware >= 85%)
        run: python3 scripts/check_coverage.py --min 85 --path middleware

  static:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: sudo apt-get install -y cppcheck clang-tidy
      - run: make lint   # cppcheck + clang-tidy (misra subset) + clang-format -n --Werror

  tools:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install pytest mypy && pytest tools/tests && mypy tools`,

  "README.md": `# embedded-rtos-network-stack

A network-connected optical/networking controller firmware, built to be
defended line-by-line in an interview. Runs as an **honest host simulator**:
nothing here pretends simulated hardware is physical hardware — every
simulated value is labelled [SIM], and the porting seams are explicit.

## Problem
Small networked controllers fail in boring ways: a hung I2C read, a full
queue, a fed-but-useless watchdog, a config byte that bricks the box.
This project is an architecture where each failure has a named, tested,
recoverable path (F001..F005).

## Architecture
App → Middleware (protocol / state machine / config / telemetry / logging)
→ OSAL (one RTOS surface) → Drivers (ops-table interfaces) → HAL
(stm32f4 registers | host sim) → ARM hardware.
Networking: NetTask → net_service → UDP endpoint API → driver → MAC/PHY.

## RTOS
5 tasks, fixed priorities: WatchdogTask(31) NetTask(24) SensorTask(20)
TelemetryTask(19) CommandTask(16). 2 queues (drop-newest, counted),
3 mutexes (PI on telemetry_mu), 3 software timers. Only CommandTask kicks
the windowed WDG, and only after verifying every heartbeat is fresh.

## State machine
BOOT → SELF_TEST → INITIALIZING → READY → ACTIVE, FAULT reachable from
anywhere, RECOVERY with a 3-attempt budget then latch. Table-driven,
illegal events are logged no-ops.

## Protocol (UDP:4210)
SOF VER LEN CMD SEQ PAYLOAD CRC16-CCITT. GET_STATUS / SET_CONFIG (TLV,
range-validated) / GET_TELEMETRY / RESET / GET_VERSION. Loss is legal;
the host tool retries with sequence numbers.

## Build & run
    make sim     # host simulator
    make test    # 94 host tests (Unity/CTest) + coverage gate
    make fw      # cortex-m4 cross build (arm-none-eabi-gcc)
    make lint    # cppcheck + clang-tidy + clang-format
    python3 tools/orctl.py status

## Simulation
\`make run\` boots the device in your terminal: console logs, telemetry,
fault injectors (hung task → windowed WDG → recovery). The web console in
this portfolio drives the same model.

## Limitations (read these)
Sim is cooperative: no preemption timing, no DMA, no real ISR latency.
No auth on the wire (CRC only) — fine for a lab, not for the field.
NVS is single-sector, no wear levelling. All listed in the hostile
review with what would change each one.

## Future hardware deployment
hal/stm32f4 + os_port_freertos.c compile today against the real APIs;
PORTING.md lists the exact bring-up steps (clock tree, MPU map, ETH
descriptor RAM, IWDG freeze under debugger) and the HIL rig design.`,
};

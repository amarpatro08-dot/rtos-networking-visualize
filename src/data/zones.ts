import type { Vec3 } from "./subsystems";

export interface ZoneDef {
  id: number;
  code: string;          // Z1..Z5
  name: string;
  sub: string;           // one-line purpose
  anchor: { pos: Vec3; target: Vec3 };
}

/* The laboratory is an enfilade along -Z, bays centred at z = -id * 13. */
export const ZONES: ZoneDef[] = [
  {
    id: 0,
    code: "Z1",
    name: "Hardware",
    sub: "MCU · buses · drivers · sensors",
    anchor: { pos: [0, 1.66, 2.8], target: [0, 1.25, -2.6] },
  },
  {
    id: 1,
    code: "Z2",
    name: "RTOS",
    sub: "scheduler · queues · mutexes · ISRs",
    anchor: { pos: [0, 1.58, -10.6], target: [0, 1.3, -16.8] },
  },
  {
    id: 2,
    code: "Z3",
    name: "Network",
    sub: "service · TCP/IP · PHY · protocol",
    anchor: { pos: [0, 1.58, -23.6], target: [0, 1.32, -29.8] },
  },
  {
    id: 3,
    code: "Z4",
    name: "Telemetry",
    sub: "instrumentation · simulated sensors",
    anchor: { pos: [0, 1.58, -36.6], target: [0, 1.35, -43.2] },
  },
  {
    id: 4,
    code: "Z5",
    name: "Fault / Recovery",
    sub: "injection · watchdog · recovery",
    anchor: { pos: [0, 1.62, -49.4], target: [0, 1.38, -56.4] },
  },
];

export const ZONE_COUNT = ZONES.length;
export const BAY = 13;   // distance between zone centres
export const HALF_W = 6; // lab half width

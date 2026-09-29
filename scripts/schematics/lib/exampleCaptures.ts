import { clockChanges, logicVolts, type EdgeShape, type LogicSignal, type ScopeSetup } from "./syntheticScope";

/** The project the examples belong to. */
export const EXAMPLE_PROJECT = "trs80-model-i-g-e1";

export interface ExampleCapture {
  id: string;
  title: string;
  text: string;
  /** The pin ("REF:PIN") each channel probes. */
  probes: Record<string, string>;
  scope: ScopeSetup;
}

const ns = 1e-9;
const us = 1e-6;

/** Period of the 10.6445 MHz crystal Y1 on the Clock sheet. */
export const MASTER = 1 / 10.6445e6;
/** The Z80 clock: Z56 (74LS92) divides the master clock by 6. */
export const T = 6 * MASTER;
/** A video line: 672 master periods, 112 characters of 6 dots, 64 of them shown. */
export const LINE = 672 * MASTER;
/** T1 of the fetch starts this long before /M1 falls, the trigger. */
export const T1 = -75 * ns;

const window = (secondsPerDiv: number): [number, number] => [-7 * secondsPerDiv, 7 * secondsPerDiv];
const logic = (signal: LogicSignal) => (t: number) => logicVolts(signal, t);

/** LS-TTL outputs such as the 74LS92, 74LS93 and 74LS04 here; ringing where the probe sees it. */
const LS: EdgeShape = { rise: 7 * ns, fall: 5 * ns };
const LS_RINGING: EdgeShape = { ...LS, ring: { amount: 0.08, hz: 85e6, decay: 6 * ns } };
/** The Z80 clock: Z72 (74LS367) drives it, R64 (330 Ω) pulls it the rest of the way up. */
const ZCLK: EdgeShape = { rise: 8 * ns, fall: 6 * ns, pullUp: { knee: 3.4, tau: 17 * ns }, ring: { amount: 0.06, hz: 90e6, decay: 8 * ns } };
/** NMOS Z80 outputs rise slower than they fall. */
const NMOS: EdgeShape = { rise: 25 * ns, fall: 10 * ns };
/** 74C00 CMOS gates at 5 V. */
const CMOS: EdgeShape = { rise: 60 * ns, fall: 45 * ns };
const NMOS_LEVELS: [number, number] = [0.25, 3.9];

const zclk = (firstRise: number, span: [number, number]) => logic({ ...clockChanges(firstRise, T, T / 2, [0.38, 4.8], span), shape: ZCLK });

/** Clock edges of T-state n of the fetch: rising at its start, falling halfway. */
const rise = (n: number) => T1 + n * T;
const fall = (n: number) => rise(n) + T / 2;

/** /M1, /MREQ and /RD over machine cycles starting at T-state `at`, timed after Zilog's data sheet. */
function busCycles(cycles: { kind: "fetch" | "read"; at: number }[]) {
  const [low, high] = NMOS_LEVELS;
  const m1: [number, number][] = [];
  const mreq: [number, number][] = [];
  const rd: [number, number][] = [];
  for (const { kind, at: n } of cycles) {
    if (kind === "fetch") {
      m1.push([rise(n) + 75 * ns, low], [rise(n + 2) + 70 * ns, high]);
      // After the opcode is read, /MREQ strobes the refresh address in T3–T4, without /RD.
      mreq.push([fall(n) + 60 * ns, low], [rise(n + 2) + 55 * ns, high], [fall(n + 2) + 60 * ns, low], [fall(n + 3) + 55 * ns, high]);
      rd.push([fall(n) + 70 * ns, low], [rise(n + 2) + 55 * ns, high]);
    } else {
      mreq.push([fall(n) + 60 * ns, low], [fall(n + 2) + 55 * ns, high]);
      rd.push([fall(n) + 70 * ns, low], [fall(n + 2) + 55 * ns, high]);
    }
  }
  const signal = (changes: [number, number][]) => logic({ initial: high, changes, shape: NMOS });
  return { m1: signal(m1), mreq: signal(mreq), rd: signal(rd) };
}

const CLOCK_DIV = 200 * ns;
const OSCILLATOR_DIV = 100 * ns;
/** Z56 counts on falling edges; Q3 follows every third one after about this long. */
const Q3_DELAY = 36 * ns;
const MASTER_HIGH = 0.485 * MASTER;
const FETCH_DIV = 500 * ns;
const bus = busCycles([
  { kind: "fetch", at: -7 },
  { kind: "read", at: -3 },
  { kind: "fetch", at: 0 },
  { kind: "read", at: 4 },
]);
const SYNC_DIV = 10 * us;
/** How long after HDRV rises the sync pulse starts; R20 sets it. */
const SYNC_DELAY = 8 * us;
const SYNC_WIDTH = 5.2 * us;

const SIMULATED = "Simulated example, not a measurement.";

export const EXAMPLE_CAPTURES: ExampleCapture[] = [
  {
    id: "z80-clock",
    title: "Z80 clock at Z40 pin 6",
    text: `${SIMULATED} Z56 (74LS92) divides the 10.6445 MHz master clock by 6: 1.774 MHz with a 50 % duty cycle. Z72 (74LS367) buffers it and R64 (330 Ω) pulls the high level up to about 4.8 V, as the Z80's clock input needs more than a TTL high (at least VCC − 0.6 V). The pull-up gives the rising edge its slower tail.`,
    probes: { C1: "Z40:6" },
    scope: { secondsPerDiv: CLOCK_DIV, sampleRate: 1e9, seed: 1, channels: [{ volts: zclk(0, window(CLOCK_DIV)), voltsPerDiv: 1, offset: -2.5 }] },
  },
  {
    id: "master-oscillator",
    title: "Master oscillator and ÷6 divider",
    text: `${SIMULATED} C1: the 10.6445 MHz crystal oscillator (Y1 with Z42, 74LS04) at its output inverter, Z42 pin 6. C2: output Q3 of Z56 (74LS92), which divides it by 6 for the Z80. The 74LS92 counts on falling edges, so Q3 changes a few tens of nanoseconds after every third falling edge of C1.`,
    probes: { C1: "Z42:6", C2: "Z56:8" },
    scope: {
      secondsPerDiv: OSCILLATOR_DIV,
      sampleRate: 500e6,
      seed: 2,
      channels: [
        { volts: logic({ ...clockChanges(-Q3_DELAY - MASTER_HIGH, MASTER, MASTER_HIGH, [0.3, 3.5], window(OSCILLATOR_DIV)), shape: LS_RINGING }), voltsPerDiv: 2, offset: 1 },
        { volts: logic({ ...clockChanges(0, T, T / 2, [0.2, 3.6], window(OSCILLATOR_DIV)), shape: LS }), voltsPerDiv: 2, offset: -7 },
      ],
    },
  },
  {
    id: "z80-opcode-fetch",
    title: "Z80 opcode fetch",
    text: `${SIMULATED} Timed after Zilog's Z80 data sheet: an opcode fetch (M1 cycle) between two memory reads. /M1 is low for T1 and T2; /MREQ and /RD go low halfway through T1 and rise at the start of T3, when the Z80 reads the opcode. /MREQ then goes low once more in T3 and T4 for the DRAM refresh while /RD stays high. On this board the /MREQ net is named ~ZRAS.`,
    probes: { C1: "Z40:6", C2: "Z40:27", C3: "Z40:19", C4: "Z40:21" },
    scope: {
      secondsPerDiv: FETCH_DIV,
      sampleRate: 500e6,
      seed: 3,
      channels: [
        { volts: zclk(T1, window(FETCH_DIV)), voltsPerDiv: 5, offset: 15 },
        { volts: bus.m1, voltsPerDiv: 5, offset: 5 },
        { volts: bus.mreq, voltsPerDiv: 5, offset: -5 },
        { volts: bus.rd, voltsPerDiv: 5, offset: -15 },
      ],
    },
  },
  {
    id: "video-sync",
    title: "Horizontal sync",
    text: `${SIMULATED} C2: HDRV from the video counter (Z50 pin 11), high for 288 of the 672 master clock periods of a line; the other 384 carry the 64 characters of 6 dots. C1: composite sync from Z5 pin 8. Its pulse starts after a delay set with R20 and lasts about 5 µs (C21 with R43). Lines repeat at 10.6445 MHz / 672 = 15.84 kHz.`,
    probes: { C1: "Z5:8", C2: "Z50:11" },
    scope: {
      secondsPerDiv: SYNC_DIV,
      sampleRate: 50e6,
      seed: 4,
      channels: [
        { volts: logic({ ...clockChanges(0, LINE, SYNC_WIDTH, [0.02, 4.95], window(SYNC_DIV)), shape: CMOS }), voltsPerDiv: 2, offset: 1 },
        { volts: logic({ ...clockChanges(-SYNC_DELAY, LINE, 288 * MASTER, [0.22, 3.55], window(SYNC_DIV)), shape: LS }), voltsPerDiv: 2, offset: -6 },
      ],
    },
  },
];

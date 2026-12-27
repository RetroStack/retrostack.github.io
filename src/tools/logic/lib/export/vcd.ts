/**
 * Sniffer samples as a value change dump (VCD, IEEE 1364), the file GTKWave
 * and PulseView open.
 *
 * One time unit is one simulator tick. A tick has no length of its own and a
 * VCD has to name one, so the timescale says a nanosecond and a comment says
 * what it stands for.
 *
 * A sniffer on a single line is one signal. A bus whose lines are numbered is
 * one vector; a bus whose lines are named is a signal for each line.
 */

import { isBusValue, SINGLE_BIT_KEY, type BusValue, type LogicValue, type SignalValue, type SnifferData } from "@/tools/logic/lib/types";

/** The name the file is saved under. */
export const VCD_FILE_NAME = "logic-trace.vcd";
/** A VCD is plain text and has no media type of its own. */
export const VCD_MEDIA_TYPE = "text/plain";

/** Whether any sniffer has read anything: there is nothing to write otherwise. */
export function hasSamples(traces: Iterable<SnifferData>): boolean {
  for (const { samples } of traces) if (samples.length > 0) return true;
  return false;
}

const LEVEL = (value: LogicValue): string => (value === true ? "1" : value === false ? "0" : value === null ? "z" : "x");

/** The identifier code of the nth signal: printable characters, `!` to `~`, as many as it takes. */
function identifierCode(index: number): string {
  let code = "";
  let rest = index;
  do {
    code += String.fromCharCode(33 + (rest % 94));
    rest = Math.floor(rest / 94) - 1;
  } while (rest >= 0);
  return code;
}

/**
 * A name as a reference a VCD can carry: one word of letters, digits and
 * underscores that does not start with a digit. A sniffer's name is the
 * user's or a file's, and a reference ends at the first space; anything else
 * in it would be read as the next field, or as the end of the declaration.
 */
function reference(name: string, fallback: string): string {
  const word = name.replace(/[^A-Za-z0-9_]/g, "_");
  if (!/[A-Za-z0-9]/.test(word)) return fallback;
  return /^[0-9]/.test(word) ? `_${word}` : word;
}

/** One signal of the file: how many lines it has, what it is declared as, and its value in a sample. */
interface Signal {
  width: number;
  declaration: (code: string) => string;
  read: (value: SignalValue) => string | ((code: string) => string);
}

/** A sample's value at one line of a bus; a value that is no bus is that value on every line. */
const lineOf = (value: SignalValue, key: string): LogicValue => (isBusValue(value) ? (value as BusValue)[key] : (value as LogicValue));

/** The signals a sniffer is written as: one, or one for each named line of its bus. */
function signalsOf({ sniffer, samples }: SnifferData, name: string): Signal[] {
  const keys: string[] = [];
  for (const { value } of samples) {
    if (!isBusValue(value)) continue;
    for (const key of Object.keys(value)) if (!keys.includes(key)) keys.push(key);
  }
  const scalar = (reference_: string, key: string | null): Signal => ({
    width: 1,
    declaration: (code) => `$var wire 1 ${code} ${reference_} $end`,
    read: (value) => LEVEL(key === null ? (value as LogicValue) : lineOf(value, key)),
  });

  // A single line, or a bus that wraps one.
  if (keys.length === 0) return [scalar(name, null)];
  if (keys.length === 1 && keys[0] === SINGLE_BIT_KEY) return [scalar(name, SINGLE_BIT_KEY)];
  // Numbered lines are one vector, its highest line first.
  if (keys.every((key) => /^\d+$/.test(key))) {
    const width = Math.max(...keys.map(Number)) + 1;
    return [
      {
        width,
        declaration: (code) => `$var wire ${width} ${code} ${name} [${width - 1}:0] $end`,
        read: (value) => {
          let bits = "";
          for (let line = width - 1; line >= 0; line--) bits += LEVEL(lineOf(value, String(line)));
          return (code) => `b${bits} ${code}`;
        },
      },
    ];
  }
  // Named lines are a signal each.
  return keys.map((key) => scalar(`${name}_${reference(key, sniffer.id)}`, key));
}

/** The dump of these sniffers' samples. */
export function snifferTracesToVcd(traces: Iterable<SnifferData>): string {
  const taken = new Set<string>();
  /** Two signals of one name are told apart by a number. */
  const unique = (name: string): string => {
    let candidate = name;
    for (let n = 2; taken.has(candidate); n++) candidate = `${name}_${n}`;
    taken.add(candidate);
    return candidate;
  };

  const signals: { code: string; width: number; declaration: string; changes: Map<number, string> }[] = [];
  const ticks = new Set<number>();
  for (const data of traces) {
    const name = unique(reference(data.sniffer.name, data.sniffer.id));
    for (const signal of signalsOf(data, name)) {
      const code = identifierCode(signals.length);
      const changes = new Map<number, string>();
      let last: string | undefined;
      for (const { tick, value } of data.samples) {
        ticks.add(tick);
        const read = signal.read(value);
        const line = typeof read === "string" ? `${read}${code}` : read(code);
        // A dump has a value only where it changes.
        if (line !== last) changes.set(tick, line);
        last = line;
      }
      signals.push({ code, width: signal.width, declaration: signal.declaration(code), changes });
    }
  }

  const out = [
    "$version RetroStack Logic Simulator $end",
    "$comment One time unit is one simulator tick. $end",
    "$timescale 1 ns $end",
    "$scope module logic $end",
    ...signals.map((signal) => signal.declaration),
    "$upscope $end",
    "$enddefinitions $end",
  ];

  const ordered = [...ticks].sort((a, b) => a - b);
  ordered.forEach((tick, index) => {
    const changed = signals.map((signal) => signal.changes.get(tick)).filter((line) => line !== undefined);
    if (index === 0) {
      // Every signal has a value at the start: unknown, for a sniffer that has read nothing yet.
      const unknown = ({ width, code }: { width: number; code: string }) => (width === 1 ? `x${code}` : `b${"x".repeat(width)} ${code}`);
      out.push(`#${tick}`, "$dumpvars", ...signals.map((signal) => signal.changes.get(tick) ?? unknown(signal)), "$end");
    } else if (changed.length > 0) {
      out.push(`#${tick}`, ...changed);
    }
  });
  // So that a viewer draws the last tick as wide as the others.
  if (ordered.length > 0) out.push(`#${ordered[ordered.length - 1]! + 1}`);

  return `${out.join("\n")}\n`;
}

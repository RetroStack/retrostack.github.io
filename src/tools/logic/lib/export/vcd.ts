/**
 * Sniffer samples as a value change dump (VCD, IEEE 1364), the file GTKWave
 * and PulseView open.
 *
 * One time unit is one simulator tick. A tick has no length of its own and a
 * VCD has to name one, so the timescale says a nanosecond and a comment says
 * what it stands for.
 *
 * A sniffer on a single line is one signal. A bus whose lines are numbered
 * from 0 up, with none left out, is one vector; any other bus is a signal for
 * each of its lines, by the line's name.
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
  const word = wordOf(name);
  if (word === null) return fallback;
  return /^[0-9]/.test(word) ? `_${word}` : word;
}

/** A text's letters, digits and underscores, with an underscore for anything else; null when it has no letter or digit. */
function wordOf(text: string): string | null {
  const word = text.replace(/[^A-Za-z0-9_]/g, "_");
  return /[A-Za-z0-9]/.test(word) ? word : null;
}

/** One signal of the file: its name, how many lines it has, what it is declared as, and its value in a sample. */
interface Signal {
  name: string;
  width: number;
  declaration: (code: string, name: string) => string;
  read: (value: SignalValue) => string | ((code: string) => string);
}

/** A sample's value at one line of a bus; a value that is no bus is that value on every line. */
const lineOf = (value: SignalValue, key: string): LogicValue => (isBusValue(value) ? (value as BusValue)[key] : (value as LogicValue));

/** The signals a sniffer is written as: one, or one for each named line of its bus. */
function signalsOf({ samples }: SnifferData, name: string): Signal[] {
  const keys: string[] = [];
  for (const { value } of samples) {
    if (!isBusValue(value)) continue;
    for (const key of Object.keys(value)) if (!keys.includes(key)) keys.push(key);
  }
  const scalar = (signalName: string, key: string | null): Signal => ({
    name: signalName,
    width: 1,
    declaration: (code, as) => `$var wire 1 ${code} ${as} $end`,
    read: (value) => LEVEL(key === null ? (value as LogicValue) : lineOf(value, key)),
  });

  // A single line, or a bus that wraps one.
  if (keys.length === 0) return [scalar(name, null)];
  if (keys.length === 1 && keys[0] === SINGLE_BIT_KEY) return [scalar(name, SINGLE_BIT_KEY)];
  // Lines numbered 0 up with none left out are one vector, its highest line
  // first. The width is how many lines there are, never what one is called:
  // a line's name is the config's, which a file sets, and a line named
  // 4000000000 would have been that many bits.
  if (keys.every((key) => /^(0|[1-9]\d*)$/.test(key) && Number(key) < keys.length)) {
    const width = keys.length;
    return [
      {
        name,
        width,
        declaration: (code, as) => `$var wire ${width} ${code} ${as} [${width - 1}:0] $end`,
        read: (value) => {
          let bits = "";
          for (let line = width - 1; line >= 0; line--) bits += LEVEL(lineOf(value, String(line)));
          return (code) => `b${bits} ${code}`;
        },
      },
    ];
  }
  // Any other lines are a signal each, by name.
  return keys.map((key, index) => scalar(`${name}_${wordOf(key) ?? index}`, key));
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
    for (const signal of signalsOf(data, reference(data.sniffer.name, data.sniffer.id))) {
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
      signals.push({ code, width: signal.width, declaration: signal.declaration(code, unique(signal.name)), changes });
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

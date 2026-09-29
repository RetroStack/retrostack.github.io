const PREFIXES: [number, string][] = [
  [1e9, "G"],
  [1e6, "M"],
  [1e3, "k"],
  [1, ""],
  [1e-3, "m"],
  [1e-6, "µ"],
  [1e-9, "n"],
  [1e-12, "p"],
];

/** A value with an SI prefix and three significant digits, as the scope prints it: 10.0µs, 50.0mV, 100MSa/s. */
export function formatSi(value: number, unit: string): string {
  if (value === 0) return `0${unit}`;
  const magnitude = Math.abs(value);
  const [scale, prefix] = PREFIXES.find(([factor]) => magnitude >= factor * 0.9995) ?? PREFIXES[PREFIXES.length - 1]!;
  const scaled = value / scale;
  const digits = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
  return `${scaled.toFixed(digits)}${prefix}${unit}`;
}

/** The smallest step of the scope's 1-2-5 sequence that is at least `value`. */
export function niceStep(value: number): number {
  if (!(value > 0)) return 1;
  const decade = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((m) => m * decade >= value * (1 - 1e-9))!;
  return step * decade;
}

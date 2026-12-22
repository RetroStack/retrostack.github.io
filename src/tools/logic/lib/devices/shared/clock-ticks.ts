/**
 * How many ticks of a clock's period are HIGH and how many are LOW.
 *
 * At least one of each, and together the period. The high ticks were
 * floored at one and not capped, and the low ticks then floored at one, so
 * the two could come to more than the period: 2 ticks at 75% ran as 3 under
 * a body that reads T=2, and any period at 100% ran a tick long. The period
 * is what is kept, and the duty gives way to it.
 */
export function clockTicks(period: number, dutyCycle: number): { highTicks: number; lowTicks: number } {
  const ticks = Math.max(period, 2);
  const highTicks = Math.min(Math.max(Math.round(ticks * dutyCycle), 1), ticks - 1);
  return { highTicks, lowTicks: ticks - highTicks };
}

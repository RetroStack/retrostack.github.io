/**
 * What to say of a value that was cut to fit where it goes, or nothing when
 * it fits. A byte or a word holds a value signed or unsigned, so -1 fits in
 * eight bits as 255 does.
 */
export function cutWarning(value: number, bits: 8 | 16): string | null {
  const mask = bits === 8 ? 0xff : 0xffff;
  if (!Number.isFinite(value) || (value >= -(mask + 1) / 2 && value <= mask)) return null;
  const cut = value & mask;
  return `${value} does not fit in ${bits} bits. It was cut to ${cut} (${cut.toString(16).toUpperCase()}H).`;
}

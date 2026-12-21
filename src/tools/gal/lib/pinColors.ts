/**
 * What colour a pin is drawn in, by what it is.
 *
 * One table for the Chip Diagram, its legend and the package drawing of the
 * Internals view. Each of the three had its own, and they had come apart:
 * the two drawings disagreed about GND, and the legend explained neither
 * the OE pin nor an unused one, though both were drawn.
 *
 * The colours are literal on purpose. They are the drawings' own (a
 * schematic's conventions), not site chrome, and both drawings sit on a dark
 * ground in either theme. GND is the grey of the two it had: the Internals
 * view writes a pin's name in the pin's colour, and the near-black the Chip
 * Diagram used cannot be read there.
 *
 * @module tools/gal/lib/pinColors
 */

import type { PinInfo } from '@/tools/gal/lib/compiler/types';

export const PIN_COLORS: Readonly<Record<PinInfo['type'], string>> = {
  INPUT: '#22c55e',
  OUTPUT: '#3b82f6',
  CLOCK: '#a855f7',
  OE: '#06b6d4',
  VCC: '#dc2626',
  GND: '#374151',
  NC: '#4b5563',
};

/** The legend's entries, in the order shown: every kind of pin a drawing can hold. */
export const PIN_LEGEND: readonly { type: PinInfo['type']; label: string }[] = [
  { type: 'INPUT', label: 'Input' },
  { type: 'OUTPUT', label: 'Output' },
  { type: 'CLOCK', label: 'Clock' },
  { type: 'OE', label: 'OE' },
  { type: 'VCC', label: 'VCC' },
  { type: 'GND', label: 'GND' },
  { type: 'NC', label: 'NC' },
];

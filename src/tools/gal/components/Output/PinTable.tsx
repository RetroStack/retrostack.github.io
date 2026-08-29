'use client';

/**
 * Pin Table Component
 * ===================
 *
 * Displays a table of pin assignments showing:
 * - Pin number
 * - Pin name
 * - Pin type (Input, Output, Clock, etc.)
 */

import type { PinInfo, GalType, OperatingMode } from '@/tools/gal/lib/compiler/types';

interface PinTableProps {
  pinInfo: PinInfo[];
  galType: GalType;
  mode?: OperatingMode;
}

export function PinTable({ pinInfo, galType, mode }: PinTableProps) {
  return (
    <div className="h-full overflow-auto p-4 bg-retro-navy/50">
      <div className="mb-4 text-sm text-text-muted">
        <span className="font-semibold text-text-primary">{galType}</span>
        {mode && <span className="ml-4">Mode: {mode}</span>}
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-text-muted border-b border-retro-grid/50">
            <th className="py-2 px-3">Pin #</th>
            <th className="py-2 px-3">Name</th>
            <th className="py-2 px-3">Type</th>
          </tr>
        </thead>
        <tbody className="text-text-secondary">
          {pinInfo.map((pin) => (
            <tr
              key={pin.number}
              className="border-b border-retro-grid/30 hover:bg-retro-navy/30"
            >
              <td className="py-2 px-3 font-mono">{pin.number}</td>
              <td className="py-2 px-3 font-mono">
                {pin.isNegated && <span className="text-status-error">/</span>}
                <span className={getNameColor(pin.type)}>{pin.name}</span>
              </td>
              <td className="py-2 px-3">
                <span className={`px-2 py-0.5 rounded text-xs ${getTypeBadgeClass(pin.type)}`}>
                  {getTypeLabel(pin.type)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function getNameColor(type: PinInfo['type']): string {
  switch (type) {
    case 'INPUT':
      return 'text-status-ok';
    case 'OUTPUT':
      return 'text-status-info';
    case 'CLOCK':
      return 'text-purple-400';
    case 'OE':
      return 'text-cyan-400';
    case 'GND':
    case 'VCC':
      return 'text-status-error';
    case 'NC':
      return 'text-text-muted';
    default:
      return 'text-text-secondary';
  }
}

function getTypeBadgeClass(type: PinInfo['type']): string {
  switch (type) {
    case 'INPUT':
      return 'bg-status-ok/15 text-status-ok';
    case 'OUTPUT':
      return 'bg-status-info/15 text-status-info';
    case 'CLOCK':
      return 'bg-purple-900/50 text-purple-400';
    case 'OE':
      return 'bg-cyan-900/50 text-cyan-400';
    case 'GND':
    case 'VCC':
      return 'bg-status-error/15 text-status-error';
    case 'NC':
      return 'bg-retro-navy text-text-muted';
    default:
      return 'bg-retro-navy text-text-muted';
  }
}

function getTypeLabel(type: PinInfo['type']): string {
  switch (type) {
    case 'INPUT':
      return 'Input';
    case 'OUTPUT':
      return 'Output';
    case 'CLOCK':
      return 'Clock';
    case 'OE':
      return '/OE';
    case 'GND':
      return 'GND';
    case 'VCC':
      return 'VCC';
    case 'NC':
      return 'NC';
    default:
      return type;
  }
}

export default PinTable;

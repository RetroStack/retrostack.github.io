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
    <div className="h-full overflow-auto p-4 bg-gray-900">
      <div className="mb-4 text-sm text-gray-400">
        <span className="font-semibold text-gray-200">{galType}</span>
        {mode && <span className="ml-4">Mode: {mode}</span>}
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-400 border-b border-gray-700">
            <th className="py-2 px-3">Pin #</th>
            <th className="py-2 px-3">Name</th>
            <th className="py-2 px-3">Type</th>
          </tr>
        </thead>
        <tbody className="text-gray-300">
          {pinInfo.map((pin) => (
            <tr
              key={pin.number}
              className="border-b border-gray-800 hover:bg-gray-800/50"
            >
              <td className="py-2 px-3 font-mono">{pin.number}</td>
              <td className="py-2 px-3 font-mono">
                {pin.isNegated && <span className="text-red-400">/</span>}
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
      return 'text-green-400';
    case 'OUTPUT':
      return 'text-blue-400';
    case 'CLOCK':
      return 'text-purple-400';
    case 'OE':
      return 'text-cyan-400';
    case 'GND':
    case 'VCC':
      return 'text-red-400';
    case 'NC':
      return 'text-gray-500';
    default:
      return 'text-gray-300';
  }
}

function getTypeBadgeClass(type: PinInfo['type']): string {
  switch (type) {
    case 'INPUT':
      return 'bg-green-900/50 text-green-400';
    case 'OUTPUT':
      return 'bg-blue-900/50 text-blue-400';
    case 'CLOCK':
      return 'bg-purple-900/50 text-purple-400';
    case 'OE':
      return 'bg-cyan-900/50 text-cyan-400';
    case 'GND':
    case 'VCC':
      return 'bg-red-900/50 text-red-400';
    case 'NC':
      return 'bg-gray-800 text-gray-500';
    default:
      return 'bg-gray-800 text-gray-400';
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

'use client';

/**
 * Fuse Matrix Viewer Component
 * ============================
 *
 * Displays the fuse matrix in a visual grid format:
 * - 'x' for an intact fuse (fuse value 0, connection exists)
 * - '-' for a blown fuse (fuse value 1, no connection)
 *
 * The rendering below has always been right; this comment had the two the wrong
 * way round, which is part of how the inverted read in fusePathTracer.ts and
 * ANDArray.tsx went unnoticed.
 *
 * The matrix is grouped by OLMC for easier reading.
 */

import { useMemo } from 'react';
import type { GalType, JedecData, OLMCConfig } from '@/tools/gal/lib/compiler/types';
import { getChipConfig, getOLMCRowMapping, getOLMCSize } from '@/tools/gal/lib/compiler/constants';

interface FuseMatrixViewerProps {
  galType: GalType;
  jedec: JedecData;
  olmcConfigs: OLMCConfig[];
  pinInfo: Array<{ number: number; name: string }>;
}

export function FuseMatrixViewer({
  galType,
  jedec,
  olmcConfigs,
  pinInfo,
}: FuseMatrixViewerProps) {
  const config = getChipConfig(galType);
  const olmcRows = getOLMCRowMapping(galType);

  /**
   * Build display data for each OLMC.
   */
  const olmcData = useMemo(() => {
    const result: Array<{
      olmcIndex: number;
      pinNumber: number;
      pinName: string;
      rows: Array<{ rowNum: number; fuses: number[] }>;
      /** What the design made of the macrocell, and an output's polarity. */
      type: OLMCConfig['pinType'];
      polarity?: OLMCConfig['active'];
      xor: number;
      ac1?: number;
      s1?: number;
    }> = [];

    const numOLMCs = config.numOLMCs;

    for (let i = 0; i < numOLMCs; i++) {
      const pinNumber = config.firstOLMCPin + (numOLMCs - 1 - i);
      const pin = pinInfo.find((p) => p.number === pinNumber);
      const startRow = olmcRows[numOLMCs - 1 - i];
      const numRows = getOLMCSize(galType, numOLMCs - 1 - i);

      const rows: Array<{ rowNum: number; fuses: number[] }> = [];
      for (let r = 0; r < numRows; r++) {
        const rowStart = (startRow + r) * config.numColumns;
        const fuses = jedec.fuseMatrix.slice(rowStart, rowStart + config.numColumns);
        rows.push({ rowNum: startRow + r, fuses });
      }

      const olmc = olmcConfigs[numOLMCs - 1 - i];
      const drivesPin = olmc.pinType !== 'NOTUSED' && olmc.pinType !== 'INPUT';

      result.push({
        olmcIndex: numOLMCs - 1 - i,
        pinNumber,
        pinName: pin?.name || `Pin ${pinNumber}`,
        rows,
        type: olmc.pinType,
        polarity: drivesPin ? olmc.active : undefined,
        xor: jedec.xorBits[i],
        ac1: (galType === 'GAL16V8' || galType === 'GAL20V8') ? jedec.ac1Bits[i] : undefined,
        s1: galType === 'GAL22V10' ? jedec.s1Bits[i] : undefined,
      });
    }

    return result;
  }, [galType, jedec, pinInfo, config, olmcRows, olmcConfigs]);

  return (
    <div className="h-full overflow-auto p-4 bg-retro-navy/50 text-text-secondary">
      <div className="text-sm font-mono">
        {olmcData.map((olmc) => (
          <div key={olmc.olmcIndex} className="mb-6">
            {/* OLMC header */}
            {/* Each item stays whole and the row wraps: on a phone the items were squeezed until they broke inside. */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-2 text-text-muted [&>span]:whitespace-nowrap">
              <span className="font-semibold text-text-primary">
                Pin {olmc.pinNumber} = {olmc.pinName}
              </span>
              <span>Type = {olmc.type}</span>
              {olmc.polarity !== undefined && <span>Polarity = {olmc.polarity}</span>}
              <span>XOR = {olmc.xor}</span>
              {olmc.ac1 !== undefined && <span>AC1 = {olmc.ac1}</span>}
              {olmc.s1 !== undefined && <span>S1 = {olmc.s1}</span>}
            </div>

            {/* Fuse rows */}
            {olmc.rows.map((row) => (
              <div key={row.rowNum} className="flex items-center gap-2">
                <span className="w-10 text-right text-text-muted">{row.rowNum}</span>
                <span className="flex gap-0">
                  {row.fuses.map((fuse, col) => (
                    <span
                      key={col}
                      className={`w-2 text-center ${
                        fuse === 0 ? 'text-status-warn' : 'text-text-muted'
                      }`}
                      style={{
                        marginLeft: col > 0 && col % 4 === 0 ? '4px' : '0',
                      }}
                    >
                      {fuse === 0 ? 'x' : '-'}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}

        {/* AR/SP for GAL22V10 */}
        {galType === 'GAL22V10' && (
          <>
            <div className="mb-6">
              <div className="font-semibold text-text-primary mb-2">AR (Async Reset)</div>
              <div className="flex items-center gap-2">
                <span className="w-10 text-right text-text-muted">0</span>
                <span className="flex gap-0">
                  {jedec.fuseMatrix.slice(0, config.numColumns).map((fuse, col) => (
                    <span
                      key={col}
                      className={`w-2 text-center ${
                        fuse === 0 ? 'text-status-warn' : 'text-text-muted'
                      }`}
                      style={{
                        marginLeft: col > 0 && col % 4 === 0 ? '4px' : '0',
                      }}
                    >
                      {fuse === 0 ? 'x' : '-'}
                    </span>
                  ))}
                </span>
              </div>
            </div>

            <div className="mb-6">
              <div className="font-semibold text-text-primary mb-2">SP (Sync Preset)</div>
              <div className="flex items-center gap-2">
                <span className="w-10 text-right text-text-muted">131</span>
                <span className="flex gap-0">
                  {jedec.fuseMatrix
                    .slice(131 * config.numColumns, 132 * config.numColumns)
                    .map((fuse, col) => (
                      <span
                        key={col}
                        className={`w-2 text-center ${
                          fuse === 0 ? 'text-status-warn' : 'text-text-muted'
                        }`}
                        style={{
                          marginLeft: col > 0 && col % 4 === 0 ? '4px' : '0',
                        }}
                      >
                        {fuse === 0 ? 'x' : '-'}
                      </span>
                    ))}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default FuseMatrixViewer;

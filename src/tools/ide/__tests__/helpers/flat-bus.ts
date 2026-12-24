/**
 * A bare Bus over 64 KiB of RAM, with interrupt lines a test pulls by hand.
 *
 * For the CPU core suites, which want nothing between the processor and its
 * memory. A machine's own bus, with ROM and devices, is `machine-harness.ts`.
 */
import type { Bus } from "@/tools/ide/lib/types/emulator";

export type FlatTestBus = Bus & {
  memory: Uint8Array;
  /** The 256 ports, where the bus was asked to have them. */
  io: Uint8Array;
  setInterrupt(): void;
  setNmi(): void;
};

/**
 * @param ports - Back the I/O ports with memory, for a processor that has
 *   port I/O. Without it a port reads 0xFF and a write to one is lost.
 */
export function createFlatTestBus({ ports = false }: { ports?: boolean } = {}): FlatTestBus {
  const memory = new Uint8Array(65536);
  const io = new Uint8Array(256);
  let intPending = false;
  let nmiPending = false;
  return {
    memory,
    io,
    readByte: (addr: number) => memory[addr & 0xffff],
    writeByte: (addr: number, val: number) => {
      memory[addr & 0xffff] = val & 0xff;
    },
    readWord: (addr: number) => memory[addr & 0xffff] | (memory[(addr + 1) & 0xffff] << 8),
    writeWord: (addr: number, val: number) => {
      memory[addr & 0xffff] = val & 0xff;
      memory[(addr + 1) & 0xffff] = (val >> 8) & 0xff;
    },
    ioRead: ports ? (port: number) => io[port & 0xff] : () => 0xff,
    ioWrite: ports
      ? (port: number, val: number) => {
          io[port & 0xff] = val & 0xff;
        }
      : () => {},
    checkInterrupts: () => {
      const pending = intPending;
      intPending = false;
      return pending;
    },
    checkNmi: () => {
      const pending = nmiPending;
      nmiPending = false;
      return pending;
    },
    setInterrupt: () => {
      intPending = true;
    },
    setNmi: () => {
      nmiPending = true;
    },
    getComponent: () => undefined,
    getComponents: () => [],
    tick: () => {},
  };
}

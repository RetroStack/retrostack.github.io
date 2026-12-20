/**
 * Every row of the CPU State panel can be written.
 *
 * A row is edited by clicking its value. The panel sent the row's label, in
 * lower case, as the register to write, and for most rows no register has
 * that name: the 6800's ACCA is `a`, the 8080's Flags is `f`, the Z80's AF'
 * is two registers, and a flag is one bit of one. Those edits came back as
 * 'has no register "acca"', or worse: the Z80's C flag was written to
 * register C.
 *
 * Each row now says which register it is, and which bit of it. These run
 * every row of every processor through its emulator's own `setRegister`.
 */
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";
import type { Bus } from "@/tools/ide/lib/types/emulator";
import type { CpuDefinition } from "@/tools/ide/lib/types/cpu-definition";

registerAllCpus();

/** A bus of plain memory: enough to build a processor on. */
function plainBus(): Bus {
  const memory = new Uint8Array(0x10000);
  return {
    readByte: (address: number) => memory[address & 0xffff],
    writeByte: (address: number, value: number) => void (memory[address & 0xffff] = value & 0xff),
    readWord: (address: number) => memory[address & 0xffff] | (memory[(address + 1) & 0xffff] << 8),
    writeWord: () => {},
    ioRead: () => 0xff,
    ioWrite: () => {},
    checkInterrupts: () => false,
    checkNmi: () => false,
    setInterrupt: () => {},
    setNmi: () => {},
    getComponent: () => undefined,
    getComponents: () => [],
    tick: () => {},
  } as unknown as Bus;
}

const rowsOf = (cpu: CpuDefinition, state: Record<string, unknown>) => cpu.formatRegisters(state).flatMap((group) => group.entries);
const shown = (cpu: CpuDefinition, state: Record<string, unknown>, name: string) => rowsOf(cpu, state).find((row) => row.name === name)?.value;

describe.each(getAllCpus().map((cpu) => [cpu.id, cpu] as const))("%s", (_id, cpu) => {
  const fresh = () => cpu.createEmulator("cpu", plainBus());
  const rows = rowsOf(cpu, fresh().getState());
  const registers = rows.filter((row) => row.bit === undefined);
  const flags = rows.filter((row) => row.bit !== undefined);

  it("has rows to edit, flags among them", () => {
    expect([registers.length > 3, flags.length > 3]).toEqual([true, true]);
  });

  it.each(registers.map((row) => [row.name, row] as const))("%s is written through the register it names, and shows what was written", (name, row) => {
    const emulator = fresh();
    const value = row.width === "word" ? 0x1234 : 0x56;

    expect(emulator.setRegister(row.key ?? name.toLowerCase(), value)).toBe(true);

    expect(shown(cpu, emulator.getState(), name)).toBe(value.toString(16).toUpperCase().padStart(row.width === "word" ? 4 : 2, "0"));
  });

  it.each(flags.map((row) => [row.name, row] as const))("the %s flag is one bit of a register the processor has, and no other flag's", (name, row) => {
    const emulator = fresh();
    const key = row.key!;
    // Every flag clear, then this one set.
    expect(emulator.setRegister(key, 0)).toBe(true);
    const clear = Number(emulator.getState()[key]);
    expect(emulator.setRegister(key, clear | (1 << row.bit!))).toBe(true);

    const state = emulator.getState();
    expect(flags.filter((flag) => shown(cpu, state, flag.name) === "1").map((flag) => flag.name)).toEqual([name]);
  });
});

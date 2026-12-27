/**
 * The room a machine's file says it has for a program, held against the
 * machine's own memory: the build refuses a program that runs past it, so it
 * has to end where the memory does.
 *
 * And what the files no longer say. Four options were set in them and read by
 * nothing: an address to write into the reset vector and one to jump to (a
 * load puts the program counter at the program), an interrupt mode to start
 * the Z80 in (it starts in mode 0, as the chip does, and the ROM sets its
 * own) and a rate for the Commodore's interrupt (its CIA makes it).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseNum } from "@/tools/ide/lib/parse-num";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const machines = readdirSync(DIR)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as MachineConfig);
const machine = (id: string) => machines.find((config) => config.id === id)!;

const span = (config: MachineConfig, id: string) => {
  const { start, size } = config.components.find((part) => part.id === id)!.config as { start: string; size: string };
  return { start: parseNum(start), end: parseNum(start) + parseNum(size) };
};
const room = (config: MachineConfig) => {
  const start = parseNum(config.programLoad!.address);
  return { start, end: start + parseNum(config.programLoad!.maxSize!) };
};

describe("the room for a program", () => {
  it("ends on the Apple I where its 4K of RAM ends", () => {
    expect(room(machine("apple1"))).toEqual({ start: 0x0300, end: 0x1000 });
    expect(room(machine("apple1")).end).toBe(span(machine("apple1"), "ram").end);
  });

  it("ends on the Commodore 64 where the I/O chips begin: the 4K of RAM at C000H", () => {
    expect(room(machine("c64"))).toEqual({ start: 0xc000, end: 0xd000 });
    expect(room(machine("c64")).end).toBe(span(machine("c64"), "vic").start);
  });

  it("is a number wherever a machine names one", () => {
    for (const config of machines) {
      if (config.programLoad?.maxSize === undefined) continue;
      expect([config.id, Number.isNaN(parseNum(config.programLoad.maxSize))]).toEqual([config.id, false]);
    }
  });
});

describe("what a machine's file says of loading a program", () => {
  it("is where it goes and how much room there is, and nothing the build does not read", () => {
    for (const config of machines) {
      const said = Object.keys(config.programLoad ?? {}).filter((key) => key !== "address" && key !== "maxSize");
      expect([config.id, said]).toEqual([config.id, []]);
    }
  });

  it("names no interrupt mode or rate, which nothing gave the machine", () => {
    for (const config of machines) {
      const said = Object.keys(config).filter((key) => key === "interruptMode" || key === "interruptFrequencyHz");
      expect([config.id, said]).toEqual([config.id, []]);
    }
  });
});

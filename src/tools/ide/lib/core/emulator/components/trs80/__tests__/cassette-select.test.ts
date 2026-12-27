/**
 * Which cassette deck the TRS-80 reads, on a machine with the Expansion
 * Interface.
 *
 * The interface has the select, and the cassette port has the two decks and a
 * way to be told which. Nothing told it: the interface's callback was set by
 * a test and by nothing else, so a program that selected the second deck went
 * on reading the first.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

registerAllPlugins();

const machine = (id: string) => new Machine(JSON.parse(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines", `${id}.json`), "utf8")) as MachineConfig);
/** The deck the cassette port is on: 0 for the first, 1 for the second. */
const deckOf = (m: Machine) => m.getComponent("trs80-io")!.getState().activeDeck;
type Deck = { loadTape(data: Uint8Array, deck?: number): void; getState(): Record<string, unknown> };

describe.each(["trs80-model1-ei", "trs80-model1-ei-dd"])("the cassette select on %s", (id) => {
  it("puts the cassette port on the second deck, and back on the first", () => {
    const m = machine(id);
    expect(deckOf(m)).toBe(0);

    // Bit 0 of the interface's latch: the second deck. Bit 5 keeps its interrupt on.
    m.bus.ioWrite(0xe0, 0x21);
    expect(deckOf(m)).toBe(1);

    m.bus.ioWrite(0xe0, 0x20);
    expect(deckOf(m)).toBe(0);
  });

  it("goes back to the first deck on reset, as the interface's latch does", () => {
    const m = machine(id);
    m.bus.ioWrite(0xe0, 0x21);

    m.reset();

    expect(deckOf(m)).toBe(0);
  });

  it("leaves a tape in the first deck where it is: the second has its own", () => {
    const m = machine(id);
    const io = m.getComponent("trs80-io") as unknown as Deck;
    io.loadTape(new Uint8Array([0x00, 0xa5, 0x55]));
    const loaded = io.getState().cassetteLength as number;
    expect(loaded).toBeGreaterThan(0);

    m.bus.ioWrite(0xe0, 0x21);
    // The deck the port is on now has nothing in it.
    expect(io.getState().cassetteLength).toBe(0);

    m.bus.ioWrite(0xe0, 0x20);
    expect(io.getState().cassetteLength).toBe(loaded);
  });
});

describe("a TRS-80 with no Expansion Interface", () => {
  it("has the one deck, whatever is written to the port", () => {
    const m = machine("trs80-model1");

    m.bus.ioWrite(0xe0, 0x21);

    expect(deckOf(m)).toBe(0);
  });
});

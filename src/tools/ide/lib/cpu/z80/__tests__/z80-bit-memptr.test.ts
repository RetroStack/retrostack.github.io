/**
 * The two undocumented flags after BIT n,(HL).
 *
 * BIT leaves bits 3 and 5 of F as copies of something. With a register that
 * is the register's own bits 3 and 5, and with (IX+d) the high byte of the
 * address. With (HL) it is neither the byte tested nor H: the published
 * accounts of the Z80's internal register MEMPTR (WZ) give them as bits 11
 * and 13 of that register, which is whatever the last instruction to use it
 * left there. The core kept MEMPTR and took the flags from the byte tested.
 */
import { FLAG_F3, FLAG_F5, FLAG_H, FLAG_PV, FLAG_Z } from "@/tools/ide/lib/cpu/z80/registers";
import { Z80 } from "@/tools/ide/lib/cpu/z80/emulator";
import { createFlatTestBus } from "@/tools/ide/testing/flat-bus";

const UNDOCUMENTED = FLAG_F3 | FLAG_F5;
const BIT_0_HL = [0xcb, 0x46];

function cpuWith(code: number[], at = 0x0100) {
  const bus = createFlatTestBus({ ports: true });
  const cpu = new Z80("test-z80", bus);
  cpu.reset();
  code.forEach((byte, i) => (bus.memory[at + i] = byte));
  cpu.registers.pc = at;
  cpu.registers.f = 0;
  return { cpu, bus, reg: cpu.registers };
}

describe("BIT n,(HL)", () => {
  it("takes flag bits 3 and 5 from the high byte of MEMPTR, not from the byte it tests", () => {
    const { cpu, bus, reg } = cpuWith(BIT_0_HL);
    reg.hl = 0x4000;
    bus.memory[0x4000] = 0x00; // nothing in the byte to copy
    reg.memptr = 0x2800; // 28H: bits 3 and 5

    cpu.step();

    expect(reg.f & UNDOCUMENTED).toBe(UNDOCUMENTED);
    // And the documented flags as they were: the bit is 0, so Z and P/V, with H.
    expect(reg.f & ~UNDOCUMENTED).toBe(FLAG_Z | FLAG_PV | FLAG_H);
  });

  it("leaves them clear where MEMPTR's high byte has neither, whatever the byte tested has", () => {
    const { cpu, bus, reg } = cpuWith(BIT_0_HL);
    reg.hl = 0x2800; // H has both bits, and so has the byte
    bus.memory[0x2800] = 0xff;
    reg.memptr = 0x00ff;

    cpu.step();

    expect(reg.f & UNDOCUMENTED).toBe(0);
  });

  it("takes each of the two from its own bit: 11 for bit 3, 13 for bit 5", () => {
    for (const [memptr, flags] of [[0x0800, FLAG_F3], [0x2000, FLAG_F5]] as const) {
      const { cpu, reg } = cpuWith(BIT_0_HL);
      reg.memptr = memptr;

      cpu.step();

      expect([memptr, reg.f & UNDOCUMENTED]).toEqual([memptr, flags]);
    }
  });

  it("sees what the instruction before left there: LD A,(27FFH) leaves the address after the one it read", () => {
    // LD A,(27FFH) / BIT 0,(HL)
    const { cpu, bus, reg } = cpuWith([0x3a, 0xff, 0x27, ...BIT_0_HL]);
    reg.hl = 0x4000;
    bus.memory[0x4000] = 0x00;

    cpu.step();
    cpu.step();

    expect(reg.f & UNDOCUMENTED).toBe(UNDOCUMENTED);
  });

  it("is so for every bit number", () => {
    for (let bit = 0; bit < 8; bit++) {
      const { cpu, reg } = cpuWith([0xcb, 0x46 | (bit << 3)]);
      reg.memptr = 0x2800;

      cpu.step();

      expect([bit, reg.f & UNDOCUMENTED]).toEqual([bit, UNDOCUMENTED]);
    }
  });
});

describe("BIT with a register, and with (IX+d)", () => {
  it("still takes the two flags from the register", () => {
    // BIT 0,B
    const { cpu, reg } = cpuWith([0xcb, 0x40]);
    reg.b = 0x28;
    reg.memptr = 0x0000;

    cpu.step();

    expect(reg.f & UNDOCUMENTED).toBe(UNDOCUMENTED);
  });

  it("still takes them from the high byte of the address", () => {
    // BIT 0,(IX+1)
    const { cpu, reg } = cpuWith([0xdd, 0xcb, 0x01, 0x46]);
    reg.ix = 0x27ff; // and one on is 2800H

    cpu.step();

    expect(reg.f & UNDOCUMENTED).toBe(UNDOCUMENTED);
  });
});

describe("MEMPTR in a saved state", () => {
  it("is kept, so a machine saved before a BIT n,(HL) and put back gives the flags it would have", () => {
    const first = cpuWith(BIT_0_HL);
    first.reg.memptr = 0x2800;
    const saved = first.cpu.getState();

    const second = cpuWith(BIT_0_HL);
    second.cpu.setState(saved);
    second.reg.pc = 0x0100;
    second.cpu.step();

    expect(second.reg.f & UNDOCUMENTED).toBe(UNDOCUMENTED);
  });

  it("is a 16-bit number there", () => {
    const { cpu, reg } = cpuWith(BIT_0_HL);
    reg.memptr = 0x1234;

    expect(cpu.getState()).toMatchObject({ memptr: 0x1234 });
  });
});

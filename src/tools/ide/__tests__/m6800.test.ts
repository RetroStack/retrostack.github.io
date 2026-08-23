import { M6800CPU } from "@/tools/ide/lib/cpu/m6800/emulator";
import { FLAG_ALWAYS, FLAG_I, FLAG_C, FLAG_Z, FLAG_N, FLAG_V, FLAG_H } from "@/tools/ide/lib/cpu/m6800/registers";

function createTestBus() {
  const memory = new Uint8Array(65536);
  let intPending = false;
  let nmiPending = false;
  return {
    memory,
    readByte: (addr: number) => memory[addr & 0xFFFF],
    writeByte: (addr: number, val: number) => {
      memory[addr & 0xFFFF] = val & 0xFF;
    },
    readWord: (addr: number) =>
      memory[addr & 0xFFFF] | (memory[(addr + 1) & 0xFFFF] << 8),
    writeWord: (addr: number, val: number) => {
      memory[addr & 0xFFFF] = val & 0xFF;
      memory[(addr + 1) & 0xFFFF] = (val >> 8) & 0xFF;
    },
    ioRead: () => 0xFF,
    ioWrite: () => {},
    checkInterrupts: () => {
      const r = intPending;
      intPending = false;
      return r;
    },
    checkNmi: () => {
      const r = nmiPending;
      nmiPending = false;
      return r;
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

/** Helper: write a program starting at addr */
function writeProgram(memory: Uint8Array, addr: number, bytes: number[]) {
  for (let i = 0; i < bytes.length; i++) {
    memory[(addr + i) & 0xFFFF] = bytes[i];
  }
}

/** Helper: set reset vector (big-endian) to point to given address */
function setResetVector(memory: Uint8Array, target: number) {
  memory[0xFFFE] = (target >> 8) & 0xFF;
  memory[0xFFFF] = target & 0xFF;
}

describe("M6800 CPU", () => {
  let bus: ReturnType<typeof createTestBus>;
  let cpu: M6800CPU;

  beforeEach(() => {
    bus = createTestBus();
    cpu = new M6800CPU("cpu", bus);
    // Set reset vector to 0x0200
    setResetVector(bus.memory, 0x0200);
    cpu.reset();
  });

  // --- 1. Big-endian vector reading ---
  it("reads reset vector in big-endian format", () => {
    bus.memory[0xFFFE] = 0x10;
    bus.memory[0xFFFF] = 0x00;
    cpu.reset();
    expect(cpu.pc).toBe(0x1000);
  });

  // --- 2. LDAA immediate ---
  it("LDAA immediate loads value into A", () => {
    writeProgram(bus.memory, 0x0200, [0x86, 0x42]); // LDAA #$42
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x42);
    expect(cpu.regs.flagZ).toBe(false);
    expect(cpu.regs.flagN).toBe(false);
    expect(cycles).toBe(2);
  });

  // --- 3. LDAB immediate ---
  it("LDAB immediate loads value into B", () => {
    writeProgram(bus.memory, 0x0200, [0xC6, 0xAB]); // LDAB #$AB
    const cycles = cpu.step();
    expect(cpu.regs.b).toBe(0xAB);
    expect(cpu.regs.flagN).toBe(true);
    expect(cpu.regs.flagV).toBe(false);
    expect(cycles).toBe(2);
  });

  // --- 4. TAB transfers A to B ---
  it("TAB transfers A to B and sets flags", () => {
    cpu.regs.a = 0x80;
    writeProgram(bus.memory, 0x0200, [0x16]); // TAB
    cpu.step();
    expect(cpu.regs.b).toBe(0x80);
    expect(cpu.regs.flagN).toBe(true);
    expect(cpu.regs.flagZ).toBe(false);
    expect(cpu.regs.flagV).toBe(false);
  });

  // --- 5. TBA transfers B to A ---
  it("TBA transfers B to A and sets flags", () => {
    cpu.regs.b = 0x00;
    writeProgram(bus.memory, 0x0200, [0x17]); // TBA
    cpu.step();
    expect(cpu.regs.a).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);
  });

  // --- 6. LDAA direct addressing ---
  it("LDAA direct reads from zero page", () => {
    bus.memory[0x0050] = 0x77;
    writeProgram(bus.memory, 0x0200, [0x96, 0x50]); // LDAA $50
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x77);
    expect(cycles).toBe(3);
  });

  // --- 7. LDAA extended addressing ---
  it("LDAA extended reads from full 16-bit address", () => {
    bus.memory[0x1234] = 0x99;
    writeProgram(bus.memory, 0x0200, [0xB6, 0x12, 0x34]); // LDAA $1234
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x99);
    expect(cycles).toBe(4);
  });

  // --- 8. LDAA indexed addressing ---
  it("LDAA indexed reads from IX + offset", () => {
    cpu.regs.ix = 0x1000;
    bus.memory[0x1005] = 0x33;
    writeProgram(bus.memory, 0x0200, [0xA6, 0x05]); // LDAA $05,X
    const cycles = cpu.step();
    expect(cpu.regs.a).toBe(0x33);
    expect(cycles).toBe(5);
  });

  // --- 9. ADDA with carry flag ---
  it("ADDA sets carry and half-carry flags", () => {
    cpu.regs.a = 0xFF;
    writeProgram(bus.memory, 0x0200, [0x8B, 0x01]); // ADDA #$01
    cpu.step();
    expect(cpu.regs.a).toBe(0x00);
    expect(cpu.regs.flagC).toBe(true);
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagH).toBe(true);
  });

  // --- 10. SUBA sets flags ---
  it("SUBA sets negative and carry (borrow) flags", () => {
    cpu.regs.a = 0x10;
    writeProgram(bus.memory, 0x0200, [0x80, 0x20]); // SUBA #$20
    cpu.step();
    expect(cpu.regs.a).toBe(0xF0);
    expect(cpu.regs.flagN).toBe(true);
    expect(cpu.regs.flagC).toBe(true); // borrow occurred
  });

  // --- 11. ADCA with carry ---
  it("ADCA adds with carry flag", () => {
    cpu.regs.a = 0x10;
    cpu.regs.flagC = true;
    writeProgram(bus.memory, 0x0200, [0x89, 0x05]); // ADCA #$05
    cpu.step();
    expect(cpu.regs.a).toBe(0x16); // 0x10 + 0x05 + 1
  });

  // --- 12. SBCA with carry ---
  it("SBCA subtracts with borrow", () => {
    cpu.regs.a = 0x20;
    cpu.regs.flagC = true;
    writeProgram(bus.memory, 0x0200, [0x82, 0x05]); // SBCA #$05
    cpu.step();
    expect(cpu.regs.a).toBe(0x1A); // 0x20 - 0x05 - 1
  });

  // --- 13. ANDA ---
  it("ANDA performs logical AND", () => {
    cpu.regs.a = 0xF0;
    writeProgram(bus.memory, 0x0200, [0x84, 0x0F]); // ANDA #$0F
    cpu.step();
    expect(cpu.regs.a).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagV).toBe(false);
  });

  // --- 14. ORAA ---
  it("ORAA performs logical OR", () => {
    cpu.regs.a = 0x0F;
    writeProgram(bus.memory, 0x0200, [0x8A, 0xF0]); // ORAA #$F0
    cpu.step();
    expect(cpu.regs.a).toBe(0xFF);
    expect(cpu.regs.flagN).toBe(true);
  });

  // --- 15. EORA ---
  it("EORA performs logical XOR", () => {
    cpu.regs.a = 0xFF;
    writeProgram(bus.memory, 0x0200, [0x88, 0xFF]); // EORA #$FF
    cpu.step();
    expect(cpu.regs.a).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);
  });

  // --- 16. CMPA compare ---
  it("CMPA compares A with value without modifying A", () => {
    cpu.regs.a = 0x50;
    writeProgram(bus.memory, 0x0200, [0x81, 0x50]); // CMPA #$50
    cpu.step();
    expect(cpu.regs.a).toBe(0x50); // unchanged
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagC).toBe(false);
  });

  // --- 17. BITA bit test ---
  it("BITA tests bits without modifying A", () => {
    cpu.regs.a = 0x0F;
    writeProgram(bus.memory, 0x0200, [0x85, 0xF0]); // BITA #$F0
    cpu.step();
    expect(cpu.regs.a).toBe(0x0F); // unchanged
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagV).toBe(false);
  });

  // --- 18. ASLA shifts left ---
  it("ASLA shifts A left, bit 7 to carry", () => {
    cpu.regs.a = 0x81;
    writeProgram(bus.memory, 0x0200, [0x48]); // ASLA
    cpu.step();
    expect(cpu.regs.a).toBe(0x02);
    expect(cpu.regs.flagC).toBe(true);
    expect(cpu.regs.flagN).toBe(false);
  });

  // --- 19. ASRA shifts right preserving sign ---
  it("ASRA arithmetic shift right preserves bit 7", () => {
    cpu.regs.a = 0x82; // 10000010
    writeProgram(bus.memory, 0x0200, [0x47]); // ASRA
    cpu.step();
    expect(cpu.regs.a).toBe(0xC1); // 11000001
    expect(cpu.regs.flagC).toBe(false);
    expect(cpu.regs.flagN).toBe(true);
  });

  // --- 20. LSRA logical shift right ---
  it("LSRA logical shift right clears bit 7", () => {
    cpu.regs.a = 0x83;
    writeProgram(bus.memory, 0x0200, [0x44]); // LSRA
    cpu.step();
    expect(cpu.regs.a).toBe(0x41);
    expect(cpu.regs.flagC).toBe(true);
    expect(cpu.regs.flagN).toBe(false);
  });

  // --- 21. ROLA rotate left through carry ---
  it("ROLA rotates left through carry", () => {
    cpu.regs.a = 0x80;
    cpu.regs.flagC = true;
    writeProgram(bus.memory, 0x0200, [0x49]); // ROLA
    cpu.step();
    expect(cpu.regs.a).toBe(0x01);
    expect(cpu.regs.flagC).toBe(true);
  });

  // --- 22. RORA rotate right through carry ---
  it("RORA rotates right through carry", () => {
    cpu.regs.a = 0x01;
    cpu.regs.flagC = true;
    writeProgram(bus.memory, 0x0200, [0x46]); // RORA
    cpu.step();
    expect(cpu.regs.a).toBe(0x80);
    expect(cpu.regs.flagC).toBe(true);
  });

  // --- 23. COMA complement ---
  it("COMA complements accumulator A", () => {
    cpu.regs.a = 0x55;
    writeProgram(bus.memory, 0x0200, [0x43]); // COMA
    cpu.step();
    expect(cpu.regs.a).toBe(0xAA);
    expect(cpu.regs.flagC).toBe(true); // COM always sets C
    expect(cpu.regs.flagV).toBe(false);
  });

  // --- 24. NEGA negate ---
  it("NEGA negates accumulator A", () => {
    cpu.regs.a = 0x01;
    writeProgram(bus.memory, 0x0200, [0x40]); // NEGA
    cpu.step();
    expect(cpu.regs.a).toBe(0xFF);
    expect(cpu.regs.flagC).toBe(true); // result != 0
    expect(cpu.regs.flagN).toBe(true);
  });

  // --- 25. Memory INC extended ---
  it("INC extended increments memory location", () => {
    bus.memory[0x1000] = 0x7F;
    writeProgram(bus.memory, 0x0200, [0x7C, 0x10, 0x00]); // INC $1000
    const cycles = cpu.step();
    expect(bus.memory[0x1000]).toBe(0x80);
    expect(cpu.regs.flagV).toBe(true); // 0x7F -> 0x80 overflows
    expect(cpu.regs.flagN).toBe(true);
    expect(cycles).toBe(6);
  });

  // --- 26. LDX immediate ---
  it("LDX immediate loads 16-bit value into IX", () => {
    writeProgram(bus.memory, 0x0200, [0xCE, 0x12, 0x34]); // LDX #$1234
    const cycles = cpu.step();
    expect(cpu.regs.ix).toBe(0x1234);
    expect(cpu.regs.flagZ).toBe(false);
    expect(cycles).toBe(3);
  });

  // --- 27. STX direct ---
  it("STX direct stores IX to memory in big-endian", () => {
    cpu.regs.ix = 0xABCD;
    writeProgram(bus.memory, 0x0200, [0xDF, 0x50]); // STX $50
    cpu.step();
    expect(bus.memory[0x50]).toBe(0xAB);
    expect(bus.memory[0x51]).toBe(0xCD);
  });

  // --- 28. INX/DEX ---
  it("INX increments IX and sets Z flag", () => {
    cpu.regs.ix = 0xFFFF;
    writeProgram(bus.memory, 0x0200, [0x08]); // INX
    cpu.step();
    expect(cpu.regs.ix).toBe(0x0000);
    expect(cpu.regs.flagZ).toBe(true);
  });

  it("DEX decrements IX", () => {
    cpu.regs.ix = 0x0001;
    writeProgram(bus.memory, 0x0200, [0x09]); // DEX
    cpu.step();
    expect(cpu.regs.ix).toBe(0x0000);
    expect(cpu.regs.flagZ).toBe(true);
  });

  // --- 29. CPX compare index ---
  it("CPX compares IX with 16-bit immediate", () => {
    cpu.regs.ix = 0x1000;
    writeProgram(bus.memory, 0x0200, [0x8C, 0x10, 0x00]); // CPX #$1000
    cpu.step();
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagN).toBe(false);
  });

  // --- 30. PSHA / PULA ---
  it("PSHA pushes A to stack, PULA pulls it back", () => {
    cpu.regs.sp = 0x01FF;
    cpu.regs.a = 0x42;
    writeProgram(bus.memory, 0x0200, [
      0x36, // PSHA
      0x4F, // CLRA (clear A to verify pull restores it)
      0x32, // PULA
    ]);
    cpu.step(); // PSHA
    expect(cpu.regs.sp).toBe(0x01FE);
    expect(bus.memory[0x01FF]).toBe(0x42);
    cpu.step(); // CLRA
    expect(cpu.regs.a).toBe(0x00);
    cpu.step(); // PULA
    expect(cpu.regs.a).toBe(0x42);
    expect(cpu.regs.sp).toBe(0x01FF);
  });

  // --- 31. PSHB / PULB ---
  it("PSHB pushes B to stack, PULB pulls it back", () => {
    cpu.regs.sp = 0x01FF;
    cpu.regs.b = 0x99;
    writeProgram(bus.memory, 0x0200, [0x37, 0x5F, 0x33]); // PSHB, CLRB, PULB
    cpu.step();
    cpu.step();
    cpu.step();
    expect(cpu.regs.b).toBe(0x99);
  });

  // --- 32. TSX / TXS ---
  it("TSX copies SP+1 to IX", () => {
    cpu.regs.sp = 0x01FE;
    writeProgram(bus.memory, 0x0200, [0x30]); // TSX
    cpu.step();
    expect(cpu.regs.ix).toBe(0x01FF);
  });

  it("TXS copies IX-1 to SP", () => {
    cpu.regs.ix = 0x0200;
    writeProgram(bus.memory, 0x0200, [0x35]); // TXS
    cpu.step();
    expect(cpu.regs.sp).toBe(0x01FF);
  });

  // --- 33. BEQ taken ---
  it("BEQ branches when Z flag is set", () => {
    cpu.regs.flagZ = true;
    writeProgram(bus.memory, 0x0200, [0x27, 0x05]); // BEQ +5
    const cycles = cpu.step();
    expect(cpu.pc).toBe(0x0207); // 0x0202 + 5
    expect(cycles).toBe(4);
  });

  // --- 34. BEQ not taken ---
  it("BEQ does not branch when Z flag is clear", () => {
    cpu.regs.flagZ = false;
    writeProgram(bus.memory, 0x0200, [0x27, 0x05]); // BEQ +5
    cpu.step();
    expect(cpu.pc).toBe(0x0202);
  });

  // --- 35. BNE ---
  it("BNE branches when Z flag is clear", () => {
    cpu.regs.flagZ = false;
    writeProgram(bus.memory, 0x0200, [0x26, 0x10]); // BNE +16
    cpu.step();
    expect(cpu.pc).toBe(0x0212);
  });

  // --- 36. BCC / BCS ---
  it("BCC branches when carry is clear", () => {
    cpu.regs.flagC = false;
    writeProgram(bus.memory, 0x0200, [0x24, 0x03]); // BCC +3
    cpu.step();
    expect(cpu.pc).toBe(0x0205);
  });

  it("BCS branches when carry is set", () => {
    cpu.regs.flagC = true;
    writeProgram(bus.memory, 0x0200, [0x25, 0x03]); // BCS +3
    cpu.step();
    expect(cpu.pc).toBe(0x0205);
  });

  // --- 37. Backward branch ---
  it("BRA with negative offset branches backward", () => {
    writeProgram(bus.memory, 0x0200, [0x20, 0xFE]); // BRA -2 (infinite loop)
    cpu.step();
    expect(cpu.pc).toBe(0x0200); // loops back to same instruction
  });

  // --- 38. JSR extended / RTS ---
  it("JSR pushes return address and jumps, RTS returns", () => {
    cpu.regs.sp = 0x01FF;
    writeProgram(bus.memory, 0x0200, [0xBD, 0x10, 0x00]); // JSR $1000
    writeProgram(bus.memory, 0x1000, [0x39]); // RTS
    cpu.step(); // JSR
    expect(cpu.pc).toBe(0x1000);
    expect(cpu.regs.sp).toBe(0x01FD); // pushed 2 bytes (return address)
    cpu.step(); // RTS
    expect(cpu.pc).toBe(0x0203); // return to instruction after JSR
  });

  // --- 39. BSR ---
  it("BSR branches to subroutine with relative offset", () => {
    cpu.regs.sp = 0x01FF;
    writeProgram(bus.memory, 0x0200, [0x8D, 0x10]); // BSR +16
    const cycles = cpu.step();
    expect(cpu.pc).toBe(0x0212); // 0x0202 + 0x10
    expect(cycles).toBe(8);
  });

  // --- 40. JMP extended ---
  it("JMP extended sets PC directly", () => {
    writeProgram(bus.memory, 0x0200, [0x7E, 0x30, 0x00]); // JMP $3000
    const cycles = cpu.step();
    expect(cpu.pc).toBe(0x3000);
    expect(cycles).toBe(3);
  });

  // --- 41. JMP indexed ---
  it("JMP indexed jumps to IX + offset", () => {
    cpu.regs.ix = 0x2000;
    writeProgram(bus.memory, 0x0200, [0x6E, 0x10]); // JMP $10,X
    cpu.step();
    expect(cpu.pc).toBe(0x2010);
  });

  // --- 42. SWI pushes all regs and vectors ---
  it("SWI pushes all registers and vectors to SWI handler", () => {
    cpu.regs.sp = 0x01FF;
    cpu.regs.a = 0xAA;
    cpu.regs.b = 0xBB;
    cpu.regs.ix = 0x1234;
    cpu.regs.flagI = false;
    // SWI vector at 0xFFFA-0xFFFB -> handler at 0x3000
    bus.memory[0xFFFA] = 0x30;
    bus.memory[0xFFFB] = 0x00;
    writeProgram(bus.memory, 0x0200, [0x3F]); // SWI
    const cycles = cpu.step();
    expect(cpu.pc).toBe(0x3000);
    expect(cpu.regs.flagI).toBe(true);
    expect(cycles).toBe(12);
    // Check stack contains saved registers
    expect(cpu.regs.sp).toBe(0x01F8);
  });

  // --- 43. RTI restores all registers ---
  it("RTI restores all registers from stack", () => {
    cpu.regs.sp = 0x01FF;
    cpu.regs.a = 0x11;
    cpu.regs.b = 0x22;
    cpu.regs.ix = 0x3344;
    const savedCCR = cpu.regs.ccr;
    bus.memory[0xFFFA] = 0x30;
    bus.memory[0xFFFB] = 0x00;
    writeProgram(bus.memory, 0x0200, [0x3F]); // SWI
    writeProgram(bus.memory, 0x3000, [0x3B]); // RTI
    cpu.step(); // SWI
    // Modify registers
    cpu.regs.a = 0xFF;
    cpu.regs.b = 0xFF;
    cpu.regs.ix = 0xFFFF;
    cpu.step(); // RTI
    expect(cpu.regs.a).toBe(0x11);
    expect(cpu.regs.b).toBe(0x22);
    expect(cpu.regs.ix).toBe(0x3344);
    expect(cpu.pc).toBe(0x0201); // instruction after SWI
  });

  // --- 44. WAI halts CPU ---
  it("WAI halts CPU and returns 1 cycle on subsequent steps", () => {
    cpu.regs.sp = 0x01FF;
    writeProgram(bus.memory, 0x0200, [0x3E]); // WAI
    const cycles = cpu.step();
    expect(cpu.halted).toBe(true);
    expect(cycles).toBe(9);
    const idleCycles = cpu.step();
    expect(idleCycles).toBe(1);
  });

  // --- 45. NMI wakes WAI ---
  it("NMI wakes CPU from WAI without re-pushing registers", () => {
    cpu.regs.sp = 0x01FF;
    cpu.regs.flagI = false;
    bus.memory[0xFFFC] = 0x40;
    bus.memory[0xFFFD] = 0x00;
    writeProgram(bus.memory, 0x0200, [0x3E]); // WAI
    cpu.step(); // enter WAI, pushes all regs
    const spAfterWai = cpu.regs.sp;
    expect(cpu.halted).toBe(true);
    bus.setNmi();
    const intCycles = cpu.handleInterrupts();
    expect(cpu.halted).toBe(false);
    expect(cpu.pc).toBe(0x4000);
    expect(cpu.regs.sp).toBe(spAfterWai); // no additional push
    expect(intCycles).toBe(12);
  });

  // --- 46. IRQ with I clear ---
  it("IRQ vectors to handler when I flag is clear", () => {
    cpu.regs.sp = 0x01FF;
    cpu.regs.flagI = false;
    bus.memory[0xFFF8] = 0x50;
    bus.memory[0xFFF9] = 0x00;
    bus.setInterrupt();
    const cycles = cpu.handleInterrupts();
    expect(cpu.pc).toBe(0x5000);
    expect(cpu.regs.flagI).toBe(true);
    expect(cycles).toBe(12);
  });

  // --- 47. IRQ masked ---
  it("IRQ is ignored when I flag is set", () => {
    cpu.regs.flagI = true;
    bus.setInterrupt();
    const cycles = cpu.handleInterrupts();
    expect(cycles).toBe(0);
  });

  // --- 48. SEI / CLI ---
  it("SEI sets I flag, CLI clears it", () => {
    cpu.regs.flagI = false;
    writeProgram(bus.memory, 0x0200, [0x0F, 0x0E]); // SEI, CLI
    cpu.step();
    expect(cpu.regs.flagI).toBe(true);
    cpu.step();
    expect(cpu.regs.flagI).toBe(false);
  });

  // --- 49. CCR bits 6-7 always set ---
  it("CCR always has bits 6-7 set", () => {
    cpu.regs.ccr = 0x00;
    cpu.regs.normalizeCCR();
    expect(cpu.regs.ccr & 0xC0).toBe(0xC0);
  });

  // --- 50. TAP / TPA ---
  it("TAP transfers A to CCR with bits 6-7 forced set", () => {
    cpu.regs.a = 0x00;
    writeProgram(bus.memory, 0x0200, [0x06]); // TAP
    cpu.step();
    expect(cpu.regs.ccr).toBe(0xC0); // bits 6-7 always set
  });

  it("TPA transfers CCR to A", () => {
    cpu.regs.ccr = 0xFF;
    writeProgram(bus.memory, 0x0200, [0x07]); // TPA
    cpu.step();
    expect(cpu.regs.a).toBe(0xFF);
  });

  // --- 51. STAA direct ---
  it("STAA stores A to direct address", () => {
    cpu.regs.a = 0x55;
    writeProgram(bus.memory, 0x0200, [0x97, 0x80]); // STAA $80
    const cycles = cpu.step();
    expect(bus.memory[0x80]).toBe(0x55);
    expect(cycles).toBe(4);
  });

  // --- 52. NOP ---
  it("NOP does nothing but advance PC", () => {
    writeProgram(bus.memory, 0x0200, [0x01]); // NOP
    const pcBefore = cpu.pc;
    const cycles = cpu.step();
    expect(cpu.pc).toBe(pcBefore + 1);
    expect(cycles).toBe(2);
  });

  // --- 53. ABA ---
  it("ABA adds B to A", () => {
    cpu.regs.a = 0x10;
    cpu.regs.b = 0x20;
    writeProgram(bus.memory, 0x0200, [0x1B]); // ABA
    cpu.step();
    expect(cpu.regs.a).toBe(0x30);
  });

  // --- 54. SBA ---
  it("SBA subtracts B from A", () => {
    cpu.regs.a = 0x30;
    cpu.regs.b = 0x10;
    writeProgram(bus.memory, 0x0200, [0x10]); // SBA
    cpu.step();
    expect(cpu.regs.a).toBe(0x20);
  });

  // --- 55. CBA ---
  it("CBA compares A with B without modifying either", () => {
    cpu.regs.a = 0x50;
    cpu.regs.b = 0x50;
    writeProgram(bus.memory, 0x0200, [0x11]); // CBA
    cpu.step();
    expect(cpu.regs.a).toBe(0x50);
    expect(cpu.regs.b).toBe(0x50);
    expect(cpu.regs.flagZ).toBe(true);
  });

  // --- 56. LDS immediate ---
  it("LDS immediate loads stack pointer", () => {
    writeProgram(bus.memory, 0x0200, [0x8E, 0x01, 0xFF]); // LDS #$01FF
    cpu.step();
    expect(cpu.regs.sp).toBe(0x01FF);
  });

  // --- 57. STS extended ---
  it("STS stores SP to memory in big-endian", () => {
    cpu.regs.sp = 0xBEEF;
    writeProgram(bus.memory, 0x0200, [0xBF, 0x10, 0x00]); // STS $1000
    cpu.step();
    expect(bus.memory[0x1000]).toBe(0xBE);
    expect(bus.memory[0x1001]).toBe(0xEF);
  });

  // --- 58. Accumulator B operations ---
  it("ADDB immediate adds to B", () => {
    cpu.regs.b = 0x10;
    writeProgram(bus.memory, 0x0200, [0xCB, 0x05]); // ADDB #$05
    cpu.step();
    expect(cpu.regs.b).toBe(0x15);
  });

  // --- 59. Memory DEC indexed ---
  it("DEC indexed decrements memory through IX", () => {
    cpu.regs.ix = 0x2000;
    bus.memory[0x2010] = 0x01;
    writeProgram(bus.memory, 0x0200, [0x6A, 0x10]); // DEC $10,X
    cpu.step();
    expect(bus.memory[0x2010]).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);
  });

  // --- 60. CLR extended ---
  it("CLR extended clears memory location", () => {
    bus.memory[0x3000] = 0xFF;
    writeProgram(bus.memory, 0x0200, [0x7F, 0x30, 0x00]); // CLR $3000
    cpu.step();
    expect(bus.memory[0x3000]).toBe(0x00);
    expect(cpu.regs.flagZ).toBe(true);
    expect(cpu.regs.flagC).toBe(false);
  });

  // --- 61. BGE / BLT signed branches ---
  it("BGE branches when N equals V", () => {
    cpu.regs.flagN = true;
    cpu.regs.flagV = true;
    writeProgram(bus.memory, 0x0200, [0x2C, 0x04]); // BGE +4
    cpu.step();
    expect(cpu.pc).toBe(0x0206);
  });

  it("BLT branches when N differs from V", () => {
    cpu.regs.flagN = true;
    cpu.regs.flagV = false;
    writeProgram(bus.memory, 0x0200, [0x2D, 0x04]); // BLT +4
    cpu.step();
    expect(cpu.pc).toBe(0x0206);
  });

  // --- 62. Overflow on add ---
  it("detects signed overflow on ADDA", () => {
    cpu.regs.a = 0x7F;
    writeProgram(bus.memory, 0x0200, [0x8B, 0x01]); // ADDA #$01
    cpu.step();
    expect(cpu.regs.a).toBe(0x80);
    expect(cpu.regs.flagV).toBe(true);
    expect(cpu.regs.flagN).toBe(true);
  });

  // --- 63. CLC / SEC / CLV / SEV ---
  it("flag control instructions work correctly", () => {
    writeProgram(bus.memory, 0x0200, [0x0D, 0x0C, 0x0B, 0x0A]);
    // SEC
    cpu.step();
    expect(cpu.regs.flagC).toBe(true);
    // CLC
    cpu.step();
    expect(cpu.regs.flagC).toBe(false);
    // SEV
    cpu.step();
    expect(cpu.regs.flagV).toBe(true);
    // CLV
    cpu.step();
    expect(cpu.regs.flagV).toBe(false);
  });

  // --- 64. NEGB on accumulator B ---
  it("NEGB negates accumulator B", () => {
    cpu.regs.b = 0x01;
    writeProgram(bus.memory, 0x0200, [0x50]); // NEGB
    cpu.step();
    expect(cpu.regs.b).toBe(0xFF);
  });

  // --- 65. ASL on memory ---
  it("ASL extended shifts memory left", () => {
    bus.memory[0x1000] = 0x40; // 01000000
    writeProgram(bus.memory, 0x0200, [0x78, 0x10, 0x00]); // ASL $1000
    cpu.step();
    expect(bus.memory[0x1000]).toBe(0x80);
    expect(cpu.regs.flagC).toBe(false);
    expect(cpu.regs.flagN).toBe(true);
  });
});

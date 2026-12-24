/**
 * TRS-80 Model 1 end-to-end tests.
 * Boots the full system with Level II BASIC ROM and exercises
 * keyboard input, screen output, and BASIC program execution.
 */
import { Trs80TestHarness } from "@/tools/ide/testing/trs80-harness";
import { romsPresent } from "@/tools/ide/testing/roms";
// public/roms/ is gitignored, so a fresh clone has none of these. Skip rather than fail —
// and testing/__tests__/rom-availability.test.ts says out loud when that happened.
const HAS_ROMS = romsPresent("trs80-level2-basic.rom");


// ---------------------------------------------------------------------------
// Phase 1: Boot and Screen
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("TRS-80 E2E: Boot and Screen", () => {
  it("boots to MEM SIZE? prompt", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    expect(trs.screenContains("MEM SIZE?")).toBe(true);
  });

  it("responds to MEM SIZE? and reaches READY prompt", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    expect(trs.screenContains("READY")).toBe(true);
  });

  it("displays RADIO SHACK LEVEL II BASIC banner", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    expect(trs.screenContains("R/S L2 BASIC")).toBe(true);
  });

  it("shows > cursor at READY prompt", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    expect(trs.screenContains(">")).toBe(true);
  });

  it("getScreenLine returns correct content", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    // First line should contain MEM SIZE?
    const screen = trs.getScreenText();
    const lines = screen.split("\n");
    const memLine = lines.find((l) => l.includes("MEM SIZE?"));
    expect(memLine).toBeDefined();
  });

  it("screenContains returns false for absent text", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    expect(trs.screenContains("THIS TEXT IS NOT ON SCREEN")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Phase 2: Keyboard and BASIC Interaction
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("TRS-80 E2E: Keyboard and BASIC", () => {
  function bootToReady(): Trs80TestHarness {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    return trs;
  }

  it("typed character appears on screen", () => {
    const trs = bootToReady();
    trs.typeChar("a");
    trs.runMs(50);
    expect(trs.screenContains("A")).toBe(true);
  });

  it("typed string appears on screen", () => {
    const trs = bootToReady();
    trs.typeText("hello");
    trs.runMs(50);
    expect(trs.screenContains("HELLO")).toBe(true);
  });

  it("shifted characters work", () => {
    const trs = bootToReady();
    // Type PRINT "!" which requires shift+1
    trs.typeText('print "!"');
    trs.pressEnter();
    trs.waitForText("!");
  });

  it("backspace removes characters", () => {
    const trs = bootToReady();
    trs.typeText("abc");
    trs.runMs(50);
    expect(trs.screenContains("ABC")).toBe(true);
    trs.typeChar("Backspace");
    trs.runMs(50);
    // The C should be gone; AB should remain
    const screen = trs.getScreenText();
    // After backspace, cursor moves back — "ABC" should no longer appear as a unit
    expect(screen.includes("ABC")).toBe(false);
  });

  it("PRINT 1+1 shows 2", () => {
    const trs = bootToReady();
    trs.typeLineAndEnter("print 1+1");
    trs.waitForText("2");
    // Should also return to READY
    trs.waitForText("READY");
  });

  it('PRINT "HELLO" shows HELLO', () => {
    const trs = bootToReady();
    trs.typeLineAndEnter('print "hello"');
    trs.waitForText("HELLO");
  });

  it("syntax error shows ?SN ERROR", () => {
    const trs = bootToReady();
    trs.typeLineAndEnter("prnt");
    trs.waitForText("?SN ERROR");
  });
});

// ---------------------------------------------------------------------------
// Phase 3: BASIC Programs
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("TRS-80 E2E: BASIC Programs", () => {
  function bootToReady(): Trs80TestHarness {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    return trs;
  }

  it('runs a one-line program: 10 PRINT "HELLO"', () => {
    const trs = bootToReady();
    trs.typeLineAndEnter('10 print "hello"');
    trs.typeLineAndEnter("run");
    trs.waitForText("HELLO");
    trs.waitForText("READY");
  });

  it("runs a FOR/NEXT loop counting 1-5", () => {
    const trs = bootToReady();
    trs.typeLineAndEnter("10 for i=1 to 5");
    trs.typeLineAndEnter("20 print i");
    trs.typeLineAndEnter("30 next i");
    trs.typeLineAndEnter("run");
    // Wait for program to complete - READY reappears after RUN finishes
    // Need to wait past the initial READY that's still on screen
    trs.runMs(500);
    trs.waitForText("READY");
    const screen = trs.getScreenText();
    // The loop should have printed numbers 1 through 5
    expect(screen).toContain(" 5");
  });

  it("runs a simple arithmetic program", () => {
    const trs = bootToReady();
    trs.typeLineAndEnter("10 let a=3");
    trs.typeLineAndEnter("20 let b=4");
    trs.typeLineAndEnter("30 print a+b");
    trs.typeLineAndEnter("run");
    trs.waitForText("7");
    trs.waitForText("READY");
  });

  it("LIST shows the stored program", () => {
    const trs = bootToReady();
    trs.typeLineAndEnter('10 print "test"');
    trs.typeLineAndEnter("list");
    trs.waitForText("10 PRINT");
  });

  it("variables persist across direct-mode statements", () => {
    const trs = bootToReady();
    trs.typeLineAndEnter("a=42");
    trs.waitForText("READY");
    trs.typeLineAndEnter("print a");
    trs.waitForText("42");
  });

  it("NEW clears the program", () => {
    const trs = bootToReady();
    trs.typeLineAndEnter('10 print "hello"');
    trs.typeLineAndEnter("new");
    trs.waitForText("READY");
    trs.typeLineAndEnter("list");
    trs.runMs(200);
    // After NEW + LIST, there should be no program lines
    trs.waitForText("READY");
    // "10 PRINT" should not appear after LIST of cleared program
    const screen = trs.getScreenText();
    // Find content after the last LIST command — just verify no line numbers appear
    expect(screen).not.toContain('10 PRINT "HELLO"');
  });
});

// ---------------------------------------------------------------------------
// Phase 4: Machine Operations and Edge Cases
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("TRS-80 E2E: Machine Operations", () => {
  it("reset returns to MEM SIZE? prompt", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    // Now reset
    trs.reset();
    expect(trs.screenContains("MEM SIZE?")).toBe(true);
  });

  it("PEEK reads RAM correctly", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    // PEEK(16384) reads address 0x4000 (start of RAM)
    trs.typeLineAndEnter("print peek(16384)");
    trs.runMs(500);
    trs.waitForText("READY");
    // Should print some numeric value without an error
    expect(trs.screenContains("?FC ERROR")).toBe(false);
    expect(trs.screenContains("?SN ERROR")).toBe(false);
  });

  it("POKE writes and PEEK reads back", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    trs.typeLineAndEnter("poke 16384,42");
    trs.waitForText("READY");
    trs.typeLineAndEnter("print peek(16384)");
    trs.waitForText("42");
  });

  it("video RAM fills correctly with many PRINT lines", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    // Print enough lines to cause scrolling
    trs.typeLineAndEnter("10 for i=1 to 20");
    trs.typeLineAndEnter('20 print "line";i');
    trs.typeLineAndEnter("30 next i");
    trs.typeLineAndEnter("run");
    trs.waitForText("READY");
    // After scrolling, later lines should be visible
    expect(trs.screenContains("LINE")).toBe(true);
  });

  it("handles rapid key presses without crashing", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.respondToMemorySize();
    // Type rapidly with minimal timing
    for (const ch of "abcdefghij") {
      trs.pressKey(ch);
      trs.runCycles(1000); // Very short hold
      trs.releaseKey(ch);
      trs.runCycles(500); // Very short gap
    }
    // Should not throw — just verify the machine is still alive
    trs.runMs(100);
    trs.pressEnter();
    trs.waitForText("READY");
  });
});

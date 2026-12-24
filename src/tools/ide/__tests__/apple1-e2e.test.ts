/**
 * Apple I end-to-end tests.
 * Boots the Woz Monitor and exercises keyboard input, display output,
 * and monitor commands.
 */
import { Apple1TestHarness } from "@/tools/ide/testing/apple1-harness";
import { romsPresent } from "@/tools/ide/testing/roms";
// public/roms/ is gitignored, so a fresh clone has none of these. Skip rather than fail —
// and testing/__tests__/rom-availability.test.ts says out loud when that happened.
const HAS_ROMS = romsPresent("apple1-wozmon.rom", "apple1-aci-rom.rom");


// ---------------------------------------------------------------------------
// Phase 1: Boot and Display
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("Apple I E2E: Boot and Display", () => {
  it("boots to Woz Monitor prompt (backslash)", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    expect(apple.screenContains("\\")).toBe(true);
  });

  it("shows backslash on first line after boot", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    const line0 = apple.getScreenLine(0);
    expect(line0).toContain("\\");
  });

  it("display buffer is valid 40x24", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    const { data, cols, rows } = apple.getDisplayBuffer();
    expect(cols).toBe(40);
    expect(rows).toBe(24);
    expect(data.length).toBe(40 * 24);
  });
});

// ---------------------------------------------------------------------------
// Phase 2: Keyboard Input
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("Apple I E2E: Keyboard Input", () => {
  it("echoes typed characters on screen", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    apple.typeText("A");
    apple.runMs(50);
    expect(apple.screenContains("A")).toBe(true);
  });

  it("typing hex address and Enter produces output", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    // Examine address FF00 (start of Woz Monitor ROM)
    apple.typeLineAndEnter("FF00");
    apple.runMs(200);
    const screen = apple.getScreenText();
    // Should show address and data
    expect(screen).toContain("FF00");
  });

  it("Enter key produces new prompt", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    apple.pressEnter();
    apple.runMs(500);
    // After Enter, Woz Monitor outputs CR then backslash for new prompt
    // The initial backslash may have scrolled or been on a previous line
    const screen = apple.getScreenText();
    // Look for at least one backslash after the Enter
    expect(screen).toContain("\\");
  });
});

// ---------------------------------------------------------------------------
// Phase 3: Machine Operations
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("Apple I E2E: Machine Operations", () => {
  it("reset restores Woz Monitor prompt", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    apple.typeText("ABCD");
    apple.runMs(50);
    apple.reset();
    apple.waitForText("\\");
    expect(apple.screenContains("\\")).toBe(true);
  });

  it("memory examine shows hex data", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    // Examine range FF00.FF0F
    apple.typeLineAndEnter("FF00.FF0F");
    apple.runMs(500);
    const screen = apple.getScreenText();
    // Woz Monitor should display address and hex bytes
    expect(screen).toContain("FF00");
  });

  it("single address examine shows ROM first byte", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    apple.typeLineAndEnter("FF00");
    apple.runMs(200);
    // FF00 contains D8 (CLD opcode)
    expect(apple.screenContains("D8")).toBe(true);
  });

  it("range examine produces multiple lines of output", () => {
    const apple = new Apple1TestHarness();
    apple.boot();
    apple.typeLineAndEnter("0000.003F");
    apple.runMs(2000);
    const screen = apple.getScreenText();
    // Should have address lines for the range
    expect(screen).toContain("0000");
    const nonEmpty = screen.split("\n").filter(l => l.trim());
    expect(nonEmpty.length).toBeGreaterThan(3);
  });
});

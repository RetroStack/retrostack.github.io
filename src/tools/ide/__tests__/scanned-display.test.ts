/**
 * A scanned display: digits lit one at a time, and seen together.
 */
import { DIGIT_PERSISTENCE, ScannedDisplay } from "@/tools/ide/lib/core/emulator/components/generic/scanned-display";

const only = (digit: number) => (candidate: number) => candidate === digit;

describe("a scanned display", () => {
  it("keeps what a digit showed while the scan is on the others", () => {
    const display = new ScannedDisplay(3);

    display.drive(only(0), 0x06);
    display.tick(1_000);
    display.drive(only(1), 0x5b);
    display.tick(1_000);
    display.drive(only(2), 0x4f);

    expect(display.digits()).toEqual([0x06, 0x5b, 0x4f]);
  });

  it("is not wiped by the blank the monitor puts between two digits", () => {
    const display = new ScannedDisplay(2);

    display.drive(only(0), 0x06);
    display.drive(only(0), 0x00);
    display.drive(only(1), 0x00);
    display.drive(only(1), 0x5b);

    expect(display.digits()).toEqual([0x06, 0x5b]);
  });

  it("lets a digit go dark once nothing has refreshed it for a tenth of a second", () => {
    const display = new ScannedDisplay(2);
    display.drive(only(0), 0x06);
    display.drive(only(1), 0x5b);

    display.tick(DIGIT_PERSISTENCE);
    // Digit 1 is still being driven; digit 0 was let go just at the limit.
    expect(display.digits()).toEqual([0x06, 0x5b]);

    display.tick(1);
    expect(display.digits()).toEqual([0, 0x5b]);
  });

  it("keeps a digit lit for as long as it is driven, with no scan at all", () => {
    // A program that writes one digit once and then waits.
    const display = new ScannedDisplay(2);
    display.drive(only(1), 0x7f);

    display.tick(10 * DIGIT_PERSISTENCE);

    expect(display.digits()).toEqual([0, 0x7f]);
  });

  it("lights several digits at once when several are selected", () => {
    const display = new ScannedDisplay(3);

    display.drive((digit) => digit !== 1, 0x3f);

    expect(display.digits()).toEqual([0x3f, 0, 0x3f]);
  });

  it("is dark after a reset", () => {
    const display = new ScannedDisplay(2);
    display.drive(only(0), 0x7f);

    display.reset();
    display.tick(1);

    expect(display.digits()).toEqual([0, 0]);
  });
});

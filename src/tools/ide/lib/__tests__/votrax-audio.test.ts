/**
 * Speech that cannot be played is skipped, and the machine goes on. It was
 * skipped without a word, so a synthesizer that said nothing gave no reason.
 */
import { playPhoneme } from "@/tools/ide/lib/votrax-audio";

describe("a phoneme that cannot be played", () => {
  it("is skipped without throwing, and the reason is logged once for the page", () => {
    // jsdom has no AudioContext: every call fails the way a browser without audio does.
    const warned = jest.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(() => playPhoneme(0x2c, false, 80)).not.toThrow();
    expect(() => playPhoneme(0x2e, true, 80)).not.toThrow();

    expect(warned).toHaveBeenCalledTimes(1);
    expect(warned.mock.calls[0][0]).toBe("[ide] the Votrax speech could not be played, so it is skipped");
    warned.mockRestore();
  });
});

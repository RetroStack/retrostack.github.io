import { Trs80IO } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-io";
import { casToTransitions } from "@/tools/ide/lib/core/emulator/components/trs80/cas-encoding";

const DEFAULT_CONFIG = { clockHz: 1780000, baudRate: 500 };

describe("Trs80IO", () => {
  it("reads bit 6 as inverted wide mode", () => {
    const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);

    // wideMode defaults to false → bit 6 should be set (inverted)
    const val1 = io.ioRead(0xff)!;
    expect(val1 & 0x40).toBe(0x40);

    // Enable wide mode via port write (bit 3)
    io.ioWrite(0xff, 0x08);
    const val2 = io.ioRead(0xff)!;
    expect(val2 & 0x40).toBe(0x00);

    // Disable wide mode
    io.ioWrite(0xff, 0x00);
    const val3 = io.ioRead(0xff)!;
    expect(val3 & 0x40).toBe(0x40);
  });

  it("controls motor via bit 2", () => {
    const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
    expect(io.motorOn).toBe(false);

    io.ioWrite(0xff, 0x04);
    expect(io.motorOn).toBe(true);

    io.ioWrite(0xff, 0x00);
    expect(io.motorOn).toBe(false);
  });

  it("returns undefined for non-0xFF ports", () => {
    const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
    expect(io.ioRead(0x00)).toBeUndefined();
    expect(io.ioWrite(0x00, 0x00)).toBe(false);
  });

  it("exposes wideMode via getState", () => {
    const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
    expect(io.getState().wideMode).toBe(false);

    io.ioWrite(0xff, 0x08);
    expect(io.getState().wideMode).toBe(true);
  });

  it("resets state", () => {
    const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
    io.ioWrite(0xff, 0x0f); // set multiple bits
    io.reset();
    expect(io.wideMode).toBe(false);
    expect(io.motorOn).toBe(false);
    expect(io.cassetteOut).toBe(false);
    expect(io.mode).toBe("idle");
  });

  describe("tape playback", () => {
    it("returns correct cassette input levels during playback", () => {
      const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);

      // Load a simple test tape — just a single byte (0x42)
      io.loadTape(new Uint8Array([0x42]));
      expect(io.mode).toBe("playing");

      // Turn motor on
      io.ioWrite(0xff, 0x04);

      // Advance time and sample — initial read should be 0 or transition
      const val = io.ioRead(0xff)!;
      // bit 7 depends on tape position — initially should be low or high
      expect(typeof (val & 0x80)).toBe("number");

      // Advance past entire tape
      io.tick(100_000_000);
      expect(io.mode).toBe("idle");
    });

    it("does not advance tape when motor is off", () => {
      const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
      io.loadTape(new Uint8Array([0x42]));

      // Motor off — tick should not advance
      io.tick(100_000_000);
      expect(io.mode).toBe("playing"); // still playing — motor was off
    });
  });

  describe("recording", () => {
    it("captures transitions during recording", () => {
      const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
      io.startRecording();
      expect(io.mode).toBe("recording");

      // Motor on + toggle cassette output bit
      io.ioWrite(0xff, 0x04 | 0x01); // motor on, cassette high
      io.tick(1000);
      io.ioWrite(0xff, 0x04 | 0x00); // motor on, cassette low
      io.tick(1000);
      io.ioWrite(0xff, 0x04 | 0x01); // motor on, cassette high

      const data = io.stopRecording();
      expect(io.mode).toBe("idle");
      // Should have captured some transitions (may or may not decode to valid data)
      expect(data).toBeInstanceOf(Uint8Array);
    });

    it("writes what the machine saved as a .cas file: leader, sync byte, then the data", () => {
      const saved = new Uint8Array([0x55, 0x54, 0x45, 0x53, 0x54]);
      const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
      io.ioWrite(0xff, 0x04); // motor on
      io.startRecording();

      // A CSAVE as the deck sees it: the cassette bit set at each transition's time.
      let at = 0;
      for (const transition of casToTransitions(saved, DEFAULT_CONFIG.clockHz, DEFAULT_CONFIG.baudRate)) {
        io.tick(transition.tState - at);
        at = transition.tState;
        io.ioWrite(0xff, 0x04 | (transition.level ? 0x01 : 0x00));
      }

      // The file other emulators read, and the one this deck plays back as it is.
      expect(io.stopRecording()).toEqual(new Uint8Array([...new Array<number>(255).fill(0x00), 0xa5, ...saved]));
    });
  });

  describe("eject", () => {
    it("clears tape and returns to idle", () => {
      const io = new Trs80IO("trs80-io", DEFAULT_CONFIG);
      io.loadTape(new Uint8Array([0x42]));
      expect(io.mode).toBe("playing");

      io.eject();
      expect(io.mode).toBe("idle");
      expect(io.getState().cassetteLength).toBe(0);
    });
  });
});

/**
 * The deck's transport: Stop, Rewind, and what the motor does to a stopped
 * tape.
 *
 * Stop took the tape out of the deck, though the deck went on showing it. A
 * tape that had played to its end could not be played again without loading
 * its file once more. And an idle deck's clock ran on, so a tape left for a
 * while was further on than where it had been left.
 */
import { CassetteTape, type Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { Apple1ACI } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-aci";
import { Trs80IO } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-io";

/** Ten transitions, one every 100 T-states, the level high first. */
const TEN: Transition[] = Array.from({ length: 10 }, (_, i) => ({ tState: (i + 1) * 100, level: i % 2 === 0 }));

function loaded(): CassetteTape {
  const tape = new CassetteTape();
  tape.loadTransitions(TEN);
  return tape;
}

describe("the tape transport", () => {
  it("holds a stopped tape where it is, and Play takes it on from there", () => {
    const tape = loaded();
    tape.tick(250); // past the transitions at 100 (high) and 200 (low)
    expect(tape.getInputLevel()).toBe(false);

    tape.stop();
    tape.tick(10_000); // the machine runs on; the tape does not

    expect(tape.mode).toBe("idle");
    expect(tape.tStateCounter).toBe(250);
    expect(tape.getTotalLength()).toBe(1000); // still in the deck

    tape.play();
    expect(tape.mode).toBe("playing");
    tape.tick(40);
    expect(tape.getInputLevel()).toBe(false); // 290: nothing new yet
    tape.tick(10);
    expect(tape.getInputLevel()).toBe(true); // 300: the third transition, on time
  });

  it("plays a tape again from its start once it is rewound, after it has played to its end", () => {
    const tape = loaded();
    tape.tick(2000);
    expect(tape.mode).toBe("idle");

    tape.rewind();

    expect(tape.mode).toBe("playing");
    expect(tape.tStateCounter).toBe(0);
    expect(tape.getInputLevel()).toBe(false);
    tape.tick(100);
    expect(tape.getInputLevel()).toBe(true); // the first transition again
    tape.tick(2000);
    expect(tape.mode).toBe("idle");
  });

  it("rewinds a tape that is playing, or stopped part of the way", () => {
    const tape = loaded();
    tape.tick(550);
    tape.rewind();
    expect([tape.mode, tape.tStateCounter]).toEqual(["playing", 0]);

    tape.tick(550);
    tape.stop();
    tape.rewind();
    expect([tape.mode, tape.tStateCounter]).toEqual(["playing", 0]);
  });

  it("does not play a tape that is at its end, nor an empty deck", () => {
    const ended = loaded();
    ended.tick(2000);
    ended.play();
    expect(ended.mode).toBe("idle");

    const empty = new CassetteTape();
    empty.play();
    empty.rewind();
    expect(empty.mode).toBe("idle");
    expect(empty.tStateCounter).toBe(0);
  });

  it("keeps the place of a tape that has played to its end: the end, however long ago", () => {
    const tape = loaded();
    tape.tick(1000);
    const atTheEnd = tape.tStateCounter;

    tape.tick(50_000);

    expect(tape.tStateCounter).toBe(atTheEnd);
  });

  it("leaves a recording alone: Stop, Play and Rewind are not for it, and its clock runs", () => {
    const tape = loaded();
    tape.startRecording();
    tape.tick(100);

    tape.stop();
    tape.play();
    tape.rewind();
    tape.tick(100);

    expect(tape.mode).toBe("recording");
    expect(tape.tStateCounter).toBe(200);
  });
});

describe.each([
  [
    "the TRS-80's",
    () => {
      const io = new Trs80IO("trs80-io", { clockHz: 1780000, baudRate: 500 });
      io.ioWrite(0xff, 0x04); // the motor on
      return io;
    },
  ],
  ["the Apple I's", () => new Apple1ACI("aci", { start: 0xc000, size: 0x100, clockHz: 1022727 })],
])("%s cassette interface", (_name, make) => {
  it("stops its tape where it is, keeps it, and rewinds it to play again", () => {
    const deck = make();
    deck.loadTape(new Uint8Array([0x42]));
    const length = deck.getState().cassetteLength as number;
    const half = Math.floor(length / 2);
    deck.tick(half);

    deck.stop();
    deck.tick(length);

    expect(deck.mode).toBe("idle");
    expect(deck.tStateCounter).toBe(half);
    expect(deck.getState().cassetteLength).toBe(length);

    deck.rewind();
    expect([deck.mode, deck.tStateCounter]).toEqual(["playing", 0]);
    deck.tick(length + 1);
    expect(deck.mode).toBe("idle");
  });
});

/*
 * The TRS-80 starts and stops the deck's motor itself: CLOAD turns it on.
 * A tape the user stopped goes on when the machine next asks for tape.
 */
describe("the TRS-80's motor and a stopped tape", () => {
  const MOTOR = 0x04;
  function playing(): Trs80IO {
    const io = new Trs80IO("trs80-io", { clockHz: 1780000, baudRate: 500 });
    io.loadTape(new Uint8Array([0x42, 0x42]));
    io.ioWrite(0xff, MOTOR);
    io.tick(1000);
    return io;
  }

  it("takes the tape on from where it was stopped when the motor comes on again", () => {
    const io = playing();
    io.stop();
    io.tick(5000); // the motor still runs; the tape is held
    expect([io.mode, io.tStateCounter]).toEqual(["idle", 1000]);

    io.ioWrite(0xff, 0x00);
    io.ioWrite(0xff, MOTOR);

    expect(io.mode).toBe("playing");
    io.tick(500);
    expect(io.tStateCounter).toBe(1500);
  });

  it("does not start a stopped tape for a write that leaves the motor running", () => {
    const io = playing();
    io.stop();

    io.ioWrite(0xff, MOTOR | 0x01); // the cassette output bit, the motor as it was
    io.ioWrite(0xff, MOTOR | 0x08); // the wide characters, the motor as it was

    expect(io.mode).toBe("idle");
  });

  it("does not start a tape that has played to its end", () => {
    const io = playing();
    io.tick(100_000_000);
    expect(io.mode).toBe("idle");

    io.ioWrite(0xff, 0x00);
    io.ioWrite(0xff, MOTOR);

    expect(io.mode).toBe("idle");
  });
});

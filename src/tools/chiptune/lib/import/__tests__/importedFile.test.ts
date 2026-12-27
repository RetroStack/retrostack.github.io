/**
 * The file the import page is given: a song file, or a MIDI file.
 *
 * The page read every file as text and the agent's tool decoded its bytes as
 * text, so a MIDI file was "not valid JSON".
 */
import { encodeMidi } from "@/tools/chiptune/lib/export/midi";
import { encodeSongFile } from "@/tools/chiptune/lib/export/songFile";
import { decodeImportedFile } from "@/tools/chiptune/lib/import/importedFile";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { beat, smf } from "./smf";

const text = (value: string) => new TextEncoder().encode(value);

describe("decodeImportedFile", () => {
  it("reads a song file as before, and says it was one", () => {
    const song = audibleSong();

    const read = decodeImportedFile(text(encodeSongFile(song)), "song.rsong.json");

    expect(read.kind).toBe("song");
    expect(read.song.metadata.name).toBe(song.metadata.name);
    expect(read.issues).toEqual([]);
  });

  it("reads a MIDI file by what it begins with, whatever it is called", () => {
    const read = decodeImportedFile(encodeMidi(audibleSong()), "download");

    expect(read.kind).toBe("midi");
    expect(read.song.tracks.length).toBeGreaterThan(0);
  });

  it("names a MIDI file's song for the file where the file does not name it", () => {
    expect(decodeImportedFile(smf([[...beat(60)]]), "Riff.mid").song.metadata.name).toBe("Riff");
  });

  it("says a file called .mid that is not MIDI is not a MIDI file, not that it is bad JSON", () => {
    expect(() => decodeImportedFile(text("{ not json"), "tune.mid")).toThrow("That is not a MIDI file.");
    expect(() => decodeImportedFile(text("{ not json"), "tune.MIDI")).toThrow("That is not a MIDI file.");
  });

  it("says what is wrong with a song file as it did", () => {
    expect(() => decodeImportedFile(text("{ not json"), "song.rsong.json")).toThrow("That file is not valid JSON.");
  });
});

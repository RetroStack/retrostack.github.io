import {
  asImportedSong,
  decodeShareUrl,
  decodeSongFile,
  encodeShareUrl,
  encodeSongFile,
  fitsInShareLink,
  shareLinkFor,
  SONG_FILE_EXTENSION,
} from "../songFile";
import { base64urlEncode, compressData, getUrlLengthStatus } from "@/core/lib/storage/sharingUtils";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { createNote, createPattern, createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack, setTempo } from "@/tools/chiptune/lib/model/reducers";

const lullaby = builtinSongs().find((song) => song.metadata.name === "SID Lullaby")!;
const neon = builtinSongs().find((song) => song.metadata.name === "Neon Arcade")!;

describe("song files", () => {
  it("round-trips a song through the file format", () => {
    const { song, issues } = decodeSongFile(encodeSongFile(neon));

    expect(issues).toEqual([]);
    expect(song.metadata.name).toBe(neon.metadata.name);
    expect(song.tracks).toHaveLength(neon.tracks.length);
    expect(Object.keys(song.patterns)).toHaveLength(Object.keys(neon.patterns).length);
  });

  it("keeps the notes exactly, since that is the whole document", () => {
    const { song } = decodeSongFile(encodeSongFile(neon));
    const originalNotes = Object.values(neon.patterns).flatMap((pattern) => pattern.notes);
    const roundTripped = Object.values(song.patterns).flatMap((pattern) => pattern.notes);

    expect(roundTripped).toEqual(originalNotes);
  });

  it("names the file format so a stray JSON file gets a real message", () => {
    expect(SONG_FILE_EXTENSION).toBe("rsong.json");
    expect(() => decodeSongFile('{"hello":"world"}')).toThrow(/Chiptune Studio song/);
  });

  it("says when a file is not JSON at all", () => {
    expect(() => decodeSongFile("<html>")).toThrow(/not valid JSON/);
  });

  it("accepts a bare song object, not only the envelope", () => {
    const { song } = decodeSongFile(JSON.stringify(neon));
    expect(song.metadata.name).toBe("Neon Arcade");
  });

  it("repairs a damaged file and reports what it changed", () => {
    const damaged = JSON.parse(encodeSongFile(neon));
    delete damaged.song.tempo;

    const { song, issues } = decodeSongFile(JSON.stringify(damaged));
    expect(issues.map((issue) => issue.path)).toContain("tempo");
    expect(issues.every((issue) => issue.repaired)).toBe(true);
    expect(Number.isFinite(song.tempo.bpm)).toBe(true);
  });

  it("repairs a bad value rather than importing nonsense, and reports that too", () => {
    // A bad value in a section that was there used to be put right without a word.
    const damaged = JSON.parse(encodeSongFile(neon));
    damaged.song.tempo.bpm = "fast";

    const { song, issues } = decodeSongFile(JSON.stringify(damaged));
    expect(song.tempo.bpm).toBe(120);
    expect(issues).toEqual([{ path: "tempo.bpm", message: 'Was "fast", not a number; used 120.', repaired: true }]);
  });

  it("has nothing to report of a file the studio wrote", () => {
    expect(decodeSongFile(encodeSongFile(neon)).issues).toEqual([]);
  });
});

describe("asImportedSong", () => {
  it("gives the copy its own identity", () => {
    const imported = asImportedSong(neon);

    expect(imported.metadata.id).not.toBe(neon.metadata.id);
    expect(imported.metadata.createdAt).toBeGreaterThan(0);
  });

  it("never arrives read-only, because it is the recipient's document now", () => {
    expect(asImportedSong(neon).metadata.isBuiltIn).toBeUndefined();
  });

  it("keeps the credit and the description", () => {
    const imported = asImportedSong(neon);

    expect(imported.metadata.author).toBe(neon.metadata.author);
    expect(imported.metadata.description).toBe(neon.metadata.description);
  });

  it("can add a suffix, for importing a second copy", () => {
    expect(asImportedSong(neon, " (Imported)").metadata.name).toBe("Neon Arcade (Imported)");
  });
});

describe("share links", () => {
  const ORIGIN = "https://retrostack.org";
  const PATH = "/tools/chiptune-studio/shared/";

  it("round-trips a song through a link", () => {
    const { url } = encodeShareUrl(lullaby, ORIGIN, PATH);
    const { song } = decodeShareUrl(url);

    expect(song.metadata.name).toBe("SID Lullaby");
    expect(song.tracks).toHaveLength(lullaby.tracks.length);
    expect(song.tempo.bpm).toBe(lullaby.tempo.bpm);
  });

  it("strips what says nothing to the recipient", () => {
    const { song } = decodeShareUrl(encodeShareUrl(lullaby, ORIGIN, PATH).url);

    // The local id and timestamps cost characters in a link with a hard ceiling.
    expect(song.metadata.id).toBe("");
    expect(song.metadata.createdAt).toBe(0);
  });

  it("keeps the name and credit, which are the parts worth sharing", () => {
    const { song } = decodeShareUrl(encodeShareUrl(lullaby, ORIGIN, PATH).url);
    expect(song.metadata.author).toBe(lullaby.metadata.author);
  });

  it("fits the small demo comfortably", () => {
    const encoded = encodeShareUrl(lullaby, ORIGIN, PATH);

    expect(fitsInShareLink(encoded.byteLength)).toBe(true);
    expect(encoded.status).not.toBe("error");
  });

  it("reports the length so the UI can warn before someone sends it", () => {
    const small = encodeShareUrl(createSong("Tiny"), ORIGIN, PATH);
    const large = encodeShareUrl(neon, ORIGIN, PATH);

    expect(large.byteLength).toBeGreaterThan(small.byteLength);
    expect(["ok", "warning", "error"]).toContain(large.status);
  });

  /*
   * The other tools' links say which version of the format they hold. A
   * song's was the payload alone: the day its packing changes, an older page
   * could not tell a new link from a damaged one, nor a newer page an old link
   * from a new one.
   */
  describe("the link's version", () => {
    it("comes before the payload: #1: and URL-safe base64", () => {
      const { url, payload } = encodeShareUrl(lullaby, ORIGIN, PATH);

      expect(url).toBe(`${ORIGIN}${PATH}#${payload}`);
      expect(payload).toMatch(/^1:[A-Za-z0-9_-]+$/);
    });

    it("is not asked of a link made before: the payload alone still opens", () => {
      const { payload } = encodeShareUrl(lullaby, ORIGIN, PATH);
      const before = payload.slice("1:".length);

      expect(decodeShareUrl(`${ORIGIN}${PATH}#${before}`).song.metadata.name).toBe("SID Lullaby");
      expect(decodeShareUrl(before).song.metadata.name).toBe("SID Lullaby");
      expect(decodeShareUrl(`${ORIGIN}${PATH}#${before}`).song).toEqual(decodeShareUrl(`${ORIGIN}${PATH}#${payload}`).song);
    });

    it("is one this page reads, or the link is not opened as if it were", () => {
      const { payload } = encodeShareUrl(lullaby, ORIGIN, PATH);

      expect(() => decodeShareUrl(`${ORIGIN}${PATH}#2:${payload.slice("1:".length)}`)).toThrow("That link is damaged or incomplete. Ask for it again.");
      expect(() => decodeShareUrl(`${ORIGIN}${PATH}#1:`)).toThrow("That link is damaged or incomplete. Ask for it again.");
    });

    it("is counted in the link's length", () => {
      const { url, status } = encodeShareUrl(lullaby, ORIGIN, PATH);

      expect(status).toBe(getUrlLengthStatus(url));
    });
  });

  it("accepts a bare fragment as well as a whole URL", () => {
    const { payload } = encodeShareUrl(lullaby, ORIGIN, PATH);

    expect(decodeShareUrl(payload).song.metadata.name).toBe("SID Lullaby");
    expect(decodeShareUrl(`#${payload}`).song.metadata.name).toBe("SID Lullaby");
  });

  it("explains a damaged link rather than throwing a parser error", () => {
    expect(() => decodeShareUrl("https://retrostack.org/x#not-a-real-payload")).toThrow(/damaged or incomplete/);
    expect(() => decodeShareUrl("https://retrostack.org/x")).toThrow(/no song in it/);
  });

  /*
   * A link is unpacked and then read as a song file is, so a link that held
   * something else was reported in the file's words: "That file is not valid
   * JSON." Nobody had given it a file.
   */
  it("calls a link a link when what it holds is not a song", () => {
    const linkTo = (text: string) => `https://retrostack.org/x#${base64urlEncode(compressData(new TextEncoder().encode(text)))}`;

    expect(() => decodeShareUrl(linkTo("not json at all"))).toThrow("That link is not valid JSON.");
    expect(() => decodeShareUrl(linkTo(JSON.stringify({ hello: "world" })))).toThrow("That link does not look like a Chiptune Studio song.");
  });

  it("still calls a file a file", () => {
    expect(() => decodeSongFile("not json at all")).toThrow("That file is not valid JSON.");
    expect(() => decodeSongFile(JSON.stringify({ hello: "world" }))).toThrow("That file does not look like a Chiptune Studio song.");
  });

  it("says whether the link can be sent, as the Share dialog does", () => {
    const small = shareLinkFor(lullaby, ORIGIN, PATH);
    expect(small).toMatchObject({ tooBig: false, url: expect.stringMatching(/^https:\/\/retrostack\.org\/tools\/chiptune-studio\/shared\/#/) });

    // Thousands of notes with their own ids barely compress, so the link breaks.
    const notes = Array.from({ length: 3000 }, (_, index) => createNote({ startRow: index % 64, pitch: 36 + (index % 48), instrumentId: "i" }));
    const pattern = createPattern({ lengthRows: 64, notes });
    const huge = { ...createSong("Huge"), patterns: { [pattern.id]: pattern } };
    expect(shareLinkFor(huge, ORIGIN, PATH).tooBig).toBe(true);
  });

  it("carries an edit made just before sharing", () => {
    let song = createSong("Quick");
    song = addTrack(song, "ay").song;
    song = setTempo(song, 90).song;

    const { song: received } = decodeShareUrl(encodeShareUrl(song, ORIGIN, PATH).url);
    expect(received.tempo.bpm).toBe(90);
    expect(received.tracks).toHaveLength(1);
  });
});

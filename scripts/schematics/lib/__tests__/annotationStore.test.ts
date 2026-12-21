/** @jest-environment node */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { annotationsDir, assertCanSave, saveNote } from "../annotationStore";

/**
 * `npm run schematics:note` copied a picture into the project before it had
 * checked that the note could be saved at all. A note whose id was taken was
 * refused, but only after its picture had overwritten the committed one of
 * the note that held the id; and an id that is no id (a title with no ASCII
 * letter or digit gives an empty one) left a stray file behind.
 *
 * The store works on paths below the working directory, so each case runs in
 * a folder of its own.
 */
const PROJECT = "demo";
const ANCHORS = [{ ref: "Z40", pin: "6" }];
let home: string;
let folder: string;

const picture = (name: string, bytes: string) => {
  const file = path.join(folder, name);
  writeFileSync(file, bytes);
  return file;
};
const stored = (relative: string) => path.join(annotationsDir(PROJECT), relative);
const index = () => JSON.parse(readFileSync(stored("index.json"), "utf8")) as { items: Array<Record<string, unknown>> };
/** Everything below the project's annotations folder, as paths relative to it. */
const written = (): string[] => {
  const root = annotationsDir(PROJECT);
  if (!existsSync(root)) return [];
  return (readdirSync(root, { recursive: true }) as string[]).filter((entry) => path.extname(entry) !== "").sort();
};

beforeEach(() => {
  home = process.cwd();
  folder = mkdtempSync(path.join(tmpdir(), "retrostack-notes-"));
  process.chdir(folder);
});

afterEach(() => {
  process.chdir(home);
  rmSync(folder, { recursive: true, force: true });
});

describe("saveNote", () => {
  it("saves a note, and a picture under the note's id", () => {
    saveNote(PROJECT, { id: "clock", title: "Clock", anchors: ANCHORS }, false);
    saveNote(PROJECT, { id: "screen", title: "Screen", anchors: ANCHORS, image: picture("shot.PNG", "first") }, false);

    expect(index().items).toEqual([
      { id: "clock", kind: "note", title: "Clock", anchors: ANCHORS },
      { id: "screen", kind: "image", title: "Screen", anchors: ANCHORS, image: "images/screen.png", provenance: "measured" },
    ]);
    expect(readFileSync(stored("images/screen.png"), "utf8")).toBe("first");
  });

  it("leaves the picture of the note that holds an id as it is, when a second note asks for that id", () => {
    saveNote(PROJECT, { id: "screen", title: "Screen", anchors: ANCHORS, image: picture("first.png", "first") }, false);

    expect(() => saveNote(PROJECT, { id: "screen", title: "Another", anchors: ANCHORS, image: picture("second.png", "second") }, false)).toThrow(
      'Annotation "screen" already exists; pass --replace to overwrite it',
    );

    expect(readFileSync(stored("images/screen.png"), "utf8")).toBe("first");
    expect(index().items).toHaveLength(1);
  });

  it.each([["../x"], [""], ["Has Space"], ["-leading"], ["a/b"]])("writes nothing at all for the id %p", (id) => {
    expect(() => saveNote(PROJECT, { id, title: "Bad", anchors: ANCHORS, image: picture("shot.png", "bytes") }, false)).toThrow(/lowercase letters, digits and dashes/);

    expect(written()).toEqual([]);
    expect(existsSync(path.join(folder, "public", "data", "schematics", "x.png"))).toBe(false);
  });

  it("writes nothing when the picture is not there, or is no picture", () => {
    expect(() => saveNote(PROJECT, { id: "gone", title: "Gone", anchors: ANCHORS, image: path.join(folder, "nowhere.png") }, false)).toThrow(/not found/);
    // A picture is opened in a tab of its own from the viewer: only kinds that cannot carry a script.
    expect(() => saveNote(PROJECT, { id: "drawn", title: "Drawn", anchors: ANCHORS, image: picture("drawing.svg", "<svg/>") }, false)).toThrow(
      /\.png, \.jpg, \.jpeg or \.webp/,
    );

    expect(written()).toEqual([]);
  });

  it("writes nothing when the note itself is not one the file can hold", () => {
    const bad = { id: "odd", title: "Odd", anchors: [{ ref: "Z40" }] as unknown as typeof ANCHORS, image: picture("shot.png", "bytes") };

    expect(() => saveNote(PROJECT, bad, false)).toThrow(/an anchor needs/);

    expect(written()).toEqual([]);
  });

  describe("replacing a note", () => {
    it("puts the new picture in place of the old", () => {
      saveNote(PROJECT, { id: "screen", title: "Screen", anchors: ANCHORS, image: picture("first.png", "first") }, false);

      saveNote(PROJECT, { id: "screen", title: "Screen, again", anchors: ANCHORS, image: picture("second.png", "second"), synthetic: true }, true);

      expect(readFileSync(stored("images/screen.png"), "utf8")).toBe("second");
      expect(index().items).toEqual([{ id: "screen", kind: "image", title: "Screen, again", anchors: ANCHORS, image: "images/screen.png", provenance: "synthetic" }]);
    });

    it("takes the old picture away when the new one is of another kind, where both were left", () => {
      saveNote(PROJECT, { id: "screen", title: "Screen", anchors: ANCHORS, image: picture("first.png", "first") }, false);

      saveNote(PROJECT, { id: "screen", title: "Screen", anchors: ANCHORS, image: picture("second.jpg", "second") }, true);

      expect(written()).toEqual(["images/screen.jpg", "index.json"]);
    });

    // The annotations folder is five levels below the working folder: public/data/schematics/<project>/annotations.
    it.each([["../../../../../keep.txt"], ["images/../../../../../../keep.txt"], ["images/sub/../../../../../../../keep.txt"], ["images/kept.svg"], ["images/sub/kept.png"]])(
      "removes nothing for a stored picture path of %p: only a picture this store wrote is ever taken away",
      (image) => {
        // The index is a committed file anyone may have edited; its "image" is only checked to be text.
        const named = path.join(annotationsDir(PROJECT), image);
        mkdirSync(annotationsDir(PROJECT), { recursive: true });
        mkdirSync(path.dirname(named), { recursive: true });
        writeFileSync(named, "not a picture of this store");
        // Inside this case's own folder (the working directory), wherever the path leads.
        expect(path.resolve(named).startsWith(process.cwd() + path.sep)).toBe(true);
        writeFileSync(
          stored("index.json"),
          JSON.stringify({ formatVersion: 1, kind: "annotations", items: [{ id: "screen", kind: "image", title: "Screen", anchors: ANCHORS, image, provenance: "measured" }] }),
        );

        saveNote(PROJECT, { id: "screen", title: "Just words now", anchors: ANCHORS }, true);

        expect(existsSync(named)).toBe(true);
        expect(index().items).toEqual([{ id: "screen", kind: "note", title: "Just words now", anchors: ANCHORS }]);
      },
    );

    it("takes the picture away when the note that replaces it has none", () => {
      saveNote(PROJECT, { id: "screen", title: "Screen", anchors: ANCHORS, image: picture("first.png", "first") }, false);

      saveNote(PROJECT, { id: "screen", title: "Just words now", anchors: ANCHORS }, true);

      expect(written()).toEqual(["index.json"]);
    });
  });
});

describe("assertCanSave", () => {
  it("passes for an id that is free, and gives back nothing to replace", () => {
    expect(assertCanSave(PROJECT, "new-note", false)).toBeUndefined();
  });

  it("gives back the annotation a replacement would take the place of", () => {
    mkdirSync(annotationsDir(PROJECT), { recursive: true });
    saveNote(PROJECT, { id: "clock", title: "Clock", anchors: ANCHORS }, false);

    expect(assertCanSave(PROJECT, "clock", true)).toMatchObject({ id: "clock", title: "Clock" });
    expect(() => assertCanSave(PROJECT, "clock", false)).toThrow(/already exists/);
  });
});

/**
 * The Files page's agent tools, run against the real page over a real
 * in-memory file system.
 */
import { screen, within } from "@testing-library/react";
import { Page } from "../Page";
import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { FILES_SPECS } from "@/tools/files/lib/agent/specs";
import { downloads, navigation } from "@/core/lib/__tests__/moduleMocks";
import { getFileType } from "@/core/vfs/lib/fileTypes";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import { unzipSync } from "fflate";
const { push } = navigation;

jest.setTimeout(30_000);

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/files"));

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

let fs: FileSystem;

beforeEach(async () => {
  push.mockClear();
  downloads.length = 0;
  fs = await createMemoryFileSystem();
  await fs.ensureFolder("/Songs");
  await fs.ensureFolder("/Character ROMs");
  await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: { bpm: 120 } }, { typeId: "song" });
  await fs.writeFile("/Character ROMs/pet.chr", { encoding: "bytes", data: new Uint8Array([1, 2, 3, 4]) }, { typeId: "character-rom" });
  await fs.writeFile("/Songs/notes.txt", { encoding: "text", data: "Remember the bridge." });
});

/**
 * A file whose tool does not read Files yet, for the cases that are about one.
 * Every registered type's tool reads Files now: what the tools say of one that
 * does not is kept for the next type that arrives unwired, and is asked for
 * here by making a type say so.
 */
let unwired: { restore(): void } | null = null;
afterEach(() => {
  unwired?.restore();
  unwired = null;
});
const withAssembly = async () => {
  unwired = jest.replaceProperty(getFileType("assembly")!, "opensFiles", false);
  await fs.writeFile("/Assembly/boot.asm", { encoding: "text", data: "        org $8000" }, { typeId: "assembly", createParents: true });
};

const data = <T,>(outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as T;
const listing = () => within(screen.getByRole("listbox", { name: "Files" }));
const details = () => within(screen.getByRole("complementary", { name: "Selected item" }));

runAgentContracts({
  surface: "/tools/files",
  specs: FILES_SPECS,
  render: () => <Page fs={fs} />,
  snapshot: () => fs.search({}).nodes.map((node) => [node.path, node.locked, node.isPinned]),
  cases: {
    files_list_folder: [
      {
        name: "lists a folder's items with their kind, type and size",
        input: { path: "/Songs" },
        assert: (outcome) => {
          const { items, total } = data<{ items: { name: string; type: string; size: number }[]; total: number }>(outcome);
          expect(total).toBe(2);
          expect(items.map((item) => [item.name, item.type])).toEqual([
            ["intro.rsong.json", "Song"],
            ["notes.txt", "Unrecognized"],
          ]);
        },
      },
      {
        name: "says so for a folder that is not there",
        input: { path: "/Nowhere" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    files_search_files: [
      {
        name: "finds every file of a type across the folders",
        input: { type: "character-rom" },
        assert: (outcome) => expect(data<{ items: { path: string }[] }>(outcome).items.map((item) => item.path)).toEqual(["/Character ROMs/pet.chr"]),
      },
    ],
    files_get_item: [
      {
        name: "reads a file's details and the tool that opens it",
        input: { path: "/Songs/intro.rsong.json" },
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { kind: "file", type: "Song", locked: false, pinned: false, opensIn: `/tools/chiptune-studio/edit/?file=${fs.stat("/Songs/intro.rsong.json")!.id}`, loadsFile: true },
          }),
      },
      {
        name: "says of a file whose tool does not read Files yet that the tool only opens",
        input: { path: "/Assembly/boot.asm" },
        arrange: withAssembly,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { kind: "file", opensIn: "/tools/ide/", loadsFile: false } }),
      },
      {
        name: "says that a character ROM's editor loads the file",
        input: { path: "/Character ROMs/pet.chr" },
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: true, result: { type: "Character ROM", opensIn: expect.stringMatching(/^\/tools\/character-rom-editor\/edit\/\?file=/), loadsFile: true } }),
      },
      {
        name: "names no tool for a folder",
        input: { path: "/Songs" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { kind: "folder", opensIn: null } });
          expect(data<Record<string, unknown>>(outcome)).not.toHaveProperty("loadsFile");
        },
      },
    ],
    files_set_view: [
      {
        name: "shows a folder and selects a file in it, as the browser and list do",
        input: { folder: "/Songs", select: "/Songs/intro.rsong.json" },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { folder: "/Songs", selected: "/Songs/intro.rsong.json", searching: false } });
          expect(listing().getByRole("option", { name: /intro\.rsong\.json/ })).toBeInTheDocument();
          expect(details().getByText("/Songs/intro.rsong.json")).toBeInTheDocument();
        },
      },
      {
        name: "searches, as the search bar does",
        input: { query: "pet" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { searching: true } });
          expect(screen.getByText(/1 match across every folder/)).toBeInTheDocument();
        },
      },
    ],
    files_create_folder: [
      {
        name: "creates a folder, and the browser shows it",
        input: { path: "/Songs/Drafts" },
        arrange: async ({ call }) => {
          await call("files_set_view", { folder: "/Songs" });
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/Drafts", kind: "folder" } });
          expect(await listing().findByRole("option", { name: /Drafts/ })).toBeInTheDocument();
          expect(await screen.findByText('Created "Drafts"')).toBeInTheDocument();
        },
      },
    ],
    files_rename_item: [
      {
        name: "renames a file in its folder",
        input: { path: "/Songs/notes.txt", name: "bridge.txt" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/bridge.txt" } });
          expect(fs.exists("/Songs/notes.txt")).toBe(false);
        },
      },
      {
        name: "keeps the renamed file selected, under its new path",
        input: { path: "/Songs/notes.txt", name: "bridge.txt" },
        arrange: async ({ call }) => {
          await call("files_set_view", { folder: "/Songs", select: "/Songs/notes.txt" });
        },
        assert: async (_outcome, { call }) => {
          expect(await call("files_set_view", {})).toMatchObject({ ok: true, result: { selected: "/Songs/bridge.txt" } });
        },
      },
      {
        name: "refuses a name already in use, with the file system's reason",
        input: { path: "/Songs/notes.txt", name: "intro.rsong.json" },
        assert: (outcome) => {
          expect(outcome.ok).toBe(false);
          expect(fs.exists("/Songs/notes.txt")).toBe(true);
        },
      },
    ],
    /*
     * The file store could move and copy, and nothing asked it to: a file
     * saved into the wrong folder stayed there, and the only copy of a file
     * was a download and an upload.
     */
    files_move_item: [
      {
        name: "moves a file into another folder, as Move does",
        input: { path: "/Songs/notes.txt", to: "/Character ROMs" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Character ROMs/notes.txt", kind: "file" } });
          expect(fs.exists("/Songs/notes.txt")).toBe(false);
        },
      },
      {
        name: "moves a folder with what it holds",
        input: { path: "/Songs", to: "/Character ROMs" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Character ROMs/Songs", kind: "folder" } });
          expect(fs.exists("/Character ROMs/Songs/intro.rsong.json")).toBe(true);
          expect(fs.exists("/Songs")).toBe(false);
        },
      },
      {
        name: "will not move a folder inside itself",
        input: { path: "/Songs", to: "/Songs/Old" },
        arrange: async () => {
          await fs.ensureFolder("/Songs/Old");
        },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: "A folder cannot be moved inside itself." } }),
      },
      {
        name: "never replaces an item of that name in the folder it goes to",
        input: { path: "/Songs/notes.txt", to: "/Character ROMs" },
        arrange: async () => {
          await fs.writeFile("/Character ROMs/notes.txt", { encoding: "text", data: "theirs" });
        },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: '"notes.txt" already exists there.' } });
          expect((await fs.readFile("/Character ROMs/notes.txt")).payload).toEqual({ encoding: "text", data: "theirs" });
          expect(fs.exists("/Songs/notes.txt")).toBe(true);
        },
      },
      {
        name: "refuses a locked file until it is unlocked",
        input: { path: "/Character ROMs/pet.chr", to: "/Songs" },
        arrange: async () => {
          await fs.setLocked("/Character ROMs/pet.chr", true);
        },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: "pet.chr is locked; unlock it first with files_set_flags." } });
          expect(fs.exists("/Character ROMs/pet.chr")).toBe(true);
        },
      },
      {
        name: "says so when the item is in that folder already, and changes nothing",
        input: { path: "/Songs/notes.txt", to: "/Songs" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/notes.txt", unchanged: true } }),
      },
      {
        name: "says so for a folder that is not there, and for a file given as the folder",
        input: { path: "/Songs/notes.txt", to: "/Nowhere" },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(await call("files_move_item", { path: "/Songs/notes.txt", to: "/Character ROMs/pet.chr" })).toEqual({
            ok: false,
            error: { code: "conflict", message: "/Character ROMs/pet.chr is a file, not a folder." },
          });
        },
      },
    ],
    files_duplicate_item: [
      {
        name: "copies a file beside it, under a name that says it is a copy",
        input: { path: "/Songs/intro.rsong.json" },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/intro (Copy).rsong.json", type: "Song" } });
          expect((await fs.readFile("/Songs/intro (Copy).rsong.json")).payload).toEqual({ encoding: "json", data: { bpm: 120 } });
          expect(fs.exists("/Songs/intro.rsong.json")).toBe(true);
        },
      },
      {
        name: "counts on when that name is taken too",
        input: { path: "/Songs/intro.rsong.json" },
        arrange: async () => {
          await fs.copy("/Songs/intro.rsong.json", "/Songs/intro (Copy).rsong.json");
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/intro (Copy) (2).rsong.json" } }),
      },
      {
        name: "copies a folder with everything in it",
        input: { path: "/Songs" },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs (Copy)", kind: "folder" } });
          expect(fs.list("/Songs (Copy)").nodes.map((node) => node.name)).toEqual(["intro.rsong.json", "notes.txt"]);
          expect((await fs.readFile("/Songs (Copy)/notes.txt")).payload).toEqual({ encoding: "text", data: "Remember the bridge." });
        },
      },
      {
        name: "gives the copy the name asked for",
        input: { path: "/Songs/notes.txt", name: "ideas.txt" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/ideas.txt" } }),
      },
      {
        name: "refuses a name asked for that is taken, and copies nothing",
        input: { path: "/Songs/notes.txt", name: "intro.rsong.json" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(fs.list("/Songs").total).toBe(2);
        },
      },
      {
        // The way to a file of one's own from a locked one: the copy can be changed, the original stays as it is.
        name: "copies a locked file, and the copy is not locked",
        input: { path: "/Character ROMs/pet.chr" },
        arrange: async () => {
          await fs.setLocked("/Character ROMs/pet.chr", true);
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Character ROMs/pet (Copy).chr", locked: false } });
          expect(fs.stat("/Character ROMs/pet.chr")?.locked).toBe(true);
        },
      },
    ],
    files_delete_item: [
      {
        name: "deletes a file once the user confirms, and says so",
        input: { path: "/Songs/notes.txt" },
        assert: async (outcome, { asked }) => {
          expect(outcome).toEqual({ ok: true, result: { deleted: "/Songs/notes.txt" } });
          expect(fs.exists("/Songs/notes.txt")).toBe(false);
          expect(await screen.findByText('Deleted "notes.txt"')).toBeInTheDocument();
          // A file has nothing inside it: the question said "and anything inside it" of every item.
          expect(asked.at(-1)!.confirmation).toEqual({
            title: 'Delete "notes.txt"?',
            message: '"/Songs/notes.txt" is removed from Files. This cannot be undone.',
            confirmLabel: "Delete",
          });
        },
      },
      {
        name: "says of a folder that what is inside it goes too",
        input: { path: "/Songs" },
        assert: (outcome, { asked }) => {
          expect(outcome).toEqual({ ok: true, result: { deleted: "/Songs" } });
          expect(asked.at(-1)!.confirmation).toEqual({
            title: 'Delete "Songs"?',
            message: '"/Songs" is removed from Files with everything inside it. This cannot be undone.',
            confirmLabel: "Delete",
          });
        },
      },
      {
        name: "refuses a locked file without asking, as the disabled button does",
        input: { path: "/Songs/notes.txt" },
        arrange: async ({ call }) => {
          await call("files_set_flags", { path: "/Songs/notes.txt", locked: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("unlock it first") } });
          expect(fs.exists("/Songs/notes.txt")).toBe(true);
        },
      },
    ],
    /*
     * A file is what its type says it is: the type decides which tool opens
     * it. The file store could change a type and nothing asked it to, so a
     * ROM saved by one editor could never be handed to the other.
     */
    files_set_type: [
      {
        name: "changes what a file is, and so which tool opens it",
        input: { path: "/Character ROMs/pet.chr", type: "binary-rom" },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Character ROMs/pet.chr", type: "Binary ROM" } });
          expect(fs.stat("/Character ROMs/pet.chr")?.typeId).toBe("binary-rom");
          expect(data<{ opensIn: string }>(await ctx.call("files_get_item", { path: "/Character ROMs/pet.chr" })).opensIn).toContain("/tools/binary-rom-editor");
        },
      },
      {
        // The bytes do not change with the name they go by: a ROM called a song would be read as JSON and fail.
        name: "refuses a type that holds another kind of data, and names the ones that fit",
        input: { path: "/Character ROMs/pet.chr", type: "song" },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: false,
            error: { code: "invalid-input", message: "pet.chr holds bytes, and the Song type holds JSON. The types that fit: Character ROM, Binary ROM, Machine ROM." },
          });
          expect(fs.stat("/Character ROMs/pet.chr")?.typeId).toBe("character-rom");
        },
      },
      {
        name: "gives a file no tool claimed the type it should have had",
        input: { path: "/Songs/notes.txt", type: "assembly" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { type: "Assembly source" } }),
      },
      {
        // No type is a type a file may have: no tool then claims it.
        name: "takes a file's type away, so that no tool opens it",
        input: { path: "/Songs/intro.rsong.json", type: "none" },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { type: "Unrecognized" } });
          expect(data<{ opensIn: string | null }>(await ctx.call("files_get_item", { path: "/Songs/intro.rsong.json" })).opensIn).toBeNull();
        },
      },
      {
        name: "has nothing to change for a folder",
        input: { path: "/Songs", type: "song" },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: "/Songs is a folder, not a file." } }),
      },
      {
        name: "refuses a locked file until it is unlocked",
        input: { path: "/Character ROMs/pet.chr", type: "binary-rom" },
        arrange: async () => {
          await fs.setLocked("/Character ROMs/pet.chr", true);
        },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: "pet.chr is locked; unlock it first with files_set_flags." } });
          expect(fs.stat("/Character ROMs/pet.chr")?.typeId).toBe("character-rom");
        },
      },
      {
        name: "says so when the file is that type already, and changes nothing",
        input: { path: "/Songs/intro.rsong.json", type: "song" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { type: "Song", unchanged: true } }),
      },
    ],
    /*
     * Files could give a file out and not take one in. The helpers that
     * propose a type for an arriving file were written "for the upload flow"
     * and called by nothing.
     */
    files_upload_file: [
      {
        name: "stores a file under the type its name says, read as that type holds it",
        input: { folder: "/Songs", file: { name: "ballad.rsong.json", text: '{"bpm":96}' } },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/ballad.rsong.json", type: "Song", kind: "file" } });
          // A song is JSON in the store, as a song the studio saved is: not the text of it.
          expect((await fs.readFile("/Songs/ballad.rsong.json")).payload).toEqual({ encoding: "json", data: { bpm: 96 } });
        },
      },
      {
        // Three types claim .bin. Which one this is, only the caller knows: a guess would file a machine ROM as a font.
        name: "asks which type is meant for an extension several types use",
        input: { folder: "/", file: { name: "dump.bin", base64: "AQIDBA==" } },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: false,
            error: { code: "invalid-input", message: "Several types use .bin: say which this is with type (character-rom, binary-rom, machine-rom)." },
          });
          expect(fs.stat("/dump.bin")).toBeNull();
        },
      },
      {
        name: "stores a character ROM with the cell size it is read by, so the editor opens it",
        input: { folder: "/Character ROMs", file: { name: "font.bin", base64: "AAECAwQFBgcICQoLDA0ODw==" }, type: "character-rom", width: 8, height: 8 },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Character ROMs/font.bin", type: "Character ROM", size: 16 } });
          expect(fs.stat("/Character ROMs/font.bin")).toMatchObject({ typeId: "character-rom", facets: { width: 8, height: 8, characterCount: 2 } });
          expect(data<{ opensIn: string }>(await ctx.call("files_get_item", { path: "/Character ROMs/font.bin" })).opensIn).toContain("/tools/character-rom-editor/edit");
        },
      },
      {
        name: "refuses a file that is not what its type holds",
        input: { folder: "/Songs", file: { name: "broken.rsong.json", text: "{bpm:" } },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: "broken.rsong.json is not valid JSON, which a Song has to be." } });
          expect(fs.stat("/Songs/broken.rsong.json")).toBeNull();
        },
      },
      {
        name: "never replaces a file that is already there",
        input: { folder: "/Songs", file: { name: "intro.rsong.json", text: '{"bpm":1}' } },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: 'A file named "intro.rsong.json" is already in /Songs. Give this one another name.' } });
          expect((await fs.readFile("/Songs/intro.rsong.json")).payload).toEqual({ encoding: "json", data: { bpm: 120 } });
        },
      },
      {
        name: "takes another name for the file, and a file no type claims",
        input: { folder: "/Songs", file: { name: "x.md", text: "# Notes" }, name: "readme.md" },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { path: "/Songs/readme.md", type: "Unrecognized" } });
          expect(String.fromCharCode(...((await fs.readFile("/Songs/readme.md")).payload.data as Uint8Array))).toBe("# Notes");
        },
      },
      {
        name: "says so for a folder that is not there",
        input: { folder: "/Nowhere", file: { name: "a.chr", base64: "AA==" } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    files_set_flags: [
      {
        name: "locks and pins a file, as Lock and Pin do",
        input: { path: "/Character ROMs/pet.chr", locked: true, pinned: true },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { locked: true, pinned: true } });
          expect(fs.stat("/Character ROMs/pet.chr")).toMatchObject({ locked: true, isPinned: true });
        },
      },
      {
        name: "refuses to lock a folder, which the panel never offers",
        input: { path: "/Songs", locked: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    files_open_item: [
      {
        name: "opens a character ROM in its editor, after returning",
        input: { path: "/Character ROMs/pet.chr" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { navigatingTo: expect.stringMatching(/^\/tools\/character-rom-editor\/edit\/\?file=/), loadsFile: true } });
          expect(data<Record<string, unknown>>(outcome)).not.toHaveProperty("note");
        },
      },
      {
        // Songs are files: the editor reads the one the link names.
        name: "opens a song in Chiptune Studio's editor, which loads it",
        input: { path: "/Songs/intro.rsong.json" },
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: { navigatingTo: `/tools/chiptune-studio/edit/?file=${fs.stat("/Songs/intro.rsong.json")!.id}`, loadsFile: true },
          }),
      },
      {
        name: "goes to the Assembly IDE for an assembly source, saying that the file is not loaded",
        input: { path: "/Assembly/boot.asm" },
        arrange: withAssembly,
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: {
              navigatingTo: "/tools/ide/",
              loadsFile: false,
              note: "Assembly IDE does not open files from Files yet. This goes to the tool; the file is not loaded.",
            },
          }),
      },
      {
        name: "says so for a file no tool opens",
        input: { path: "/Songs/notes.txt" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: "No tool in the app opens this kind of file." } });
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
    files_download_file: [
      {
        name: "reads a text file's contents",
        input: { path: "/Songs/notes.txt" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "notes.txt", text: "Remember the bridge.", downloaded: false } }),
      },
      {
        name: "returns a binary file's bytes inline",
        input: { path: "/Character ROMs/pet.chr" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "pet.chr", size: 4, base64: "AQIDBA==" } }),
      },
      {
        name: "saves the file through the browser's download when asked, as the button does",
        input: { path: "/Character ROMs/pet.chr", download: true },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { name: "pet.chr", size: 4, downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["pet.chr"]);
        },
      },
    ],
    /*
     * Files gave out one file at a time and no folder at all, and the dialog
     * that offers to reset a damaged store says to download what is needed
     * first.
     */
    files_download_all: [
      {
        name: "gives everything in Files as one archive, each file under its folder with its own bytes",
        input: {},
        assert: (outcome) => {
          const file = data<{ name: string; files: number; base64: string; downloaded: boolean }>(outcome);
          expect(file).toMatchObject({ name: "retrostack-files.zip", files: 3, downloaded: false });
          const entries = unzipSync(Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0)));
          expect(Object.keys(entries).filter((name) => !name.endsWith("/")).sort()).toEqual(["Character ROMs/pet.chr", "Songs/intro.rsong.json", "Songs/notes.txt"]);
          expect([...entries["Character ROMs/pet.chr"]!]).toEqual([1, 2, 3, 4]);
          expect(new TextDecoder().decode(entries["Songs/notes.txt"]!)).toBe("Remember the bridge.");
        },
      },
      {
        name: "gives one folder as an archive under the folder's name, as Download does for a folder",
        input: { folder: "/Songs" },
        assert: (outcome) => {
          const file = data<{ name: string; files: number; base64: string }>(outcome);
          expect(file).toMatchObject({ name: "Songs.zip", files: 2 });
          const entries = unzipSync(Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0)));
          expect(Object.keys(entries).filter((name) => !name.endsWith("/")).sort()).toEqual(["Songs/intro.rsong.json", "Songs/notes.txt"]);
        },
      },
      {
        name: "saves the archive through the browser's download when asked, as Download Everything does",
        input: { download: true },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "retrostack-files.zip", files: 3, downloaded: true } });
          expect(data<Record<string, unknown>>(outcome)).not.toHaveProperty("base64");
          expect(downloads.map((download) => download.name)).toEqual(["retrostack-files.zip"]);
        },
      },
      {
        name: "says so for a folder that is not there, and for a file given as the folder",
        input: { folder: "/Nowhere" },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(await call("files_download_all", { folder: "/Songs/notes.txt" })).toEqual({
            ok: false,
            error: { code: "conflict", message: "/Songs/notes.txt is a file, not a folder; files_download_file gives a file." },
          });
        },
      },
    ],
    files_get_space: [
      {
        name: "reads what the saved files take",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { fileCount: 3, vfsBytes: expect.any(Number) } }),
      },
    ],
  },
});

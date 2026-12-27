import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Page } from "../Page";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
import { getFileType } from "@/core/vfs/lib/fileTypes";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import { unzipSync } from "fflate";
const { push } = navigation;

/**
 * Each test renders the whole Files browser over a real virtual file system and
 * drives it with userEvent, which types a character at a time. That is seconds
 * of work alone and several times that under whole-repo contention, where Jest's
 * 5 s default started failing a different test each run once the corpus suites
 * joined the pass. The work is genuinely slow, not hung.
 */
jest.setTimeout(30_000);

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/files"));

const triggerDownload = jest.fn();
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, name: string) => triggerDownload(blob, name),
}));

async function makeFileSystem(): Promise<FileSystem> {
  const fs = await createMemoryFileSystem();
  await fs.ensureFolder("/Songs");
  await fs.ensureFolder("/Character ROMs");
  await fs.writeFile(
    "/Songs/intro.rsong.json",
    { encoding: "json", data: { bpm: 120 } },
    {
      typeId: "song",
    },
  );
  await fs.writeFile(
    "/Character ROMs/pet.chr",
    { encoding: "bytes", data: new Uint8Array([1, 2, 3, 4]) },
    { typeId: "character-rom" },
  );
  return fs;
}

function renderPage(fs: FileSystem) {
  return render(
    <ToastProvider>
      <Page fs={fs} />
    </ToastProvider>,
  );
}

/** The listing pane, so a query does not also match the folder tree. */
function listing() {
  return within(screen.getByRole("listbox", { name: "Files" }));
}

/** The details rail, whose buttons share their names with the modals'. */
function details() {
  return within(screen.getByRole("complementary", { name: "Selected item" }));
}

function dialog() {
  return within(screen.getByRole("dialog"));
}

/** ConfirmDialog is an alertdialog, not a dialog. */
function confirmation() {
  return within(screen.getByRole("alertdialog"));
}

beforeEach(() => {
  push.mockClear();
  triggerDownload.mockClear();
});

describe("the Files browser", () => {
  it("opens at the root, showing the folders the tools save into", async () => {
    const fs = await makeFileSystem();
    renderPage(fs);

    expect(listing().getByRole("option", { name: /Character ROMs/ })).toBeInTheDocument();
    expect(listing().getByRole("option", { name: /Songs/ })).toBeInTheDocument();
  });

  // A browser with no IndexedDB is given a store that lasts the visit. Unsaid, the page looks as it always does.
  it("says that nothing here is kept when the store is held in memory, and says nothing otherwise", async () => {
    const { unmount } = renderPage(await makeFileSystem());
    await screen.findByRole("listbox", { name: "Files" });
    expect(screen.queryByRole("status", { name: "Storage" })).toBeNull();
    unmount();

    renderPage(await createMemoryFileSystem({ persistent: false }));

    expect(await screen.findByRole("status", { name: "Storage" })).toHaveTextContent(
      "This browser is not providing IndexedDB, so files are held in memory for this visit only. They are gone when this tab is closed or reloaded: export what you want to keep.",
    );
  });

  it("navigates into a folder", async () => {
    const fs = await makeFileSystem();
    renderPage(fs);

    await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));

    expect(listing().getByRole("option", { name: /intro\.rsong\.json/ })).toBeInTheDocument();
  });

  it("says nothing is selected before anything is", async () => {
    const fs = await makeFileSystem();
    renderPage(fs);

    expect(screen.getByText(/Select a file to see what you can do/)).toBeInTheDocument();
  });

  it("describes what is selected", async () => {
    const fs = await makeFileSystem();
    renderPage(fs);

    await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));
    await userEvent.click(listing().getByRole("option", { name: /intro\.rsong\.json/ }));

    expect(details().getByText("/Songs/intro.rsong.json")).toBeInTheDocument();
    expect(details().getByText("Song")).toBeInTheDocument();
  });

  describe("searching", () => {
    it("spans every folder, which is the point of indexing by type", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);

      await userEvent.type(screen.getByLabelText("Search"), "pet");

      expect(screen.getByText(/1 match across every folder/)).toBeInTheDocument();
      expect(listing().getByRole("option", { name: /pet\.chr/ })).toBeInTheDocument();
    });

    it("finds every file of a kind without a name to go on", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);

      await userEvent.click(screen.getByLabelText("Type"));
      await userEvent.click(screen.getByRole("option", { name: "Character ROM" }));

      expect(listing().getByRole("option", { name: /pet\.chr/ })).toBeInTheDocument();
      expect(listing().queryByRole("option", { name: /intro/ })).not.toBeInTheDocument();
    });

    it("says so rather than showing an empty folder when nothing matches", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);

      await userEvent.type(screen.getByLabelText("Search"), "zzz");

      expect(screen.getByText("Nothing matches that search.")).toBeInTheDocument();
    });

    /*
     * A search lists 200 files and says how many match. With more than that it
     * said "250 matches" over a list of 200, with no word that the list was
     * cut and no way to the other fifty.
     */
    describe("with more matches than the list shows at once", () => {
      async function manyNotes(count: number): Promise<FileSystem> {
        const fs = await makeFileSystem();
        await fs.ensureFolder("/Notes");
        for (let at = 1; at <= count; at++) {
          await fs.writeFile(`/Notes/note-${String(at).padStart(3, "0")}.txt`, { encoding: "text", data: "x" }, { typeId: "text" });
        }
        return fs;
      }
      const shown = () => listing().getAllByRole("option").length;

      it("says how many of them are shown, and shows the rest when asked", async () => {
        const user = userEvent.setup();
        renderPage(await manyNotes(250));
        await user.type(await screen.findByRole("searchbox"), "note-");

        await waitFor(() => expect(screen.getByText("250 matches across every folder")).toBeInTheDocument());
        expect(shown()).toBe(200);
        expect(screen.getByText("Showing 200 of 250.")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Show More" }));

        expect(shown()).toBe(250);
        // All there: nothing more to show, and nothing to say about it.
        expect(screen.queryByRole("button", { name: "Show More" })).toBeNull();
        expect(screen.queryByText(/^Showing/)).toBeNull();
      });

      it("starts a new search from the top", async () => {
        const user = userEvent.setup();
        renderPage(await manyNotes(450));
        const box = await screen.findByRole("searchbox");
        await user.type(box, "note-");
        await waitFor(() => expect(shown()).toBe(200));
        await user.click(screen.getByRole("button", { name: "Show More" }));
        expect(shown()).toBe(400);

        await user.clear(box);
        await user.type(box, "note");

        await waitFor(() => expect(screen.getByText("Showing 200 of 450.")).toBeInTheDocument());
        expect(shown()).toBe(200);
      });

      it("says nothing about showing when every match is listed", async () => {
        const user = userEvent.setup();
        renderPage(await manyNotes(12));
        await user.type(await screen.findByRole("searchbox"), "note-");

        await waitFor(() => expect(shown()).toBe(12));
        expect(screen.queryByText(/^Showing/)).toBeNull();
        expect(screen.queryByRole("button", { name: "Show More" })).toBeNull();
      });
    });

    it("goes back to browsing when the search is cleared", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.type(screen.getByLabelText("Search"), "pet");

      await userEvent.click(screen.getByRole("button", { name: "Clear" }));

      expect(screen.queryByText(/across every folder/)).not.toBeInTheDocument();
      expect(listing().getByRole("option", { name: /Songs/ })).toBeInTheDocument();
    });
  });

  describe("actions", () => {
    it("creates a folder where the user is standing", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));

      await userEvent.click(screen.getByRole("button", { name: "New Folder" }));
      await userEvent.type(screen.getByLabelText("Name"), "Demos");
      await userEvent.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(fs.stat("/Songs/Demos")).not.toBeNull());
    });

    it("refuses an illegal name while it is being typed", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);

      await userEvent.click(screen.getByRole("button", { name: "New Folder" }));
      await userEvent.type(screen.getByLabelText("Name"), "a/b");

      expect(screen.getByText(/cannot contain slashes/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Create" })).toBeDisabled();
    });

    /*
     * A file saved into the wrong folder stayed there, and the only copy of a
     * file was a download and an upload.
     */
    describe("moving and duplicating", () => {
      const move = () => within(screen.getByRole("dialog", { name: "Move" }));

      it("moves the selected file into the folder chosen, and says where it went", async () => {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(await listing().findByRole("option", { name: /Songs/ }));
        await userEvent.click(await listing().findByRole("option", { name: /intro\.rsong\.json/ }));

        await userEvent.click(details().getByRole("button", { name: "Move" }));
        // It opens on the folder the file is in, which is nowhere to move it to.
        expect(move().getByRole("button", { name: "Move Here" })).toBeDisabled();
        expect(move().getByText("It is in this folder already.")).toBeInTheDocument();

        await userEvent.click(within(move().getByRole("tree", { name: "Folders" })).getByRole("button", { name: "Character ROMs" }));
        await userEvent.click(move().getByRole("button", { name: "Move Here" }));

        await waitFor(() => expect(fs.exists("/Character ROMs/intro.rsong.json")).toBe(true));
        expect(fs.exists("/Songs/intro.rsong.json")).toBe(false);
        expect(await screen.findByText('Moved "intro.rsong.json" to /Character ROMs')).toBeInTheDocument();
        expect(screen.queryByRole("dialog", { name: "Move" })).toBeNull();
        // The folder it left lists it no longer: it was all the folder held.
        expect(screen.queryByRole("option", { name: /intro\.rsong\.json/ })).toBeNull();
      });

      it("will not move a folder into itself, or onto an item of the same name, and says which", async () => {
        const fs = await makeFileSystem();
        await fs.ensureFolder("/Songs/Old");
        await fs.ensureFolder("/Character ROMs/Songs");
        renderPage(fs);
        await userEvent.click(await listing().findByRole("option", { name: /Songs/ }));

        await userEvent.click(details().getByRole("button", { name: "Move" }));
        const tree = within(move().getByRole("tree", { name: "Folders" }));
        await userEvent.click(tree.getByRole("button", { name: "Expand Songs" }));
        await userEvent.click(tree.getByRole("button", { name: "Old" }));
        expect(move().getByText("A folder cannot be moved inside itself.")).toBeInTheDocument();
        expect(move().getByRole("button", { name: "Move Here" })).toBeDisabled();

        await userEvent.click(tree.getByRole("button", { name: "Character ROMs" }));
        expect(move().getByText('"Songs" already exists there.')).toBeInTheDocument();
        expect(move().getByRole("button", { name: "Move Here" })).toBeDisabled();
      });

      it("duplicates the selected file beside it, and says so", async () => {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(await listing().findByRole("option", { name: /Songs/ }));
        await userEvent.click(await listing().findByRole("option", { name: /intro\.rsong\.json/ }));

        await userEvent.click(details().getByRole("button", { name: "Duplicate" }));

        expect(await listing().findByRole("option", { name: /intro \(Copy\)\.rsong\.json/ })).toBeInTheDocument();
        expect(await screen.findByText('Duplicated "intro.rsong.json"')).toBeInTheDocument();
        expect((await fs.readFile("/Songs/intro (Copy).rsong.json")).payload).toEqual({ encoding: "json", data: { bpm: 120 } });
      });
    });

    /*
     * Files could give a file out (Download) and not take one in.
     */
    describe("uploading", () => {
      const upload = () => within(screen.getByRole("dialog", { name: "Upload Files" }));
      async function choose(...files: File[]) {
        await userEvent.click(screen.getByRole("button", { name: "Upload" }));
        const input = screen.getByRole("dialog", { name: "Upload Files" }).querySelector('input[type="file"]') as HTMLInputElement;
        await userEvent.upload(input, files);
      }

      it("puts a file into the folder that is open, under the type its name says, and says so", async () => {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(await listing().findByRole("option", { name: /Songs/ }));

        await choose(new File(['{"bpm":96}'], "ballad.rsong.json", { type: "application/json" }));
        expect(await upload().findByText("ballad.rsong.json")).toBeInTheDocument();
        expect(upload().getByRole("button", { name: "File type" })).toHaveTextContent("Song");
        await userEvent.click(upload().getByRole("button", { name: "Upload 1 File" }));

        await waitFor(() => expect(fs.stat("/Songs/ballad.rsong.json")?.typeId).toBe("song"));
        expect((await fs.readFile("/Songs/ballad.rsong.json")).payload).toEqual({ encoding: "json", data: { bpm: 96 } });
        expect(await screen.findByText('Uploaded "ballad.rsong.json"')).toBeInTheDocument();
        expect(screen.queryByRole("dialog", { name: "Upload Files" })).toBeNull();
      });

      // Three types claim .bin, so the proposal is only a proposal until the user has looked at it.
      it("has the type of an ambiguous name checked before it uploads, and asks a character ROM its cell size", async () => {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(await listing().findByRole("option", { name: /Character ROMs/ }));

        await choose(new File([new Uint8Array(32)], "font.bin"));
        // In the Character ROMs folder a .bin is proposed as one.
        expect(await upload().findByRole("button", { name: "File type" })).toHaveTextContent("Character ROM");
        expect(upload().getByRole("button", { name: "Upload 1 File" })).toBeDisabled();
        expect(upload().getByText(/\.bin is used by several types/)).toBeInTheDocument();

        await userEvent.clear(upload().getByLabelText("Height"));
        await userEvent.type(upload().getByLabelText("Height"), "16");
        await userEvent.click(upload().getByRole("switch", { name: "Type checked for font.bin" }));
        await userEvent.click(upload().getByRole("button", { name: "Upload 1 File" }));

        await waitFor(() => expect(fs.stat("/Character ROMs/font.bin")).toMatchObject({ typeId: "character-rom", facets: { width: 8, height: 16, characterCount: 2 } }));
      });

      it("keeps a file it could not store in the dialog, with the reason, and stores the others", async () => {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(await listing().findByRole("option", { name: /Songs/ }));

        await choose(new File(['{"bpm":1}'], "intro.rsong.json"), new File(['{"bpm":2}'], "second.rsong.json"));
        await userEvent.click(await upload().findByRole("button", { name: "Upload 2 Files" }));

        await waitFor(() => expect(fs.exists("/Songs/second.rsong.json")).toBe(true));
        expect(await upload().findByText('A file named "intro.rsong.json" is already in /Songs. Give this one another name.')).toBeInTheDocument();
        expect(upload().queryByText("second.rsong.json")).toBeNull();
        // The file that was there is as it was.
        expect((await fs.readFile("/Songs/intro.rsong.json")).payload).toEqual({ encoding: "json", data: { bpm: 120 } });
      });
    });

    /*
     * The details pane said what kind of file was selected and offered no way
     * to say it was another.
     */
    describe("changing a file's type", () => {
      const changeType = () => details().getByRole("button", { name: "Change Type" });

      it("offers the types that hold the same kind of data, starting from the file's own", async () => {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(await listing().findByRole("option", { name: /Character ROMs/ }));
        await userEvent.click(await listing().findByRole("option", { name: /pet\.chr/ }));

        await userEvent.click(changeType());

        const dialog = within(await screen.findByRole("dialog", { name: "Change Type" }));
        expect(dialog.getByText("pet.chr")).toBeInTheDocument();
        await userEvent.click(dialog.getByRole("button", { name: "Type" }));
        // The three that hold bytes, and no type at all, which any file may have.
        expect(within(dialog.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent)).toEqual(["Character ROM", "Binary ROM", "Machine ROM", "Unrecognized"]);
      });

      it("changes the type once confirmed, says so, and the pane then opens it in the other tool", async () => {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(await listing().findByRole("option", { name: /Character ROMs/ }));
        await userEvent.click(await listing().findByRole("option", { name: /pet\.chr/ }));
        await userEvent.click(changeType());
        const dialog = within(await screen.findByRole("dialog", { name: "Change Type" }));
        // The file's own type changes nothing: there is nothing to confirm yet.
        expect(dialog.getByRole("button", { name: "Change" })).toBeDisabled();

        await userEvent.click(dialog.getByRole("button", { name: "Type" }));
        await userEvent.click(within(dialog.getByRole("listbox")).getByRole("option", { name: "Binary ROM" }));
        await userEvent.click(dialog.getByRole("button", { name: "Change" }));

        await waitFor(() => expect(fs.stat("/Character ROMs/pet.chr")?.typeId).toBe("binary-rom"));
        expect(await screen.findByText("Type changed to Binary ROM")).toBeInTheDocument();
        expect(screen.queryByRole("dialog", { name: "Change Type" })).toBeNull();
        expect(details().getByText("Binary ROM")).toBeInTheDocument();
      });

      it("is not offered for a folder, a built-in file or a locked one, each with its reason", async () => {
        const fs = await makeFileSystem();
        await fs.setLocked("/Character ROMs/pet.chr", true);
        renderPage(fs);

        await userEvent.click(await listing().findByRole("option", { name: /Songs/ }));
        expect(changeType()).toBeDisabled();
        expect(changeType()).toHaveAttribute("title", "Only files have a type.");

        await userEvent.dblClick(listing().getByRole("option", { name: /Character ROMs/ }));
        await userEvent.click(await listing().findByRole("option", { name: /pet\.chr/ }));
        expect(changeType()).toBeDisabled();
        expect(changeType()).toHaveAttribute("title", "Unlock it first.");
      });
    });

    it("renames the selected file", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));
      await userEvent.click(listing().getByRole("option", { name: /intro\.rsong\.json/ }));

      await userEvent.click(details().getByRole("button", { name: "Rename" }));
      await userEvent.clear(screen.getByLabelText("Name"));
      await userEvent.type(screen.getByLabelText("Name"), "opening.rsong.json");
      await userEvent.click(dialog().getByRole("button", { name: "Rename" }));

      await waitFor(() => expect(fs.exists("/Songs/opening.rsong.json")).toBe(true));
    });

    it("confirms before deleting, and says a folder takes its contents with it", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.click(listing().getByRole("option", { name: /Songs/ }));

      await userEvent.click(details().getByRole("button", { name: "Delete" }));

      const question = screen.getByRole("alertdialog", { name: 'Delete "Songs"?' });
      expect(question).toHaveTextContent('"Songs" is removed from Files with everything inside it. This cannot be undone.');
      expect(fs.exists("/Songs")).toBe(true);
    });

    it("deletes once confirmed", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));
      await userEvent.click(listing().getByRole("option", { name: /intro\.rsong\.json/ }));

      await userEvent.click(details().getByRole("button", { name: "Delete" }));
      // The title names what is to be deleted: it said "Delete File" of every file.
      expect(confirmation().getByRole("heading")).toHaveTextContent('Delete "intro.rsong.json"?');
      expect(confirmation().getByText('"intro.rsong.json" is removed from Files. This cannot be undone.')).toBeInTheDocument();
      await userEvent.click(confirmation().getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(fs.exists("/Songs/intro.rsong.json")).toBe(false));
    });

    it("downloads the file's own bytes, not a description of them", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Character ROMs/ }));
      await userEvent.click(listing().getByRole("option", { name: /pet\.chr/ }));

      await userEvent.click(details().getByRole("button", { name: "Download" }));

      await waitFor(() => expect(triggerDownload).toHaveBeenCalled());
      const [blob, name] = triggerDownload.mock.calls[0];
      expect(name).toBe("pet.chr");
      expect(blob.type).toBe("application/octet-stream");
      expect(blob.size).toBe(4);
    });

    /*
     * A folder's Download was a dead button, and there was no way to take the
     * whole library away in one go.
     */
    it("downloads a folder as an archive of what it holds, named for the folder", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.click(await listing().findByRole("option", { name: /Songs/ }));

      await userEvent.click(details().getByRole("button", { name: "Download" }));

      await waitFor(() => expect(triggerDownload).toHaveBeenCalled());
      const [blob, name] = triggerDownload.mock.calls[0];
      expect(name).toBe("Songs.zip");
      expect(Object.keys(unzipSync(new Uint8Array(await blob.arrayBuffer()))).filter((entry) => !entry.endsWith("/"))).toEqual(["Songs/intro.rsong.json"]);
      expect(await screen.findByText('Downloaded "Songs.zip"')).toBeInTheDocument();
    });

    it("downloads everything in Files as one archive, and says how much that was", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);

      await userEvent.click(await screen.findByRole("button", { name: "Download Everything" }));

      await waitFor(() => expect(triggerDownload).toHaveBeenCalled());
      const [blob, name] = triggerDownload.mock.calls[0];
      expect(name).toBe("retrostack-files.zip");
      const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
      expect(Object.keys(entries).filter((entry) => !entry.endsWith("/")).sort()).toEqual(["Character ROMs/pet.chr", "Songs/intro.rsong.json"]);
      expect([...entries["Character ROMs/pet.chr"]!]).toEqual([1, 2, 3, 4]);
      expect(await screen.findByText('Downloaded 2 files as "retrostack-files.zip"')).toBeInTheDocument();
    });

    it("locks a file, and the listing says so", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));
      await userEvent.click(listing().getByRole("option", { name: /intro\.rsong\.json/ }));

      await userEvent.click(details().getByRole("button", { name: "Lock" }));

      await waitFor(() => expect(fs.stat("/Songs/intro.rsong.json")?.locked).toBe(true));
      expect(listing().getByText("Locked")).toBeInTheDocument();
    });

    describe("the details, after the file changes", () => {
      async function selectIntro() {
        const fs = await makeFileSystem();
        renderPage(fs);
        await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));
        await userEvent.click(listing().getByRole("option", { name: /intro\.rsong\.json/ }));
        return fs;
      }

      it("offers Unlock after Lock, and will not delete what is now locked", async () => {
        const fs = await selectIntro();

        await userEvent.click(details().getByRole("button", { name: "Lock" }));

        expect(await details().findByRole("button", { name: "Unlock" })).toBeInTheDocument();
        const remove = details().getByRole("button", { name: "Delete" });
        expect(remove).toBeDisabled();
        expect(remove).toHaveAttribute("title", "Unlock it first.");

        // And back: the second click unlocks, where it used to lock again.
        await userEvent.click(details().getByRole("button", { name: "Unlock" }));
        await waitFor(() => expect(fs.stat("/Songs/intro.rsong.json")?.locked).toBe(false));
        expect(await details().findByRole("button", { name: "Lock" })).toBeInTheDocument();
      });

      it("offers Unpin after Pin, and unpins with the next click", async () => {
        const fs = await selectIntro();

        await userEvent.click(details().getByRole("button", { name: "Pin" }));
        await userEvent.click(await details().findByRole("button", { name: "Unpin" }));

        await waitFor(() => expect(fs.stat("/Songs/intro.rsong.json")?.isPinned).toBe(false));
      });

      it("shows the new name after Rename, and downloads the file under it", async () => {
        const fs = await selectIntro();

        await userEvent.click(details().getByRole("button", { name: "Rename" }));
        await userEvent.clear(screen.getByLabelText("Name"));
        await userEvent.type(screen.getByLabelText("Name"), "opening.rsong.json");
        await userEvent.click(dialog().getByRole("button", { name: "Rename" }));
        await waitFor(() => expect(fs.exists("/Songs/opening.rsong.json")).toBe(true));

        expect(await details().findByText("/Songs/opening.rsong.json")).toBeInTheDocument();
        triggerDownload.mockClear();
        await userEvent.click(details().getByRole("button", { name: "Download" }));

        await waitFor(() => expect(triggerDownload).toHaveBeenCalled());
        expect(triggerDownload.mock.calls[0][1]).toBe("opening.rsong.json");
      });
    });

    it("will not delete a locked file, and says why", async () => {
      const fs = await makeFileSystem();
      await fs.setLocked("/Songs/intro.rsong.json", true);
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));
      await userEvent.click(listing().getByRole("option", { name: /intro\.rsong\.json/ }));

      const remove = details().getByRole("button", { name: "Delete" });
      expect(remove).toBeDisabled();
      expect(remove).toHaveAttribute("title", "Unlock it first.");
    });

    it("pins a file, which is allowed on anything", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Songs/ }));
      await userEvent.click(listing().getByRole("option", { name: /intro\.rsong\.json/ }));

      await userEvent.click(details().getByRole("button", { name: "Pin" }));

      await waitFor(() => expect(fs.stat("/Songs/intro.rsong.json")?.isPinned).toBe(true));
    });

    it("opens a file in the tool that owns its type", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Character ROMs/ }));
      await userEvent.click(listing().getByRole("option", { name: /pet\.chr/ }));

      await userEvent.click(details().getByRole("button", { name: "Open" }));

      // The file's id, in the parameter every file type's link carries.
      const id = fs.stat("/Character ROMs/pet.chr")?.id;
      expect(id).toBeTruthy();
      expect(push).toHaveBeenCalledWith(`/tools/character-rom-editor/edit/?file=${id}`);
    });

    describe("a file whose tool does not read Files yet", () => {
      const note = "Assembly IDE does not open files from Files yet. This goes to the tool; the file is not loaded.";

      // Every registered type's tool reads Files now. What Files says of one that does not is kept
      // for the next type that arrives unwired, and is shown here by making a type say so.
      let unwired: { restore(): void } | null = null;
      beforeEach(() => {
        unwired = jest.replaceProperty(getFileType("assembly")!, "opensFiles", false);
      });
      afterEach(() => unwired?.restore());

      async function selectDecoder() {
        const fs = await makeFileSystem();
        await fs.ensureFolder("/Assembly");
        await fs.writeFile("/Assembly/decoder.asm", { encoding: "text", data: "        org $8000" }, { typeId: "assembly" });
        renderPage(fs);
        await userEvent.dblClick(listing().getByRole("option", { name: /Assembly/ }));
        await userEvent.click(listing().getByRole("option", { name: /decoder\.asm/ }));
      }

      it("offers to go to the tool, and says the file will not load", async () => {
        await selectDecoder();

        expect(details().queryByRole("button", { name: "Open" })).toBeNull();
        expect(details().getByRole("button", { name: "Go to Assembly IDE" })).toBeEnabled();
        expect(details().getByText(note)).toBeInTheDocument();
      });

      it("goes to the tool's page from the button", async () => {
        await selectDecoder();

        await userEvent.click(details().getByRole("button", { name: "Go to Assembly IDE" }));

        expect(push).toHaveBeenCalledWith("/tools/ide/");
      });

      it("stays and says why when the file itself is opened", async () => {
        await selectDecoder();

        await userEvent.dblClick(listing().getByRole("option", { name: /decoder\.asm/ }));

        // The toast, not the note that is in the details all along. It is a
        // note, not an error: said politely, among the notifications.
        expect(await within(screen.getByLabelText("Notifications")).findByRole("status")).toHaveTextContent(note);
        expect(push).not.toHaveBeenCalled();
      });
    });

    it("says Open, with no note, for a file its tool loads", async () => {
      const fs = await makeFileSystem();
      renderPage(fs);
      await userEvent.dblClick(listing().getByRole("option", { name: /Character ROMs/ }));
      await userEvent.click(listing().getByRole("option", { name: /pet\.chr/ }));

      expect(details().getByRole("button", { name: "Open" })).toBeEnabled();
      expect(details().queryByText(/does not open files from Files yet/)).toBeNull();
    });

    it("offers no Open for a file no tool claims", async () => {
      const fs = await makeFileSystem();
      await fs.writeFile("/mystery.dat", { encoding: "bytes", data: new Uint8Array(1) });
      renderPage(fs);

      await userEvent.click(listing().getByRole("option", { name: /mystery\.dat/ }));

      expect(details().getByRole("button", { name: "Open" })).toBeDisabled();
    });
  });

  it("reports how much room is left", async () => {
    const fs = await makeFileSystem();
    renderPage(fs);

    expect(await screen.findByText("RetroStack files")).toBeInTheDocument();
  });
});

/** @jest-environment jsdom */

/**
 * The Files page when the filesystem will not open, and its search mode.
 *
 * The error state replaces the whole page, and it is the path a user in a
 * private window actually hits — the one place the app has to explain that
 * blocked site data is why nothing is there.
 *
 * These are in a file of their own because the error state needs the real
 * `useFileSystem` open path, which the injected `fs` prop deliberately
 * short-circuits.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import { AgentRegistry } from "@/core/agent/lib/registry";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsError } from "@/core/vfs/lib/errors";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { Page } from "../Page";

const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: (href: string) => push(href) }),
  usePathname: () => "/tools/files",
  useSearchParams: () => new URLSearchParams(),
}));

const open = jest.fn();
jest.mock("@/core/vfs/lib/instance", () => ({
  getFileSystem: () => open(),
  getOpenFileSystem: () => null,
}));

beforeEach(() => {
  push.mockClear();
  open.mockReset();
});

async function memoryFileSystem(): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend(), { journal: new VfsJournal(createMemoryStorage()) });
  await fs.initialize();
  await fs.ensureFolder("/Songs");
  await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: { bpm: 120 } }, { typeId: "song" });
  await fs.writeFile(
    "/Songs/outro.rsong.json",
    { encoding: "json", data: { bpm: 90 } },
    { typeId: "song" },
  );
  await fs.ensureFolder("/Character ROMs");
  await fs.writeFile(
    "/Character ROMs/pet.chr",
    { encoding: "bytes", data: new Uint8Array([1, 2, 3, 4]) },
    { typeId: "character-rom" },
  );
  return fs;
}

describe("when the filesystem will not open", () => {
  it("replaces the page with the reason and a way to retry", async () => {
    open.mockRejectedValue(new VfsError("UNAVAILABLE", "This browser has no usable storage."));

    render(
      <ToastProvider>
        <Page />
      </ToastProvider>,
    );

    expect(await screen.findByText("This browser has no usable storage.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("gives the store's own reason and no second one beside it", async () => {
    // The page used to add "Private browsing and blocked site data..." under
    // every failure. Here that is the wrong cause: the fix is to close a tab.
    const blocked = "The database is open in another tab and could not be upgraded. Close other RetroStack tabs and reload.";
    open.mockRejectedValue(new VfsError("BLOCKED", blocked));

    render(
      <ToastProvider>
        <Page />
      </ToastProvider>,
    );

    expect(await screen.findByText(blocked)).toBeInTheDocument();
    expect(screen.queryByText(/Private browsing/)).toBeNull();
  });

  it("gives an agent the same one reason, as a sentence that ends once", async () => {
    // The agent's copy read "...and reload.. Private browsing and blocked site
    // data both stop the app storing files." for a tab that only had to close.
    const blocked = "The database is open in another tab and could not be upgraded. Close other RetroStack tabs and reload.";
    open.mockRejectedValue(new VfsError("BLOCKED", blocked));
    const registry = new AgentRegistry({ confirm: async () => true });

    render(
      <ToastProvider>
        <AgentContext.Provider value={{ registry, pathname: "/tools/files" }}>
          <Page />
        </AgentContext.Provider>
      </ToastProvider>,
    );
    await screen.findByText(blocked);
    await waitFor(() => expect(registry.isReady("/tools/files")).toBe(true));

    const outcome = await registry.call("files_list_folder", { path: "/" }, { caller: "assistant" });

    expect(outcome).toEqual({ ok: false, error: { code: "unavailable", message: blocked } });
  });

  it("says something useful about a failure that is not a VFS error", async () => {
    open.mockRejectedValue(new Error("something else"));

    render(
      <ToastProvider>
        <Page />
      </ToastProvider>,
    );

    expect(await screen.findByText("The file store could not be opened.")).toBeInTheDocument();
  });

  it("opens the browser when the retry succeeds", async () => {
    const fs = await memoryFileSystem();
    // Several components ask for the filesystem, so the outcome is switched by
    // a flag rather than by counting calls.
    let succeeds = false;
    open.mockImplementation(() =>
      succeeds ? Promise.resolve(fs) : Promise.reject(new VfsError("IO", "Not this time.")),
    );

    render(
      <ToastProvider>
        <Page />
      </ToastProvider>,
    );
    const retry = await screen.findByRole("button", { name: "Try again" });

    succeeds = true;
    fireEvent.click(retry);

    // Retrying is real advice: a blocked open clears once the other tab closes,
    // and the page comes back rather than staying on the error for the session.
    await waitFor(() => expect(screen.queryByRole("button", { name: "Try again" })).toBeNull());
  });
});

describe("search mode", () => {
  function renderPage(fs: FileSystem) {
    return render(
      <ToastProvider>
        <Page fs={fs} />
      </ToastProvider>,
    );
  }

  const listing = () => within(screen.getByRole("listbox", { name: "Files" }));

  it("stays in browse mode until something filters", async () => {
    renderPage(await memoryFileSystem());

    // The folder tree is the browse pane; search replaces it with a flat list.
    expect(listing().getByRole("option", { name: /Songs/ })).toBeInTheDocument();
    expect(screen.queryByText(/across every folder/)).toBeNull();
  });

  it("searches across every folder on a query alone", async () => {
    renderPage(await memoryFileSystem());

    await userEvent.type(screen.getByLabelText("Search"), "intro");

    await waitFor(() => expect(screen.getByText(/1 match across every folder/)).toBeInTheDocument());
    expect(listing().getByRole("option", { name: /intro/ })).toBeInTheDocument();
    expect(listing().queryByRole("option", { name: /pet\.chr/ })).toBeNull();
  });

  it("shows each result's folder, which browse mode does not need to", async () => {
    renderPage(await memoryFileSystem());

    await userEvent.type(screen.getByLabelText("Search"), "intro");

    // A flat list across every folder is ambiguous without the folder each
    // result came from.
    await waitFor(() =>
      expect(listing().getByRole("option", { name: /intro/ }).textContent).toContain("/Songs"),
    );
  });

  it("pluralises the count", async () => {
    renderPage(await memoryFileSystem());

    await userEvent.type(screen.getByLabelText("Search"), "rsong");

    await waitFor(() => expect(screen.getByText(/2 matches across every folder/)).toBeInTheDocument());
  });

  it("says so when nothing matches", async () => {
    renderPage(await memoryFileSystem());

    await userEvent.type(screen.getByLabelText("Search"), "zzzz");

    await waitFor(() => expect(screen.getByText("Nothing matches that search.")).toBeInTheDocument());
    expect(screen.getByText(/0 matches across every folder/)).toBeInTheDocument();
  });

  it("leaves search mode when the filters are cleared", async () => {
    renderPage(await memoryFileSystem());
    await userEvent.type(screen.getByLabelText("Search"), "intro");
    await waitFor(() => expect(screen.getByText(/across every folder/)).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(screen.queryByText(/across every folder/)).toBeNull());
    expect(listing().getByRole("option", { name: /Songs/ })).toBeInTheDocument();
  });
});

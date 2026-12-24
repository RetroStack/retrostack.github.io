/*
 * The export page opens the songs its address names. A store that failed
 * showed "Could not open that song." or the store's own message, and wrote
 * nothing to the console: whoever was asked what went wrong had nothing to
 * read but that sentence.
 */
import { render, screen } from "@testing-library/react";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
import { createStorageDouble } from "@/tools/chiptune/views/__tests__/storageDouble";
import { Page } from "@/tools/chiptune/views/export/Page";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/chiptune-studio/export/"));

const storageRef = { current: createStorageDouble() };
jest.mock("@/tools/chiptune/lib/storage/storage", () => ({
  __esModule: true,
  get chiptuneStorage() {
    return storageRef.current;
  },
}));

// The site's frame is not what is under test, and its footer wants providers.
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

// The export hook makes its render worker from a module address, which Jest
// cannot parse. Nothing here renders audio.
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({ createRenderWorker: jest.fn() }));

describe("the export page when the songs cannot be read", () => {
  it("logs the failure once, with the songs asked for and what was thrown, and shows its message as before", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const refusal = new Error("The file store is closed.");
    storageRef.current = { ...createStorageDouble(), getById: () => Promise.reject(refusal) };
    navigation.searchParams = new URLSearchParams("id=duet,solo");

    render(<Page />);

    expect(await screen.findByText("The file store is closed.")).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith('[chiptune] songs "duet", "solo" could not be opened for export:', refusal);
    consoleError.mockRestore();
  });
});
